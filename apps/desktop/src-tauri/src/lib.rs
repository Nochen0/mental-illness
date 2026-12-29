mod agent;
mod updates;

use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Manager, RunEvent, WindowEvent,
};
use tauri_plugin_autostart::ManagerExt;

const HIDDEN_FLAG: &str = "--hidden";

fn show_window(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.unminimize();
        let _ = window.show();
        let _ = window.set_focus();
    }
}

#[tauri::command]
fn autostart_enabled(app: AppHandle) -> Result<bool, String> {
    app.autolaunch().is_enabled().map_err(|e| e.to_string())
}

#[tauri::command]
fn set_autostart(app: AppHandle, enabled: bool) -> Result<(), String> {
    let auto = app.autolaunch();
    let result = if enabled { auto.enable() } else { auto.disable() };
    result.map_err(|e| e.to_string())
}

// on at first launch only, so switching it off stays off; dev builds never register themselves
fn enable_autostart_once(app: &AppHandle) {
    if cfg!(debug_assertions) {
        return;
    }
    let Ok(dir) = app.path().app_config_dir() else { return };
    let marker = dir.join("autostart-initialized");
    if marker.exists() || set_autostart(app.clone(), true).is_err() {
        return;
    }
    let _ = std::fs::create_dir_all(&dir).and_then(|_| std::fs::write(marker, ""));
}

#[tauri::command]
fn open_log_folder() -> Result<(), String> {
    let opener = if cfg!(windows) { "explorer" } else { "xdg-open" };
    std::process::Command::new(opener)
        .arg(agent::config_dir())
        .spawn()
        .map(drop)
        .map_err(|e| e.to_string())
}

pub fn run() {
    tauri::Builder::default()
        // must stay the first plugin
        .plugin(tauri_plugin_single_instance::init(|app, _, _| show_window(app)))
        .plugin(tauri_plugin_autostart::Builder::new().args([HIDDEN_FLAG]).build())
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .manage(agent::AgentProcess::default())
        .invoke_handler(tauri::generate_handler![
            agent::agent_request,
            agent::agent_error,
            agent::restart_agent,
            autostart_enabled,
            set_autostart,
            open_log_folder,
            updates::check_update,
            updates::install_update
        ])
        .setup(|app| {
            let open = MenuItem::with_id(app, "open", "Open", true, None::<&str>)?;
            let quit = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
            let mut tray = TrayIconBuilder::new()
                .tooltip("Mental Illness")
                .menu(&Menu::with_items(app, &[&open, &quit])?)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "open" => show_window(app),
                    "quit" => app.exit(0),
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = event {
                        show_window(tray.app_handle());
                    }
                });
            if let Some(icon) = app.default_window_icon() {
                tray = tray.icon(icon.clone());
            }
            tray.build(app)?;
            enable_autostart_once(app.handle());
            agent::start(app.handle());
            // an app started at login is relaunched with its --hidden after an update
            if std::env::args().any(|a| a == updates::UPDATED_FLAG) || !std::env::args().any(|a| a == HIDDEN_FLAG) {
                show_window(app.handle());
            }
            Ok(())
        })
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                api.prevent_close();
                let _ = window.hide();
            }
        })
        .build(tauri::generate_context!())
        .expect("failed to start")
        .run(|app, event| {
            if let RunEvent::Exit = event {
                agent::stop(app);
            }
        });
}
