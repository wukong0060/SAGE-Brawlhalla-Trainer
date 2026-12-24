//! SAGE FORGE desktop shell.
//!
//! The whole app is the static web build in `apps/web/dist` (React + Vite).
//! The shell adds nothing on its own: no commands, no plugins, no filesystem
//! or shell access. The UI stores its data in the webview's localStorage,
//! which Tauri 2 persists per app identifier between launches.

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        // No custom commands: the frontend is a pure static bundle.
        .run(tauri::generate_context!())
        .expect("error while running SAGE FORGE");
}
