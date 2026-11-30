//! Account manager (spec section 4).
//!
//! Security rules enforced here, non-negotiably:
//! - Session cookies/tokens are NEVER written to the SQLite database or any
//!   plaintext file. They live only in the OS-native secure credential
//!   store (Windows Credential Manager via the `keyring` crate).
//! - Nova never performs the Roblox login flow itself and never asks the
//!   user for a password — only a session cookie the user already obtained
//!   from their own official browser login.
//! - Nothing in this module transmits credentials to any third-party
//!   service; they are read only to hand off to the official Roblox
//!   bootstrapper at launch time (see `launcher` module).

use crate::storage::Pool;
use chrono::Utc;
use serde::{Deserialize, Serialize};
use thiserror::Error;
use uuid::Uuid;

const KEYRING_SERVICE: &str = "NovaClient";

#[derive(Debug, Error)]
pub enum AccountError {
    #[error("database error: {0}")]
    Db(#[from] rusqlite::Error),
    #[error("credential store error: {0}")]
    Credential(#[from] keyring::Error),
    #[error("connection pool error: {0}")]
    Pool(#[from] r2d2::Error),
    #[error("account not found")]
    NotFound,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Account {
    pub id: String,
    pub label: String,
    pub username: String,
    pub display_name: Option<String>,
    pub avatar_url: Option<String>,
    pub color: String,
    pub notes: String,
    pub is_favorite: bool,
    pub created_at: String,
    pub last_used_at: Option<String>,
    /// Place ID the account was last launched into. Lets Quick Launch and
    /// account switching skip re-asking for a Place ID every time — only
    /// the very first launch for a given account needs one specified.
    pub last_place_id: Option<u64>,
}

#[derive(Debug, Deserialize)]
pub struct NewAccountPayload {
    pub label: String,
    pub username: String,
    pub cookie: String,
    pub color: String,
    pub notes: String,
}

impl Account {
    fn from_row(row: &rusqlite::Row) -> rusqlite::Result<Self> {
        Ok(Account {
            id: row.get("id")?,
            label: row.get("label")?,
            username: row.get("username")?,
            display_name: row.get("display_name")?,
            avatar_url: row.get("avatar_url")?,
            color: row.get("color")?,
            notes: row.get("notes")?,
            is_favorite: row.get::<_, i64>("is_favorite")? != 0,
            created_at: row.get("created_at")?,
            last_used_at: row.get("last_used_at")?,
            last_place_id: row
                .get::<_, Option<i64>>("last_place_id")?
                .map(|v| v as u64),
        })
    }
}

fn credential_entry(account_id: &str) -> Result<keyring::Entry, keyring::Error> {
    keyring::Entry::new(KEYRING_SERVICE, account_id)
}

pub fn list(pool: &Pool) -> Result<Vec<Account>, AccountError> {
    let conn = pool.get()?;
    let mut stmt = conn.prepare(
        "SELECT id, label, username, display_name, avatar_url, color, notes, is_favorite, created_at, last_used_at, last_place_id
         FROM accounts ORDER BY is_favorite DESC, label ASC",
    )?;
    let rows = stmt.query_map([], Account::from_row)?;
    let mut out = Vec::new();
    for r in rows {
        out.push(r?);
    }
    Ok(out)
}

pub fn add(pool: &Pool, payload: NewAccountPayload) -> Result<Account, AccountError> {
    let conn = pool.get()?;

    let account = Account {
        id: Uuid::new_v4().to_string(),
        label: payload.label,
        username: payload.username,
        display_name: None,
        avatar_url: None,
        color: payload.color,
        notes: payload.notes,
        is_favorite: false,
        created_at: Utc::now().to_rfc3339(),
        last_used_at: None,
        last_place_id: None,
    };

    conn.execute(
        "INSERT INTO accounts (id, label, username, display_name, avatar_url, color, notes, is_favorite, created_at, last_used_at, last_place_id)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)",
        rusqlite::params![
            account.id,
            account.label,
            account.username,
            account.display_name,
            account.avatar_url,
            account.color,
            account.notes,
            account.is_favorite as i64,
            account.created_at,
            account.last_used_at,
            account.last_place_id.map(|v| v as i64),
        ],
    )?;

    // The secret never goes through the SQLite connection above.
    let entry = credential_entry(&account.id)?;
    entry.set_password(&payload.cookie)?;

    Ok(account)
}

pub fn remove(pool: &Pool, id: &str) -> Result<(), AccountError> {
    let conn = pool.get()?;
    conn.execute("DELETE FROM accounts WHERE id = ?1", [id])?;

    // Best-effort credential cleanup: if it's already gone, that's fine.
    if let Ok(entry) = credential_entry(id) {
        let _ = entry.delete_credential();
    }
    Ok(())
}

pub fn toggle_favorite(pool: &Pool, id: &str) -> Result<Account, AccountError> {
    let conn = pool.get()?;
    conn.execute(
        "UPDATE accounts SET is_favorite = NOT is_favorite WHERE id = ?1",
        [id],
    )?;
    let mut stmt = conn.prepare(
        "SELECT id, label, username, display_name, avatar_url, color, notes, is_favorite, created_at, last_used_at, last_place_id
         FROM accounts WHERE id = ?1",
    )?;
    stmt.query_row([id], Account::from_row)
        .map_err(|_| AccountError::NotFound)
}

pub fn touch_last_used(pool: &Pool, id: &str) -> Result<(), AccountError> {
    let conn = pool.get()?;
    conn.execute(
        "UPDATE accounts SET last_used_at = ?1 WHERE id = ?2",
        rusqlite::params![Utc::now().to_rfc3339(), id],
    )?;
    Ok(())
}

pub fn set_last_place(pool: &Pool, id: &str, place_id: u64) -> Result<(), AccountError> {
    let conn = pool.get()?;
    conn.execute(
        "UPDATE accounts SET last_place_id = ?1, last_used_at = ?2 WHERE id = ?3",
        rusqlite::params![place_id as i64, Utc::now().to_rfc3339(), id],
    )?;
    Ok(())
}

/// Reads the session cookie for a given account from the OS credential
/// store. Returned value must be handed directly to the launcher and never
/// logged, displayed, or written back to disk.
pub fn get_cookie(id: &str) -> Result<String, AccountError> {
    let entry = credential_entry(id)?;
    Ok(entry.get_password()?)
}

/// Exports account metadata (label, username, color, notes — never
/// credentials) to a JSON file, so the list can be backed up or moved to
/// another machine. Session cookies are intentionally excluded: importing
/// them would mean writing a secret to plaintext disk even briefly, which
/// section 6 of the spec rules out. Re-adding a cookie after import still
/// goes through `add`, straight into the OS credential store.
pub fn export_to_file(pool: &Pool, path: &str) -> Result<(), AccountError> {
    let accounts = list(pool)?;
    let json = serde_json::to_string_pretty(&accounts).map_err(|e| {
        AccountError::Db(rusqlite::Error::ToSqlConversionFailure(Box::new(e)))
    })?;
    std::fs::write(path, json).map_err(|e| {
        AccountError::Db(rusqlite::Error::ToSqlConversionFailure(Box::new(e)))
    })?;
    Ok(())
}

pub fn import_from_file(pool: &Pool, path: &str) -> Result<Vec<Account>, AccountError> {
    let data = std::fs::read_to_string(path).map_err(|e| {
        AccountError::Db(rusqlite::Error::ToSqlConversionFailure(Box::new(e)))
    })?;
    let imported: Vec<Account> = serde_json::from_str(&data).map_err(|e| {
        AccountError::Db(rusqlite::Error::ToSqlConversionFailure(Box::new(e)))
    })?;

    let conn = pool.get()?;
    for acc in &imported {
        conn.execute(
            "INSERT OR IGNORE INTO accounts (id, label, username, display_name, avatar_url, color, notes, is_favorite, created_at, last_used_at, last_place_id)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)",
            rusqlite::params![
                acc.id, acc.label, acc.username, acc.display_name, acc.avatar_url,
                acc.color, acc.notes, acc.is_favorite as i64, acc.created_at, acc.last_used_at,
                acc.last_place_id.map(|v| v as i64),
            ],
        )?;
    }
    list(pool)
}

