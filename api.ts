import { invoke } from "@tauri-apps/api/core";
import type {
  Account,
  RobloxProcessInfo,
  SystemStats,
  CompatibilityReport,
  LogEntry,
  GameProfile,
  UpdateCheckResult,
} from "./types";

// Every function here maps 1:1 to a #[tauri::command] in src-tauri/src.
// Keeping this file thin means the UI never has to know invoke() exists.

export const api = {
  // accounts/
  listAccounts: () => invoke<Account[]>("list_accounts"),
  addAccount: (payload: {
    label: string;
    username: string;
    cookie: string;
    color: string;
    notes: string;
  }) => invoke<Account>("add_account", { payload }),
  removeAccount: (id: string) => invoke<void>("remove_account", { id }),
  toggleFavorite: (id: string) => invoke<Account>("toggle_favorite", { id }),
  exportAccounts: (path: string) => invoke<void>("export_accounts", { path }),
  importAccounts: (path: string) => invoke<Account[]>("import_accounts", { path }),

  // launcher/
  // placeId is only required the first time for a given account — Nova
  // remembers the last place it launched that account into (account.last_place_id)
  // and reuses it automatically on later quick launches.
  launchAccount: (id: string, placeId?: number) =>
    invoke<void>("launch_account", { id, placeId: placeId ?? null }),
  // Closes any running Roblox session and starts the target account in its
  // own last-used place — a clean switch, not a second simultaneous window.
  quickSwitchAccount: (id: string) => invoke<void>("quick_switch_account", { id }),
  checkCompatibility: () => invoke<CompatibilityReport>("check_compatibility"),

  // instances/
  listRobloxProcesses: () => invoke<RobloxProcessInfo[]>("list_roblox_processes"),
  terminateProcess: (pid: number) => invoke<void>("terminate_process", { pid }),
  terminateAllProcesses: () => invoke<void>("terminate_all_processes"),

  // monitoring/
  getSystemStats: () => invoke<SystemStats>("get_system_stats"),

  // settings/ (Game Settings profiles)
  listGameProfiles: () => invoke<GameProfile[]>("list_game_profiles"),
  addGameProfile: (payload: {
    name: string;
    width: number;
    height: number;
    window_mode: string;
    notes: string;
  }) => invoke<GameProfile>("add_game_profile", { payload }),
  removeGameProfile: (id: string) => invoke<void>("remove_game_profile", { id }),
  setDefaultGameProfile: (id: string) => invoke<void>("set_default_game_profile", { id }),
  applyGameProfile: (id: string) => invoke<void>("apply_game_profile", { id }),
  exportGameProfiles: (path: string) => invoke<void>("export_game_profiles", { path }),
  importGameProfiles: (path: string) => invoke<GameProfile[]>("import_game_profiles", { path }),

  // generic persisted settings — frontend owns the JSON shape per key.
  // Used by Customization ("ui_settings") and Hotkeys ("hotkeys").
  getAppSetting: (key: string) => invoke<string | null>("get_app_setting", { key }),
  setAppSetting: (key: string, value: string) =>
    invoke<void>("set_app_setting", { key, value }),

  // hotkeys — registers the active global shortcuts with the OS
  registerHotkeys: (hotkeys: { id: string; combo: string }[]) =>
    invoke<void>("register_hotkeys", { hotkeys }),

  // update system (section 13)
  checkForUpdate: () => invoke<UpdateCheckResult>("check_for_update"),

  // logs
  listLogs: () => invoke<LogEntry[]>("list_logs"),
  clearLogs: () => invoke<void>("clear_logs"),
};
