import type { Meta, StoryObj } from "@storybook/react";
import picture from "../users/avatar/avatar-example.svg";
import { MentionUser } from "./MentionUser";
import { Sparkle2 } from ":/icons";

const meta: Meta<typeof MentionUser> = {
  title: "Components/Mention/User",
  component: MentionUser,
  tags: ["autodocs"],
  args: {
    fullName: "Amandine Salambo",
    avatarSrc: picture,
    onClick: () => {},
  },
};

export default meta;
type Story = StoryObj<typeof MentionUser>;

export const Default: Story = {};

export const Direct: Story = {
  args: { isDirect: true },
};

export const OnBrand: Story = {
  args: { isOnBrand: true },
  decorators: [
    (Story) => (
      <div
        style={{
          padding: "8px",
          borderRadius: "4px",
          background:
            "var(--c--contextuals--background--semantic--brand--primary)",
        }}
      >
        <Story />
      </div>
    ),
  ],
};

export const Initials: Story = {
  args: { avatarSrc: undefined },
};

export const PlainText: Story = {
  args: { onClick: undefined },
};

export const CustomIcon: Story = {
  args: { fullName: "Assistant", icon: <Sparkle2 /> },
};

export const WithoutAvatar: Story = {
  args: { icon: null },
};

export const InText: Story = {
  render: () => (
    <p style={{ maxWidth: "420px", fontSize: "16px", lineHeight: "24px" }}>
      <MentionUser
        fullName="Amandine Salambo"
        avatarSrc={picture}
        isDirect
        onClick={() => {}}
      />{" "}
      can you review this with{" "}
      <MentionUser fullName="Jules Verne" onClick={() => {}} /> before Friday?
    </p>
  ),
};
