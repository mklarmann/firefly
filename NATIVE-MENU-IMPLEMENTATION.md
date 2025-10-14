# Native Menu Bar Implementation Guide

## Overview

This document explains how to add a native menu bar (macOS/Windows/Linux) for configuring the backend mode in Activity Browser.

## Proposed Menu Structure

```
macOS:
Activity Browser
├── About Activity Browser
├── ───────────────────────
├── Preferences...        ⌘,
│   └── [Opens backend config dialog]
├── ───────────────────────
├── Hide Activity Browser ⌘H
├── Hide Others          ⌥⌘H
├── Show All
├── ───────────────────────
└── Quit Activity Browser ⌘Q

Settings
├── Backend Configuration
│   ├── ☑ Use Local Backend (Bundled)
│   └── ☐ Use Remote Server...
└── ───────────────────────

Windows/Linux:
File
├── Settings...
├── ───────────────────────
└── Exit

Settings
├── Backend Configuration
│   ├── ☑ Use Local Backend (Bundled)
│   └── ☐ Use Remote Server...
└── ───────────────────────
```

## Current Implementation Status

### ✅ Implemented
- Backend configuration struct (`BackendConfig`)
- Tauri commands for get/set config
- Sidecar launching logic based on mode
- Dialog plugin dependency added to Cargo.toml
- Complete native menu structure (Activity Browser + Settings menus)
- Menu event handlers for all menu items
- Config persistence to disk (`~/.config/activity-browser/config.json`)
- Config loading on app startup
- Checkmarks to indicate current backend mode
- Dialog for backend configuration instructions

### ⚠️ Limited (Known Limitations)
- **Text input dialog**: Tauri 2.0 RC doesn't have a built-in text input dialog yet, so remote URL configuration currently shows instructions to manually edit the config file. This will be improved in a future update with a proper settings window with text inputs.

### ✅ Fully Functional
- Local backend mode switching
- Remote backend configuration (via manual config file edit)
- Config persistence across app restarts
- Menu items with keyboard shortcuts (⌘,  for Preferences)
- Standard macOS menu items (About, Hide, Show All, Quit)

## Simple Test Approach (Current)

For development/testing, you can manually change the backend mode by editing the Rust code:

### Option 1: Hardcode Remote URL

Edit `src-tauri/src/main.rs` line 23-27:

```rust
impl Default for BackendConfig {
    fn default() -> Self {
        Self {
            mode: "remote".to_string(),  // Change to "remote"
            remote_url: "https://your-server.com".to_string(),  // Your URL
            local_port: 8000,
        }
    }
}
```

Then restart: `npm run tauri dev`

### Option 2: Environment Variable

Set an environment variable before running:

```bash
BACKEND_MODE=remote BACKEND_URL=https://your-server.com npm run tauri dev
```

(Requires adding env var support to main.rs)

## Full Native Menu Implementation (To Do)

Here's the complete implementation needed in `main.rs`:

```rust
fn create_menu(app: &tauri::AppHandle) -> Result<Menu<tauri::Wry>, tauri::Error> {
    let app_menu = Submenu::with_items(
        app,
        "Activity Browser",
        true,
        &[
            &MenuItem::with_id(app, "about", "About Activity Browser", true, None::<&str>)?,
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

    let settings_menu = Submenu::with_items(
        app,
        "Settings",
        true,
        &[
            &MenuItem::with_id(app, "backend-local", "☑ Use Local Backend", true, None::<&str>)?,
            &MenuItem::with_id(app, "backend-remote", "☐ Use Remote Server...", true, None::<&str>)?,
        ],
    )?;

    Menu::with_items(app, &[&app_menu, &settings_menu])
}

// In main(), add menu event handler:
fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            // Create and set menu
            let menu = create_menu(&app.handle())?;
            app.set_menu(menu)?;

            // Menu event handler
            app.on_menu_event(|app, event| {
                match event.id().as_ref() {
                    "preferences" => {
                        // Open preferences dialog
                        println!("Open preferences");
                    }
                    "backend-local" => {
                        let config = BackendConfig {
                            mode: "local".to_string(),
                            remote_url: "http://localhost:8000".to_string(),
                            local_port: 8000,
                        };
                        // Save config and restart app
                        println!("Switched to local backend");
                        app.dialog()
                            .message("Backend mode changed to Local. Please restart the application.")
                            .title("Restart Required")
                            .buttons(MessageDialogButtons::Ok)
                            .show(|_| {});
                    }
                    "backend-remote" => {
                        // Show dialog to enter remote URL
                        app.dialog()
                            .message("Enter remote server URL:")
                            .title("Remote Backend Configuration")
                            .show(|result| {
                                if let Some(url) = result {
                                    let config = BackendConfig {
                                        mode: "remote".to_string(),
                                        remote_url: url,
                                        local_port: 8000,
                                    };
                                    // Save config
                                    println!("Switched to remote backend: {}", url);
                                }
                            });
                    }
                    _ => {}
                }
            });

            // ... rest of setup code
            Ok(())
        })
        // ... rest of builder
}
```

## Config Persistence Implementation

Save/load config from file:

```rust
use std::fs;
use std::path::PathBuf;

fn get_config_path() -> Result<PathBuf, Box<dyn std::error::Error>> {
    let config_dir = tauri::api::path::config_dir()
        .ok_or("Could not find config directory")?;
    let app_config_dir = config_dir.join("activity-browser");
    fs::create_dir_all(&app_config_dir)?;
    Ok(app_config_dir.join("config.json"))
}

fn load_config() -> BackendConfig {
    match get_config_path() {
        Ok(path) => {
            if let Ok(contents) = fs::read_to_string(path) {
                if let Ok(config) = serde_json::from_str::<BackendConfig>(&contents) {
                    return config;
                }
            }
        }
        Err(e) => eprintln!("Error getting config path: {}", e),
    }
    BackendConfig::default()
}

fn save_config(config: &BackendConfig) -> Result<(), Box<dyn std::error::Error>> {
    let path = get_config_path()?;
    let contents = serde_json::to_string_pretty(config)?;
    fs::write(path, contents)?;
    Ok(())
}

// Update commands:
#[tauri::command]
fn get_backend_config() -> BackendConfig {
    load_config()  // Instead of BackendConfig::default()
}

#[tauri::command]
fn set_backend_config(config: BackendConfig) -> Result<String, String> {
    save_config(&config).map_err(|e| e.to_string())?;
    Ok(format!("Backend mode set to: {}. Please restart the application.", config.mode))
}
```

## User Experience Flow

### Scenario 1: Change to Remote Server

1. User opens app (default: local mode)
2. User clicks: **Settings → Backend Configuration → Use Remote Server...**
3. Dialog appears: "Enter remote server URL:"
4. User enters: `https://brightway.company.com`
5. Config saved to `~/.config/activity-browser/config.json`
6. Alert: "Backend mode changed. Please restart."
7. User quits and relaunches app
8. App connects to remote server

### Scenario 2: Switch Back to Local

1. User clicks: **Settings → Backend Configuration → Use Local Backend**
2. Config saved (mode: "local")
3. Alert: "Backend mode changed. Please restart."
4. User quits and relaunches app
5. App starts bundled Python backend automatically

## Alternative: Settings Window (Easier Implementation)

If native menus prove complex, consider a settings window instead:

```rust
// Add window in tauri.conf.json
"windows": [
  {
    "title": "Activity Browser",
    "width": 1400,
    "height": 900
  },
  {
    "label": "settings",
    "title": "Settings",
    "width": 600,
    "height": 400,
    "visible": false,
    "center": true
  }
]

// Open from menu:
#[tauri::command]
fn open_settings(app: tauri::AppHandle) {
    if let Some(window) = app.get_webview_window("settings") {
        window.show().unwrap();
        window.set_focus().unwrap();
    }
}
```

Then create a React settings page that calls the Tauri commands.

## Recommended Next Steps

Given the complexity, I recommend this phased approach:

### Phase 1: Quick Test (Now)
- Manually edit `BackendConfig::default()` in main.rs
- Test with different URLs
- Verify sidecar vs remote connection works

### Phase 2: Simple UI (Next)
- Create a Settings page in React
- Use Tauri commands to get/set config
- Add "Restart Required" message

### Phase 3: Native Menu (Later)
- Implement full native menu
- Add menu event handlers
- Polish UX with native dialogs

### Phase 4: Production (Final)
- Add config persistence to disk
- Auto-reload on config change (if possible)
- Add connection status indicator

## Testing Commands

Test the Tauri commands from browser console (when running in dev mode):

```javascript
// Get current config
await window.__TAURI__.core.invoke('get_backend_config')

// Set remote mode
await window.__TAURI__.core.invoke('set_backend_config', {
  config: {
    mode: 'remote',
    remote_url: 'https://your-server.com',
    local_port: 8000
  }
})

// Get backend URL
await window.__TAURI__.core.invoke('get_backend_url', {
  config: {
    mode: 'local',
    remote_url: '',
    local_port: 8000
  }
})
```

## Files Modified

- `frontend/src-tauri/Cargo.toml` - Added `tauri-plugin-dialog`
- `frontend/src-tauri/src/main.rs` - Added menu/dialog imports
- `frontend/src-tauri/icons/*` - Regenerated with firefly-3.png

## Next Implementation Priority

**Recommended: Start with Phase 2 (Simple UI) before implementing native menus.**

A React-based settings page is easier to implement and test, and can be enhanced with native menus later.
