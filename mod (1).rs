use crate::instances;
use serde::Serialize;
use sysinfo::System;

#[derive(Debug, Serialize, Clone)]
pub struct SystemStats {
    pub cpu_usage: f32,
    pub memory_used_bytes: u64,
    pub memory_total_bytes: u64,
    pub roblox_process_count: usize,
}

pub fn get_system_stats() -> SystemStats {
    let mut system = System::new_all();
    // A single refresh gives a 0% CPU reading on first call; sysinfo
    // recommends a short delay between two refreshes for an accurate
    // percentage, which we do here rather than return a meaningless value.
    system.refresh_cpu_usage();
    std::thread::sleep(sysinfo::MINIMUM_CPU_UPDATE_INTERVAL);
    system.refresh_cpu_usage();
    system.refresh_memory();

    let cpu_usage = system.global_cpu_usage();
    let memory_used_bytes = system.used_memory();
    let memory_total_bytes = system.total_memory();
    let roblox_process_count = instances::list_roblox_processes().len();

    SystemStats {
        cpu_usage,
        memory_used_bytes,
        memory_total_bytes,
        roblox_process_count,
    }
}
