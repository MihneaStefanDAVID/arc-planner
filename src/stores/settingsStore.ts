import { create } from "zustand";
import { settingsRepository } from "@/db/repositories/settingsRepository";
import { DEFAULT_SETTINGS, type Settings } from "@/types/settings";

interface SettingsState {
  settings: Settings;
  loaded: boolean;
  loadAll: () => Promise<void>;
  setSetting: <K extends keyof Settings>(key: K, value: Settings[K]) => Promise<void>;
}

export const useSettingsStore = create<SettingsState>((set) => ({
  settings: DEFAULT_SETTINGS,
  loaded: false,

  loadAll: async () => {
    const settings = await settingsRepository.load();
    set({ settings, loaded: true });
  },

  setSetting: async (key, value) => {
    set((s) => ({ settings: { ...s.settings, [key]: value } }));
    await settingsRepository.set(key, value);
  },
}));
