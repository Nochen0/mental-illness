use std::{path::PathBuf, sync::Mutex, time::Duration};

use serde::Serialize;
use serde_json::Value;
use tauri::{AppHandle, Manager};
use tauri_plugin_shell::{
    process::{Command, CommandChild, CommandEvent},
    ShellExt,
};

#[derive(Default)]
pub struct AgentProcess(Mutex<Inner>);

#[derive(Default)]
struct Inner {
    // dropping the child closes its stdin, which tells the agent to exit
    child: Option<CommandChild>,
    error: Option<String>,
    run: u64,
}

// dev runs the agent from source, so edits restart it without recompiling the sidecar
#[cfg(debug_assertions)]
fn command(app: &AppHandle) -> Result<Command, tauri_plugin_shell::Error> {
    // bun only watches files under its working directory, and packages/protocol must be included
    let root = concat!(env!("CARGO_MANIFEST_DIR"), "/../../..");
    Ok(app
        .shell()
        .command("bun")
        .args(["--watch", "--no-clear-screen", "apps/agent/src/main.ts"])
        .current_dir(root))
}

#[cfg(not(debug_assertions))]
fn command(app: &AppHandle) -> Result<Command, tauri_plugin_shell::Error> {
    app.shell().sidecar("agent")
}

pub fn start(app: &AppHandle) {
    let state = app.state::<AgentProcess>();
    let mut inner = state.0.lock().unwrap();
    if inner.child.is_some() {
        return;
    }
    let spawned = command(app).and_then(|command| command.args(["run", "--exit-with-parent"]).spawn());
    let (mut events, child) = match spawned {
        Ok(spawned) => spawned,
        Err(err) => {
            inner.error = Some(err.to_string());
            return;
        }
    };
    inner.run += 1;
    inner.child = Some(child);
    inner.error = None;
    let run = inner.run;
    let app = app.clone();
    tauri::async_runtime::spawn(async move {
        let mut last = String::new();
        // the pipes must be drained for as long as the agent runs
        while let Some(event) = events.recv().await {
            if let CommandEvent::Stderr(line) = event {
                let line = String::from_utf8_lossy(&line).trim().to_string();
                if !line.is_empty() {
                    last = line;
                }
            }
        }
        let state = app.state::<AgentProcess>();
        let mut inner = state.0.lock().unwrap();
        if inner.run == run {
            inner.child = None;
            inner.error = Some(if last.is_empty() { "The agent stopped.".into() } else { last });
        }
    });
}

pub fn stop(app: &AppHandle) {
    let child = app.state::<AgentProcess>().0.lock().unwrap().child.take();
    if let Some(child) = child {
        let _ = child.kill();
    }
}

// same rules as resolveConfigDir in apps/agent/src/config/paths.ts
pub fn config_dir() -> PathBuf {
    let var = |name: &str| std::env::var_os(name).filter(|v| !v.is_empty()).map(PathBuf::from);
    if let Some(dir) = var("LOL_REMOTE_CONFIG_DIR") {
        return dir;
    }
    let base = if cfg!(windows) {
        var("APPDATA").unwrap_or_else(|| var("USERPROFILE").unwrap_or_default().join("AppData").join("Roaming"))
    } else {
        var("XDG_CONFIG_HOME").unwrap_or_else(|| var("HOME").unwrap_or_default().join(".config"))
    };
    base.join("lol-remote")
}

fn control_port() -> u16 {
    std::fs::read_to_string(config_dir().join("config.json"))
        .ok()
        .and_then(|text| serde_json::from_str::<Value>(&text).ok())
        .and_then(|config| config.get("controlPort")?.as_u64())
        .and_then(|port| u16::try_from(port).ok())
        .unwrap_or(8766)
}

#[derive(Serialize)]
pub struct Reply {
    status: u16,
    body: Value,
}

// The request is made here, not in the webview: the control token never reaches page code and no Origin is sent.
fn request(method: &str, path: &str, body: Option<Value>) -> Result<Reply, String> {
    let token = std::fs::read_to_string(config_dir().join("control-token")).map_err(|e| e.to_string())?;
    let auth = format!("Bearer {}", token.trim());
    let url = format!("http://127.0.0.1:{}{path}", control_port());
    let http: ureq::Agent = ureq::Agent::config_builder()
        .http_status_as_error(false)
        .proxy(None)
        .timeout_global(Some(Duration::from_secs(5)))
        .build()
        .into();
    let body = body.map(|b| b.to_string()).unwrap_or_default();
    let response = match method {
        "GET" => http.get(&url).header("authorization", &auth).call(),
        "DELETE" => http.delete(&url).header("authorization", &auth).call(),
        "POST" => http.post(&url).header("authorization", &auth).send(body),
        "PUT" => http.put(&url).header("authorization", &auth).send(body),
        _ => return Err(format!("unsupported method {method}")),
    };
    let mut response = response.map_err(|e| e.to_string())?;
    let status = response.status().as_u16();
    let text = response.body_mut().read_to_string().map_err(|e| e.to_string())?;
    Ok(Reply { status, body: serde_json::from_str(&text).unwrap_or(Value::Null) })
}

#[tauri::command]
pub async fn agent_request(method: String, path: String, body: Option<Value>) -> Result<Reply, String> {
    tauri::async_runtime::spawn_blocking(move || request(&method, &path, body))
        .await
        .map_err(|e| e.to_string())?
}

// why the bundled agent is not running; null while it is
#[tauri::command]
pub fn agent_error(state: tauri::State<'_, AgentProcess>) -> Option<String> {
    state.0.lock().unwrap().error.clone()
}

#[tauri::command]
pub fn restart_agent(app: AppHandle) {
    stop(&app);
    start(&app);
}
