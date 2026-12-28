import clsx from "clsx";
import {
  AnchorHTMLAttributes,
  ButtonHTMLAttributes,
  createElement,
  ReactNode,
  RefAttributes,
} from "react";

export type MentionElement = HTMLAnchorElement &
  HTMLButtonElement &
  HTMLSpanElement;

export type MentionDomProps = Omit<
  AnchorHTMLAttributes<HTMLAnchorElement> &
    ButtonHTMLAttributes<HTMLButtonElement>,
  "type" | "children"
> &
  RefAttributes<MentionElement>;

export type MentionIconProps = {
  /**
   * Replaces the default icon or avatar, and `null` removes it. It is hidden
   * from assistive technologies: the label has to be enough.
   */
  icon?: ReactNode;
};

type MentionProps = MentionDomProps &
  MentionIconProps & {
    label: ReactNode;
  };

/**
 * Icon and label shared by the mentions. It is a link with `href`, a button
 * with `onClick` alone, and plain text otherwise.
 */
export const Mention = ({ icon, label, className, ...props }: MentionProps) => {
  const isButton = !props.href && !!props.onClick;
  const tagName = props.href ? "a" : isButton ? "button" : "span";

  return createElement(
    tagName,
    {
      ...props,
      ...(isButton && { type: "button" }),
      className: clsx("c__mention", className),
    },
    <>
      {icon && (
        <span className="c__mention__icon" aria-hidden="true">
          {icon}
        </span>
      )}
      <span className="c__mention__label">{label}</span>
    </>,
  );
};
