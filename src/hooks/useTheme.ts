import { useEffect } from "react";
import { useSettingsStore } from "@/stores/settingsStore";

/** Applies the user's appearance preference (light/dark/system) to the document root. */
export function useTheme() {
  const appearance = useSettingsStore((s) => s.settings.appearance);

  useEffect(() => {
    const root = document.documentElement;
    if (appearance === "system") {
      root.removeAttribute("data-theme");
    } else {
      root.setAttribute("data-theme", appearance);
    }
  }, [appearance]);
}
