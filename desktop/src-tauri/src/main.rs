// Prevents an extra console window on Windows in release builds.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

//! Desktop offline engine: a bundled `llama-server` sidecar.
#![allow(dead_code)]

use serde::Serialize;
use std::collections::HashMap;
use std::io::Read;
use std::net::TcpListener;
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::Mutex;
use tauri::{AppHandle, Manager, State};

const PORT: u16 = 18765;

struct ServerState {
    child: Option<Child>,
    model: String,
}

type Shared = Mutex<ServerState>;

#[derive(Serialize)]
struct PcModel {
    name: String,
    bytes: u64,
    modified: u64,
}

#[derive(Serialize)]
struct ServerStatus {
    running: bool,
    model: String,
    port: u16,
    sidecar: bool,
}

fn models_dir(app: &AppHandle) -> PathBuf {
    let dir = app
        .path()
        .app_data_dir()
        .unwrap_or_else(|_| std::env::temp_dir())
        .join("models");
    let _ = std::fs::create_dir_all(&dir);
    dir
}

fn free_port() -> u16 {
    TcpListener::bind(("127.0.0.1", 0))
        .ok()
        .and_then(|l| l.local_addr().ok())
        .map(|a| a.port())
        .unwrap_or(PORT)
}

fn sidecar_candidates(app: &AppHandle) -> Vec<PathBuf> {
    let mut out = Vec::new();
    if let Ok(res) = app.path().resource_dir() {
        out.push(res.join("llama-server.exe"));
        out.push(res.join("llama-server"));
    }
    if let Ok(exe) = std::env::current_exe() {
        if let Some(dir) = exe.parent() {
            out.push(dir.join("llama-server.exe"));
            out.push(dir.join("llama-server"));
        }
    }
    out
}

fn find_sidecar(app: &AppHandle) -> Option<PathBuf> {
    sidecar_candidates(app).into_iter().find(|p| p.exists())
}

fn kill_child(state: &Shared) {
    if let Ok(mut s) = state.lock() {
        if let Some(mut child) = s.child.take() {
            let _ = child.kill();
            let _ = child.wait();
        }
        s.model.clear();
    }
}

fn server_healthy(port: u16) -> bool {
    let mut stream = match std::net::TcpStream::connect(("127.0.0.1", port)) {
        Ok(s) => s,
        Err(_) => return false,
    };
    use std::io::Write;
    let _ = stream.set_read_timeout(Some(std::time::Duration::from_secs(2)));
    let _ = write!(stream, "GET /health HTTP/1.1\r\nHost: 127.0.0.1\r\nConnection: close\r\n\r\n");
    let mut buf = [0u8; 512];
    match stream.read(&mut buf) {
        Ok(n) => String::from_utf8_lossy(&buf[..n]).contains("200"),
        Err(_) => false,
    }
}

#[tauri::command]
fn pc_list_models(app: AppHandle) -> Vec<PcModel> {
    let dir = models_dir(&app);
    let mut out = Vec::new();
    if let Ok(entries) = std::fs::read_dir(&dir) {
        for e in entries.flatten() {
            let p = e.path();
            let name = match p.file_name().and_then(|n| n.to_str()) {
                Some(n) => n.to_string(),
                None => continue,
            };
            if !name.to_lowercase().ends_with(".gguf") {
                continue;
            }
            if let Ok(m) = e.metadata() {
                let modified = m
                    .modified()
                    .ok()
                    .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
                    .map(|d| d.as_millis() as u64)
                    .unwrap_or(0);
                out.push(PcModel {
                    name,
                    bytes: m.len(),
                    modified,
                });
            }
        }
    }
    out.sort_by(|a, b| a.name.cmp(&b.name));
    out
}

#[tauri::command]
fn pc_models_dir(app: AppHandle) -> String {
    models_dir(&app).to_string_lossy().to_string()
}

#[tauri::command]
fn pc_server_status(app: AppHandle, state: State<'_, Shared>) -> ServerStatus {
    let (running, model) = match state.lock() {
        Ok(s) => (s.child.is_some(), s.model.clone()),
        Err(_) => (false, String::new()),
    };
    ServerStatus {
        running: running && server_healthy(PORT),
        model,
        port: PORT,
        sidecar: find_sidecar(&app).is_some(),
    }
}

#[tauri::command]
fn pc_load_model(app: AppHandle, state: State<'_, Shared>, name: String) -> Result<ServerStatus, String> {
    if name.is_empty() || name.contains('/') || name.contains('\\') || name.contains("..") {
        return Err("Invalid model name".into());
    }
    let bin = find_sidecar(&app).ok_or("llama-server sidecar not bundled")?;
    let model_path = models_dir(&app).join(&name);
    if !model_path.exists() {
        return Err(format!("Model file not found: {name}"));
    }
    kill_child(&state);
    let port = PORT;
    if server_healthy(port) {
        // Something else already answers on the port; don't fight it.
        return Err(format!("Port {port} is already in use by another server"));
    }
    let mut child = Command::new(&bin)
        .args([
            "-m",
            &model_path.to_string_lossy(),
            "--host",
            "127.0.0.1",
            "--port",
            &port.to_string(),
            "-c",
            "8192",
            "--mmap",
        ])
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()
        .map_err(|e| format!("Failed to start llama-server: {e}"))?;
    if let Ok(mut s) = state.lock() {
        s.child = Some(child);
        s.model = name.clone();
    } else {
        let _ = child.kill();
        return Err("Server state locked".into());
    }
    for _ in 0..60 {
        if server_healthy(port) {
            return Ok(ServerStatus {
                running: true,
                model: name,
                port,
                sidecar: true,
            });
        }
        std::thread::sleep(std::time::Duration::from_millis(500));
    }
    kill_child(&state);
    Err("llama-server did not become healthy within 30s".into())
}

#[tauri::command]
fn pc_stop_server(state: State<'_, Shared>) -> ServerStatus {
    kill_child(&state);
    ServerStatus {
        running: false,
        model: String::new(),
        port: PORT,
        sidecar: false,
    }
}

#[tauri::command]
fn pc_download_model(app: AppHandle, url: String, name: String) -> Result<String, String> {
    if name.is_empty() || name.contains('/') || name.contains('\\') || name.contains("..") {
        return Err("Invalid model name".into());
    }
    if !name.to_lowercase().ends_with(".gguf") {
        return Err("Model file must end with .gguf".into());
    }
    if !url.starts_with("https://") {
        return Err("Only https:// model URLs are allowed".into());
    }
    let dest = models_dir(&app).join(&name);
    let part = dest.with_extension("gguf.part");
    // Resume: keep any partial file and ask the server for the rest.
    let have = std::fs::metadata(&part).map(|m| m.len()).unwrap_or(0);
    let mut cmd = if cfg!(windows) {
        let mut c = Command::new("curl.exe");
        c.args(["-L", "--fail", "--retry", "3", "-C", "-", "-o"]).arg(&part).arg(&url);
        c
    } else {
        let mut c = Command::new("curl");
        c.args(["-L", "--fail", "--retry", "3", "-C", "-", "-o"]).arg(&part).arg(&url);
        c
    };
    cmd.stdout(Stdio::null()).stderr(Stdio::null());
    let status = cmd.status().map_err(|e| format!("Download failed to start: {e}"))?;
    if !status.success() {
        return Err("Download failed (curl)".into());
    }
    // Verify the GGUF magic before publishing the file.
    let mut f = std::fs::File::open(&part).map_err(|e| e.to_string())?;
    let mut magic = [0u8; 4];
    use std::io::Read as _;
    f.read_exact(&mut magic).map_err(|_| "Downloaded file is empty".to_string())?;
    if &magic != b"GGUF" {
        let _ = std::fs::remove_file(&part);
        return Err("Downloaded file is not a GGUF model".into());
    }
    if dest.exists() {
        let _ = std::fs::remove_file(&dest);
    }
    std::fs::rename(&part, &dest).map_err(|e| e.to_string())?;
    Ok(name)
}

#[tauri::command]
fn pc_delete_model(app: AppHandle, state: State<'_, Shared>, name: String) -> Result<bool, String> {
    if name.is_empty() || name.contains('/') || name.contains('\\') || name.contains("..") {
        return Err("Invalid model name".into());
    }
    let active = state.lock().map(|s| s.model == name).unwrap_or(false);
    if active {
        kill_child(&state);
    }
    let p = models_dir(&app).join(&name);
    Ok(p.exists() && std::fs::remove_file(&p).is_ok())
}

fn main() {
    // Prevents an extra console window on Windows in release builds.
    tauri::Builder::default()
        .manage(Mutex::new(ServerState {
            child: None,
            model: String::new(),
        }) as Shared)
        .invoke_handler(tauri::generate_handler![
            pc_list_models,
            pc_models_dir,
            pc_server_status,
            pc_load_model,
            pc_stop_server,
            pc_download_model,
            pc_delete_model
        ])
        .run(tauri::generate_context!())
        .expect("error while running Mr.Robot");
}
