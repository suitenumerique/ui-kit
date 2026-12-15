import { PropsWithChildren, useRef } from "react";
import { Popover } from "react-aria-components";
import { Button } from ":/cunningham";
import { IconSize } from ":/components/icon";
import { MenuItemBody } from ":/components/menu/MenuItemBody";
import { Plus, Trash } from ":/icons";
import type { SavedSignature } from "../../types";

interface SignatureMenuProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  signatures: SavedSignature[];
  onSelect: (signature: SavedSignature) => void;
  /** Without it, the signatures have no trash button. */
  onHide?: (id: string) => void;
  onNew: () => void;
}

/**
 * Menu of the Signature tool, opened under its button (`children`): the
 * saved signatures, which scroll, above "New signature".
 *
 * It borrows the look of DropdownMenu (c__dropdown-menu classes), but not
 * the component: its rows always show a text, and cannot hold two buttons.
 */
export function SignatureMenu({
  isOpen,
  onOpenChange,
  signatures,
  onSelect,
  onHide,
  onNew,
  children,
}: PropsWithChildren<SignatureMenuProps>) {
  const triggerRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLElement>(null);

  const closeThen = (action: () => void) => () => {
    onOpenChange(false);
    action();
  };

  /* The clicked button goes with its row: without focus, Escape stops working. */
  const hide = (id: string) => {
    popoverRef.current?.focus();
    onHide?.(id);
  };

  return (
    <>
      <div ref={triggerRef}>{children}</div>

      <Popover
        ref={popoverRef}
        triggerRef={triggerRef}
        isOpen={isOpen}
        onOpenChange={onOpenChange}
        placement="bottom start"
        aria-label="Signatures"
      >
        <div className="c__dropdown-menu c__dropdown-menu--root pdf-editor-signature-menu">
          {signatures.length > 0 && (
            <ul className="c__dropdown-menu__list pdf-editor-signature-menu__list">
              {signatures.map((signature) => (
                <li
                  key={signature.id}
                  className="pdf-editor-signature-menu__row"
                >
                  <button
                    type="button"
                    className="pdf-editor-signature-menu__signature"
                    aria-label={signature.label}
                    onClick={closeThen(() => onSelect(signature))}
                  >
                    {/* A mask, not an <img>: the ink takes the theme's colour. */}
                    <span
                      className="pdf-editor-signature-menu__ink"
                      style={{ maskImage: `url("${signature.src}")` }}
                    />
                  </button>
                  {onHide && (
                    <Button
                      className="pdf-editor-signature-menu__hide"
                      variant="tertiary"
                      color="neutral"
                      size="small"
                      icon={<Trash size={IconSize.SMALL} />}
                      aria-label={`Remove ${signature.label} from the list`}
                      onClick={() => hide(signature.id)}
                    />
                  )}
                </li>
              ))}
            </ul>
          )}
          <button
            type="button"
            className="c__dropdown-menu-item"
            onClick={closeThen(onNew)}
          >
            <MenuItemBody
              icon={<Plus size={IconSize.SMALL} />}
              label="New signature"
            />
          </button>
        </div>
      </Popover>
    </>
  );
}
