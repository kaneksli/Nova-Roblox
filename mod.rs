//! Update System (spec section 13).
//!
//! What's real here: fetching a JSON manifest from a URL the user/deployer
//! configures, comparing its version against the running build, and
//! surfacing the changelog.
//!
//! What's intentionally NOT implemented yet, and why: the spec asks for
//! "проверка цифровой подписи обновления" (digital signature verification
//! of the update). Doing that correctly requires an actual signing
//! keypair, a defined distribution channel, and a decision on which
//! signature scheme to use — none of which exist yet for this project.
//! Shipping a fake "verified ✓" checkmark here would be worse than no
//! update system at all, since it would give a false sense of integrity.
//! `verify_signature` below is therefore a clearly-labeled stub that
//! always reports "not implemented" rather than always reporting success.

use serde::{Deserialize, Serialize};

const CURRENT_VERSION: &str = env!("CARGO_PKG_VERSION");

#[derive(Debug, Deserialize)]
struct UpdateManifest {
    version: String,
    changelog: String,
    download_url: String,
    #[serde(default)]
    signature: Option<String>,
}

#[derive(Debug, Serialize, Clone)]
pub struct UpdateCheckResult {
    pub current_version: String,
    pub update_available: bool,
    pub latest_version: Option<String>,
    pub changelog: Option<String>,
    pub download_url: Option<String>,
    pub signature_verified: Option<bool>,
    pub notes: Vec<String>,
}

fn not_configured_result(notes: Vec<String>) -> UpdateCheckResult {
    UpdateCheckResult {
        current_version: CURRENT_VERSION.to_string(),
        update_available: false,
        latest_version: None,
        changelog: None,
        download_url: None,
        signature_verified: None,
        notes,
    }
}

/// Checks `manifest_url` for a newer version. Pass an empty string if no
/// update server has been configured yet — this returns a clear
/// "not configured" result instead of silently doing nothing.
pub fn check_for_update(manifest_url: &str) -> UpdateCheckResult {
    if manifest_url.trim().is_empty() {
        return not_configured_result(vec![
            "Источник обновлений не настроен. Укажите URL манифеста в Settings, чтобы включить автоматическую проверку.".to_string(),
        ]);
    }

    let response = match reqwest::blocking::get(manifest_url) {
        Ok(r) => r,
        Err(e) => {
            return not_configured_result(vec![format!(
                "Не удалось обратиться к серверу обновлений: {e}"
            )])
        }
    };

    let manifest: UpdateManifest = match response.json() {
        Ok(m) => m,
        Err(e) => {
            return not_configured_result(vec![format!(
                "Манифест обновления имеет неверный формат: {e}"
            )])
        }
    };

    let update_available = is_newer(&manifest.version, CURRENT_VERSION);

    let mut notes = Vec::new();
    let signature_verified = if update_available {
        match &manifest.signature {
            Some(_) => {
                notes.push(
                    "Проверка цифровой подписи ещё не реализована: подпись присутствует в манифесте, но не проверяется. Не устанавливайте обновление автоматически, пока эта проверка не будет реализована и проверена.".to_string(),
                );
                None
            }
            None => {
                notes.push(
                    "Манифест не содержит цифровой подписи. Nova не будет предлагать автоматическую установку без неё.".to_string(),
                );
                None
            }
        }
    } else {
        None
    };

    UpdateCheckResult {
        current_version: CURRENT_VERSION.to_string(),
        update_available,
        latest_version: Some(manifest.version),
        changelog: Some(manifest.changelog),
        download_url: Some(manifest.download_url),
        signature_verified,
        notes,
    }
}

/// Minimal semver-ish comparison (major.minor.patch as integers). Good
/// enough for "is there a newer release", not a full semver spec
/// implementation (no pre-release/build-metadata handling).
fn is_newer(candidate: &str, current: &str) -> bool {
    fn parts(v: &str) -> Vec<u64> {
        v.split('.').filter_map(|p| p.parse().ok()).collect()
    }
    parts(candidate) > parts(current)
}
