// Prevents an extra console window on Windows release builds.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod accounts;
mod instances;
mod launcher;
mod monitoring;
mod plugins;
mod security;
mod settings;
mod storage;
mod updater;

use serde::Deserialize;
use storage::Pool;
use tauri::{Emitter, Manager};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, Shortcut, ShortcutState};

struct AppState {
    pool: Pool,
}

#[tauri::command]
fn list_accounts(state: tauri::State<AppState>) -> Result<Vec<accounts::Account>, String> {
    accounts::list(&state.pool).map_err(|e| e.to_string())
}

#[tauri::command]
fn add_account(
    state: tauri::State<AppState>,
    payload: accounts::NewAccountPayload,
) -> Result<accounts::Account, String> {
    let account = accounts::add(&state.pool, payload).map_err(|e| e.to_string())?;
    let _ = storage::record_log(
        &state.pool,
        "info",
        &format!("Добавлен аккаунт «{}»", account.label),
    );
    Ok(account)
}

#[tauri::command]
fn remove_account(state: tauri::State<AppState>, id: String) -> Result<(), String> {
    accounts::remove(&state.pool, &id).map_err(|e| e.to_string())?;
    let _ = storage::record_log(&state.pool, "info", "Аккаунт удалён");
    Ok(())
}

#[tauri::command]
fn toggle_favorite(
    state: tauri::State<AppState>,
    id: String,
) -> Result<accounts::Account, String> {
    accounts::toggle_favorite(&state.pool, &id).map_err(|e| e.to_string())
}

#[tauri::command]
fn export_accounts(state: tauri::State<AppState>, path: String) -> Result<(), String> {
    accounts::export_to_file(&state.pool, &path).map_err(|e| e.to_string())
}

#[tauri::command]
fn import_accounts(
    state: tauri::State<AppState>,
    path: String,
) -> Result<Vec<accounts::Account>, String> {
    accounts::import_from_file(&state.pool, &path).map_err(|e| e.to_string())
}

#[tauri::command]
fn launch_account(
    state: tauri::State<AppState>,
    id: String,
    place_id: Option<u64>,
) -> Result<(), String> {
    match launcher::launch_account(&state.pool, &id, place_id) {
        Ok(()) => {
            let _ = storage::record_log(&state.pool, "info", "Roblox успешно запущен");
            Ok(())
        }
        Err(e) => {
            let _ = storage::record_log(&state.pool, "error", &e.to_string());
            Err(e.to_string())
        }
    }
}

#[tauri::command]
fn quick_switch_account(state: tauri::State<AppState>, id: String) -> Result<(), String> {
    match launcher::quick_switch_account(&state.pool, &id) {
        Ok(()) => {
            let _ = storage::record_log(&state.pool, "info", "Выполнено переключение аккаунта");
            Ok(())
        }
        Err(e) => {
            let _ = storage::record_log(&state.pool, "error", &e.to_string());
            Err(e.to_string())
        }
    }
}

#[tauri::command]
fn check_compatibility() -> security::CompatibilityReport {
    security::run_compatibility_check()
}

#[tauri::command]
fn list_roblox_processes() -> Vec<instances::RobloxProcessInfo> {
    instances::list_roblox_processes()
}

#[tauri::command]
fn terminate_process(state: tauri::State<AppState>, pid: u32) -> Result<(), String> {
    instances::terminate_process(pid)?;
    let _ = storage::record_log(&state.pool, "info", &format!("Процесс {pid} завершён"));
    Ok(())
}

#[tauri::command]
fn terminate_all_processes(state: tauri::State<AppState>) -> Result<(), String> {
    instances::terminate_all()?;
    let _ = storage::record_log(&state.pool, "info", "Все процессы Roblox завершены");
    Ok(())
}

#[tauri::command]
fn get_system_stats() -> monitoring::SystemStats {
    monitoring::get_system_stats()
}

#[tauri::command]
fn list_game_profiles(state: tauri::State<AppState>) -> Result<Vec<settings::GameProfile>, String> {
    settings::list(&state.pool).map_err(|e| e.to_string())
}

#[tauri::command]
fn add_game_profile(
    state: tauri::State<AppState>,
    payload: settings::NewProfilePayload,
) -> Result<settings::GameProfile, String> {
    settings::add(&state.pool, payload).map_err(|e| e.to_string())
}

#[tauri::command]
fn remove_game_profile(state: tauri::State<AppState>, id: String) -> Result<(), String> {
    settings::remove(&state.pool, &id).map_err(|e| e.to_string())
}

#[tauri::command]
fn set_default_game_profile(state: tauri::State<AppState>, id: String) -> Result<(), String> {
    settings::set_default(&state.pool, &id).map_err(|e| e.to_string())
}

#[tauri::command]
fn apply_game_profile(state: tauri::State<AppState>, id: String) -> Result<(), String> {
    let profiles = settings::list(&state.pool).map_err(|e| e.to_string())?;
    let profile = profiles
        .into_iter()
        .find(|p| p.id == id)
        .ok_or("профиль не найден")?;
    settings::apply_window_profile(&profile).map_err(|e| e.to_string())
}

#[tauri::command]
fn export_game_profiles(state: tauri::State<AppState>, path: String) -> Result<(), String> {
    settings::export_to_file(&state.pool, &path).map_err(|e| e.to_string())
}

#[tauri::command]
fn import_game_profiles(
    state: tauri::State<AppState>,
    path: String,
) -> Result<Vec<settings::GameProfile>, String> {
    settings::import_from_file(&state.pool, &path).map_err(|e| e.to_string())
}

/// Generic persisted key-value settings, backing Customization (key
/// "ui_settings") and Hotkeys (key "hotkeys") alike. The frontend owns the
/// JSON shape for each key; the backend just stores and returns strings.
#[tauri::command]
fn get_app_setting(state: tauri::State<AppState>, key: String) -> Result<Option<String>, String> {
    storage::get_setting(&state.pool, &key).map_err(|e| e.to_string())
}

#[tauri::command]
fn set_app_setting(state: tauri::State<AppState>, key: String, value: String) -> Result<(), String> {
    storage::set_setting(&state.pool, &key, &value).map_err(|e| e.to_string())
}

#[tauri::command]
fn check_for_update(state: tauri::State<AppState>) -> updater::UpdateCheckResult {
    let url = storage::get_setting(&state.pool, "update_manifest_url")
        .ok()
        .flatten()
        .unwrap_or_default();
    updater::check_for_update(&url)
}

#[tauri::command]
fn list_logs(state: tauri::State<AppState>) -> Result<Vec<storage::LogEntry>, String> {
    storage::list_logs(&state.pool).map_err(|e| e.to_string())
}

#[tauri::command]
fn clear_logs(state: tauri::State<AppState>) -> Result<(), String> {
    storage::clear_logs(&state.pool).map_err(|e| e.to_string())
}

#[derive(Debug, Deserialize)]
struct HotkeyBinding {
    id: String,
    combo: String,
}

/// Defaults for the six actions listed in spec section 12. The frontend
/// mirrors these ids/labels in `src/utils/hotkeys.ts` so Settings can show
/// human-readable names; this list is only the fallback used before the
/// user has ever saved their own bindings.
fn default_hotkey_bindings() -> Vec<HotkeyBinding> {
    vec![
        HotkeyBinding { id: "quick_launch".into(), combo: "Alt+R".into() },
        HotkeyBinding { id: "open_dashboard".into(), combo: "Alt+D".into() },
        HotkeyBinding { id: "open_accounts".into(), combo: "Alt+A".into() },
        HotkeyBinding { id: "open_settings".into(), combo: "Alt+S".into() },
        HotkeyBinding { id: "toggle_visibility".into(), combo: "Alt+H".into() },
        HotkeyBinding { id: "refresh_stats".into(), combo: "Alt+U".into() },
    ]
}

/// Unregisters any previously active shortcuts and registers the given set.
/// Called both at startup (with saved or default bindings) and whenever the
/// user edits a hotkey in Settings, so the OS-level registration always
/// matches what Nova shows in the UI.
#[tauri::command]
fn register_hotkeys(app: tauri::AppHandle, hotkeys: Vec<HotkeyBinding>) -> Result<(), String> {
    let shortcut_manager = app.global_shortcut();
    shortcut_manager.unregister_all().map_err(|e| e.to_string())?;

    for binding in hotkeys {
        let shortcut: Shortcut = binding
            .combo
            .parse()
            .map_err(|_| format!("Некорректная комбинация клавиш: {}", binding.combo))?;

        let id = binding.id.clone();
        let app_for_handler = app.clone();
        shortcut_manager
            .on_shortcut(shortcut, move |_app, _shortcut, event| {
                if event.state() != ShortcutState::Pressed {
                    return;
                }
                if id == "toggle_visibility" {
                    if let Some(window) = app_for_handler.get_webview_window("main") {
                        let visible = window.is_visible().unwrap_or(true);
                        if visible {
                            let _ = window.hide();
                        } else {
                            let _ = window.show();
                            let _ = window.set_focus();
                        }
                    }
                } else {
                    // Everything else (navigation, quick launch, stats
                    // refresh) is routed to the frontend, which already
                    // owns that logic — no need to duplicate it here.
                    let _ = app_for_handler.emit("nova://hotkey", &id);
                }
            })
            .map_err(|e| e.to_string())?;
    }
    Ok(())
}

fn main() {
    tracing_subscriber::fmt::init();

    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .setup(|app| {
            let pool = storage::init_pool();

            let saved_hotkeys = storage::get_setting(&pool, "hotkeys").ok().flatten();
            let bindings: Vec<HotkeyBinding> = saved_hotkeys
                .and_then(|json| serde_json::from_str::<Vec<HotkeyBinding>>(&json).ok())
                .unwrap_or_else(default_hotkey_bindings);

            if let Err(e) = register_hotkeys(app.handle().clone(), bindings) {
                tracing::warn!("не удалось зарегистрировать горячие клавиши: {e}");
            }

            app.manage(AppState { pool });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            list_accounts,
            add_account,
            remove_account,
            toggle_favorite,
            export_accounts,
            import_accounts,
            launch_account,
            quick_switch_account,
            check_compatibility,
            list_roblox_processes,
            terminate_process,
            terminate_all_processes,
            get_system_stats,
            list_game_profiles,
            add_game_profile,
            remove_game_profile,
            set_default_game_profile,
            apply_game_profile,
            export_game_profiles,
            import_game_profiles,
            get_app_setting,
            set_app_setting,
            register_hotkeys,
            check_for_update,
            list_logs,
            clear_logs,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Nova Client");
}
