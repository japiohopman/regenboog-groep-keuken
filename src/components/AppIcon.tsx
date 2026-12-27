import type { CSSProperties } from "react";
import type { CustomIconName } from "../lib/shoppingCategories";

export type AppIconName =
  | CustomIconName
  | "overview"
  | "planner"
  | "shopping-list"
  | "mise-en-place"
  | "tools";

const ICON_FILES: Record<AppIconName, string> = {
  overview: "overview.svg",
  planner: "planner.svg",
  "shopping-list": "shopping-list.svg",
  "mise-en-place": "mise-en-place.svg",
  tools: "tools.svg",
  agenda: "example-agenda-icon.svg",
  bread: "bread.svg",
  "citrus-fruit": "citrus-fruit.svg",
  fish: "fish.svg",
  fruit: "fruit.svg",
  herbs: "herbs.svg",
  steak: "steak.svg",
  zuivel: "zuivel.svg",
};

export default function AppIcon({
  name,
  size = 28,
  label,
  className = "",
}: {
  name: AppIconName;
  size?: number;
  label?: string;
  className?: string;
}) {
  const style: CSSProperties = { width: size, height: size };
  return (
    <img
      className={`app-icon ${className}`.trim()}
      src={`${import.meta.env.BASE_URL}assets/icons/custom/${ICON_FILES[name]}`}
      width={size}
      height={size}
      style={style}
      alt={label ?? ""}
      aria-hidden={label ? undefined : true}
      decoding="async"
      draggable={false}
    />
  );
}
