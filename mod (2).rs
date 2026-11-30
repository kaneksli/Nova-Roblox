//! Launcher module (spec section "Этап 5: Официальный Roblox Launcher").
//!
//! Nova launches Roblox the same way a browser does: by invoking the
//! `roblox-player:` URI that the official Roblox bootstrapper registers on
//! install, after priming the session via the official cookie-auth
//! redirect. Nova never spawns RobloxPlayerBeta.exe directly with crafted
//! arguments, never injects a DLL, and never modifies the executable.
//!
//! If the official player isn't installed, or the compatibility check
//! fails (security::run_compatibility_check), launch is refused outright —
//! see the `safe_to_launch` gate below.

use crate::accounts;
use crate::security;
use crate::storage::Pool;
use thiserror::Error;
use std::time::{SystemTime, UNIX_EPOCH};

const ROBLOX_AUTH_ENDPOINT: &str = "https://auth.roblox.com/v1/authentication-ticket";
const USER_AGENT: &str = "Roblox/WinInet";

#[derive(Debug, Error)]
pub enum LaunchError {
    #[error("запуск заблокирован проверкой безопасности: {0}")]
    UnsafeConfiguration(String),
    #[error("ошибка аккаунта: {0}")]
    Account(#[from] accounts::AccountError),
    #[error("не удалось открыть Roblox: {0}")]
    Io(#[from] std::io::Error),
    #[error("сетевая ошибка при обращении к Roblox: {0}")]
    Network(#[from] reqwest::Error),
    #[error("Roblox отклонил сессию (cookie истёк или недействителен)")]
    SessionRejected,
    #[error("не удалось получить CSRF-токен от Roblox")]
    MissingCsrfToken,
    #[error("не удалось получить билет авторизации от Roblox")]
    MissingAuthTicket,
    #[error("не указан Place ID: укажите игру при первом запуске этого аккаунта")]
    MissingPlaceId,
}

/// Performs Roblox's own two-step authentication-ticket handshake: the
/// first request intentionally gets a 403 back, whose `x-csrf-token`
/// response header is required for the second request. This is exactly the
/// handshake roblox.com's own "Play" button performs in the browser —
/// Nova just does it from the desktop app instead of from JavaScript.
fn fetch_auth_ticket(client: &reqwest::blocking::Client, cookie: &str) -> Result<String, LaunchError> {
    let cookie_header = format!(".ROBLOSECURITY={cookie}");

    let first = client
        .post(ROBLOX_AUTH_ENDPOINT)
        .header("Cookie", &cookie_header)
        .header("User-Agent", USER_AGENT)
        .header("Referer", "https://www.roblox.com/")
        .send()?;

    let csrf_token = first
        .headers()
        .get("x-csrf-token")
        .and_then(|v| v.to_str().ok())
        .map(|s| s.to_string())
        .ok_or(LaunchError::MissingCsrfToken)?;

    let second = client
        .post(ROBLOX_AUTH_ENDPOINT)
        .header("Cookie", &cookie_header)
        .header("User-Agent", USER_AGENT)
        .header("Referer", "https://www.roblox.com/")
        .header("Origin", "https://www.roblox.com")
        .header("X-CSRF-TOKEN", &csrf_token)
        .header("RBXAuthenticationNegotiation", "1")
        .send()?;

    if second.status() == reqwest::StatusCode::UNAUTHORIZED
        || second.status() == reqwest::StatusCode::FORBIDDEN
    {
        return Err(LaunchError::SessionRejected);
    }

    second
        .headers()
        .get("rbx-authentication-ticket")
        .and_then(|v| v.to_str().ok())
        .map(|s| s.to_string())
        .ok_or(LaunchError::MissingAuthTicket)
}

/// Launches the official Roblox Player into a specific place, logged in as
/// the given stored account. `place_id` mirrors what happens when you click
/// "Play" on a game page — Roblox's client is a game player, not a
/// standalone home screen, so a destination place is required for a real
/// logged-in launch (matches how the official website itself works).
///
/// `place_id` is optional: if omitted, Nova reuses the account's
/// last-launched place (remembered automatically after a successful
/// launch), so only the very first launch for a given account needs one
/// specified explicitly. This is what makes "Quick Launch" quick.
pub fn launch_account(
    pool: &Pool,
    account_id: &str,
    place_id: Option<u64>,
) -> Result<(), LaunchError> {
    let report = security::run_compatibility_check();
    if !report.safe_to_launch {
        return Err(LaunchError::UnsafeConfiguration(report.warnings.join(" ")));
    }

    let accounts_list = accounts::list(pool)?;
    let account = accounts_list
        .iter()
        .find(|a| a.id == account_id)
        .ok_or(accounts::AccountError::NotFound)?;

    let resolved_place_id = place_id
        .or(account.last_place_id)
        .ok_or(LaunchError::MissingPlaceId)?;

    let cookie = accounts::get_cookie(account_id)?;

    let client = reqwest::blocking::Client::builder()
        .cookie_store(false) // we set the Cookie header explicitly per request
        .build()?;

    let ticket = fetch_auth_ticket(&client, &cookie)?;

    accounts::set_last_place(pool, account_id, resolved_place_id)?;
    open_roblox_player_with_ticket(&ticket, resolved_place_id)?;
    Ok(())
}

/// Quick-switches to a different stored account: closes the currently
/// running official Roblox Player (if any) and launches the target
/// account into its own last-used place. This is a clean restart, not a
/// hot-swap — Roblox doesn't support running two logged-in sessions at
/// once (see the Multi-Instance page for why), so switching accounts
/// means ending the current session first, same as logging out and back
/// in on the website.
pub fn quick_switch_account(pool: &Pool, account_id: &str) -> Result<(), LaunchError> {
    let had_running_instance = !crate::instances::list_roblox_processes().is_empty();
    if had_running_instance {
        let _ = crate::instances::terminate_all();
        // Give the OS a brief moment to actually tear down the process and
        // release Roblox's own file locks before we start a new one.
        std::thread::sleep(std::time::Duration::from_millis(1500));
    }
    launch_account(pool, account_id, None)
}

fn open_roblox_player_with_ticket(ticket: &str, place_id: u64) -> Result<(), std::io::Error> {
    let launch_time = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis())
        .unwrap_or(0);

    let place_launcher_url = format!(
        "https://assetgame.roblox.com/game/PlaceLauncher.ashx?request=RequestGame&placeId={place_id}&isPlayTogetherGame=false"
    );
    let encoded_launcher_url = urlencode(&place_launcher_url);

    let uri = format!(
        "roblox-player:1+launchmode:play+gameinfo:{ticket}+launchtime:{launch_time}+placelauncherurl:{encoded_launcher_url}+browsertrackerid:0+robloxLocale:en_us+gameLocale:en_us"
    );

    #[cfg(target_os = "windows")]
    {
        std::process::Command::new("cmd")
            .args(["/C", "start", "", uri.as_str()])
            .spawn()?;
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = uri; // Nova targets Windows per spec section 1.
    }
    Ok(())
}

/// Minimal percent-encoding for the one URL we build above, avoiding a full
/// `url`/`percent-encoding` crate dependency for a single call site.
fn urlencode(input: &str) -> String {
    let mut out = String::with_capacity(input.len());
    for byte in input.bytes() {
        match byte {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => {
                out.push(byte as char)
            }
            _ => out.push_str(&format!("%{byte:02X}")),
        }
    }
    out
}
