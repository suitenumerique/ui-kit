import { Button, type ButtonProps } from "../../src/components/button";
import { XMark } from "../../src/components/icon/icons";

type TestButtonProps = Pick<
  ButtonProps,
  "size" | "iconPosition" | "variant" | "color"
> & {
  label?: string;
  withIcon?: boolean;
};

// Playwright CT drops ReactNode props: the icon is built here, in the browser.
export const TestButton = ({ label, withIcon, ...props }: TestButtonProps) => (
  <div style={{ padding: "20px" }}>
    <Button
      {...props}
      icon={withIcon ? <XMark aria-hidden /> : undefined}
      aria-label={label ? undefined : "Close"}
    >
      {label && <span data-testid="label">{label}</span>}
    </Button>
  </div>
);
