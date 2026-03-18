#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::fs;
use serde::{Deserialize, Serialize};

// ─── Types ───────────────────────────────────────────────────────────────────

#[derive(Debug, Clone, Serialize, Deserialize)]
struct DataConfig {
    entries: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
struct GrfInfo {
    name: String,
    size: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
struct Profile {
    name: String,
    entries: Vec<String>,
}

// ─── Constants ───────────────────────────────────────────────────────────────

const DEFAULT_ENTRIES: &[&str] = &[
    "datamr2.grf",
    "datamr.grf",
    "palettes.grf",
    "data.grf",
];

const GRAYMAP_ENTRIES: &[&str] = &[
    "graymap.grf",
    "datamr2.grf",
    "datamr.grf",
    "palettes.grf",
    "data.grf",
];

// ─── Helpers ─────────────────────────────────────────────────────────────────

fn format_size(bytes: u64) -> String {
    if bytes < 1024 * 1024 {
        format!("{}K", (bytes + 512) / 1024)
    } else if bytes < 1024 * 1024 * 1024 {
        let mb = bytes as f64 / (1024.0 * 1024.0);
        if mb >= 100.0 {
            format!("{:.0}M", mb)
        } else {
            format!("{:.1}M", mb)
        }
    } else {
        format!("{:.1}G", bytes as f64 / (1024.0 * 1024.0 * 1024.0))
    }
}

fn parse_data_ini(content: &str) -> DataConfig {
    let mut entries: Vec<(usize, String)> = Vec::new();
    for line in content.lines() {
        let trimmed = line.trim();
        if trimmed.is_empty() || trimmed.starts_with(';') || trimmed.starts_with('[') {
            continue;
        }
        if let Some(eq) = trimmed.find('=') {
            let key = trimmed[..eq].trim();
            let value = trimmed[eq + 1..].trim().to_string();
            if let Ok(idx) = key.parse::<usize>() {
                if !value.is_empty() {
                    entries.push((idx, value));
                }
            }
        }
    }
    entries.sort_by_key(|(idx, _)| *idx);
    DataConfig {
        entries: entries.into_iter().map(|(_, v)| v).collect(),
    }
}

fn render_data_ini(config: &DataConfig) -> String {
    let mut out = String::from("[Data]\r\n");
    for (i, entry) in config.entries.iter().enumerate() {
        out.push_str(&format!("{}={}\r\n", i, entry));
    }
    out
}

fn exe_dir() -> Result<std::path::PathBuf, String> {
    let exe = std::env::current_exe().map_err(|e| e.to_string())?;
    exe.parent()
        .ok_or_else(|| "Cannot determine exe directory".to_string())
        .map(|p| p.to_path_buf())
}

// ─── Profile persistence ─────────────────────────────────────────────────────

fn profiles_path() -> Result<std::path::PathBuf, String> {
    Ok(exe_dir()?.join("data.ini.profiles"))
}

fn read_profiles() -> Vec<Profile> {
    profiles_path()
        .ok()
        .and_then(|p| fs::read_to_string(&p).ok())
        .and_then(|s| serde_json::from_str(&s).ok())
        .unwrap_or_default()
}

fn write_profiles(profiles: &[Profile]) -> Result<(), String> {
    let path = profiles_path()?;
    let json = serde_json::to_string_pretty(profiles).map_err(|e| e.to_string())?;
    fs::write(&path, json).map_err(|e| e.to_string())
}

// ─── Tauri commands ───────────────────────────────────────────────────────────

#[tauri::command]
fn auto_load_config() -> Result<(String, DataConfig), String> {
    let dir = exe_dir()?;
    let path = dir.join("DATA.INI");
    if !path.exists() {
        return Err(format!("DATA.INI was not found in:\n{}", dir.display()));
    }
    let content = fs::read_to_string(&path).map_err(|e| e.to_string())?;
    Ok((path.to_string_lossy().into_owned(), parse_data_ini(&content)))
}

#[tauri::command]
fn save_config(path: String, config: DataConfig) -> Result<(), String> {
    fs::write(&path, render_data_ini(&config)).map_err(|e| e.to_string())
}

#[tauri::command]
fn get_defaults() -> DataConfig {
    DataConfig { entries: DEFAULT_ENTRIES.iter().map(|s| s.to_string()).collect() }
}

#[tauri::command]
fn get_graymap() -> DataConfig {
    DataConfig { entries: GRAYMAP_ENTRIES.iter().map(|s| s.to_string()).collect() }
}

#[tauri::command]
fn scan_grf_files() -> Result<Vec<GrfInfo>, String> {
    let dir = exe_dir()?;
    let mut grfs: Vec<GrfInfo> = Vec::new();
    for entry in fs::read_dir(&dir).map_err(|e| e.to_string())?.filter_map(|e| e.ok()) {
        let name = entry.file_name().to_string_lossy().into_owned();
        if name.to_lowercase().ends_with(".grf") {
            let size = entry.metadata()
                .map(|m| format_size(m.len()))
                .unwrap_or_else(|_| "?".to_string());
            grfs.push(GrfInfo { name, size });
        }
    }
    grfs.sort_by(|a, b| a.name.to_lowercase().cmp(&b.name.to_lowercase()));
    Ok(grfs)
}

#[tauri::command]
fn get_profiles() -> Vec<Profile> {
    read_profiles()
}

#[tauri::command]
fn save_profile(name: String, entries: Vec<String>) -> Result<Vec<Profile>, String> {
    let mut profiles = read_profiles();
    if let Some(p) = profiles.iter_mut().find(|p| p.name == name) {
        p.entries = entries;
    } else {
        profiles.push(Profile { name, entries });
    }
    write_profiles(&profiles)?;
    Ok(profiles)
}

#[tauri::command]
fn delete_profile(name: String) -> Result<Vec<Profile>, String> {
    let mut profiles = read_profiles();
    profiles.retain(|p| p.name != name);
    write_profiles(&profiles)?;
    Ok(profiles)
}

#[tauri::command]
fn rename_profile(old_name: String, new_name: String) -> Result<Vec<Profile>, String> {
    let mut profiles = read_profiles();
    if profiles.iter().any(|p| p.name == new_name) {
        return Err(format!("A profile named '{}' already exists", new_name));
    }
    match profiles.iter_mut().find(|p| p.name == old_name) {
        Some(p) => p.name = new_name,
        None => return Err(format!("Profile '{}' not found", old_name)),
    }
    write_profiles(&profiles)?;
    Ok(profiles)
}

// ─── Main ─────────────────────────────────────────────────────────────────────

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            auto_load_config,
            save_config,
            get_defaults,
            get_graymap,
            scan_grf_files,
            get_profiles,
            save_profile,
            delete_profile,
            rename_profile,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application")
}
