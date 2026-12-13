# Machine & project onboarding

Read when setting up a machine or when `setup-env` reports a missing tool.
**Agent rule:** ask the user before cloning repos, installing CLIs/SDKs, editing shell profiles or env vars, or registering MCP servers.

Run the project doctor first (checks the table, offers fixes, prints what it can't do):

```bash
bash scripts/setup-env.sh                                         # macOS / Linux / Git Bash
powershell -ExecutionPolicy ByPass -File scripts/setup-env.ps1   # Windows, if the project has it
```

| Component | Requirement |
| --- | --- |
| JDK | 21, `JAVA_HOME` set |
| Android SDK | API/Build-Tools per `gradle/libs.versions.toml`, `ANDROID_HOME` set, `platform-tools` on `PATH` |
| NDK / CMake *(if used)* | `NDK_VERSION` in `agent-kit.env` |
| Submodules *(if any)* | `git submodule update --init --recursive` |
| Git hooks | `git config core.hooksPath .githooks` |
| agent-workflow | cloned next to the project, `install.sh` run, project kit linked (§1) |
| Android skills | `android` CLI + skills the project uses (§2) |
| GitHub CLI | `gh auth login` with push access |
| Python / uv | Python 3.10+, `uv` |
| ARTEMIS | cloned, MCP registered, Gemini key in its `.env` |
| Device | physical phone, `adb devices -l` shows `device`; emulator (`emu up`) only if none or asked |

## 1. `agent-workflow` (ask first)

Global skills (`local-model`, `headless-emulator`, `cross-delegate`, …), the unified `agent-workflow` plugin and the Android project kit live in https://github.com/raghavsatyadev/agent-workflow.

```bash
git clone https://github.com/raghavsatyadev/agent-workflow.git ../agent-workflow  # once
bash ../agent-workflow/install.sh                 # global skills + plugin; re-run after a pull
bash ../agent-workflow/scripts/link-project.sh .  # project kit (profile auto: android | non-android), relative gitignored links in .agents/
```

Projects keep only their own files in `.agents/` (`rules/project.md`, `flows/`, project-only rules/skills); shared ones are symlinks. Windows needs Developer Mode for symlinks (else junctions). Restart Claude Code / Antigravity afterwards.

## 2. Official Android skills (`android` CLI, ask first)

If `android --version` fails, install the Android CLI from the official Android docs (download, review, run the platform installer). Official skills live on demand in `~/.android-skills-ondemand/<name>/` (never globally, never `--all`); add one with `android skills add <name>`. Projects that always need some list them in `agent-kit.env` `ANDROID_SKILLS="..."`, and `link-project.sh` links them into `.agents/skills/`. Others are read on demand via the `android-cli-skills` rule.

## 3. ARTEMIS (ask first)

Own clone at `$ARTEMIS_HOME`, else `../artemis`.

```bash
git clone https://github.com/google/artemis.git ../artemis && cd ../artemis
./start.sh                            # Windows: .\start.bat
uv run artemis mcp --install claude   # or codex / antigravity / all
```

Put `GEMINI_API_KEY=` in `../artemis/.env` (two keys: [artemis-key-rotation](../skills/android/android-device-test/references/artemis-key-rotation.md)), restart the agent; `mobile_diagnose` must say `ready` or `degraded`. If the project ships `.mcp.json` pointing at `$ARTEMIS_HOME`, set it as a user env var (PowerShell: `[Environment]::SetEnvironmentVariable('ARTEMIS_HOME','<abs path>','User')`), restart the IDE, approve the server, and **don't** also run `--install claude` (duplicate user-scoped server).

### Gemini or local Qwen

A local model must be vision + tool-calling (`num_ctx 32768`, `temperature 0`): ≥24 GB VRAM the installed `qwen4`, 10–24 GB Qwen3-VL `8b`-instruct, 6–10 GB `4b`-instruct, less → Gemini only. If the project has `scripts/artemis_model.py`: `gemini` (Qwen on 429), `qwen` (local only), `status`; restart ARTEMIS once after the first switch. Qwen handles short explicit steps but loops on open-ended exploration. A blank `OPENAI_API_KEY=` silently falls back to Gemini.

## 4. Decision model (optional)

Yes/no and pick-one helpers for hooks (default `nimble`): see the global `local-model` skill. No model → hooks stay silent.
