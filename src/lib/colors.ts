import type { CategoryColor } from "@/types/event";

export const CATEGORY_COLORS: CategoryColor[] = [
  "blue",
  "green",
  "orange",
  "purple",
  "red",
  "teal",
  "yellow",
  "gray",
];

export const CATEGORY_COLOR_LABEL: Record<CategoryColor, string> = {
  blue: "Blue",
  green: "Green",
  orange: "Orange",
  purple: "Purple",
  red: "Red",
  teal: "Teal",
  yellow: "Yellow",
  gray: "Gray",
};

/** CSS var name backing a category color, e.g. 'blue' -> '--cat-blue'. */
export function categoryColorVar(color: CategoryColor | null | undefined): string {
  return `--cat-${color ?? "gray"}`;
}

export function categoryColorHsl(color: CategoryColor | null | undefined, alpha?: number): string {
  const v = `var(${categoryColorVar(color)})`;
  return alpha !== undefined ? `hsl(${v} / ${alpha})` : `hsl(${v})`;
}
