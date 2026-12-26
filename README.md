# Talkmeld Skill

[简体中文](README.zh-CN.md) · [Download the latest ZIP](https://github.com/talkmeld/talkmeld-skill/releases/latest/download/talkmeld-skill.zip)

Search your Talkmeld transcripts, highlights, hourly summaries, daily reviews and memories with Codex, Claude Code, OpenClaw, Gemini CLI, Cursor, OpenCode or GitHub Copilot. Your computer connects directly to your iPhone over encrypted Wi-Fi. After a sync, you can search the saved text offline.

## Install

Use Node.js 22.13 or later on macOS or Windows. The iPhone app needs **Settings → Connect your workflow**. Mac supports automatic discovery. On Windows, use the address under **View installation guide → Connect manually**. Windows pairing and credential storage still need testing on a physical device.

Ask your desktop assistant to set it up with this message.

> Install https://github.com/talkmeld/talkmeld-skill for this assistant. Check my Node.js version, run the appropriate install command, reuse the existing pairing or help me pair locally, then sync text and report the count. I will enter the password in the desktop dialog.

Or extract the ZIP and run the command for your assistant from the folder containing SKILL.md. No npm packages are required.

| Assistant | Command | Default user directory |
| --- | --- | --- |
| Codex | `node scripts/talkmeld.mjs install codex` | `~/.codex/skills/` |
| Claude Code | `node scripts/talkmeld.mjs install claude` | `~/.claude/skills/` |
| OpenClaw | `node scripts/talkmeld.mjs install openclaw` | `~/.openclaw/skills/` |
| Gemini CLI | `node scripts/talkmeld.mjs install gemini` | `~/.gemini/skills/` |
| Cursor | `node scripts/talkmeld.mjs install cursor` | `~/.cursor/skills/` |
| OpenCode | `node scripts/talkmeld.mjs install opencode` | `~/.config/opencode/skills/` |
| GitHub Copilot | `node scripts/talkmeld.mjs install copilot` | `~/.copilot/skills/` |

Install only for the local assistant you use. It needs Agent Skills support and permission to run Node.js on your computer. Use a private session. A cloud runner, a shared OpenClaw channel or a remote workspace may have different permissions or expose results to other people. Each command creates a `talkmeld` subfolder. The installer respects `CODEX_HOME`, `CLAUDE_CONFIG_DIR`, `OPENCLAW_STATE_DIR` and `XDG_CONFIG_HOME` for OpenCode. Other tools may also discover compatible skill directories.

Start a new assistant session. The assistants share one pairing, language preference and library per computer user. The installer preserves an existing installation.

## Choose a language

English is the default. Ask your assistant to change the Talkmeld Skill language or run a command in the installed folder. Codex uses `~/.codex/skills/talkmeld` by default. Claude Code uses `~/.claude/skills/talkmeld`.

| Language | Command |
| --- | --- |
| English | `node scripts/talkmeld.mjs language en` |
| 简体中文 | `node scripts/talkmeld.mjs language zh` |
| 日本語 | `node scripts/talkmeld.mjs language ja` |
| Español | `node scripts/talkmeld.mjs language es` |

Run `node scripts/talkmeld.mjs language` to check the saved preference. Set the environment variable `TALKMELD_LANG` to override it for a single command. The preference covers the pairing dialog, error messages and assistant guidance. JSON field names and original recordings and transcripts stay unchanged.

## Pair and search

1. Connect the computer and iPhone to the same Wi-Fi network. On iPhone, choose a sharing scope, allow local network access, enable access and keep Talkmeld in the foreground.
2. Run `node scripts/talkmeld.mjs pair` on the Mac. On Windows or if discovery fails, append a space and the current `IP:PORT` shown on the phone. Enter the password only in the local dialog. Keep it out of chats and commands.
3. Run `node scripts/talkmeld.mjs sync`, adding the address if needed. The first sync saves all authorized text on your computer. Later syncs download changes. You can close access after a successful sync.
4. Ask “Find the Talkmeld discussion about the budget and cite the time” or run `node scripts/talkmeld.mjs search "budget"`.

## Commands

```sh
node scripts/talkmeld.mjs status
node scripts/talkmeld.mjs search "budget" --kind transcript --limit 5
node scripts/talkmeld.mjs search "" --date 2026-01-15 --kind reflection
node scripts/talkmeld.mjs read RECORD_ID
node scripts/talkmeld.mjs audio ASSET_ID
```

Search matches literal substrings. Dates follow the record's time zone. Kinds include transcript, summary, highlight, reflection and memory. Replace RECORD_ID with an id from a search result. To listen to a recording, enable text and audio on iPhone, sync again and use the transcript's audioAssetID as ASSET_ID. Each download retrieves one complete audio file, which may contain several passages.

## Privacy

- Read-only access defaults to text. Place names and audio require separate authorization. With the current app, leaving Settings keeps access enabled. Backgrounding or locking pauses access. Returning to the foreground resumes it and the port may change. Run sync to refresh the index.
- macOS stores the password in Keychain and data in `~/Library/Application Support/Talkmeld/Workflow`. Windows protects the password with the current user's DPAPI and stores data in `%LOCALAPPDATA%\Talkmeld`. The SQLite database and downloaded audio have no additional encryption.
- A failed sync leaves the previous index intact. A successful sync removes text absent from the new snapshot. Closing access or rotating the password cannot recall local copies. Audio stays until you remove it. To remove local data, close the client and verify the data directory before deleting it. On Mac, remove the `com.talkmeld.workflow.desktop` entry in Keychain Access too.
- The Skill has no cloud relay or built-in AI service. Your assistant may send retrieved text to its model provider according to its settings.

## Tests

Run `node --test` for synthetic sync, search, rollback, device isolation, access controls and language tests. No phone or password is needed.
