// Prevents additional console window on Windows in release
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use tauri::{Emitter, Manager, menu::*};
use tauri_plugin_shell::ShellExt;
use tauri_plugin_dialog::{DialogExt, MessageDialogButtons};
use std::sync::{Arc, Mutex};
use std::process::Child;
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;

// State to hold the backend process
struct BackendProcess(Mutex<Option<Child>>);

// Backend configuration
#[derive(Debug, Clone, Serialize, Deserialize)]
struct BackendConfig {
    mode: String,          // "bundled", "localhost", or "remote"
    remote_url: String,    // URL for remote mode
    local_port: u16,       // Port for local/localhost backend
}

impl Default for BackendConfig {
    fn default() -> Self {
        Self {
            mode: "bundled".to_string(),
            remote_url: "".to_string(),
            local_port: 8000,
        }
    }
}

// Config persistence helpers
fn get_config_path() -> Result<PathBuf, String> {
    let home = std::env::var("HOME").map_err(|e| format!("Could not find HOME: {}", e))?;
    let config_dir = PathBuf::from(home).join(".config").join("activity-browser");
    fs::create_dir_all(&config_dir).map_err(|e| format!("Could not create config dir: {}", e))?;
    Ok(config_dir.join("config.json"))
}

fn load_config() -> BackendConfig {
    match get_config_path() {
        Ok(path) => {
            if let Ok(contents) = fs::read_to_string(&path) {
                if let Ok(config) = serde_json::from_str::<BackendConfig>(&contents) {
                    println!("[Config] Loaded config from {:?}", path);
                    return config;
                }
            }
        }
        Err(e) => eprintln!("[Config] Error getting config path: {}", e),
    }
    println!("[Config] Using default config");
    BackendConfig::default()
}

fn save_config(config: &BackendConfig) -> Result<(), String> {
    let path = get_config_path()?;
    let contents = serde_json::to_string_pretty(config)
        .map_err(|e| format!("Could not serialize config: {}", e))?;
    fs::write(&path, contents)
        .map_err(|e| format!("Could not write config: {}", e))?;
    println!("[Config] Saved config to {:?}", path);
    Ok(())
}

// Commands for frontend to interact with backend configuration
#[tauri::command]
fn get_backend_config() -> BackendConfig {
    load_config()
}

#[tauri::command]
fn set_backend_config(config: BackendConfig) -> Result<String, String> {
    save_config(&config)?;
    Ok(format!("Backend mode set to: {}. Please restart the application.", config.mode))
}

#[tauri::command]
fn get_backend_url(config: BackendConfig) -> String {
    match config.mode.as_str() {
        "bundled" => format!("http://localhost:{}", config.local_port),
        "localhost" => format!("http://localhost:{}", config.local_port),
        "remote" => config.remote_url,
        _ => "http://localhost:8000".to_string(),
    }
}

#[tauri::command]
fn backend_status() -> String {
    "Backend is running".to_string()
}

#[tauri::command]
fn set_remote_backend(url: String) -> Result<String, String> {
    let config = BackendConfig {
        mode: "remote".to_string(),
        remote_url: url.clone(),
        local_port: 8000,
    };
    save_config(&config)?;
    Ok(format!("Remote backend configured: {}. Please restart the application.", url))
}

// Create native menu bar
fn create_menu(app: &tauri::AppHandle) -> Result<Menu<tauri::Wry>, tauri::Error> {
    // Get current config to show checkmarks
    let config = load_config();

    let app_menu = Submenu::with_items(
        app,
        "Activity Browser",
        true,
        &[
            &PredefinedMenuItem::about(app, None, None)?,
            &PredefinedMenuItem::separator(app)?,
            &MenuItem::with_id(app, "preferences", "Preferences...", true, Some("CmdOrCtrl+,"))?,
            &PredefinedMenuItem::separator(app)?,
            &PredefinedMenuItem::hide(app, None)?,
            &PredefinedMenuItem::hide_others(app, None)?,
            &PredefinedMenuItem::show_all(app, None)?,
            &PredefinedMenuItem::separator(app)?,
            &PredefinedMenuItem::quit(app, None)?,
        ],
    )?;

    let bundled_label = if config.mode == "bundled" { "✓ Use Bundled Backend" } else { "Use Bundled Backend" };
    let localhost_label = if config.mode == "localhost" { "✓ Use Localhost Server" } else { "Use Localhost Server" };
    let remote_label = if config.mode == "remote" { "✓ Use Remote Server..." } else { "Use Remote Server..." };

    let settings_menu = Submenu::with_items(
        app,
        "Settings",
        true,
        &[
            &MenuItem::with_id(app, "backend-bundled", bundled_label, true, None::<&str>)?,
            &MenuItem::with_id(app, "backend-localhost", localhost_label, true, None::<&str>)?,
            &MenuItem::with_id(app, "backend-remote", remote_label, true, None::<&str>)?,
        ],
    )?;

    Menu::with_items(app, &[&app_menu, &settings_menu])
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            // Create and set menu
            let menu = create_menu(&app.app_handle())?;
            app.set_menu(menu)?;

            // Menu event handler
            app.on_menu_event(|app, event| {
                match event.id().as_ref() {
                    "preferences" => {
                        println!("[Menu] Preferences clicked - opening backend settings dialog");
                        // Emit event to frontend to open settings dialog
                        if let Err(e) = app.emit("open-backend-settings", ()) {
                            eprintln!("[Menu] Failed to emit open-backend-settings event: {}", e);
                        }
                    }
                    "backend-bundled" => {
                        let config = BackendConfig {
                            mode: "bundled".to_string(),
                            remote_url: "".to_string(),
                            local_port: 8000,
                        };
                        if let Err(e) = save_config(&config) {
                            eprintln!("[Menu] Failed to save config: {}", e);
                        } else {
                            println!("[Menu] Switched to bundled backend");

                            // Update menu checkmarks
                            if let Ok(new_menu) = create_menu(&app.app_handle()) {
                                if let Err(e) = app.set_menu(new_menu) {
                                    eprintln!("[Menu] Failed to update menu: {}", e);
                                }
                            }

                            // Reload the webview window
                            if let Some(window) = app.get_webview_window("main") {
                                println!("[Menu] Reloading webview...");
                                if let Err(e) = window.eval("window.location.reload()") {
                                    eprintln!("[Menu] Failed to reload window: {}", e);
                                } else {
                                    println!("[Menu] Webview reload initiated");
                                }
                            } else {
                                eprintln!("[Menu] Could not find main window");
                            }
                        }
                    }
                    "backend-localhost" => {
                        let config = BackendConfig {
                            mode: "localhost".to_string(),
                            remote_url: "".to_string(),
                            local_port: 8000,
                        };
                        if let Err(e) = save_config(&config) {
                            eprintln!("[Menu] Failed to save config: {}", e);
                        } else {
                            println!("[Menu] Switched to localhost backend");

                            // Update menu checkmarks
                            if let Ok(new_menu) = create_menu(&app.app_handle()) {
                                if let Err(e) = app.set_menu(new_menu) {
                                    eprintln!("[Menu] Failed to update menu: {}", e);
                                }
                            }

                            // Reload the webview window
                            if let Some(window) = app.get_webview_window("main") {
                                println!("[Menu] Reloading webview...");
                                if let Err(e) = window.eval("window.location.reload()") {
                                    eprintln!("[Menu] Failed to reload window: {}", e);
                                } else {
                                    println!("[Menu] Webview reload initiated");
                                }
                            } else {
                                eprintln!("[Menu] Could not find main window");
                            }
                        }
                    }
                    "backend-remote" => {
                        println!("[Menu] Remote backend selected - opening settings dialog");
                        // Emit event to frontend to open settings dialog
                        if let Err(e) = app.emit("open-backend-settings", ()) {
                            eprintln!("[Menu] Failed to emit open-backend-settings event: {}", e);
                        }
                    }
                    _ => {}
                }
            });

            // Check backend mode and handle accordingly
            let config = load_config();

            match config.mode.as_str() {
                "bundled" => {
                    // In development mode, spawn backend using uv
                    #[cfg(debug_assertions)]
                    {
                        println!("[Tauri Dev] Starting bundled backend in development mode...");

                        // Find backend directory relative to src-tauri directory
                        // In dev mode, current_dir is src-tauri/, so backend is ../../backend
                        let current_dir = std::env::current_dir().unwrap_or_default();
                        println!("[Tauri Dev] Current directory: {:?}", current_dir);

                        let backend_dir = current_dir
                            .join("../../backend")
                            .canonicalize()
                            .unwrap_or_else(|e| {
                                eprintln!("[Tauri Dev] Failed to canonicalize backend path: {}", e);
                                std::path::PathBuf::from("../../backend")
                            });

                        println!("[Tauri Dev] Backend directory: {:?}", backend_dir);

                        // Use absolute path to uv
                        let home = std::env::var("HOME").unwrap_or_default();
                        let uv_path = format!("{}/.local/bin/uv", home);

                        // Check if uv is available
                        match std::process::Command::new(&uv_path)
                            .arg("--version")
                            .output()
                        {
                            Ok(output) if output.status.success() => {
                                let version = String::from_utf8_lossy(&output.stdout);
                                println!("[Tauri Dev] Found uv: {}", version.trim());

                                // Spawn backend with uv
                                match std::process::Command::new(&uv_path)
                                    .args(&["run", "python", "app/main.py"])
                                    .current_dir(&backend_dir)
                                    .stdout(std::process::Stdio::piped())
                                    .stderr(std::process::Stdio::piped())
                                    .spawn()
                                {
                                    Ok(mut child) => {
                                        println!("[Tauri Dev] Started bundled backend process (PID: {:?})", child.id());

                                        // Capture stdout
                                        if let Some(stdout) = child.stdout.take() {
                                            use std::io::{BufRead, BufReader};
                                            std::thread::spawn(move || {
                                                let reader = BufReader::new(stdout);
                                                for line in reader.lines() {
                                                    if let Ok(line) = line {
                                                        println!("[Backend] {}", line);
                                                    }
                                                }
                                            });
                                        }

                                        // Capture stderr
                                        if let Some(stderr) = child.stderr.take() {
                                            use std::io::{BufRead, BufReader};
                                            std::thread::spawn(move || {
                                                let reader = BufReader::new(stderr);
                                                for line in reader.lines() {
                                                    if let Ok(line) = line {
                                                        eprintln!("[Backend] {}", line);
                                                    }
                                                }
                                            });
                                        }

                                        // Store the child process for cleanup
                                        app.manage(BackendProcess(Mutex::new(Some(child))));

                                        println!("[Tauri Dev] Backend will be available at http://localhost:{}", config.local_port);
                                        println!("[Tauri Dev] Waiting 3 seconds for backend to start...");
                                        std::thread::sleep(std::time::Duration::from_secs(3));
                                    }
                                    Err(e) => {
                                        eprintln!("[Tauri Dev] Failed to spawn backend: {}", e);
                                        eprintln!("[Tauri Dev] Make sure 'uv' is installed and the backend directory exists");
                                    }
                                }
                            }
                            _ => {
                                eprintln!("[Tauri Dev] 'uv' command not found!");
                                eprintln!("[Tauri Dev] Please install uv: https://github.com/astral-sh/uv");
                                eprintln!("[Tauri Dev] Or start backend manually: cd backend && uv run python app/main.py");
                            }
                        }
                    }

                    // In production mode, also use uv for now (TODO: package backend as executable)
                    #[cfg(not(debug_assertions))]
                    {
                        println!("[Tauri] Starting bundled backend in production mode...");

                        // Get backend directory from Tauri's resource path
                        let backend_dir = app.path()
                            .resource_dir()
                            .ok()
                            .map(|p| p.join("backend"))
                            .unwrap_or_else(|| {
                                eprintln!("[Tauri] Could not resolve resource directory, trying fallback paths...");
                                // Fallback: try relative to executable
                                std::env::current_exe()
                                    .ok()
                                    .and_then(|exe| exe.parent().and_then(|p| p.parent()).map(|p| p.join("backend")))
                                    .unwrap_or_else(|| std::path::PathBuf::from("../backend"))
                            });

                        println!("[Tauri] Backend directory: {:?}", backend_dir);

                        // Verify backend directory exists
                        if !backend_dir.exists() {
                            eprintln!("[Tauri] ERROR: Backend directory not found at {:?}", backend_dir);
                            eprintln!("[Tauri] The backend may not have been bundled correctly.");
                            app.manage(BackendProcess(Mutex::new(None)));
                            return Ok(());
                        }

                        // Verify required files
                        if !backend_dir.join("pyproject.toml").exists() {
                            eprintln!("[Tauri] ERROR: pyproject.toml not found in backend directory");
                            app.manage(BackendProcess(Mutex::new(None)));
                            return Ok(());
                        }

                        println!("[Tauri] Backend directory verified successfully");

                        // Use absolute path to uv
                        let home = std::env::var("HOME").unwrap_or_default();
                        let uv_path = format!("{}/.local/bin/uv", home);

                        // Check if uv is available
                        match std::process::Command::new(&uv_path)
                            .arg("--version")
                            .output()
                        {
                            Ok(output) if output.status.success() => {
                                let version = String::from_utf8_lossy(&output.stdout);
                                println!("[Tauri] Found uv: {}", version.trim());

                                // Spawn backend with uv
                                match std::process::Command::new(&uv_path)
                                    .args(&["run", "python", "app/main.py"])
                                    .current_dir(&backend_dir)
                                    .stdout(std::process::Stdio::piped())
                                    .stderr(std::process::Stdio::piped())
                                    .spawn()
                                {
                                    Ok(mut child) => {
                                        println!("[Tauri] Started bundled backend process (PID: {:?})", child.id());

                                        // Capture stdout
                                        if let Some(stdout) = child.stdout.take() {
                                            use std::io::{BufRead, BufReader};
                                            std::thread::spawn(move || {
                                                let reader = BufReader::new(stdout);
                                                for line in reader.lines() {
                                                    if let Ok(line) = line {
                                                        println!("[Backend] {}", line);
                                                    }
                                                }
                                            });
                                        }

                                        // Capture stderr
                                        if let Some(stderr) = child.stderr.take() {
                                            use std::io::{BufRead, BufReader};
                                            std::thread::spawn(move || {
                                                let reader = BufReader::new(stderr);
                                                for line in reader.lines() {
                                                    if let Ok(line) = line {
                                                        eprintln!("[Backend] {}", line);
                                                    }
                                                }
                                            });
                                        }

                                        // Store the child process for cleanup
                                        app.manage(BackendProcess(Mutex::new(Some(child))));

                                        println!("[Tauri] Backend will be available at http://localhost:{}", config.local_port);
                                        println!("[Tauri] Waiting 3 seconds for backend to start...");
                                        std::thread::sleep(std::time::Duration::from_secs(3));
                                    }
                                    Err(e) => {
                                        eprintln!("[Tauri] Failed to spawn backend: {}", e);
                                        eprintln!("[Tauri] Make sure 'uv' is installed and the backend directory exists");
                                    }
                                }
                            }
                            _ => {
                                eprintln!("[Tauri] 'uv' command not found!");
                                eprintln!("[Tauri] Please install uv: https://github.com/astral-sh/uv");
                            }
                        }
                    }
                }
                "localhost" => {
                    println!("[Tauri] Using localhost backend at http://localhost:{}", config.local_port);
                    println!("[Tauri] Make sure the backend is running: cd backend && uv run python app/main.py");
                    // Initialize empty BackendProcess state
                    app.manage(BackendProcess(Mutex::new(None)));
                }
                "remote" => {
                    println!("[Tauri] Using remote backend: {}", config.remote_url);
                    // Initialize empty BackendProcess state
                    app.manage(BackendProcess(Mutex::new(None)));
                }
                _ => {
                    println!("[Tauri] Unknown backend mode: {}. Defaulting to localhost:8000", config.mode);
                    // Initialize empty BackendProcess state
                    app.manage(BackendProcess(Mutex::new(None)));
                }
            }

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            backend_status,
            get_backend_config,
            set_backend_config,
            get_backend_url,
            set_remote_backend
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
