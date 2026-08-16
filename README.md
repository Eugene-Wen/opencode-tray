# opencode-tray

opencode 桌面版的**系统托盘插件**（仅 Windows）。

启动 opencode 桌面版后，系统托盘自动出现 opencode 图标，让你可以像普通 Windows 应用一样管理窗口：

- 点窗口**最小化按钮 → 自动收进托盘**（后台继续运行）
- **左键**点击托盘图标 = 切换显示 / 隐藏
- **右键**点击托盘图标 = 菜单（显示窗口 / 隐藏到托盘 / 退出 opencode）
- 聊天中可用 `/tray` 命令或直接让助手执行 `tray` 工具（hide / show / toggle / exit）

## 目录结构

```
opencode-tray/
├── plugin/
│   ├── index.ts            # opencode 插件主文件
│   ├── tray-helper.ps1     # PowerShell 托盘助手（托盘图标 + 管道服务器 + 最小化检测）
│   └── send-command.ps1    # 命名管道客户端
├── command/
│   └── tray.md             # /tray 斜杠命令
└── examples/
    └── opencode.jsonc      # 配置示例
```

## 安装

### 方式一：npm 包

```jsonc
// ~/.config/opencode/opencode.jsonc
{
  "plugin": ["opencode-tray"]
}
```

### 方式二：本地文件（推荐，最简单）

1. 把 `plugin/` 下的三个文件放到 `~/.config/opencode/plugins/`
2. 在 `~/.config/opencode/opencode.jsonc` 注册：

```jsonc
{
  "plugin": ["./plugins/index.ts"]
}
```

> 注意：`@opencode-ai/plugin` 必须能被插件解析到。如果 `plugins/` 目录是符号链接/ junction（跨盘符），请在配置根目录补一个指向真实 `node_modules` 的 junction，否则核心会报 `Cannot find package '@opencode-ai/plugin'`。

### 可选：安装斜杠命令

把 `command/tray.md` 复制到 `~/.config/opencode/command/`（或 `commands/`），即可使用 `/tray`。

## 用法

| 操作 | 方式 |
| --- | --- |
| 最小化到托盘 | 点窗口最小化按钮（自动） |
| 显示 / 隐藏切换 | 左键点托盘图标 |
| 菜单 | 右键点托盘图标 |
| 隐藏 | `/tray hide` 或右键菜单 |
| 显示 | `/tray show` 或右键菜单 |
| 退出 opencode | `/tray exit` 或右键菜单 |

## 工作原理

1. 插件加载时通过 `spawn` 启动一个隐藏的 PowerShell 后台进程 `tray-helper.ps1`，与 opencode 核心进程用**命名管道**（`opencode-tray-<pid>`）通信。
2. 助手创建 `NotifyIcon` 托盘图标（图标从 `OpenCode.exe` 提取，失败回退系统图标）。
3. 助手以 ~200ms 间隔轮询目标窗口状态：
   - 检测到窗口**最小化**（`IsIconic`）→ 立即 `SW_HIDE` 收进托盘；
   - 检测到目标进程**退出** → 助手自动退出。
4. 消息协议为纯 ASCII 裸字节 + 换行分隔（`HIDE|SHOW|TOGGLE|EXIT|PING`）。

## 已踩的坑（实现注意事项）

- **不要在 node 里给 PowerShell 子进程加 `detached: true`**：Windows 上这样 spawn 的子进程会在运行脚本前就死掉。只保留 `windowsHide` + `stdio: "ignore"`。
- **PS 5.1 传参**：不要用内联 `-Command` 传带引号的命令，一律落盘脚本 + `-File`。
- **命名管道不要用 StreamReader/StreamWriter**：会因 BOM 探测 + 缓冲互相死锁，改用裸字节读写。
- **助手退出**：后台 runspace 线程阻塞在 `WaitForConnection()` 时，`powershell.exe` 不会退出，也停不掉该线程，必须 `[System.Environment]::Exit(0)` 强制退出。
- **`.ps1` 含中文必须 UTF-8 BOM**，否则 PS 5.1 解析乱码。

## 已知限制

- 仅 Windows（依赖 PowerShell 5.1 + user32 API）。
- 最小化→托盘有约 0.2 秒的任务栏闪动（轮询检测，无法拦截最小化消息；更顺滑需要 DLL 注入，未采用）。
- 原生"点 X 直接进托盘"仍不可实现（见 opencode issue #27463），目前最小化按钮即可收进托盘。
- 托盘助手每 ~200ms 做一次轻量轮询（`IsIconic`/进程检测），CPU 开销可忽略。

## License

MIT