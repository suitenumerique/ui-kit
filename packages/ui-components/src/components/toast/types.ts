import { ReactNode } from "react";
import {
  NotificationAction,
  NotificationProps,
} from ":/components/notification/types";
import { VariantType } from ":/utils/VariantUtils";

export type ToastId = string;

export type ToastPosition =
  | "top-left"
  | "top-right"
  | "top-center"
  | "bottom-left"
  | "bottom-right"
  | "bottom-center";

/**
 * `NotificationProps` carries everything the toast shares with the alert: the
 * variant, the icon and the action row. What follows is specific to the toast.
 */
export interface ToastProps extends NotificationProps {
  type: VariantType;
  duration?: number;
  onDelete?: () => void;
  disableAnimate?: boolean;
  progress?: number;
}

/**
 * Replaces the whole toast content, e.g. a list of uploading files. The
 * message still names the toast and is what screen readers announce.
 */
export type ToastRender = (props: { close: () => void }) => ReactNode;

/** What `toast` takes on top of the message and the variant. */
export type ToastOptions = Partial<Omit<ToastProps, "type">> & {
  render?: ToastRender;
};

/**
 * What `updateToast` can change on a live toast. The toast keeps its wrapper
 * and its variant styling across an update, and the message is replaced
 * through `message`.
 */
export type ToastUpdateOptions = Partial<
  Omit<ToastProps, "children" | "onDelete">
> & {
  /** Replaces the message the toast was raised with. */
  message?: string;
  /** Replaces the custom content. Not announced, unlike `message`. */
  render?: ToastRender;
};

/** Dismisses one toast, or all of them without `id`, in the given provider. */
export type ToastDismissParams = {
  id?: ToastId;
  containerId: ToastId;
};

export type ToastAction = NotificationAction;
