#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::fs;
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
struct DataConfig {
    entries: Vec<String>,
}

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
fn scan_grf_files() -> Result<Vec<String>, String> {
    let dir = exe_dir()?;
    let mut grfs: Vec<String> = Vec::new();
    for entry in fs::read_dir(&dir).map_err(|e| e.to_string())?.filter_map(|e| e.ok()) {
        let name = entry.file_name().to_string_lossy().into_owned();
        if name.to_lowercase().ends_with(".grf") {
            grfs.push(name);
        }
    }
    grfs.sort_by(|a, b| a.to_lowercase().cmp(&b.to_lowercase()));
    Ok(grfs)
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            auto_load_config,
            save_config,
            get_defaults,
            get_graymap,
            scan_grf_files,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
