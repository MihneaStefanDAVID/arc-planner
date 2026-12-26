import { execute, select } from "../client";
import { DEFAULT_SETTINGS, type Settings } from "@/types/settings";

interface SettingsRow {
  key: string;
  value: string;
}

export const settingsRepository = {
  async load(): Promise<Settings> {
    const rows = await select<SettingsRow>(`SELECT * FROM settings`);
    const map = new Map(rows.map((r) => [r.key, r.value]));
    const result: Record<string, unknown> = { ...DEFAULT_SETTINGS };
    for (const key of Object.keys(DEFAULT_SETTINGS)) {
      if (map.has(key)) {
        try {
          result[key] = JSON.parse(map.get(key)!);
        } catch {
          // ignore malformed value, keep default
        }
      }
    }
    return result as unknown as Settings;
  },

  async set<K extends keyof Settings>(key: K, value: Settings[K]): Promise<void> {
    await execute(`INSERT INTO settings (key, value) VALUES ($1,$2) ON CONFLICT(key) DO UPDATE SET value = $2`, [
      key,
      JSON.stringify(value),
    ]);
  },
};
