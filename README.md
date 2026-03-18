# OSRO DATA.INI Editor

A desktop utility for managing the GRF load order in OldschoolRO's `DATA.INI` file.

`DATA.INI` tells the Ragnarok Online client which `.grf` archives to load, and in what order. Files higher in the list take priority over lower ones. This editor lets you view, reorder, add, and remove entries without touching a text file by hand.

Built with Tauri v1 (Rust backend) + React + Tailwind CSS. Windows only.

---

## Prerequisites

- [Node.js](https://nodejs.org/) v18+
- [Rust](https://rustup.rs/) (stable toolchain)
- [Tauri v1 prerequisites for Windows](https://tauri.app/v1/guides/getting-started/prerequisites/#setting-up-windows)
  - Microsoft C++ Build Tools
  - WebView2 (already present on Windows 10/11)

---

## Setup

```bash
# 1. Install JS dependencies
npm install

# 2. Run in development mode (hot reload)
npm run tauri dev

# 3. Build a distributable .exe
npm run tauri build
```

The standalone executable lands in `src-tauri/target/release/`.
The bundled installer (NSIS) lands in `src-tauri/target/release/bundle/nsis/`.

---

## Usage

Place the `.exe` in the same folder as `DATA.INI` (your RO client directory) and run it. The app auto-loads the file on startup — no browse dialog needed.

---

## Features

**GRF list**
- Displays all active GRF entries with their slot number and file size
- Slot numbers are load-order indices (0 = highest priority)
- Drag-and-drop rows to reorder, or use the ▲ ▼ arrow buttons
- Remove individual entries with the × button

**Add GRF**
- Dropdown is populated by scanning the game folder for `.grf` files not already in the list
- File sizes are shown in the dropdown alongside each filename

**Presets**
- **Defaults** — resets the list to the standard OSRO load order (`datamr2.grf`, `datamr.grf`, `palettes.grf`, `data.grf`)
- **Graymap** — one-click preset that adds `graymap.grf` at the top for the graymap visual mode

**Profiles**
- Save the current load order as a named profile
- Load, rename, or delete profiles at any time
- All profiles are stored in `data.ini.profiles` (JSON) in the same folder as the exe
- If a profile references files that aren't found in your game folder when loading, a dialog shows which files are present vs. missing and lets you load the available ones or cancel

**Save**
- Changes are not auto-saved — click **Save** (or `Ctrl+S` equivalent) to write to `DATA.INI`
- Closing the window with unsaved changes prompts for confirmation

---

## File format

`DATA.INI` uses a simple `[Data]` section with sequential numeric keys:

```ini
[Data]
0=datamr2.grf
1=datamr.grf
2=palettes.grf
3=data.grf
```

The editor reads and writes this format. The `[Data]` section header is preserved; any comments in the original file are stripped on save.

`data.ini.profiles` is a JSON file managed entirely by this app — don't edit it by hand unless you know what you're doing.
