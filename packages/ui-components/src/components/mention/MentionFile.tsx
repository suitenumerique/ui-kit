import clsx from "clsx";
import { ComponentType } from "react";
import { Mention, MentionDomProps, MentionIconProps } from "./Mention";
import { IconSvgProps } from ":/components/icon";
import { useCunningham } from ":/components/provider";
import { Doc, Folder, Grist, Hashtag } from ":/icons";

export type MentionFileType = "doc" | "grist" | "folder" | "block";

type MentionFileTypeProps = {
  /**
   * What is mentioned, which sets the icon and its color. `block` is a part of
   * a document. It is optional with an `icon`.
   */
  type: MentionFileType;
};

type MentionFileIconProps =
  | (MentionFileTypeProps & MentionIconProps)
  | (Partial<MentionFileTypeProps> & Required<MentionIconProps>);

type AvailableMentionFileProps = MentionDomProps & {
  /**
   * Title of the file, or first words of the block.
   */
  label: string;
  status?: "available";
};

// The props that could disclose what the current user cannot read.
type DisclosingProps = "href" | "onClick" | "title" | "aria-label" | "download";

type UnavailableMentionFileProps = Omit<MentionDomProps, DisclosingProps> & {
  /**
   * Replaces the label when the current user cannot read what is mentioned, or
   * when it no longer exists. The mention is then plain text.
   */
  status: "no-access" | "not-found";
  label?: never;
} & Partial<Record<DisclosingProps, never>>;

export type MentionFileProps = MentionFileIconProps &
  (AvailableMentionFileProps | UnavailableMentionFileProps);

const ICONS: Record<MentionFileType, ComponentType<IconSvgProps>> = {
  doc: Doc,
  grist: Grist,
  folder: Folder,
  block: Hashtag,
};

/**
 * Mention of a file, or of a block of a document, within a text.
 */
export const MentionFile = ({
  type,
  icon,
  status = "available",
  label,
  href,
  onClick,
  title,
  "aria-label": ariaLabel,
  download,
  className,
  ...props
}: MentionFileProps) => {
  const { t } = useCunningham();
  const TypeIcon = type && ICONS[type];
  const isAvailable = status === "available";
  const labels = {
    available: label,
    "no-access": t("components.mention.noAccess"),
    "not-found": t("components.mention.notFound"),
  };

  return (
    <Mention
      {...props}
      {...(isAvailable && {
        href,
        onClick,
        title,
        "aria-label": ariaLabel,
        download,
      })}
      className={clsx(
        "c__mention--file",
        isAvailable ? type && `c__mention--${type}` : "c__mention--unavailable",
        className,
      )}
      icon={icon === undefined && TypeIcon ? <TypeIcon size={18} /> : icon}
      label={labels[status]}
    />
  );
};
