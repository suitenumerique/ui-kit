import { ReactElement, ReactNode } from "react";
import type {
  ButtonProps as AriaButtonProps,
  MenuItemProps,
  MenuProps,
  MenuSectionProps,
  MenuTriggerProps,
  PopoverProps,
  SeparatorProps,
  SubmenuTriggerProps,
} from "react-aria-components";
import { MenuItemAction, MenuItemSeparator } from "../menu/types";

export type DropdownMenuVariant = "default" | "tiny";

export type DropdownMenuSelectionMode = "single" | "multiple";

/**
 * A menu entry. It extends the `MenuItemAction` shared with ContextMenu, so the
 * same actions can feed both menus.
 */
export type DropdownMenuOption = Omit<MenuItemAction, "children"> & {
  /**
   * Passed to `onSelectValue` when the item is picked. In a menu with
   * `selectedValues`, it also makes the item selectable, checked when listed
   * there: do not give one to the plain actions of such a menu.
   */
  value?: string;
  /** @deprecated Use a `{ type: "separator" }` entry instead. */
  showSeparator?: boolean;
  /** Renders the item as a link (`<a>`), opened by the browser. */
  href?: string;
  target?: string;
  rel?: string;
  /** Keyboard shortcut displayed at the end of the row. */
  shortcut?: string;
  /** Entries of a submenu opened from this item. */
  children?: DropdownMenuItem[];
};

export type DropdownMenuItem = DropdownMenuOption | MenuItemSeparator;

export type DropdownMenuPopoverOwnProps = {
  /** Item density. Submenus inherit it when it is not set. */
  variant?: DropdownMenuVariant;
  /**
   * Non interactive content displayed above the items. It is exposed as the
   * description of the dialog holding the menu, so screen readers announce it
   * on opening. In a submenu, it describes the menu itself.
   */
  topMessage?: ReactNode;
  /** Same as `topMessage`, displayed below the items. */
  bottomMessage?: ReactNode;
  placement?: PopoverProps["placement"];
  offset?: number;
  shouldCloseOnInteractOutside?: (element: Element) => boolean;
  /** Class added to the menu surface. */
  className?: string;
  /**
   * Anchor and open state, for a popover used outside `DropdownMenu.Root`
   * (e.g. a context menu opened at the pointer). Inside a trigger, they come
   * from it.
   */
  triggerRef?: PopoverProps["triggerRef"];
  isOpen?: boolean;
  onOpenChange?: (isOpen: boolean) => void;
  /** Test id of the menu element. */
  "data-testid"?: string;
};

export type DropdownMenuPopoverProps<T extends object = object> = Omit<
  MenuProps<T>,
  "className" | "style"
> &
  DropdownMenuPopoverOwnProps;

export type DropdownMenuRootProps = Omit<MenuTriggerProps, "children"> & {
  /**
   * The trigger element, then the `DropdownMenu.Popover`. The trigger can be
   * a `DropdownMenu.Trigger`, or any single element that forwards its `ref`
   * and props to a focusable DOM element with an interactive role
   * (`<button>`, `Button`, or an element with `role="button"` and
   * `tabIndex={0}`).
   */
  children: ReactNode;
};

/**
 * Props of `DropdownMenu.Trigger`, the props of a React Aria `Button`:
 * `className` and `style` also accept a function of the button state.
 */
export type DropdownMenuTriggerProps = AriaButtonProps;

export type DropdownMenuProps = Omit<DropdownMenuRootProps, "children"> &
  // The trigger anchors the menu and holds its open state.
  Omit<DropdownMenuPopoverOwnProps, "triggerRef" | "isOpen" | "onOpenChange"> & {
    /**
     * The trigger element. See `DropdownMenu.Root` for its contract. The type
     * only rules out text, several elements and conditional values; React Aria
     * warns in development when the element does not forward its ref or is not
     * focusable.
     */
    children: ReactElement;
    options: DropdownMenuItem[];
    /**
     * Values of the checked items. It makes the items with a `value`
     * selectable: pass an empty array when none is checked yet.
     */
    selectedValues?: string[];
    /** Called with the `value` of the picked item. */
    onSelectValue?: (value: string) => void;
    /**
     * How the selectable items are exposed to assistive technologies:
     * radio items (`single`) or checkbox items (`multiple`).
     * @default "single"
     */
    selectionMode?: DropdownMenuSelectionMode;
  };

export type DropdownMenuItemProps = Omit<
  MenuItemProps,
  "children" | "className" | "style"
> & {
  /** The label. Use `textValue` for typeahead when it is not plain text. */
  children: ReactNode;
  icon?: ReactNode;
  /** Secondary text, announced as the item description. */
  description?: ReactNode;
  shortcut?: string;
  variant?: "default" | "danger";
  /** Appends a "(new window)" hint to the accessible name. */
  opensInNewWindow?: boolean;
  className?: string;
};

export type DropdownMenuSectionProps<T extends object = object> = Omit<
  MenuSectionProps<T>,
  "className" | "style"
> & {
  /** Visible heading, also used as the accessible name of the group. */
  title?: ReactNode;
  className?: string;
};

export type DropdownMenuSeparatorProps = SeparatorProps;

export type DropdownMenuSubmenuProps = SubmenuTriggerProps;
