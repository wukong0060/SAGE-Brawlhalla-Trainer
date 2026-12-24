#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::collections::HashMap;
use std::sync::{Mutex, OnceLock};
use std::time::{Duration, Instant};
use serde_json::{json, Map, Value};


static API_REQUEST_TIMES: OnceLock<Mutex<Vec<Instant>>> = OnceLock::new();

fn check_api_request_guard() -> Result<(), String> {
    let now = Instant::now();
    let guard = API_REQUEST_TIMES.get_or_init(|| Mutex::new(Vec::new()));
    let mut times = guard.lock().map_err(|_| "Forge API request guard is unavailable.".to_string())?;
    times.retain(|recorded| now.saturating_duration_since(*recorded) < Duration::from_secs(300));
    if times.len() >= 100 {
        return Err("Forge's native API request guard has been reached. Wait before trying again.".to_string());
    }
    times.push(now);
    Ok(())
}

fn allowed_query_keys(endpoint: &str) -> Option<&'static [&'static str]> {
    match endpoint {
        "player/stats" => Some(&["brawlhalla_id", "mode"]),
        "player/teams" | "player/guild" => Some(&["brawlhalla_id"]),
        "leaderboard/ranked" => Some(&["game_mode", "region", "page", "max_results", "search", "order_by"]),
        "search" => Some(&["player_name"]),
        "static/legends" => Some(&["page", "max_results", "filter_by_id", "filter_by_name"]),
        _ => None,
    }
}

fn valid_id(value: &str) -> bool {
    !value.is_empty() && value.len() <= 16 && value.bytes().all(|byte| byte.is_ascii_digit()) && value.parse::<u64>().map(|id| id > 0).unwrap_or(false)
}

fn validate_request(endpoint: &str, query: &HashMap<String, String>) -> Result<(), String> {
    let allowed = allowed_query_keys(endpoint).ok_or_else(|| "This Brawlhalla API endpoint is not enabled in Forge.".to_string())?;
    if query.len() > allowed.len() || query.keys().any(|key| !allowed.contains(&key.as_str())) {
        return Err("The API request contains unsupported parameters.".into());
    }
    match endpoint {
        "player/stats" | "player/teams" | "player/guild" => {
            if !query.get("brawlhalla_id").map(|id| valid_id(id)).unwrap_or(false) {
                return Err("Enter a valid numeric Brawlhalla ID.".into());
            }
            if endpoint == "player/stats" {
                let mode = query.get("mode").map(String::as_str).unwrap_or("all");
                if !["all", "ranked_1v1", "ranked_3v3"].contains(&mode) {
                    return Err("Unsupported player statistics mode.".into());
                }
            }
        }
        "leaderboard/ranked" => {
            let mode = query.get("game_mode").map(String::as_str).unwrap_or("");
            let region = query.get("region").map(String::as_str).unwrap_or("");
            if !["1v1", "2v2", "3v3"].contains(&mode) || !["ALL", "US-E", "EU", "SEA", "BRZ", "AUS", "US-W", "JPS", "SA", "ME"].contains(&region) {
                return Err("Choose a supported game mode and region.".into());
            }
            let page = query.get("page").map(|v| v.parse::<u32>()).transpose().map_err(|_| "Invalid page.")?.unwrap_or(1);
            let max_results = query.get("max_results").map(|v| v.parse::<u32>()).transpose().map_err(|_| "Invalid page size.")?.unwrap_or(50);
            if !(1..=1000).contains(&page) || !(1..=50).contains(&max_results) {
                return Err("Leaderboard page or page size is outside the supported range.".into());
            }
            let order_by = query.get("order_by").map(String::as_str).unwrap_or("rating");
            if !["rating", "best_rating", "wl_ratio", "wins", "games"].contains(&order_by) {
                return Err("Unsupported leaderboard sort order.".into());
            }
            if query.get("search").map(|s| s.len() > 80).unwrap_or(false) {
                return Err("Leaderboard search is too long.".into());
            }
        }
        "search" => {
            let name = query.get("player_name").map(String::as_str).unwrap_or("");
            if name.trim().is_empty() || name.chars().count() > 32 || name.chars().any(char::is_control) {
                return Err("Enter a player name to search for.".into());
            }
        }
        "static/legends" => {
            let page = query.get("page").map(|v| v.parse::<u32>()).transpose().map_err(|_| "Invalid page.")?.unwrap_or(1);
            let max_results = query.get("max_results").map(|v| v.parse::<u32>()).transpose().map_err(|_| "Invalid page size.")?.unwrap_or(100);
            if !(1..=20).contains(&page) || !(1..=100).contains(&max_results) {
                return Err("Legend catalog page or page size is outside the supported range.".into());
            }
            if query.contains_key("filter_by_id") && query.contains_key("filter_by_name") {
                return Err("Use only one Legend filter at a time.".into());
            }
            if let Some(id) = query.get("filter_by_id") {
                if id.is_empty() || id.len() > 16 || id.parse::<u64>().map(|value| value == 0).unwrap_or(true) {
                    return Err("Invalid Legend ID filter.".into());
                }
            }
            if let Some(name) = query.get("filter_by_name") {
                if name.trim().is_empty() || name.chars().count() > 64 || name.chars().any(char::is_control) {
                    return Err("Invalid Legend name filter.".into());
                }
            }
        }
        _ => return Err("This Brawlhalla API endpoint is not enabled in Forge.".into()),
    }
    Ok(())
}

fn pick_fields(source: &Value, keys: &[&str]) -> Map<String, Value> {
    let mut result = Map::new();
    if let Some(object) = source.as_object() {
        for key in keys {
            if let Some(value) = object.get(*key) {
                if !value.is_null() {
                    result.insert((*key).to_string(), value.clone());
                }
            }
        }
    }
    result
}

fn sanitize_player_stats(payload: &Value) -> Value {
    let mut root = pick_fields(payload, &[
        "brawlhalla_id", "name", "games", "wins", "xp", "xp_percentage", "level",
        "rating", "peak_rating", "tier", "region", "region_ranks", "global_rank",
    ]);
    if let Some(legends) = payload.get("legends").and_then(Value::as_array) {
        let clean: Vec<Value> = legends.iter().map(|legend| Value::Object(pick_fields(legend, &[
            "legend_id", "games", "wins", "damage_dealt", "damage_taken", "kos", "falls", "suicides",
            "team_kos", "match_time", "xp", "level", "xp_percentage", "rating", "peak_rating", "tier",
        ]))).filter(|legend| legend.get("legend_id").is_some()).collect();
        root.insert("legends".into(), Value::Array(clean));
    }
    Value::Object(root)
}

fn sanitize_payload(endpoint: &str, payload: Value) -> Value {
    match endpoint {
        "player/stats" => sanitize_player_stats(&payload),
        "player/teams" => {
            let ranked: Vec<Value> = payload.get("teams").and_then(|v| v.get("ranked_2v2")).and_then(Value::as_array).map(|items| items.iter().map(|team| Value::Object(pick_fields(team, &[
                "brawlhalla_id_one", "brawlhalla_id_two", "username_one", "username_two", "rating", "peak_rating", "tier", "wins", "games", "region", "region_ranks", "global_rank",
            ]))).collect()).unwrap_or_default();
            json!({ "brawlhalla_id": payload.get("brawlhalla_id").cloned().unwrap_or(Value::Null), "teams": { "ranked_2v2": ranked } })
        }
        "player/guild" => {
            let guild = payload.get("guild").filter(|value| value.is_object()).map(|value| Value::Object(pick_fields(value, &[
                "guild_id", "guild_name", "personal_xp", "personal_xp_this_week", "personal_points", "join_date", "rank",
            ]))).unwrap_or(Value::Null);
            json!({ "brawlhalla_id": payload.get("brawlhalla_id").cloned().unwrap_or(Value::Null), "guild": guild })
        }
        "leaderboard/ranked" => {
            let rankings: Vec<Value> = payload.get("rankings").and_then(Value::as_array).map(|items| items.iter().map(|entry| {
                let players: Vec<Value> = entry.get("players").and_then(Value::as_array).map(|players| players.iter().map(|player| Value::Object(pick_fields(player, &["id", "username"]))).collect()).unwrap_or_default();
                let mut clean = pick_fields(entry, &["best_rating", "rank", "rating", "wins", "losses", "region", "tier"]);
                clean.insert("players".into(), Value::Array(players));
                Value::Object(clean)
            }).collect()).unwrap_or_default();
            json!({ "rankings": rankings, "total_pages": payload.get("total_pages").cloned().unwrap_or(json!(1)) })
        }
        "search" => {
            let found: Vec<Value> = payload.as_array().map(|items| items.iter().map(|entry| {
                Value::Object(pick_fields(entry, &["brawlhalla_id", "name", "region", "tier", "rating"]))
            }).collect()).unwrap_or_default();
            Value::Array(found)
        }
        "static/legends" => {
            let legends: Vec<Value> = payload.get("legends").and_then(Value::as_array).map(|items| items.iter().map(|legend| Value::Object(pick_fields(legend, &[
                "legend_id", "bio_name", "bio_aka", "strength", "dexterity", "defense", "speed",
            ]))).collect()).unwrap_or_default();
            json!({ "legends": legends, "total_pages": payload.get("total_pages").cloned().unwrap_or(json!(1)) })
        }
        _ => json!({}),
    }
}

#[tauri::command]
async fn brawlhalla_api_request(endpoint: String, query: HashMap<String, String>) -> Result<Value, String> {
    validate_request(&endpoint, &query)?;
    check_api_request_guard()?;
    // The key stays native-side and is never echoed back to the webview.
    let api_key = std::env::var("FORGE_BRAWLHALLA_API_KEY").unwrap_or_default().trim().to_string();
    if api_key.is_empty() {
        return Err("The Brawlhalla API bridge needs a key. Restart Forge with FORGE_BRAWLHALLA_API_KEY set (get one at dev.brawlhalla.com).".into());
    }
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(12))
        .user_agent("Forge-Brawlhalla-Coach/1.5")
        .build()
        .map_err(|_| "Could not initialise the Brawlhalla API connection.".to_string())?;
    let url = format!("https://api.brawlhalla.com/v1/{endpoint}");
    let response = client.get(url).query(&query).query(&[("api_key", api_key)]).send().await
        .map_err(|_| "Could not reach the Brawlhalla API. Check your connection and try again.".to_string())?;
    let status = response.status();
    let retry_after = response.headers().get("retry-after").and_then(|value| value.to_str().ok()).map(str::to_string);
    let body = response.bytes().await
        .map_err(|_| "Brawlhalla API returned an unreadable response.".to_string())?;
    if body.len() > 2 * 1024 * 1024 {
        return Err("Brawlhalla API response exceeded Forge's 2 MB safety limit.".to_string());
    }
    let payload: Value = serde_json::from_slice(&body)
        .map_err(|_| "Brawlhalla API returned an invalid response.".to_string())?;
    if !status.is_success() {
        if status.as_u16() == 401 {
            return Err("The Brawlhalla API rejected the configured key. Check FORGE_BRAWLHALLA_API_KEY.".into());
        }
        if status.as_u16() == 429 {
            return Err(format!("Brawlhalla API rate limit reached{}.", retry_after.map(|value| format!("; retry after {value} seconds")).unwrap_or_else(|| "; try again later".to_string())));
        }
        return Err(format!("Brawlhalla API returned HTTP {status}. Check the Brawlhalla ID, filters or try again later."));
    }
    Ok(sanitize_payload(&endpoint, payload))
}


// ---------------------------------------------------------------------------
// Python FastAPI sidecar (v9.0.0, R6): spawn `python -m backend.main` next to
// the desktop app so the GLM-5.3-Flash routes, the Brawlhalla proxy and the
// replay folder scanner are available in the desktop build. Fail-soft by
// design: if Python or the backend folder is missing, the web UI simply stays
// in its honest offline mode — the sidecar is never required to boot.
// ---------------------------------------------------------------------------

use std::process::{Child, Command};
use std::sync::atomic::{AtomicU16, Ordering};

static SIDECAR_PORT: AtomicU16 = AtomicU16::new(0);

struct SidecarHandle(Mutex<Option<Child>>);

fn sidecar_command(port: u16) -> Command {
    // The backend ships beside the installed executable (bundle step copies
    // `backend/` there); the dev tree runs from the repository root, which is
    // already the process CWD.
    let mut cmd = Command::new("python");
    cmd.arg("-m").arg("backend.main");
    cmd.env("FORGE_BACKEND_PORT", port.to_string());
    if let Ok(exe) = std::env::current_exe() {
        if let Some(install_dir) = exe.parent() {
            if install_dir.join("backend").join("main.py").exists() {
                cmd.current_dir(install_dir);
            }
        }
    }
    cmd
}

#[tauri::command]
fn start_python_sidecar() -> Result<String, String> {
    // One sidecar per app lifetime; a healthy re-probe just reports the port.
    let existing = SIDECAR_PORT.load(Ordering::SeqCst);
    if existing != 0 {
        return Ok(format!("http://127.0.0.1:{}", existing));
    }
    // Ask the OS stack for a free port by binding and releasing one.
    let listener = std::net::TcpListener::bind("127.0.0.1:0")
        .map_err(|_| "Could not reserve a local port for the sidecar.".to_string())?;
    let port = listener
        .local_addr()
        .map_err(|_| "Could not read the reserved sidecar port.".to_string())?
        .port();
    drop(listener);
    let child = sidecar_command(port)
        .spawn()
        .map_err(|error| format!("Python sidecar failed to start ({}). The app continues in offline mode.", error))?;
    let state = app_state();
    let mut guard = state.0.lock().map_err(|_| "Sidecar state poisoned.".to_string())?;
    *guard = Some(child);
    SIDECAR_PORT.store(port, Ordering::SeqCst);
    Ok(format!("http://127.0.0.1:{}", port))
}

fn app_state() -> &'static SidecarHandle {
    static HANDLE: OnceLock<SidecarHandle> = OnceLock::new();
    HANDLE.get_or_init(|| SidecarHandle(Mutex::new(None)))
}

// ---------------------------------------------------------------------------
// BrawlhallaRuntimeBridge native commands (v15.0.0, "Native Chosen Bot
// Integration" §3). Filesystem/process-list ONLY: no game-memory reads, no
// DLL injection, no packet manipulation, no synthetic input. The bridge can
// detect, validate, launch and track the game; it can never select a bot
// difficulty in-game (there is no documented public bot-control endpoint).
// Non-Windows hosts get honest errors — the Windows build stays the
// owner-run release gate.
// ---------------------------------------------------------------------------

use std::path::PathBuf;

fn brawlhalla_install_candidates() -> Vec<PathBuf> {
    let mut candidates: Vec<PathBuf> = Vec::new();
    if let Ok(local_appdata) = std::env::var("LOCALAPPDATA") {
        candidates.push(PathBuf::from(&local_appdata).join("Brawlhalla").join("Brawlhalla.exe"));
        candidates.push(PathBuf::from(&local_appdata).join("Brawlhalla").join("BrawlhallaSteam.exe"));
    }
    if let Some(program_files) = std::env::var("ProgramFiles(x86)").ok().or_else(|| std::env::var("ProgramFiles").ok()) {
        candidates.push(PathBuf::from(&program_files).join("Steam").join("steamapps").join("common").join("Brawlhalla").join("BrawlhallaSteam.exe"));
        candidates.push(PathBuf::from(&program_files).join("Steam").join("steamapps").join("common").join("Brawlhalla").join("Brawlhalla.exe"));
    }
    // Steam library root from the registry (read-only best effort).
    if let Ok(output) = Command::new("reg")
        .args(["query", "HKCU\\Software\\Valve\\Steam", "/v", "SteamPath"])
        .output()
    {
        let stdout = String::from_utf8_lossy(&output.stdout);
        for line in stdout.lines() {
            if let Some(path) = line.split("REG_SZ").nth(1) {
                let steam_root = PathBuf::from(path.trim());
                candidates.push(steam_root.join("steamapps").join("common").join("Brawlhalla").join("BrawlhallaSteam.exe"));
                candidates.push(steam_root.join("steamapps").join("common").join("Brawlhalla").join("Brawlhalla.exe"));
            }
        }
    }
    candidates
}

#[cfg(target_os = "windows")]
fn brawlhalla_detect_install_impl() -> Result<Value, String> {
    let candidates = brawlhalla_install_candidates();
    let found = candidates.iter().find(|path| path.is_file());
    Ok(json!({
        "installed": found.is_some(),
        "path": found.map(|p| p.display().to_string()),
        "source": found.map(|_| "standard-install-search"),
        "probed": candidates.len()
    }))
}

#[cfg(not(target_os = "windows"))]
fn brawlhalla_detect_install_impl() -> Result<Value, String> {
    Err("Brawlhalla install detection runs on the Windows host (the desktop build). In the browser, use manual setup: launch the game yourself and confirm it in the wizard.".into())
}

#[tauri::command]
fn brawlhalla_detect_install() -> Result<Value, String> {
    brawlhalla_detect_install_impl()
}

#[cfg(target_os = "windows")]
fn brawlhalla_validate_path_impl(path: &str) -> Result<Value, String> {
    let trimmed = path.trim();
    if trimmed.is_empty() {
        return Err("Give the Brawlhalla executable path to validate.".into());
    }
    if trimmed.len() > 260 {
        return Err("That path is too long to be a real executable path.".into());
    }
    let file = PathBuf::from(trimmed);
    let name = file.file_name().and_then(|n| n.to_str()).unwrap_or("").to_ascii_lowercase();
    if name != "brawlhalla.exe" && name != "brawlhallasteam.exe" {
        return Err("Point at Brawlhalla.exe or BrawlhallaSteam.exe — the game's own executable.".into());
    }
    let metadata = std::fs::metadata(&file).map_err(|_| "That path does not exist (or is not readable).".to_string())?;
    if !metadata.is_file() {
        return Err("That path is not a file.".into());
    }
    let size = metadata.len();
    if size < 1_000_000 {
        return Err("That file is far too small to be the game executable — wrong file?".into());
    }
    Ok(json!({ "valid": true, "path": trimmed, "sizeBytes": size }))
}

#[cfg(not(target_os = "windows"))]
fn brawlhalla_validate_path_impl(_path: &str) -> Result<Value, String> {
    Err("Path validation runs on the Windows host (the desktop build).".into())
}

#[tauri::command]
fn brawlhalla_validate_path(path: String) -> Result<Value, String> {
    brawlhalla_validate_path_impl(&path)
}

#[cfg(target_os = "windows")]
fn brawlhalla_launch_impl(path: &str) -> Result<Value, String> {
    let file = PathBuf::from(path.trim());
    if !file.is_file() {
        return Err("Refusing to launch: that path does not exist.".into());
    }
    Command::new(&file)
        .spawn()
        .map_err(|error| format!("Launch failed: {error}"))?;
    Ok(json!({ "launched": true, "path": path.trim() }))
}

#[cfg(not(target_os = "windows"))]
fn brawlhalla_launch_impl(_path: &str) -> Result<Value, String> {
    Err("Launch runs on the Windows host (the desktop build). In the browser, start Brawlhalla manually and confirm the setup in the wizard.".into())
}

#[tauri::command]
fn brawlhalla_launch(path: String) -> Result<Value, String> {
    brawlhalla_launch_impl(&path)
}

#[cfg(target_os = "windows")]
fn brawlhalla_process_state_impl() -> Result<Value, String> {
    let mut running = false;
    let mut process_name: Option<String> = None;
    for image in ["BrawlhallaSteam.exe", "Brawlhalla.exe"] {
        let output = Command::new("tasklist")
            .args(["/FI", &format!("IMAGENAME eq {image}"), "/FO", "CSV", "/NH"])
            .output();
        if let Ok(out) = output {
            let stdout = String::from_utf8_lossy(&out.stdout);
            if stdout.contains(image) {
                running = true;
                process_name = Some(image.to_string());
                break;
            }
        }
    }
    Ok(json!({ "running": running, "processName": process_name, "checkedVia": "tasklist" }))
}

#[cfg(not(target_os = "windows"))]
fn brawlhalla_process_state_impl() -> Result<Value, String> {
    Err("Process polling runs on the Windows host (the desktop build).".into())
}

#[tauri::command]
fn brawlhalla_process_state() -> Result<Value, String> {
    brawlhalla_process_state_impl()
}

fn shutdown_sidecar() {
    let state = app_state();
    if let Ok(mut guard) = state.0.lock() {
        if let Some(child) = guard.as_mut() {
            let _ = child.kill();
            let _ = child.wait();
        }
        *guard = None;
    }
    SIDECAR_PORT.store(0, Ordering::SeqCst);
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            brawlhalla_api_request,
            start_python_sidecar,
            brawlhalla_detect_install,
            brawlhalla_validate_path,
            brawlhalla_launch,
            brawlhalla_process_state
        ])
        .on_window_event(|_window, event| {
            if let tauri::WindowEvent::CloseRequested { .. } = event {
                shutdown_sidecar();
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running Forge Brawlhalla Coach");
}
