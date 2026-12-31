import clsx from "clsx";
import { useState } from "react";
import { getUserInitials, getUserColor, AVATAR_COLORS } from "./utils";

export type AvatarProps = {
  fullName: string;
  /**
   * URL of the user's picture. The initials are shown without one, or when it
   * cannot be loaded.
   */
  src?: string;
  size?: "xsmall" | "small" | "medium" | "large";
  forceColor?: string;
  backgroundColor?: (typeof AVATAR_COLORS)[number];
};

export const UserAvatar = ({
  fullName,
  src,
  size = "medium",
  forceColor,
  backgroundColor: color,
}: AvatarProps) => {
  const [failedSrc, setFailedSrc] = useState<string>();

  if (src && src !== failedSrc) {
    return (
      <span className={clsx("c__avatar c__avatar--picture", size)}>
        <img src={src} alt={fullName} onError={() => setFailedSrc(src)} />
      </span>
    );
  }

  const initials = getUserInitials(fullName);
  const backgroundColor = color ? color : getUserColor(fullName);
  return (
    <span
      style={{ backgroundColor: forceColor ? forceColor : undefined }}
      className={clsx(`c__avatar ${size}`, {
        [backgroundColor]: !forceColor && backgroundColor,
      })}
    >
      <span className="c__avatar__initials">{initials}</span>
    </span>
  );
};
