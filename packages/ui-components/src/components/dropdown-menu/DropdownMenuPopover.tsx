import clsx from "clsx";
import {
  createContext,
  HTMLAttributes,
  KeyboardEvent,
  RefObject,
  SyntheticEvent,
  useContext,
  useId,
  useMemo,
  useRef,
} from "react";
import { useDialog } from "react-aria";
import {
  Menu,
  Popover,
  PopoverContext,
  RootMenuTriggerStateContext,
  useSlottedContext,
} from "react-aria-components";
import { useMenuTriggerState } from "react-stately";
import { mergeRefs } from ":/utils/mergeRefs";
import {
  DropdownMenuPopoverProps,
  DropdownMenuVariant,
} from "./types";
import { useScrollOverflow } from "./useScrollOverflow";
import { useSingleScroll } from "./useSingleScroll";

/** Lets submenus, rendered in their own popover, inherit the root density. */
const VariantContext = createContext<DropdownMenuVariant | undefined>(
  undefined,
);

/**
 * The surface of a DropdownMenu: a React Aria `Popover` holding a `Menu`.
 * Use it as the second child of `DropdownMenu.Root`, or of
 * `DropdownMenu.Submenu` for a submenu. Outside a trigger, give it a
 * `triggerRef`, `isOpen` and `onOpenChange`.
 */
export const DropdownMenuPopover = <T extends object>({
  variant,
  placement,
  offset,
  shouldCloseOnInteractOutside,
  triggerRef,
  isOpen,
  onOpenChange,
  ...props
}: DropdownMenuPopoverProps<T>) => {
  const popoverContext = useSlottedContext(PopoverContext);
  const popoverTrigger = popoverContext?.trigger;
  const isSubmenu = popoverTrigger === "SubmenuTrigger";
  const inheritedVariant = useContext(VariantContext);
  const resolvedVariant = variant ?? inheritedVariant ?? "default";
  // Outside a menu trigger (a menu opened at the pointer, for instance),
  // nothing would close the menu when an item is picked or Tab is pressed:
  // give it the root state a MenuTrigger provides, driven by `isOpen` and
  // `onOpenChange`.
  const triggerMenuState = useContext(RootMenuTriggerStateContext);
  const ownMenuState = useMenuTriggerState({
    isOpen: isOpen ?? false,
    onOpenChange,
  });

  const surfaceProps = {
    ...props,
    // Outside a menu trigger, nothing focuses the menu when it opens: the
    // dialog would focus itself and the keys would reach no item. Focus it as
    // MenuTrigger does for a pointer opening.
    autoFocus: props.autoFocus ?? (popoverTrigger ? undefined : true),
    variant: resolvedVariant,
  };

  return (
    <Popover
      className="c__dropdown-menu-popover"
      // The popover of a submenu is a dialog: name it like the menu. Inside a
      // trigger, it is labelled by the trigger through the popover context
      // instead. In a root menu, the surface is the dialog.
      aria-label={isSubmenu ? props["aria-label"] : undefined}
      aria-labelledby={props["aria-labelledby"]}
      placement={placement}
      offset={offset ?? (isSubmenu ? -4 : undefined)}
      shouldFlip
      containerPadding={16}
      shouldCloseOnInteractOutside={shouldCloseOnInteractOutside}
      triggerRef={triggerRef}
      isOpen={isOpen}
      onOpenChange={onOpenChange}
    >
      <RootMenuTriggerStateContext.Provider
        value={triggerMenuState ?? ownMenuState}
      >
        <VariantContext.Provider value={resolvedVariant}>
          {isSubmenu ? (
            <MenuSurface {...surfaceProps} />
          ) : (
            <DialogMenuSurface
              {...surfaceProps}
              dialogLabelledBy={
                props["aria-labelledby"] ?? popoverContext?.["aria-labelledby"]
              }
            />
          )}
        </VariantContext.Provider>
      </RootMenuTriggerStateContext.Provider>
    </Popover>
  );
};

type MenuSurfaceProps<T extends object> = Omit<
  DropdownMenuPopoverProps<T>,
  | "placement"
  | "offset"
  | "shouldCloseOnInteractOutside"
  | "triggerRef"
  | "isOpen"
  | "onOpenChange"
> & {
  /** Makes the surface a dialog, described by the messages. */
  dialogProps?: HTMLAttributes<HTMLElement>;
  dialogRef?: RefObject<HTMLDivElement | null>;
};

/**
 * The surface of a root menu, exposed as the dialog holding the menu.
 *
 * Focus goes straight to an item, and NVDA in Chrome does not read the
 * description of the menu around it: the messages describe the dialog instead.
 * React Aria makes the popover itself a dialog when it holds none, but drops
 * its `aria-describedby`, and only adds the role once the popover is mounted.
 *
 * Submenus keep the popover as their dialog: `useDialog` would take the focus
 * from their item when they open on hover.
 */
const DialogMenuSurface = <T extends object>({
  dialogLabelledBy,
  ...props
}: MenuSurfaceProps<T> & { dialogLabelledBy?: string }) => {
  const dialogRef = useRef<HTMLDivElement>(null);
  const { dialogProps } = useDialog(
    { "aria-label": props["aria-label"], "aria-labelledby": dialogLabelledBy },
    dialogRef,
  );

  return (
    <MenuSurface {...props} dialogProps={dialogProps} dialogRef={dialogRef} />
  );
};

/** Mounted only while the popover is open, so its refs are set on mount. */
const MenuSurface = <T extends object>({
  variant,
  topMessage,
  bottomMessage,
  className,
  children,
  dialogProps,
  dialogRef,
  ...menuProps
}: MenuSurfaceProps<T>) => {
  const topMessageId = useId();
  const bottomMessageId = useId();
  const listRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  useScrollOverflow(listRef, viewportRef);
  const { isSingleScroll, rootRef, onFocus } = useSingleScroll();
  const surfaceRef = useMemo(
    () => mergeRefs(rootRef, dialogRef),
    [rootRef, dialogRef],
  );
  const rootMenuState = useContext(RootMenuTriggerStateContext);

  // The popover renders in a portal, but React bubbles its events up the
  // component tree: without this, arrow keys or clicks in the menu would reach
  // the trigger's ancestors (a clickable row, a list with keyboard
  // navigation). Escape goes on so the popover can close itself. Pointer and
  // mouse up events go on too: React Aria ends the trigger press on a document
  // listener, and a press released on an item would otherwise never end, so
  // the menu would open again on the next hover of the trigger.
  const stopPropagation = (event: SyntheticEvent) => event.stopPropagation();
  const stopKeyPropagation = (event: KeyboardEvent) => {
    if (event.key !== "Escape") {
      event.stopPropagation();
    }
  };

  const describedBy =
    [
      topMessage ? topMessageId : undefined,
      bottomMessage ? bottomMessageId : undefined,
      menuProps["aria-describedby"],
    ]
      .filter(Boolean)
      .join(" ") || undefined;

  return (
    <div
      {...dialogProps}
      aria-describedby={dialogProps ? describedBy : undefined}
      ref={surfaceRef}
      className={clsx(
        "c__dropdown-menu",
        {
          "c__dropdown-menu--tiny": variant === "tiny",
          "c__dropdown-menu--single-scroll": isSingleScroll,
        },
        className,
      )}
      onFocus={onFocus}
      // Tab leaves the menu (WAI-ARIA menu button pattern): close every open
      // level, focus then returns to the trigger. React Aria keeps focus
      // trapped in the popover otherwise.
      onKeyDownCapture={(event) => {
        if (event.key === "Tab") {
          event.preventDefault();
          rootMenuState?.close();
        }
      }}
      onKeyDown={stopKeyPropagation}
      onKeyUp={stopKeyPropagation}
      onClick={stopPropagation}
      onPointerDown={stopPropagation}
      onMouseDown={stopPropagation}
    >
      {topMessage && (
        <div
          id={topMessageId}
          className="c__dropdown-menu__message c__dropdown-menu__message--top"
        >
          {topMessage}
        </div>
      )}
      <div ref={viewportRef} className="c__dropdown-menu__viewport">
        <Menu
          {...menuProps}
          ref={listRef}
          className="c__dropdown-menu__list"
          // On the dialog when there is one, so that it is not read twice.
          aria-describedby={dialogProps ? undefined : describedBy}
        >
          {children}
        </Menu>
      </div>
      {bottomMessage && (
        <div
          id={bottomMessageId}
          className="c__dropdown-menu__message c__dropdown-menu__message--bottom"
        >
          {bottomMessage}
        </div>
      )}
    </div>
  );
};
