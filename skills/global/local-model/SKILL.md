---
name: local-model
description: "Ask a local model instead of reading long output or guessing files: lm-ask for log verdicts, jgl to find code by meaning, lm-rank to rank search hits, lm-diffcheck for branch rules."
---

# Local model: cheap verdicts instead of long reads

Shell commands in `~/.local-model/` (run with bash; same across Claude Code, Antigravity, `agy` CLI, and T3 Code).

- **Start:** the `agent-workflow` plugin runs `lm-on` at `SessionStart` (Claude Code, Antigravity, `agy` CLI, T3 Code). Without hooks, run `bash ~/.local-model/lm-on` first; it returns at once and warms Ollama + the `jgl` proxy in the background.
- **Stop / global toggle:** `lm-off --own` frees this session's VRAM (Claude Code runs it at `SessionEnd`; Ollama `keep_alive` unloads after 10m idle). `lm-off --disable` turns off `lm-on` and every local-model hook in all sessions and repos (writes `~/.local-model/disabled`, unloads `nimble`); `--disable-all` also unloads every Ollama model. `lm-on --enable` re-enables and warms up; `lm-on --status` prints state. While it is off, each new session starts with a warning.

## When

- Code whose exact name you don't know → `jgl`, then confirm with `rg`. Exact names and error strings → `rg`.
- Log, test output or file over ~200 lines when you need only a verdict → `lm-ask`.
- `rg` hits in more than ~5 files → pipe to `lm-rank "<task>"`, open its top 2–3.
- Before reviewing your own branch → `lm-diffcheck`.

```bash
~/.local-model/lm-ask yesno  "Did the build pass?"                                < log.txt
~/.local-model/lm-ask choice "What kind of failure?" kotlin="e: lines" deps="Could not resolve" other="none" < log.txt
~/.local-model/jgl --files "where is the database migration defined"
rg -n "Prompt" app/src | ~/.local-model/lm-rank "where is the tone prompt built"
~/.local-model/lm-diffcheck                     # rules from .agents/diff-checks.txt over this branch
```

- `lm-ask` → `<answer> <probability> <backend>`; exit 2 = no backend answered (read it yourself). Only the **tail** is sent; trim with `rg`/`tail` first.
- `lm-rank` → `<P> <path> (<hits> hits)` for the best 3; exit 2 = no score.
- `lm-diffcheck` → `<P(yes)> <file>: <question>` per flag, or `no flags`. Flags are leads to verify.

## Trust

- Act on a verdict alone only at `>= 0.9` (`yesno >= 0.9` or `<= 0.1`); otherwise read that part.
- Always offer an `other` label in `choice`.
- "Passed" is not evidence: quote the real line (`BUILD SUCCESSFUL`, test count).
- Never send secrets, tokens or `.env` content.

## Hook messages

- `[lm-gate]` (Claude Code): long Bash output was compressed or given a pass/fail verdict; full output saved at the path shown. Raw: `LM_GATE=0 <command>`.
- `[lm-loop]` (Claude Code + Antigravity): same command failing the same way. Stop retrying; change approach or ask.
- `[tool-guard]` (Claude Code + Antigravity): a log dump was refused, or repeated searches were steered to `jgl` / `lm-rank`. One exact-string bypass: `LM_ENFORCE=0 rg ...`.
- `[session-size]` (Claude Code): session is long; start a new one for unrelated work.

## Backend

`lm-backend` prints the main backend; `lm-backend local|jev` sets it. `local` (default) = Nimble on Ollama (free). `jev` = TypeSafe hosted Jev (paid; `JEV_API_KEY` or `~/.config/typesafe/api_key`; falls back to local). Background hooks are local-only; the explicit CLI tools (`lm-ask`, `jgl`, `lm-rank`, `lm-diffcheck`) also overflow to Google Gemini Decisions (`GEMINI_API_KEY` or `~/.config/google/gemini_api_key`) for inputs over 16 KB (`GEMINI_OVERFLOW_BYTES`) or when Ollama fails. Set `GEMINI_DECISIONS=0` to turn off Gemini overflow. Env vars: `README.md`.

## Fast local generative server (`lm-llama` / `llama.cpp`)

For generative local tasks (coding, JSON extraction, JobFinder) on 16 GB VRAM GPUs, use `~/.local-model/lm-llama` instead of Ollama `qwen4` (`2.2x–2.7x` faster, `~20 GB` less RAM with ISTA `IQ3_XXS`):

```bash
~/.local-model/lm-llama start ista-iq3-xxs   # ~159 tok/s, ~1 GB RAM, 4/4 accuracy (default)
~/.local-model/lm-llama start ollama-qwen4   # ~127 tok/s, zero download (--moe-cache-fit on Ollama blob)
~/.local-model/lm-llama status               # health + VRAM
~/.local-model/lm-llama stop                 # stops server and restores nimble (lm-on)
```

- Serves OpenAI-compatible `http://127.0.0.1:8080/v1` (alias `jobfinder-qwen:latest`).
- `lm-llama start` automatically unloads `nimble:latest`/Ollama to free 16 GB VRAM; always run `lm-llama stop` when done so `nimble:latest` has VRAM again.
- Keep `nimble:latest` on Ollama for `lm-ask`, `jgl`, `lm-rank`, and `lm-diffcheck`. Never pass `--spec-type draft-mtp` on 16 GB with `IQ3_XXS` (spills VRAM to `25 tok/s`); use `--reasoning-budget 0` (not `--reasoning-effort off`). Benchmarks: `docs/LOCAL-LLM-BENCHMARKS.md`.
