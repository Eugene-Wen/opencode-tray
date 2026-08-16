import { spawn } from "node:child_process"
import { join, dirname } from "node:path"
import { fileURLToPath } from "node:url"
import { tool, type Plugin } from "@opencode-ai/plugin"

const __dirname = dirname(fileURLToPath(import.meta.url))

// Module-scope guard so double-loading the module (the desktop can load a
// plugin more than once per process) does not spawn duplicate helpers.
let started = false

export const OpenCodeTray: Plugin = async ({ client }) => {
  const isWindows = process.platform === "win32"
  const pipeName = `opencode-tray-${process.pid}`
  const helperScript = join(__dirname, "tray-helper.ps1")
  const clientScript = join(__dirname, "send-command.ps1")

  function ensureStarted() {
    if (started || !isWindows) return
    started = true
    const child = spawn(
      "powershell.exe",
      [
        "-NoProfile",
        "-ExecutionPolicy", "Bypass",
        "-File", helperScript,
        "-PipeName", pipeName,
        "-TargetPid", String(process.pid),
      ],
      // NOTE: do NOT use detached:true here — on Windows the child dies
      // before running the script when spawned detached from a node child.
      { windowsHide: true, stdio: "ignore" },
    )
    child.unref()
  }

  function send(action: string): Promise<void> {
    if (!isWindows) return Promise.resolve()
    ensureStarted()
    return new Promise((resolve, reject) => {
      const child = spawn(
        "powershell.exe",
        [
          "-NoProfile",
          "-ExecutionPolicy", "Bypass",
          "-File", clientScript,
          "-PipeName", pipeName,
          "-Command", action,
        ],
        { windowsHide: true },
      )
      let stderr = ""
      child.stderr?.on("data", (d) => (stderr += d.toString()))
      child.on("error", (err) => reject(err))
      child.on("exit", (code) => {
        if (code === 0) resolve()
        else reject(new Error(stderr.trim() || `tray helper connect failed (code ${code})`))
      })
    })
  }

  try {
    await client.app.log({
      body: { service: "opencode-tray", level: "info", message: "tray plugin loaded", extra: { pid: process.pid } },
    })
  } catch {
    /* ignore */
  }

  // Start the tray helper immediately on load so the icon is always present
  // after startup, instead of waiting for the first tray command.
  ensureStarted()

  return {
    tool: {
      tray: tool({
        description:
          "控制 opencode 桌面窗口的系统托盘行为。hide：将窗口隐藏到托盘并保持后台运行；show：恢复显示窗口；toggle：切换隐藏/显示；exit：正常关闭 opencode。另：点窗口最小化按钮也会自动收进托盘。仅在使用桌面版时有效。",
        args: {
          action: tool.schema
            .enum(["hide", "show", "toggle", "exit"])
            .describe("要执行的操作：hide / show / toggle / exit"),
        },
        async execute(args) {
          await send(args.action.toUpperCase())
          const msg: Record<string, string> = {
            hide: "窗口已隐藏到托盘，后台继续运行",
            show: "窗口已恢复显示",
            toggle: "窗口显示状态已切换",
            exit: "opencode 已请求关闭",
          }
          return msg[args.action]
        },
      }),
    },
  }
}
