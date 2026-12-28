import { DefaultTokens } from "@gouvfr-lasuite/ui-tokens";

export const tokens = (defaults: DefaultTokens) => {
  return {
    "border-radius": "4px",
    "border-radius--active": "2px",
    "border-radius--focus": "4px",
    "large-text-height": "40px",
    "large-height": "40px",
    "medium-height": "28px",
    "small-height": "24px",
    "large-font-size": defaults.globals.font.sizes.md,
    "large-icon-font-size": "1.5rem",
    "medium-font-size": defaults.globals.font.sizes.sm,
    "medium-icon-font-size": "1.25rem",
    "small-font-size": defaults.globals.font.sizes.xs,
    "small-icon-font-size": defaults.globals.font.sizes.md,
    "font-weight": defaults.globals.font.weights.medium,
    "font-family": defaults.globals.font.families.base,
  };
};
