# Global rules

Shared across Claude Code and Gemini / Antigravity. Machine-specific notes belong outside this repo.

- **500-line file limit:** Keep every source file at or under 500 lines. Before finishing a change that pushes a file you wrote or own past that, split it by responsibility into smaller modules and keep the entry point thin. Generated files, lockfiles, vendored code and data files are exempt. In clones or forks of someone else's project, don't split upstream files; follow that project's conventions.
- **Check OSS first:** Before building a feature you haven't built before, search GitHub for open-source projects that already do it and compare their approaches; don't start from scratch.
- **Pick the search tool by question:** How a named class/function fits in → `gq explain|affected` (repos with `graphify-out/`); code by meaning → `jgl --files`; an exact string → `rg`.
- **Read ranges, not dumps:** Don't dump whole files through the shell (`cat`, `sed -n`, `head`). Find line numbers with `rg -n` first, then read only the needed line range. Read a whole file only when it is under ~200 lines.
- **Quiet builds and tests:** Run builds and tests quietly (`-q`, failures only, or `| tail -40`). Send long logs to `lm-ask` instead of reading them.
- **No new unit tests:** Never write or add new unit tests for any project unless explicitly asked. Verify UI changes with Compose screenshot tests, verify real flows and major features with Maestro/Mobly E2E flows or physical/headless-emulator E2E runs (`AndroidWorld` MCP / `android-device-test` / ARTEMIS), and use Compose UI/instrumentation tests only when real runtime or database wiring needs automated checks. Do not delete existing tests; keep them compiling if CI runs them.
- **Session hygiene:** Start a new session when a task is done or context passes ~100k tokens; don't carry unrelated tasks through one session.
- **No cross-provider agent routing:** Never delegate from Claude to Gemini/Antigravity or from Gemini/Antigravity to Claude, and never call `agy -p` or `claude -p` headlessly from another agent, hook or script (ToS / account-ban risk). Each agent routes only within its own model family plus local Ollama models (`agent-routing` skill).
- **Android project kit:** Before working in an Android/CMP project, check its `.agents/` for the shared `agent-workflow` kit (`bash <agent-workflow>/scripts/link-project.sh <project> --check`). If links are missing or are real copies, ask the user whether to link them (`--replace` for copies) before starting the task. Ask per project; don't import on your own.
- **Host OS:** Windows 11 Pro — run commands with Windows/PowerShell or Git Bash conventions in mind.
