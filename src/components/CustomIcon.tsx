import type { CSSProperties } from "react";
import type { CustomIconName } from "../lib/shoppingCategories";

const ICON_FILES: Record<CustomIconName, string> = {
  agenda: "example-agenda-icon.svg",
  bread: "bread.svg",
  "citrus-fruit": "citrus-fruit.svg",
  fish: "fish.svg",
  fruit: "fruit.svg",
  herbs: "herbs.svg",
  steak: "steak.svg",
  zuivel: "zuivel.svg",
};

export default function CustomIcon({
  name,
  size = 28,
  label,
  className = "",
}: {
  name: CustomIconName;
  size?: number;
  label?: string;
  className?: string;
}) {
  const style: CSSProperties = { width: size, height: size };
  return (
    <img
      className={`custom-icon ${className}`.trim()}
      src={`${import.meta.env.BASE_URL}assets/icons/custom/${ICON_FILES[name]}`}
      width={size}
      height={size}
      style={style}
      alt={label ?? ""}
      aria-hidden={label ? undefined : true}
      loading="lazy"
      decoding="async"
      draggable={false}
    />
  );
}
