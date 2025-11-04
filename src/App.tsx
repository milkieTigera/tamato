import { useState, useEffect } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import {
  isPermissionGranted,
  requestPermission,
  sendNotification,
} from '@tauri-apps/plugin-notification';


// 前端的 TimerMode 类型
enum TimerMode {
  Work = 'Work',
  ShortBreak = 'ShortBreak',
  LongBreak = 'LongBreak',
}

// 前端的 TimerState 类型
interface TimerState {
  remaining_time: number; // in seconds
  is_running: boolean;
  mode: TimerMode;
  pomodoro_count: number;
  work_duration: number;
  short_break_duration: number;
  long_break_duration: number;
  long_break_interval: number;
}

// --- Helper Functions ---

/**
 * 格式化秒数为 MM:SS
 */
function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

/**
 * 根据模式返回 UI 颜色
 */
function getThemeColor(mode: TimerMode): string {
  switch (mode) {
    case TimerMode.Work:
      return 'bg-red-500';
    case TimerMode.ShortBreak:
      return 'bg-green-500';
    case TimerMode.LongBreak:
      return 'bg-blue-500';
    default:
      return 'bg-gray-500';
  }
}

/**
 * 根据模式返回 UI 文本
 */
function getModeText(mode: TimerMode): string {
  switch (mode) {
    case TimerMode.Work:
      return 'working';
    case TimerMode.ShortBreak:
      return 'short break';
    case TimerMode.LongBreak:
      return 'long break';
    default:
      return 'Pomodoro';
  }
}


// --- 主应用组件 ---

function App() {
  const [timerState, setTimerState] = useState<TimerState | null>(null);

  // 效果：在应用加载时请求通知权限
  useEffect(() => {
    const setupNotifications = async () => {
      let permissionGranted = await isPermissionGranted();
      if (!permissionGranted) {
        console.log('Requesting notification permission...');
        const permission = await requestPermission();
        permissionGranted = permission === 'granted';
      }
      if (permissionGranted) {
        console.log('Notification permission granted.');
      } else {
        console.warn('Notification permission was not granted.');
      }
    };

    setupNotifications();
  }, []);

  // 1. 在应用启动时，获取初始状态并设置监听器
  useEffect(() => {
    let unlistenTime: (() => void) | undefined;
    let unlistenMode: (() => void) | undefined;

    async function setupListeners() {
      // 监听来自 Rust 的时间更新
      unlistenTime = await listen<TimerState>('time_update', (event) => {
        setTimerState(event.payload);
      });
      
      // 监听来自 Rust 的模式变更
      unlistenMode = await listen<TimerState>('mode_changed', (event) => {
        setTimerState(event.payload);
      });
    }

    // 获取初始状态
    invoke<TimerState>('get_initial_state')
      .then((initialState) => {
        setTimerState(initialState);
      })
      .catch(console.error);

    setupListeners();

    // 清理函数：在组件卸载时移除监听器
    return () => {
      if (unlistenTime) unlistenTime();
      if (unlistenMode) unlistenMode();
    };
  }, []); // 空依赖数组, 确保只运行一次

  // --- 事件处理 ---
  const handleStart = () => {
    invoke('start_timer');
  };

  const handlePause = () => {
    invoke('pause_timer');
  };

  const handleReset = () => {
    invoke('reset_timer');
  };

  // --- 渲染 ---
  if (!timerState) {
    // 加载中...
    return <div className="flex items-center justify-center h-full bg-neutral-900">...</div>;
  }

  // 主 UI
  const { remaining_time, is_running, mode, pomodoro_count } = timerState;
  const themeColor = getThemeColor(mode);

  return (
    <div className={`flex flex-col items-center justify-between h-full w-full p-8 transition-colors duration-500 ${themeColor}`}>
      {/* 顶部: 模式和周期计数 */}
      <div className="flex flex-col items-center">
        <h1 className="text-2xl font-bold text-white shadow-sm">{getModeText(mode)}</h1>
        <span className="text-sm text-white/80">
          completed: {pomodoro_count}
        </span>
      </div>

      {/* 中间: 计时器 */}
      <div className="flex items-center justify-center">
        <h2 className="text-8xl font-bold text-white text-center w-full font-mono shadow-lg"
            style={{ textShadow: '2px 2px 4px rgba(0,0,0,0.2)' }}>
          {formatTime(remaining_time)}
        </h2>
      </div>

      {/* 底部: 控制按钮 */}
      <div className="flex space-x-4">
        {/* 开始/暂停 切换按钮 */}
        {!is_running ? (
          <button
            onClick={handleStart}
            className="px-8 py-3 text-2xl font-bold text-black bg-white rounded-lg shadow-lg hover:bg-gray-200 transition-all active:scale-95"
          >
            start
          </button>
        ) : (
          <button
            onClick={handlePause}
            className="px-8 py-3 text-2xl font-bold text-black bg-white/80 rounded-lg shadow-lg hover:bg-white transition-all active:scale-95"
          >
            pause
          </button>
        )}
        
        {/* 重置按钮 */}
        <button
          onClick={handleReset}
          className="px-6 py-3 text-2xl font-bold text-white bg-black/20 rounded-lg shadow-lg hover:bg-black/30 transition-all active:scale-95"
        >
          reset
        </button>
      </div>
    </div>
  );
}

export default App;
