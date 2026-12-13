---
name: local-model
description: >-
  Ask a local model instead of reading long outputs or guessing files. Use lm-ask
  for verdicts on long logs, jgl to find code by meaning, lm-rank to rank search
  hits, and lm-diffcheck for branch rule checks.
---

# Local model: cheap verdicts instead of long reads

Commands live in `~/.local-model/` and work identically in Claude Code, Antigravity, and Gemini CLI (run with bash).

1. **Startup:** The unified `agent-workflow` plugin runs `lm-on` automatically at `SessionStart` in Claude Code, Antigravity, and T3 Code Antigravity (`install.sh` links `plugins/agent-workflow` into both `~/.gemini/config/plugins/` and `~/.t3/userdata/providers/antigravity/*/config/plugins/`). In environments without hooks (e.g. plain Gemini CLI), run `bash ~/.local-model/lm-on` first (returns immediately; warms Ollama + `jgl` proxy in the background).
2. **Use these before raw shell/grep reads:**
   - Code whose exact name you don't know → `jgl`, then `rg` to confirm. Exact names and error strings → `rg` directly.
   - A log, test output, or file over ~200 lines when you only need a verdict → `lm-ask`.
   - `rg` hits across more than ~5 files → pipe to `lm-rank "<task>"` and open only its top 2–3.
   - Before reviewing your own branch → `lm-diffcheck`.
3. **Shutdown & global toggle (all sessions/repos):**
   - `bash ~/.local-model/lm-off --own` frees GPU VRAM for this session (Claude Code runs it on `SessionEnd`; Ollama's `keep_alive` also unloads after 10m idle).
   - `bash ~/.local-model/lm-off --disable` disables `lm-on` and all local-model hooks **globally across every session and repo** (writes `~/.local-model/disabled`) and unloads `nimble`. Use `--disable-all` to unload every loaded Ollama model too.
   - `bash ~/.local-model/lm-on --enable` re-enables globally for all sessions (removes `~/.local-model/disabled`) and warms up Ollama + `jgl`.
   - `bash ~/.local-model/lm-on --status` prints the current global state.

```bash
~/.local-model/lm-ask yesno  "Did the build pass?"                                < log.txt
~/.local-model/lm-ask choice "What kind of failure?" kotlin="e: lines" deps="Could not resolve" other="none" < log.txt
~/.local-model/jgl --files "where is the database migration defined"
rg -n "Prompt" app/src | ~/.local-model/lm-rank "where is the tone prompt built"
~/.local-model/lm-diffcheck                     # rules from .agents/diff-checks.txt over this branch
```

- `lm-ask` prints `<answer> <probability> <backend>`; exit 2 = no backend answered (read the text yourself). Only the **tail** is sent, so trim with `rg`/`tail` first if needed.
- `lm-rank` prints `<P> <path> (<hits> hits)` for the best 3; exit 2 = no score.
- `lm-diffcheck` prints `<P(yes)> <file>: <question>` per flag, or `no flags`. Flags are leads to verify.

## Trust

- Act on a verdict alone only at `>= 0.9` (`yesno >= 0.9` or `<= 0.1`); in between, read that part yourself.
- Always offer an `other` label in `choice`.
- A "passed" verdict is not evidence: quote the real line (`BUILD SUCCESSFUL`, test count).
- Never send secrets, tokens, or `.env` content.

## Hook messages (`token-saver` plugin)

- `[lm-gate]` *(Claude Code)*: long Bash output was compressed or got a pass/fail verdict. Full output is saved at the path shown; raw output: `LM_GATE=0 <command>`.
- `[lm-loop]` *(Claude Code + Antigravity)*: the same command keeps failing the same way. Stop retrying; change approach or ask.
- `[tool-guard]` *(Claude Code + Antigravity)*: a log dump was refused, or repeated text searches triggered a steer to `jgl` / `lm-rank`. Bypass once for an exact string: `LM_ENFORCE=0 rg ...`.
- `[session-size]` *(Claude Code)*: the session is long; start a new session for unrelated work.

## Backend

`lm-backend` prints the main backend; `lm-backend local|jev` sets it. `local` (default) is Nimble on
Ollama (free). `jev` is TypeSafe's hosted Jev (paid, needs `JEV_API_KEY` or `~/.config/typesafe/api_key`,
falls back to local on failure). Applies to `lm-ask`, `lm-rank`, `lm-diffcheck`, and `jgl`; hooks
always stay local. See `README.md` for env vars and details.
