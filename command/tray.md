---
description: 将 opencode 窗口收进系统托盘、恢复显示或退出
---

用户想通过系统托盘管理 opencode 窗口。调用 tray 工具：
- 如果用户指定了 hide/show/toggle/exit，就执行对应操作
- 如果用户没有指定操作，执行 toggle（切换显示/隐藏）
完成后简要告知用户结果（例如“已隐藏到托盘，后台继续运行”）。
