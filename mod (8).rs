//! Security & Compatibility module.
//!
//! This module implements ONLY detection and warning logic. It must never
//! contain code that modifies Roblox's executable, injects into its process,
//! bypasses its singleton lock, spoofs hardware/client identifiers, or works
//! around CAPTCHA/MFA. See spec section 6 ("ROBLOX SAFETY & ANTI-BAN
//! PROTECTION") — those behaviors are permanently out of scope for Nova.

use serde::Serialize;
use std::path::PathBuf;

#[derive(Debug, Serialize, Clone)]
pub struct CompatibilityReport {
    pub official_player_found: bool,
    pub player_path: Option<String>,
    pub modified_files_detected: bool,
    pub known_injectors_detected: bool,
    pub safe_to_launch: bool,
    pub warnings: Vec<String>,
}

/// Well-known process/module names associated with Roblox injectors or
/// cheat loaders. This list exists purely so Nova can warn the user and
/// refuse to proceed — it is never used to interact with these tools.
const KNOWN_INJECTOR_SIGNATURES: &[&str] = &[
    "synapse", "krnl", "fluxus", "arceus", "scriptware", "wave.exe", "codex.exe",
];

pub fn locate_official_roblox_player() -> Option<PathBuf> {
    // On Windows, the official Roblox Player installs under the user's
    // local AppData directory via the Roblox bootstrapper. We only ever
    // read this path to confirm presence — Nova never writes into it.
    let local_app_data = std::env::var_os("LOCALAPPDATA")?;
    let base = PathBuf::from(local_app_data).join("Roblox").join("Versions");

    if !base.exists() {
        return None;
    }

    // Each version folder contains RobloxPlayerBeta.exe once installed by
    // the official bootstrapper.
    std::fs::read_dir(&base)
        .ok()?
        .filter_map(|e| e.ok())
        .map(|e| e.path().join("RobloxPlayerBeta.exe"))
        .find(|p| p.exists())
}

fn scan_for_known_injectors() -> (bool, Vec<String>) {
    let mut found = Vec::new();
    let system = sysinfo::System::new_all();
    for (_, process) in system.processes() {
        let name = process.name().to_string_lossy().to_lowercase();
        for sig in KNOWN_INJECTOR_SIGNATURES {
            if name.contains(sig) {
                found.push(name.clone());
            }
        }
    }
    (!found.is_empty(), found)
}

/// Runs before every launch. If this returns `safe_to_launch: false`,
/// the launcher module MUST refuse to start Roblox and surface the
/// warnings to the user instead of proceeding.
pub fn run_compatibility_check() -> CompatibilityReport {
    let mut warnings = Vec::new();

    let player_path = locate_official_roblox_player();
    let official_player_found = player_path.is_some();
    if !official_player_found {
        warnings.push(
            "Официальный Roblox Player не найден. Установите Roblox с официального сайта roblox.com."
                .to_string(),
        );
    }

    let (known_injectors_detected, injector_names) = scan_for_known_injectors();
    if known_injectors_detected {
        warnings.push(format!(
            "Обнаружены процессы, похожие на известные инжекторы/читы: {}. Nova не будет запускать Roblox, пока эти процессы активны — их использование нарушает правила Roblox и может привести к бану.",
            injector_names.join(", ")
        ));
    }

    // Nova does not (and will not) scan inside Roblox's own binaries to
    // verify checksums against Roblox's servers — that would require
    // reverse engineering Roblox's distribution format, which is outside
    // what a third-party launcher should do. We rely instead on sourcing
    // the path from the official bootstrapper's install location only.
    let modified_files_detected = false;

    let safe_to_launch = official_player_found && !known_injectors_detected;

    CompatibilityReport {
        official_player_found,
        player_path: player_path.map(|p| p.display().to_string()),
        modified_files_detected,
        known_injectors_detected,
        safe_to_launch,
        warnings,
    }
}
