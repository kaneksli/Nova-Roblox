//! Game Settings / profile configuration (spec section 7).
//!
//! Scope deliberately kept to what's safe and officially fine to automate:
//! window size/position is managed at the OS level, after Roblox's own
//! window already exists — the same thing any window manager or the
//! Win+arrow snap shortcuts do. Nova never edits Roblox's client config
//! files (e.g. `ClientAppSettings.json`) or launch flags beyond what the
//! official `roblox-player:` protocol itself documents, since those are
//! unsupported/undocumented client settings per spec section 7's own
//! restriction.

use crate::storage::Pool;
use chrono::Utc;
use serde::{Deserialize, Serialize};
use thiserror::Error;
use uuid::Uuid;

#[derive(Debug, Error)]
pub enum SettingsError {
    #[error("database error: {0}")]
    Db(#[from] rusqlite::Error),
    #[error("connection pool error: {0}")]
    Pool(#[from] r2d2::Error),
    #[error("профиль не найден")]
    NotFound,
    #[error("ошибка файла: {0}")]
    Io(#[from] std::io::Error),
    #[error("ошибка формата: {0}")]
    Json(#[from] serde_json::Error),
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct GameProfile {
    pub id: String,
    pub name: String,
    pub width: u32,
    pub height: u32,
    pub window_mode: String, // "windowed" | "maximized"
    pub notes: String,
    pub is_default: bool,
    pub created_at: String,
}

#[derive(Debug, Deserialize)]
pub struct NewProfilePayload {
    pub name: String,
    pub width: u32,
    pub height: u32,
    pub window_mode: String,
    pub notes: String,
}

fn from_row(row: &rusqlite::Row) -> rusqlite::Result<GameProfile> {
    Ok(GameProfile {
        id: row.get("id")?,
        name: row.get("name")?,
        width: row.get("width")?,
        height: row.get("height")?,
        window_mode: row.get("window_mode")?,
        notes: row.get("notes")?,
        is_default: row.get::<_, i64>("is_default")? != 0,
        created_at: row.get("created_at")?,
    })
}

pub fn list(pool: &Pool) -> Result<Vec<GameProfile>, SettingsError> {
    let conn = pool.get()?;
    let mut stmt = conn.prepare(
        "SELECT id, name, width, height, window_mode, notes, is_default, created_at
         FROM game_profiles ORDER BY is_default DESC, name ASC",
    )?;
    let rows = stmt.query_map([], from_row)?;
    let mut out = Vec::new();
    for r in rows {
        out.push(r?);
    }
    Ok(out)
}

pub fn add(pool: &Pool, payload: NewProfilePayload) -> Result<GameProfile, SettingsError> {
    let conn = pool.get()?;
    let profile = GameProfile {
        id: Uuid::new_v4().to_string(),
        name: payload.name,
        width: payload.width,
        height: payload.height,
        window_mode: payload.window_mode,
        notes: payload.notes,
        is_default: false,
        created_at: Utc::now().to_rfc3339(),
    };
    conn.execute(
        "INSERT INTO game_profiles (id, name, width, height, window_mode, notes, is_default, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, 0, ?7)",
        rusqlite::params![
            profile.id, profile.name, profile.width, profile.height,
            profile.window_mode, profile.notes, profile.created_at,
        ],
    )?;
    Ok(profile)
}

pub fn remove(pool: &Pool, id: &str) -> Result<(), SettingsError> {
    let conn = pool.get()?;
    conn.execute("DELETE FROM game_profiles WHERE id = ?1", [id])?;
    Ok(())
}

pub fn set_default(pool: &Pool, id: &str) -> Result<(), SettingsError> {
    let conn = pool.get()?;
    conn.execute("UPDATE game_profiles SET is_default = 0", [])?;
    let changed = conn.execute(
        "UPDATE game_profiles SET is_default = 1 WHERE id = ?1",
        [id],
    )?;
    if changed == 0 {
        return Err(SettingsError::NotFound);
    }
    Ok(())
}

pub fn export_to_file(pool: &Pool, path: &str) -> Result<(), SettingsError> {
    let profiles = list(pool)?;
    let json = serde_json::to_string_pretty(&profiles)?;
    std::fs::write(path, json)?;
    Ok(())
}

pub fn import_from_file(pool: &Pool, path: &str) -> Result<Vec<GameProfile>, SettingsError> {
    let data = std::fs::read_to_string(path)?;
    let imported: Vec<GameProfile> = serde_json::from_str(&data)?;
    let conn = pool.get()?;
    for p in &imported {
        conn.execute(
            "INSERT OR IGNORE INTO game_profiles (id, name, width, height, window_mode, notes, is_default, created_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
            rusqlite::params![
                p.id, p.name, p.width, p.height, p.window_mode, p.notes,
                p.is_default as i64, p.created_at,
            ],
        )?;
    }
    list(pool)
}

/// Resizes/positions the Roblox window to match a profile, purely at the
/// Win32 window-manager level — this never writes to any Roblox file and
/// has the same effect as a user dragging the window border themselves.
/// Must be called after Roblox has actually created its window (there's an
/// inherent race right after launch; retrying a few times is expected).
#[cfg(target_os = "windows")]
pub fn apply_window_profile(profile: &GameProfile) -> Result<(), SettingsError> {
    use windows::Win32::Foundation::{HWND, LPARAM, BOOL, TRUE};
    use windows::Win32::UI::WindowsAndMessaging::{
        EnumWindows, GetWindowThreadProcessId, IsWindowVisible, SetWindowPos,
        ShowWindow, SW_MAXIMIZE, SW_RESTORE, SWP_NOZORDER,
    };

    // Find the first visible top-level window belonging to a
    // RobloxPlayerBeta.exe process. We only ever call the public
    // window-management APIs below — nothing here touches process memory.
    unsafe extern "system" fn enum_callback(hwnd: HWND, lparam: LPARAM) -> BOOL {
        let target_hwnd_ptr = lparam.0 as *mut Option<isize>;
        let mut pid: u32 = 0;
        unsafe { GetWindowThreadProcessId(hwnd, Some(&mut pid as *mut u32)) };

        let mut system = sysinfo::System::new_all();
        system.refresh_processes(sysinfo::ProcessesToUpdate::All, true);
        if let Some(process) = system.process(sysinfo::Pid::from_u32(pid)) {
            let name = process.name().to_string_lossy().to_lowercase();
            if name == "robloxplayerbeta.exe" && unsafe { IsWindowVisible(hwnd).as_bool() } {
                unsafe { *target_hwnd_ptr = Some(hwnd.0 as isize) };
                return BOOL(0); // stop enumeration
            }
        }
        TRUE
    }

    let mut found_hwnd: Option<isize> = None;
    unsafe {
        let _ = EnumWindows(
            Some(enum_callback),
            LPARAM(&mut found_hwnd as *mut _ as isize),
        );
    }

    let Some(hwnd_val) = found_hwnd else {
        return Err(SettingsError::NotFound);
    };
    let hwnd = HWND(hwnd_val as *mut _);

    unsafe {
        if profile.window_mode == "maximized" {
            let _ = ShowWindow(hwnd, SW_MAXIMIZE);
        } else {
            let _ = ShowWindow(hwnd, SW_RESTORE);
            let _ = SetWindowPos(
                hwnd,
                None,
                100,
                100,
                profile.width as i32,
                profile.height as i32,
                SWP_NOZORDER,
            );
        }
    }

    Ok(())
}

#[cfg(not(target_os = "windows"))]
pub fn apply_window_profile(_profile: &GameProfile) -> Result<(), SettingsError> {
    // Nova targets Windows per spec section 1.
    Ok(())
}
