use tauri::AppHandle;
use tauri_plugin_updater::{Update, UpdaterExt};

use crate::agent;

pub const UPDATED_FLAG: &str = "--updated";

async fn find(app: &AppHandle) -> Result<Option<Update>, String> {
    let handle = app.clone();
    app.updater_builder()
        // the installer hands trailing arguments to the app it relaunches
        .installer_arg(UPDATED_FLAG)
        // Windows exits here without RunEvent::Exit, and a running agent.exe can't be replaced
        .on_before_exit(move || {
            agent::stop(&handle);
            handle.cleanup_before_exit();
        })
        .build()
        .map_err(|e| e.to_string())?
        .check()
        .await
        .map_err(|e| e.to_string())
}

#[derive(serde::Serialize)]
pub struct Offer {
    version: String,
    notes: Option<String>,
    date: Option<String>,
}

// the update on offer; null when up to date, and always in dev builds
#[tauri::command]
pub async fn check_update(app: AppHandle) -> Result<Option<Offer>, String> {
    if cfg!(debug_assertions) {
        return Ok(None);
    }
    Ok(find(&app).await?.map(|update| Offer {
        date: update.raw_json["pub_date"].as_str().map(Into::into),
        notes: update.body,
        version: update.version,
    }))
}

// on Windows this only returns if the update failed
#[tauri::command]
pub async fn install_update(app: AppHandle) -> Result<(), String> {
    let update = find(&app).await?.ok_or("This update is no longer available.")?;
    let result = update.download_and_install(|_, _| {}, || {}).await;
    // the agent is already stopped if launching the installer is what failed
    agent::start(&app);
    result.map_err(|e| e.to_string())
}
