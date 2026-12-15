import React, {
  PropsWithChildren,
  useContext,
  useEffect,
  useId,
  useMemo,
  useReducer,
  useRef,
  useState,
} from "react";
import {
  UNSTABLE_Toast as AriaToast,
  UNSTABLE_ToastQueue as ToastQueue,
  UNSTABLE_ToastRegion as ToastRegion,
} from "react-aria-components";
import { I18nProvider } from "@react-aria/i18n";
import { announce } from "@react-aria/live-announcer";
import { isActionList } from ":/components/notification/NotificationContent";
import { Toast } from ":/components/toast/index";
import { useCunningham } from ":/components/provider";
import { VariantType } from ":/utils/VariantUtils";
import {
  ToastDismissParams,
  ToastId,
  ToastOptions,
  ToastPosition,
  ToastUpdateOptions,
} from "./types";

const slideSideFromPosition = (position: ToastPosition) =>
  position.includes("right") ? "right" : "left";

export interface ToastProviderContext {
  toast: (
    message: string,
    type?: VariantType,
    options?: ToastOptions,
  ) => ToastId;
  updateToast: (id: ToastId, options?: ToastUpdateOptions) => void;
  dismissToast: (params?: ToastId | ToastDismissParams) => void;
}

const ToastContext = React.createContext<ToastProviderContext | undefined>(
  undefined,
);

export const useToastProvider = () => {
  const context = useContext(ToastContext);
  if (context === undefined) {
    throw new Error("useToastProvider must be used within a ToastProvider.");
  }
  return context;
};

// Where `toast()` sends its calls: the outermost provider, usually the one
// `CunninghamProvider` renders at the root of the app.
let rootProvider: ToastProviderContext | undefined;

const getRootProvider = () => {
  if (rootProvider === undefined) {
    throw new Error("toast() must be called while a ToastProvider is mounted.");
  }
  return rootProvider;
};

/**
 * Raises a toast from outside React, e.g. in a query error handler. Same
 * arguments as the `toast` of `useToastProvider`.
 */
export const toast = Object.assign(
  (...args: Parameters<ToastProviderContext["toast"]>) =>
    getRootProvider().toast(...args),
  {
    update: (...args: Parameters<ToastProviderContext["updateToast"]>) =>
      getRootProvider().updateToast(...args),
    dismiss: (...args: Parameters<ToastProviderContext["dismissToast"]>) =>
      getRootProvider().dismissToast(...args),
  },
);

const DEFAULT_TOAST_DURATION = 6000;
/** Below this, some users cannot read the toast before it goes. */
const MIN_TOAST_DURATION = 5000;
/** Long enough for focus to settle after a dialog closes, before the polite announcement. */
const ANNOUNCE_DELAY_MS = 120;

/** What a live toast was last rendered with, so an update can build on it. */
type ToastState = {
  message: string;
  type: VariantType;
  /** Kept off `props` so an update can rebuild the timer from it. */
  duration?: number;
  props: Omit<ToastOptions, "duration">;
};

const isAssertive = (type: VariantType) =>
  type === VariantType.ERROR || type === VariantType.WARNING;

// An error, a warning or a toast the user can act on is not dismissed on its
// own: it may be missed, or acted on too late.
const staysByDefault = ({ type, props }: ToastState) =>
  isAssertive(type) ||
  (isActionList(props.actions) ? props.actions.length > 0 : !!props.actions) ||
  !!props.primaryLabel ||
  !!props.tertiaryLabel;

// `disableAnimate` opts out of the timer. Otherwise the toast's own duration
// wins, then the default unless the toast stays by default.
const timeoutOf = (state: ToastState): number | undefined => {
  if (state.props.disableAnimate) {
    return undefined;
  }
  if (state.duration === undefined && staysByDefault(state)) {
    return undefined;
  }
  return Math.max(state.duration ?? DEFAULT_TOAST_DURATION, MIN_TOAST_DURATION);
};

// React Aria removes a toast from the DOM as soon as it closes, leaving no
// time for a slide-out. Its timers call `close` too, so overriding it here
// animates every way a toast can close.
class AnimatedToastQueue<T> extends ToastQueue<T> {
  close(key: string) {
    const toast = document.querySelector(`[data-toast-key="${key}"]`);
    // Starts the slide-out, see `[data-exiting]` in the stylesheet.
    toast?.setAttribute("data-exiting", "");
    // None under reduced motion: the toast goes at once.
    const animations = toast?.getAnimations?.() ?? [];
    if (animations.length === 0) {
      super.close(key);
      return;
    }
    Promise.allSettled(animations.map(({ finished }) => finished)).then(() =>
      super.close(key),
    );
  }

  /** Closes at once, for an entry replaced by a new one. */
  remove(key: string) {
    super.close(key);
  }
}

export interface ToastProviderProps extends PropsWithChildren {
  /** Corner the toast sits in. The slide follows that side. Defaults to `bottom-left`. */
  position?: ToastPosition;
  /**
   * Pins the region to a known id. Each provider is already isolated with its
   * own queue, so this is only needed to target it from somewhere else.
   */
  containerId?: string;
}

export const ToastProvider = ({
  children,
  position = "bottom-left",
  containerId,
}: ToastProviderProps) => {
  const ownId = useId();
  const target = containerId ?? ownId;
  const { currentLocale } = useCunningham();
  const isNested = useContext(ToastContext) !== undefined;

  // Each provider owns its queue, so a toast lands where it was raised.
  const [queue] = useState(() => new AnimatedToastQueue<ToastId>());
  // The queue only holds our id. What the toast renders lives here, so an
  // update can change it without re-queuing the toast.
  const live = useRef(new Map<ToastId, ToastState>());
  const keys = useRef(new Map<ToastId, string>());
  const counter = useRef(0);
  const pending = useRef(new Map<ToastId, ReturnType<typeof setTimeout>>());
  const [, rerender] = useReducer((count: number) => count + 1, 0);

  useEffect(() => {
    // The announcer holds back the call that creates it by 100ms, so a toast
    // raised meanwhile would be read before the first one. Create it up front.
    announce("", "polite");
    const timers = pending.current;
    return () => timers.forEach(clearTimeout);
  }, []);

  // F6 only cycles through React Aria landmarks. When the region is the only
  // one, it would loop on itself: send focus back to where it came from.
  useEffect(() => {
    let origin: HTMLElement | undefined;
    const region = () => document.getElementById(target);

    const onFocusIn = (event: FocusEvent) => {
      const from = event.relatedTarget;
      const root = region();
      if (
        root?.contains(event.target as Node) &&
        from instanceof HTMLElement &&
        !root.contains(from)
      ) {
        origin = from;
      }
    };

    // On window, in the capture phase, to run before the landmark manager.
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.key !== "F6" ||
        event.altKey ||
        !origin?.isConnected ||
        !region()?.contains(document.activeElement)
      ) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      origin.focus();
    };

    document.addEventListener("focusin", onFocusIn);
    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      document.removeEventListener("focusin", onFocusIn);
      window.removeEventListener("keydown", onKeyDown, true);
    };
  }, [target]);

  const context: ToastProviderContext = useMemo(() => {
    // Every message written while the delay runs is read once, when it ends.
    const scheduleAnnounce = (id: ToastId) => {
      if (pending.current.has(id)) {
        return;
      }
      pending.current.set(
        id,
        setTimeout(() => {
          pending.current.delete(id);
          const state = live.current.get(id);
          if (state) {
            announce(
              state.message,
              isAssertive(state.type) ? "assertive" : "polite",
            );
          }
        }, ANNOUNCE_DELAY_MS),
      );
    };

    const release = (id: ToastId) => {
      clearTimeout(pending.current.get(id));
      pending.current.delete(id);
      const state = live.current.get(id);
      live.current.delete(id);
      keys.current.delete(id);
      state?.props.onDelete?.();
    };

    const enqueue = (id: ToastId) => {
      const state = live.current.get(id)!;
      const key = queue.add(id, {
        timeout: timeoutOf(state),
        // A re-queued toast closes its previous entry: only the current one
        // releases it.
        onClose: () => {
          if (keys.current.get(id) === key) {
            release(id);
          }
        },
      });
      keys.current.set(id, key);
    };

    const close = (id: ToastId) => {
      const key = keys.current.get(id);
      if (key !== undefined) {
        queue.close(key);
      }
    };

    return {
      toast: (message, type = VariantType.NEUTRAL, options = {}) => {
        const { duration, ...props } = options;
        const id = `${target}-${(counter.current += 1)}`;
        live.current.set(id, { message, type, duration, props });
        enqueue(id);
        scheduleAnnounce(id);
        return id;
      },
      updateToast: (id, options = {}) => {
        const current = live.current.get(id);
        if (!current) {
          return;
        }
        const { message, type, duration, ...props } = options;
        const next: ToastState = {
          message: message ?? current.message,
          type: type ?? current.type,
          duration: duration ?? current.duration,
          props: { ...current.props, ...props },
        };
        live.current.set(id, next);

        // React Aria can't update a toast: when its lifetime changes, e.g. a
        // timed info becomes a persistent error, we fix the timer ourselves.
        const after = timeoutOf(next);
        if (duration !== undefined || after !== timeoutOf(current)) {
          const queued = queue.visibleToasts.find(
            (entry) => entry.key === keys.current.get(id),
          );
          if (queued?.timer && after !== undefined) {
            // Still timed: restart the timer with the new duration.
            queued.timer.reset(after);
          } else if (queued?.timer || after !== undefined) {
            // Timed to persistent or the reverse: the queue only sets a timer
            // when a toast is added, so add it again and close the old entry.
            // The content stays, it is stored by `id`.
            const previous = keys.current.get(id);
            enqueue(id);
            if (previous !== undefined) {
              queue.remove(previous);
            }
          }
        }
        rerender();
        if (message !== undefined || type !== undefined) {
          scheduleAnnounce(id);
        }
      },
      dismissToast: (params) => {
        if (typeof params === "object") {
          if (params.containerId !== target) {
            return;
          }
          params = params.id;
        }
        if (params === undefined) {
          [...keys.current.keys()].forEach(close);
        } else {
          close(params);
        }
      },
    };
  }, [queue, target]);

  // Children's effects run first: checking for a parent provider, rather than
  // who mounts first, keeps a nested provider from taking `toast()` over.
  useEffect(() => {
    if (isNested || rootProvider !== undefined) {
      return;
    }
    rootProvider = context;
    return () => {
      if (rootProvider === context) {
        rootProvider = undefined;
      }
    };
  }, [isNested, context]);

  const side = slideSideFromPosition(position);

  return (
    <ToastContext.Provider value={context}>
      {/* Translates the name screen readers give the region, e.g. "2 notifications".
          No `aria-label`: F6 only works with this built-in name. */}
      <I18nProvider locale={currentLocale}>
        <ToastRegion
          queue={queue}
          // The region forwards `id` to the DOM, but its props type omits it.
          {...{ id: target }}
          className={`c__toast__region c__toast__region--${position} c__toast__region--slide-${side}`}
        >
          {({ toast }) => {
            const state = live.current.get(toast.content);
            if (!state) {
              return <></>;
            }
            const {
              onDelete: _onDelete,
              render,
              ...presentation
            } = state.props;
            const messageId = `${toast.content}-message`;
            const close = () => queue.close(toast.key);
            return (
              <AriaToast
                data-toast-key={toast.key}
                toast={toast}
                className="c__toast__item"
                // Custom content has no message element to point at.
                {...(render
                  ? { "aria-label": state.message }
                  : { "aria-labelledby": messageId })}
              >
                {render ? (
                  render({ close })
                ) : (
                  <Toast
                    {...presentation}
                    // A toast without a timer needs a way out.
                    canClose={
                      presentation.canClose ?? timeoutOf(state) === undefined
                    }
                    type={state.type}
                    messageId={messageId}
                    suppressLive
                    closeToast={close}
                  >
                    {state.message}
                  </Toast>
                )}
              </AriaToast>
            );
          }}
        </ToastRegion>
      </I18nProvider>
      {children}
    </ToastContext.Provider>
  );
};
