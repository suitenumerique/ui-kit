import { IconProps } from "./Icon";
import { IconSize } from "./types";
import { iconSizeMap } from "./utils";

export type IconSvgProps = Omit<Partial<IconProps>, "name" | "type">;

export const IconSvg = (
  props: React.SVGProps<SVGSVGElement> & IconSvgProps,
) => {
  let size: number;
  if (typeof props.size === "number") {
    size = props.size;
  } else if (props.size && iconSizeMap[props.size as IconSize]) {
    size = iconSizeMap[props.size as IconSize];
  } else {
    size = 24;
  }
  // Lets a container, such as a button, size an icon that has no size.
  const isAutoSize =
    props.size === undefined &&
    props.width === undefined &&
    props.height === undefined;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      data-auto-size={isAutoSize || undefined}
      {...props}
    >
      {props.children}
    </svg>
  );
};
