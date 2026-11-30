export interface Account {
  id: string;
  label: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  color: string;
  notes: string;
  is_favorite: boolean;
  created_at: string;
  last_used_at: string | null;
  last_place_id: number | null;
}

export interface RobloxProcessInfo {
  pid: number;
  name: string;
  started_at: string;
  cpu_usage: number;
  memory_bytes: number;
  account_label: string | null;
}

export interface SystemStats {
  cpu_usage: number;
  memory_used_bytes: number;
  memory_total_bytes: number;
  roblox_process_count: number;
}

export interface CompatibilityReport {
  official_player_found: boolean;
  player_path: string | null;
  modified_files_detected: boolean;
  known_injectors_detected: boolean;
  safe_to_launch: boolean;
  warnings: string[];
}

export interface GameProfile {
  id: string;
  name: string;
  width: number;
  height: number;
  window_mode: "windowed" | "maximized";
  notes: string;
  is_default: boolean;
  created_at: string;
}

export interface UpdateCheckResult {
  current_version: string;
  update_available: boolean;
  latest_version: string | null;
  changelog: string | null;
  download_url: string | null;
  signature_verified: boolean | null;
  notes: string[];
}

export interface LogEntry {
  id: string;
  timestamp: string;
  level: "info" | "warning" | "error";
  message: string;
}
