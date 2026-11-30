//! SQLite-backed storage for non-secret account metadata (label, username,
//! color, notes, favorites, timestamps). Secrets (session cookies) never
//! touch this database — see `security::credentials` via the `accounts`
//! module, which routes them through the OS credential store instead.

use r2d2_sqlite::SqliteConnectionManager;
use rusqlite::OptionalExtension;
use std::path::PathBuf;

pub type Pool = r2d2::Pool<SqliteConnectionManager>;

pub fn data_dir() -> PathBuf {
    let base = dirs_next_local_data();
    let dir = base.join("NovaClient");
    std::fs::create_dir_all(&dir).expect("failed to create Nova data directory");
    dir
}

// Minimal LOCALAPPDATA resolver to avoid pulling in the `dirs` crate for one path.
fn dirs_next_local_data() -> PathBuf {
    if let Some(p) = std::env::var_os("LOCALAPPDATA") {
        return PathBuf::from(p);
    }
    // Fallback for non-Windows dev environments (not a production target).
    std::env::temp_dir()
}

pub fn init_pool() -> Pool {
    let db_path = data_dir().join("nova.sqlite3");
    let manager = SqliteConnectionManager::file(db_path);
    let pool = Pool::new(manager).expect("failed to create SQLite pool");

    let conn = pool.get().expect("failed to get connection for migration");
    conn.execute_batch(
        r#"
        PRAGMA journal_mode = WAL;
        PRAGMA foreign_keys = ON;

        CREATE TABLE IF NOT EXISTS accounts (
            id              TEXT PRIMARY KEY,
            label           TEXT NOT NULL,
            username        TEXT NOT NULL,
            display_name    TEXT,
            avatar_url      TEXT,
            color           TEXT NOT NULL,
            notes           TEXT NOT NULL DEFAULT '',
            is_favorite     INTEGER NOT NULL DEFAULT 0,
            created_at      TEXT NOT NULL,
            last_used_at    TEXT,
            last_place_id   INTEGER
        );

        CREATE TABLE IF NOT EXISTS logs (
            id          TEXT PRIMARY KEY,
            timestamp   TEXT NOT NULL,
            level       TEXT NOT NULL,
            message     TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS app_settings (
            key     TEXT PRIMARY KEY,
            value   TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS game_profiles (
            id              TEXT PRIMARY KEY,
            name            TEXT NOT NULL,
            width           INTEGER NOT NULL,
            height          INTEGER NOT NULL,
            window_mode     TEXT NOT NULL DEFAULT 'windowed',
            notes           TEXT NOT NULL DEFAULT '',
            is_default      INTEGER NOT NULL DEFAULT 0,
            created_at      TEXT NOT NULL
        );
        "#,
    )
    .expect("failed to run migrations");

    pool
}

#[derive(Debug, serde::Serialize, Clone)]
pub struct LogEntry {
    pub id: String,
    pub timestamp: String,
    pub level: String,
    pub message: String,
}

pub fn record_log(pool: &Pool, level: &str, message: &str) -> Result<(), rusqlite::Error> {
    let conn = pool.get().expect("pool exhausted");
    conn.execute(
        "INSERT INTO logs (id, timestamp, level, message) VALUES (?1, ?2, ?3, ?4)",
        rusqlite::params![
            uuid::Uuid::new_v4().to_string(),
            chrono::Utc::now().to_rfc3339(),
            level,
            message,
        ],
    )?;
    Ok(())
}

pub fn list_logs(pool: &Pool) -> Result<Vec<LogEntry>, rusqlite::Error> {
    let conn = pool.get().expect("pool exhausted");
    let mut stmt = conn.prepare(
        "SELECT id, timestamp, level, message FROM logs ORDER BY timestamp DESC LIMIT 500",
    )?;
    let rows = stmt.query_map([], |row| {
        Ok(LogEntry {
            id: row.get(0)?,
            timestamp: row.get(1)?,
            level: row.get(2)?,
            message: row.get(3)?,
        })
    })?;
    let mut out = Vec::new();
    for r in rows {
        out.push(r?);
    }
    Ok(out)
}

pub fn clear_logs(pool: &Pool) -> Result<(), rusqlite::Error> {
    let conn = pool.get().expect("pool exhausted");
    conn.execute("DELETE FROM logs", [])?;
    Ok(())
}

/// Generic key-value persistence backing Customization (spec section 8:
/// "все настройки должны сохраняться автоматически"). Values are opaque
/// JSON strings so the frontend owns its own settings shape; the backend
/// just stores and returns them.
pub fn get_setting(pool: &Pool, key: &str) -> Result<Option<String>, rusqlite::Error> {
    let conn = pool.get().expect("pool exhausted");
    conn.query_row(
        "SELECT value FROM app_settings WHERE key = ?1",
        [key],
        |row| row.get(0),
    )
    .optional()
}

pub fn set_setting(pool: &Pool, key: &str, value: &str) -> Result<(), rusqlite::Error> {
    let conn = pool.get().expect("pool exhausted");
    conn.execute(
        "INSERT INTO app_settings (key, value) VALUES (?1, ?2)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        rusqlite::params![key, value],
    )?;
    Ok(())
}
