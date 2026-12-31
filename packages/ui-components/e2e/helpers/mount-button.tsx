import { Button, type ButtonProps } from "../../src/components/button";
import type { IconSvgProps } from "../../src/components/icon";
import { XMark } from "../../src/components/icon/icons";

type TestButtonProps = Pick<
  ButtonProps,
  "size" | "iconPosition" | "variant" | "color"
> & {
  label?: string;
  withIcon?: boolean;
  iconProps?: IconSvgProps;
};

// Playwright CT drops ReactNode props: the icon is built here, in the browser.
export const TestButton = ({
  label,
  withIcon,
  iconProps,
  ...props
}: TestButtonProps) => (
  <div style={{ padding: "20px" }}>
    <Button
      {...props}
      icon={withIcon ? <XMark {...iconProps} aria-hidden /> : undefined}
      aria-label={label ? undefined : "Close"}
    >
      {label && <span data-testid="label">{label}</span>}
    </Button>
  </div>
);
