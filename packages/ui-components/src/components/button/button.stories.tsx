import type { Meta, StoryObj } from "@storybook/react";

import { Button, ButtonProps } from ":/cunningham";
import { Plus } from ":/components/icon/icons/Plus";
import { ProConnectButton } from "./ProConnectButton";

// More on how to set up stories at: https://storybook.js.org/docs/writing-stories#default-export
const meta = {
  title: "Components/Button",
  component: Button,
  parameters: {
    // Optional parameter to center the component in the Canvas. More info: https://storybook.js.org/docs/configure/story-layout
    layout: "centered",
  },
  // No autodocs tag: the Docs page for "Components/Button" comes from
  // index.mdx, and a tag here would clash with it during story indexing.
} satisfies Meta<typeof Button>;

export default meta;
type Story = StoryObj<typeof meta>;
const colors: ButtonProps["color"][] = [
  "brand",
  "neutral",
  "info",
  "warning",
  "error",
  "success",
];
const variants: ButtonProps["variant"][] = [
  "primary",
  "secondary",
  "tertiary",
  "bordered",
];
const sizes = ["large", "medium", "small"] as const;
// More on writing stories with args: https://storybook.js.org/docs/writing-stories/args

export const All: Story = {
  render: () => {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
        {colors.map((color) => (
          <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
            {variants.map((variant) => (
              <Button variant={variant} color={color} size="large">
                {variant} {color}
              </Button>
            ))}
          </div>
        ))}
      </div>
    );
  },
};

export const Disabled: Story = {
  render: () => {
    return (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: "1rem",
          alignItems: "center",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
          {variants.map((variant) => (
            <Button color="brand" variant={variant} size="large" disabled>
              {variant}
            </Button>
          ))}
        </div>
      </div>
    );
  },
};

export const ProConnect: Story = {
  render: () => {
    return <ProConnectButton />;
  },
};

export const ProConnectDisabled: Story = {
  render: () => {
    return <ProConnectButton disabled />;
  },
};

export const AllWithIcons: Story = {
  render: () => {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
        {colors.map((color) => (
          <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
            {variants.map((variant) => (
              <Button
                icon={<span className="material-icons">add</span>}
                variant={variant}
                color={color}
                size="large"
              >
                {variant} {color}
              </Button>
            ))}
          </div>
        ))}
      </div>
    );
  },
};

export const AllWithIconsSizes: Story = {
  render: () => {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
        {sizes.map((size) => (
          <div
            key={size}
            style={{ display: "flex", alignItems: "center", gap: "1rem" }}
          >
            {variants.map((variant) => (
              <Button
                key={variant}
                icon={<Plus />}
                variant={variant}
                size={size}
              >
                {variant} {size}
              </Button>
            ))}
            <Button
              icon={<Plus />}
              iconPosition="right"
              variant="bordered"
              size={size}
            >
              right icon
            </Button>
            <Button
              icon={<Plus />}
              variant="bordered"
              size={size}
              aria-label="Add"
            />
            <Button variant="bordered" size={size}>
              no icon
            </Button>
          </div>
        ))}
      </div>
    );
  },
};
