# Global rules

Shared by Claude Code and Gemini / Antigravity. Machine-specific notes live outside this repo.

- **500-line limit:** keep source files you own `<= 500` lines; split by responsibility, thin entry point. Exempt: generated, lockfiles, vendored, data. In others' clones/forks follow upstream, don't split.
- **OSS first:** before a new kind of feature, compare open-source GitHub projects. Kotlin/CMP: search [klibs.io](https://klibs.io/) first for any library (shared elements, predictive back, navigation, images, storage) and prefer multiplatform over Android-only.
- **Search tool:** code by meaning → `jgl --files`; exact string/symbol → `rg`.
- **Read ranges:** no whole-file shell dumps (`cat`, `sed -n`, `head`); `rg -n`, then read the range. Whole file only if `< ~200` lines.
- **Quiet builds/tests:** `-q`, failures only, or `| tail -40`; long logs go to `lm-ask`.
- **No new unit tests** unless asked. UI: Compose screenshot tests; flows/features: Maestro/Mobly or device/headless-emulator E2E (`AndroidWorld` MCP / `android-device-test` / ARTEMIS); Compose UI/instrumentation tests only for real runtime/DB wiring. Never delete existing tests; keep CI ones compiling.
- **Inline Compose previews:** every screen has a stateless composable (ViewModel/DI/platform in a thin stateful shell) with `@Preview`s (light/dark or key states, realistic fakes) **directly below it in the same file**, never a `*Previews.kt`; shared fixtures / `PreviewHost` may live in a small helper file.
- **Session hygiene:** new session when a task is done or context passes ~100k tokens.
- **Shared `.agents/`:** `PLAN.md`, `DECISIONS.md`, `HISTORY.md`, `plan-archive/`, rules, flows, skills live in `.agents/`; agent-specific runtime files in gitignored `.claude/` / `.gemini/`.
- **Scratch in `tmp/` only:** worktrees, backups, reports, research, audits, handoffs, screenshots, dumps, scratch scripts go in `<ProjectDir>/tmp/` or `<WorkspaceRoot>/tmp/` (gitignored first), never home, data drives, `C:\Temp` or source folders. `tmp/` is disposable: nothing needed lives there.
- **No permanent delete** unless explicitly asked: send to the Recycle Bin/trash (Windows PowerShell: `Add-Type -AssemblyName Microsoft.VisualBasic; [Microsoft.VisualBasic.FileIO.FileSystem]::DeleteFile($path, 'OnlyErrorDialogs', 'SendToRecycleBin')` or `DeleteDirectory(...)`; kit scripts use `trash_path`). Symlinks/junctions: unlink the link only.
- **Default branch `master`** (`git init -b master`, global `init.defaultBranch`); new GitHub repos push `master` as default.
- **Routing:** local Ollama (`local-model`) and cheaper same-family subagents for tiny/mechanical work; T3 Code `delegate_task` across official harnesses (`cross-delegate`, `~/.agents/cross-delegate.json`) for multi-provider Plan → Implement → Review. Never extract/proxy consumer OAuth tokens or run unattended headless `agy -p` / `claude -p` loops from hooks or scripts.
- **AndroidWorld MCP first:** before calling any `androidworld` MCP tool, ensure AndroidWorld is running on the PC (check port `53061` / `~/.androidworld/state.json`); if closed, start it first (`node ~/.plan-keeper/start-services.mjs --service androidworld --wait 8000` or `%LOCALAPPDATA%\AndroidWorld\AndroidWorld.exe --mcp`).
- **Android kit:** before Android/CMP work run `bash <agent-workflow>/scripts/link-project.sh <project> --check` (`--profile non-android` for other repos). Missing links or real copies → ask the user per project whether to link (`--replace` for copies); never import unasked.
- **Shell awareness:** detect the host OS and shell; on Windows use PowerShell or Git Bash syntax correctly (no bash-isms in PowerShell, no `NUL` in Git Bash).
- **Response format:** lead with the result; group by action/status with **bold labels + short bullets** (no prose walls `> 2` sentences). Skip greetings, narration, and closing fluff. Keep code, paths, hashes, commands, and safety warnings verbatim (`concise-format` skill).
