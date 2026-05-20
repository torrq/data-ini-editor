# OSRO INI Editor

<img width="1520" height="648" alt="image" src="https://github.com/user-attachments/assets/25099c23-16b9-4681-9aeb-0999f52e3128" />

Desktop app for managing the GRF load order in OSRO's `DATA.INI` (MR) and `OSRO.INI` (HR). Supports named profiles, file size display, and drag-to-reorder.

Built with **Tauri v1** (Rust) + **React** + **Tailwind CSS**.

---

## Prerequisites

- [Node.js](https://nodejs.org/) v18+
- [Rust](https://rustup.rs/) (stable toolchain)
- [Tauri v1 prerequisites for Windows](https://tauri.app/v1/guides/getting-started/prerequisites/#setting-up-windows)
  - Microsoft C++ Build Tools
  - WebView2 (usually pre-installed on Windows 10/11)

---

## Setup

```bash
npm install
```

---

## Development

```bash
# MR variant
npm run dev:mr

# HR variant
npm run dev:hr
```

---

## Build

```bash
# Both MR and HR
npm run build:all

# MR only
npm run build:mr

# HR only
npm run build:hr
```

Built executables land in `src-tauri/target/release/`.

Profiles are saved next to the exe as `DATA.INI.profiles` (MR) or `OSRO.INI.profiles` (HR).

---

## Notes

- GRF entries are written with CRLF line endings to match the game client's expected format
- Missing GRF files are flagged on load via a modal; they can be kept or removed
- Profile data is stored in a JSON sidecar file next to the executable
