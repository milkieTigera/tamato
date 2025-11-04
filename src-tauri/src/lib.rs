// 声明我们的新模块
pub mod commands;
pub mod state;

// use state::AppState; // 从我们的 state 模块导入
use std::sync::{Arc, Mutex};
// use tauri::Manager;

use crate::state::{AppState, TimerState};

// 定义的 'run' 函数, 将被 main.rs 调用
pub fn run() {
    // 初始化状态 (使用 state.rs 中定义的 Default)
    let app_state = AppState(Arc::new(Mutex::new(TimerState::default())));

    tauri::Builder::default()
        .plugin(tauri_plugin_store::Builder::new().build())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_store::Builder::default().build())
        // 1. 注册状态，使其在命令中可用
        .manage(app_state)
        // 2. 注册我们的命令
        // 从 commands.rs 模块中拉取
        .invoke_handler(tauri::generate_handler![
            commands::start_timer,
            commands::pause_timer,
            commands::reset_timer,
            commands::get_initial_state // (TODO: commands::get_settings, commands::save_settings)
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
