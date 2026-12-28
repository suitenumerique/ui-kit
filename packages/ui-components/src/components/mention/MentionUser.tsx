import clsx from "clsx";
import { Mention, MentionDomProps, MentionIconProps } from "./Mention";
import { UserAvatar } from ":/components/users";

export type MentionUserProps = MentionDomProps &
  MentionIconProps & {
    fullName: string;
    /**
     * URL of the user's picture. The initials are shown without one.
     */
    avatarSrc?: string;
    /**
     * Whether the mentioned user is the one reading the text.
     */
    isDirect?: boolean;
  };

/**
 * Mention of a user within a text.
 */
export const MentionUser = ({
  fullName,
  avatarSrc,
  icon = <UserAvatar fullName={fullName} src={avatarSrc} size="xsmall" />,
  isDirect = false,
  className,
  ...props
}: MentionUserProps) => (
  <Mention
    {...props}
    className={clsx(
      "c__mention--user",
      { "c__mention--direct": isDirect },
      className,
    )}
    icon={icon}
    label={fullName}
  />
);
