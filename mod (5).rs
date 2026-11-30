//! Multi-Instance manager (spec section 5).
//!
//! This module only observes and manages processes that the official
//! Roblox bootstrapper itself launched (`RobloxPlayerBeta.exe`). It does
//! not attempt to bypass Roblox's single-instance mutex, spawn additional
//! clients beyond what Roblox allows, or attach to process memory in any
//! way — `sysinfo` here is used strictly for read-only metadata (PID, CPU%,
//! RAM, start time).

use serde::Serialize;
use sysinfo::System;

const ROBLOX_PROCESS_NAME: &str = "robloxplayerbeta.exe";

#[derive(Debug, Serialize, Clone)]
pub struct RobloxProcessInfo {
    pub pid: u32,
    pub name: String,
    pub started_at: String,
    pub cpu_usage: f32,
    pub memory_bytes: u64,
    pub account_label: Option<String>,
}

pub fn list_roblox_processes() -> Vec<RobloxProcessInfo> {
    let mut system = System::new_all();
    system.refresh_all();

    let boot_time = System::boot_time();

    system
        .processes()
        .values()
        .filter(|p| p.name().to_string_lossy().to_lowercase() == ROBLOX_PROCESS_NAME)
        .map(|p| {
            let started_secs_since_boot = p.start_time();
            let started_unix = boot_time.saturating_add(started_secs_since_boot);
            let started_at = chrono::DateTime::from_timestamp(started_unix as i64, 0)
                .map(|dt| dt.to_rfc3339())
                .unwrap_or_default();

            RobloxProcessInfo {
                pid: p.pid().as_u32(),
                name: p.name().to_string_lossy().to_string(),
                started_at,
                cpu_usage: p.cpu_usage(),
                memory_bytes: p.memory(),
                // Mapping a PID back to a specific stored account requires
                // either reading launch-time arguments (not exposed for
                // this process by Roblox) or tracking PIDs we ourselves
                // spawned. That association is left for the stage where
                // `launcher` records its own spawned PIDs rather than
                // guessed at here.
                account_label: None,
            }
        })
        .collect()
}

pub fn terminate_process(pid: u32) -> Result<(), String> {
    let mut system = System::new_all();
    system.refresh_all();
    let sys_pid = sysinfo::Pid::from_u32(pid);
    match system.process(sys_pid) {
        Some(process) => {
            if process.name().to_string_lossy().to_lowercase() != ROBLOX_PROCESS_NAME {
                return Err("отказано: PID не принадлежит официальному Roblox Player".into());
            }
            if process.kill() {
                Ok(())
            } else {
                Err("не удалось завершить процесс".into())
            }
        }
        None => Err("процесс не найден".into()),
    }
}

pub fn terminate_all() -> Result<(), String> {
    for proc in list_roblox_processes() {
        terminate_process(proc.pid)?;
    }
    Ok(())
}
