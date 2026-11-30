import { create } from "zustand";
import { api } from "@/utils/api";
import { THEMES, applyTheme, hexToRgbTriplet } from "@/utils/themes";

export interface UiSettings {
  themeId: string;
  customAccentHex: string | null; // overrides the theme's accent if set
  cardOpacity: number; // 0.5–1
  hiddenSections: string[]; // nav paths the user chose to hide
}

const DEFAULT_SETTINGS: UiSettings = {
  themeId: "dark",
  customAccentHex: null,
  cardOpacity: 0.8,
  hiddenSections: [],
};

interface UiSettingsState {
  settings: UiSettings;
  loaded: boolean;
  load: () => Promise<void>;
  update: (patch: Partial<UiSettings>) => Promise<void>;
}

function applyAll(settings: UiSettings) {
  const theme = THEMES.find((t) => t.id === settings.themeId) ?? THEMES[0];
  const vars = { ...theme.vars };
  if (settings.customAccentHex) {
    vars["--nova-accent"] = hexToRgbTriplet(settings.customAccentHex);
  }
  applyTheme(vars);
  document.documentElement.style.setProperty(
    "--nova-card-opacity",
    String(settings.cardOpacity)
  );
}

export const useUiSettings = create<UiSettingsState>((set, get) => ({
  settings: DEFAULT_SETTINGS,
  loaded: false,

  load: async () => {
    try {
      const raw = await api.getAppSetting("ui_settings");
      const settings = raw ? { ...DEFAULT_SETTINGS, ...JSON.parse(raw) } : DEFAULT_SETTINGS;
      applyAll(settings);
      set({ settings, loaded: true });
    } catch {
      applyAll(DEFAULT_SETTINGS);
      set({ settings: DEFAULT_SETTINGS, loaded: true });
    }
  },

  update: async (patch) => {
    const next = { ...get().settings, ...patch };
    applyAll(next);
    set({ settings: next });
    // Auto-save per spec section 8 ("все настройки должны сохраняться
    // автоматически") — no explicit Save button needed.
    await api.setAppSetting("ui_settings", JSON.stringify(next)).catch(() => {
      // Best-effort: a failed write shouldn't crash the UI; the setting
      // still applies for this session, just won't survive a restart.
    });
  },
}));
