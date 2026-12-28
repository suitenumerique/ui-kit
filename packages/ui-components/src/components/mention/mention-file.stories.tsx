import type { Meta, StoryObj } from "@storybook/react";
import { MentionFile } from "./MentionFile";
import { FileIcon } from ":/components/preview";

const meta: Meta<typeof MentionFile> = {
  title: "Components/Mention/File",
  component: MentionFile,
  tags: ["autodocs"],
  args: {
    type: "doc",
    label: "Manifesto content",
    href: "#",
  },
};

export default meta;
type Story = StoryObj<typeof MentionFile>;

export const Doc: Story = {};

export const Grist: Story = {
  args: { type: "grist" },
};

export const Folder: Story = {
  args: { type: "folder" },
};

export const Block: Story = {
  args: { type: "block", label: "This is the start of a block..." },
};

export const NoAccess: Story = {
  render: () => <MentionFile type="block" status="no-access" />,
};

export const NotFound: Story = {
  render: () => <MentionFile type="block" status="not-found" />,
};

export const CustomIcon: Story = {
  render: () => (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "flex-start",
        gap: "20px",
      }}
    >
      <MentionFile
        icon={
          <FileIcon
            file={{ mimetype: "application/pdf", title: "report.pdf" }}
            size={18}
            type="mini"
          />
        }
        label="Annual report"
        href="#"
      />
      <MentionFile icon="🚀" label="Launch plan" href="#" />
      <MentionFile icon={null} label="Without an icon" href="#" />
    </div>
  ),
};

export const All: Story = {
  render: () => (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "flex-start",
        gap: "20px",
      }}
    >
      <MentionFile type="doc" label="Manifesto content" href="#" />
      <MentionFile type="grist" label="Manifesto content" href="#" />
      <MentionFile type="folder" label="Manifesto content" href="#" />
      <MentionFile
        type="block"
        label="This is the start of a block..."
        href="#"
      />
      <MentionFile type="block" status="no-access" />
      <MentionFile type="block" status="not-found" />
    </div>
  ),
};

export const InText: Story = {
  render: () => (
    <p style={{ maxWidth: "420px", fontSize: "16px", lineHeight: "24px" }}>
      The budget is in <MentionFile type="grist" label="Budget 2027" href="#" />
      , next to <MentionFile type="doc" status="no-access" />. Read these notes
      first:{" "}
      <MentionFile
        type="doc"
        label="Notes of the meeting about the budget of the next year"
        href="#"
      />
    </p>
  ),
};
