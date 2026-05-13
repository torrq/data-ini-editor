fn main() {
    // Bake OSRO_MODE into the binary at compile time.
    // Defaults to "MR" if not set.
    println!("cargo:rerun-if-env-changed=OSRO_MODE");
    let mode = std::env::var("OSRO_MODE").unwrap_or_else(|_| "MR".to_string());
    println!("cargo:rustc-env=OSRO_MODE={}", mode);
    tauri_build::build()
}
