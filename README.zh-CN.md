# Talkmeld Skill

用 Codex、Claude Code、OpenClaw、Gemini CLI、Cursor、OpenCode 或 GitHub Copilot 查找 Talkmeld 里的转写、重点、小时总结、每日回顾和记忆。首次同步时，电脑与 iPhone 在局域网内加密直连。同步后可离线检索已保存的文字。

## 切换语言

默认使用英语。在安装目录运行 `node scripts/talkmeld.mjs language zh` 可改为简体中文，也可以直接请助手切换 Talkmeld Skill 的语言。英语、日语、西班牙语对应 en、ja、es。各助手共用保存的偏好。运行 `node scripts/talkmeld.mjs language` 查看设置，使用环境变量 `TALKMELD_LANG` 可临时切换。配对弹窗、错误和助手说明随语言变化，原始资料及 JSON 字段不变。

## 快速开始

需要电脑上有 Node.js 22.13 或更高版本，以及 iPhone 上带「设置 → 接入工作流」的 Talkmeld。Mac 优先自动发现，Windows 使用「查看安装指引 → 手动连接」里的地址。Windows 的配对窗口和凭据保存尚待实机验证。

复制下面这段话给电脑端的助手即可。请在电脑本机的配对窗口输入密码。不要把密码发给助手。

> 请从 https://github.com/talkmeld/talkmeld-skill 安装 Talkmeld Skill 到当前助手。检查 Node.js 版本，运行对应的 install 命令，复用已有配对或帮我首次配对，再同步文字，告诉我同步了多少条。密码由我在电脑弹窗中输入。

也可以[下载 ZIP](https://github.com/talkmeld/talkmeld-skill/releases/latest/download/talkmeld-skill.zip)，解压后在包含 SKILL.md 的目录运行对应命令。无需安装 npm 依赖。

| 助手 | 安装命令 | 默认用户目录 |
| --- | --- | --- |
| Codex | `node scripts/talkmeld.mjs install codex` | `~/.codex/skills/` |
| Claude Code | `node scripts/talkmeld.mjs install claude` | `~/.claude/skills/` |
| OpenClaw | `node scripts/talkmeld.mjs install openclaw` | `~/.openclaw/skills/` |
| Gemini CLI | `node scripts/talkmeld.mjs install gemini` | `~/.gemini/skills/` |
| Cursor | `node scripts/talkmeld.mjs install cursor` | `~/.cursor/skills/` |
| OpenCode | `node scripts/talkmeld.mjs install opencode` | `~/.config/opencode/skills/` |
| GitHub Copilot | `node scripts/talkmeld.mjs install copilot` | `~/.copilot/skills/` |

只为你要用的本地助手安装。助手需支持 Agent Skills，并允许在本机运行 Node.js。请在私人会话中使用，云端任务、OpenClaw 群聊或远程工作区可能没有本机权限，或让其他人看到检索结果。每条命令会在对应目录中创建 `talkmeld` 子目录。安装器识别 `CODEX_HOME`、`CLAUDE_CONFIG_DIR`、`OPENCLAW_STATE_DIR` 和 OpenCode 使用的 `XDG_CONFIG_HOME`。其他兼容助手也可能发现这些目录。

安装后重新打开助手会话。各助手共用当前系统用户的配对和资料。安装器会保留已有的同名目录。

## 从配对到第一次搜索

1. 手机与电脑连接同一 Wi-Fi。在手机「设置 → 接入工作流」选择读取范围，允许本地网络，开启接入并保持 Talkmeld 在前台。
2. Mac 运行 `node scripts/talkmeld.mjs pair`。如果无法自动发现或使用 Windows，在命令末尾加空格和手机上显示的 `IP:端口`。仅在电脑弹窗输入手机上的连接密码。
3. 运行 `node scripts/talkmeld.mjs sync`。手动连接时可追加当前 `IP:端口`。首次同步会在电脑保存全部授权文字，后续按变化更新。同步成功后可以关闭手机接入。
4. 问助手「帮我找 Talkmeld 里提到预算的记录，附上时间」，或运行 `node scripts/talkmeld.mjs search "预算"`。

## 常用命令

在安装目录运行。Codex 默认安装到 `~/.codex/skills/talkmeld`，Claude Code 默认安装到 `~/.claude/skills/talkmeld`。

```sh
node scripts/talkmeld.mjs status
node scripts/talkmeld.mjs search "预算" --kind transcript --limit 5
node scripts/talkmeld.mjs search "" --date 2026-01-15 --kind reflection
node scripts/talkmeld.mjs read RECORD_ID
node scripts/talkmeld.mjs audio ASSET_ID
```

检索按字面匹配，日期按记录时区计算。分类支持 transcript、highlight、summary、reflection 和 memory。用搜索结果中的 id 代替 RECORD_ID。回听前在手机允许读取音频，重新同步后用转写的 audioAssetID 代替 ASSET_ID。下载只取所选原音文件。一个文件可能包含多段文字。

## 数据和权限

- 默认只读文字。地点名和音频由手机单独授权。新版手机应用中，离开设置页仍可接入。退到后台或锁屏时暂停，回到前台自动恢复，端口可能变化。运行 sync 刷新本地资料。
- Mac 在钥匙串保存密码，资料位于 `~/Library/Application Support/Talkmeld/Workflow`。Windows 使用当前用户的 DPAPI 保护密码，资料位于 `%LOCALAPPDATA%\Talkmeld`。本地 SQLite 和下载的原音没有额外加密。
- 传输失败时保留上次完整索引。成功同步会移除已不在授权快照中的文字。关闭接入或换密码不会撤回本地副本，已下载的音频也不会自动删除。要清除电脑副本，先退出客户端，核对上述资料目录再移除。Mac 可在钥匙串访问中移除 `com.talkmeld.workflow.desktop` 项。
- Skill 不自带云端模型或中转服务。桌面助手可能按其设置将检索到的内容发送给模型服务商。开始前请确认授权范围。

## 验证

运行 `node --test tests/*.test.mjs` 检查合成资料的同步、检索、错误回滚、设备隔离和原音权限。测试不连接手机，也不需要密码。
