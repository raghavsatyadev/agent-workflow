---
name: testbench-e2e
description: Update modular in-repo .testbench/*.yaml user journeys after each major change, run targeted TestBench E2E tests, and review videos/screenshots/logs on pass and fail (2 extra passes on capture issues).
---

# TestBench E2E — Per-Project Journey Workflow

After any **major change** in a project (new feature, screen/navigation update, onboarding, auth, pairing, settings, server/API change, or non-trivial bug fix), update that project's journeys and verify the exact change with `TestBench`.

## 1. Keep Modular Journeys Updated Inside `<ProjectRoot>/.testbench/`

- Split journeys by domain (`onboarding.yaml`, `auth.yaml`, `pairing.yaml`, `core.yaml`, `settings.yaml`, `web.yaml`, `desktop.yaml`, `static.yaml`) — never one monolithic test per app. Keep helper scripts (`.py`, `.mjs`, `.ps1`) in `.testbench/` or `.testbench/checks/` (only `*.yaml` are loaded as flows).
- Derive UI labels, `contentDescription`s, `testTag`s, routes, and component log tags from the changed code — never guess.
- **Start non-wipe Android flows with `relaunch` (not `launch`):** `launch` resumes whatever sub-screen a prior flow left on the activity stack; `relaunch` (`am force-stop` + `am start`) starts cleanly at Home without wiping user data.
- **Dismiss first-run AppKit dialogs optionally right after launch:** every AppKit app can show `"Enable local crash & bug logs?"` (`tap_text_optional: "Not now"`) and DevDebug update prompts (`"Later"` / `"Dismiss"`) in front of onboarding or Home — dismiss them optionally before asserting or tapping underlying screens.
- **Hold key visual transitions (`wait: "1.5"`–`"2.0"`):** brief modals, bottom sheets, theme toggles, and Back transitions can flash between video keyframes if dismissed immediately; hold them briefly so both human reviewers and blind video audits see them clearly.
- Write concrete `visual_expectations` and `forbidden_visuals` so independent video review catches false greens.
- Mark clean-install/wipe flows `destructive: true` + `precondition: fresh_install` (emulator only) and add `privacy_blur: true` for personal/account/IP/file screens. Never commit personal paths, serials, or secrets.

## 2. Run a Targeted E2E Check for That Change

```powershell
uv run --project ../TestBench tb session-check
uv run --project ../TestBench tb list-flows -p <project_id>
uv run --project ../TestBench tb run -p <project_id> -j <journey> -d emulator-5554
```

- Always pass `-d <serial>` when a personal physical phone is also connected over ADB so emulator runs never touch the user's phone.
- Keep required companion desktop/web servers open and logged in before running mobile or paired flows.
- Never run Gradle, Ollama, and an emulator simultaneously; for long emulator runs, use `--no-audit-video --no-explain`, stop the emulator (`emu down`), then run `tb audit <run_dir>` offline.

## 3. Review Artifacts on Both Pass & Fail

- Always inspect the recorded video, screenshots, step execution trace, component logs, and blind video verdict — even when the runner reports `PASS` (full human-browsable bundles are also extracted under gitignored `TestBench/reports/<date>/<project-name>/`).
- If a recording or capture defect appears, re-run up to **2 extra passes** (3 total) and fix the root cause before finishing.
- Commit updated `.testbench/*.yaml` files with your feature in that project's repo.

For TestBench internals (CLI setup, runner drivers, capture pipeline, report server, and schema), read `TestBench/AGENTS.md` and `TestBench/README.md`.
