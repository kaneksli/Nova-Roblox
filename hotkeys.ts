export interface HotkeyDef {
  id: string;
  label: string;
  defaultCombo: string;
}

// Mirrors `default_hotkey_bindings()` in src-tauri/src/main.rs — keep both
// in sync if an action is added/renamed.
export const HOTKEY_DEFS: HotkeyDef[] = [
  { id: "quick_launch", label: "Быстрый запуск Roblox", defaultCombo: "Alt+R" },
  { id: "open_dashboard", label: "Открытие Dashboard", defaultCombo: "Alt+D" },
  { id: "open_accounts", label: "Открытие Account Manager", defaultCombo: "Alt+A" },
  { id: "open_settings", label: "Открытие настроек", defaultCombo: "Alt+S" },
  { id: "toggle_visibility", label: "Скрытие и отображение Nova", defaultCombo: "Alt+H" },
  { id: "refresh_stats", label: "Обновление статистики", defaultCombo: "Alt+U" },
];

export type HotkeyBindings = Record<string, string>; // id -> combo

export function defaultBindings(): HotkeyBindings {
  return Object.fromEntries(HOTKEY_DEFS.map((h) => [h.id, h.defaultCombo]));
}
