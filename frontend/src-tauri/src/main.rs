// Prevents additional console window on Windows in release
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use tauri::Manager;
use tauri_plugin_shell::ShellExt;
use std::sync::Mutex;
use std::process::Child;

// State to hold the backend process
struct BackendProcess(Mutex<Option<Child>>);

// Command to get backend status (optional)
#[tauri::command]
fn backend_status() -> String {
    "Backend is running".to_string()
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .setup(|app| {
            // Get the sidecar command
            let sidecar_command = app.shell().sidecar("activity-browser-backend")?;

            // Spawn the backend process
            let (mut rx, child) = sidecar_command
                .spawn()
                .expect("Failed to spawn backend sidecar");

            // Store the child process for cleanup on exit
            app.manage(BackendProcess(Mutex::new(Some(child))));

            // Log backend output in development
            #[cfg(debug_assertions)]
            tauri::async_runtime::spawn(async move {
                use tauri_plugin_shell::process::CommandEvent;
                while let Some(event) = rx.recv().await {
                    match event {
                        CommandEvent::Stdout(line) => {
                            println!("[Backend stdout] {}", String::from_utf8_lossy(&line));
                        }
                        CommandEvent::Stderr(line) => {
                            eprintln!("[Backend stderr] {}", String::from_utf8_lossy(&line));
                        }
                        CommandEvent::Terminated(status) => {
                            println!("[Backend] Process terminated with status: {:?}", status);
                            break;
                        }
                        _ => {}
                    }
                }
            });

            Ok(())
        })
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { .. } = event {
                // Cleanup: kill backend process when window closes
                let app_handle = window.app_handle();
                if let Some(backend) = app_handle.try_state::<BackendProcess>() {
                    if let Ok(mut process) = backend.0.lock() {
                        if let Some(mut child) = process.take() {
                            let _ = child.kill();
                        }
                    }
                }
            }
        })
        .invoke_handler(tauri::generate_handler![backend_status])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
