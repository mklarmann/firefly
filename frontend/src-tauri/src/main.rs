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
                    // Check if sidecar binary exists (production mode)
                    #[cfg(not(debug_assertions))]
                    {
                        match app.shell().sidecar("activity-browser-backend") {
                            Ok(sidecar_command) => {
                                // Spawn the backend process
                                match sidecar_command.spawn() {
                                    Ok((mut rx, child)) => {
                                        println!("[Tauri] Started bundled backend sidecar on port {}", config.local_port);

                                        // Store the child process for cleanup on exit
                                        app.manage(BackendProcess(Mutex::new(Some(child))));

                                        // Monitor backend output
                                        tauri::async_runtime::spawn(async move {
                                            use tauri_plugin_shell::process::CommandEvent;
                                            while let Some(event) = rx.recv().await {
                                                match event {
                                                    CommandEvent::Stdout(line) => {
                                                        println!("[Backend] {}", String::from_utf8_lossy(&line));
                                                    }
                                                    CommandEvent::Stderr(line) => {
                                                        eprintln!("[Backend] {}", String::from_utf8_lossy(&line));
                                                    }
                                                    CommandEvent::Terminated(status) => {
                                                        println!("[Backend] Process terminated: {:?}", status);
                                                        break;
                                                    }
                                                    _ => {}
                                                }
                                            }
                                        });
                                    }
                                    Err(e) => {
                                        eprintln!("[Tauri] Failed to spawn backend sidecar: {}", e);
                                    }
                                }
                            }
                            Err(e) => {
                                eprintln!("[Tauri] Sidecar binary not found: {}", e);
                            }
                        }
                    }

                    // In development, bundled mode works like localhost
                    #[cfg(debug_assertions)]
                    {
                        println!("[Tauri Dev] Bundled mode - expecting backend at http://localhost:{}", config.local_port);
                        println!("[Tauri Dev] Start backend manually: cd backend && uv run python app/main.py");
                    }
                }
                "localhost" => {
                    println!("[Tauri] Using localhost backend at http://localhost:{}", config.local_port);
                    println!("[Tauri] Make sure the backend is running: cd backend && uv run python app/main.py");
                }
                "remote" => {
                    println!("[Tauri] Using remote backend: {}", config.remote_url);
                }
                _ => {
                    println!("[Tauri] Unknown backend mode: {}. Defaulting to localhost:8000", config.mode);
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
