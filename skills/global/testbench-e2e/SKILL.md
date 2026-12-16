---
name: testbench-e2e
description: Update modular in-repo .testbench/*.yaml user journeys after each major change, run targeted TestBench E2E tests, and review videos/screenshots/logs on pass and fail (2 extra passes on capture issues).
---

# TestBench E2E — Journey Maintenance & Targeted Verification

Whenever you make a **major change** in any project (new feature, screen or navigation change, onboarding/auth/pairing flow, settings/theme behavior, desktop/web server change, or non-trivial bug fix), keep its E2E user journeys up to date and verify **that exact change** through `TestBench`.

## 1. Always Update Modular User Journeys Inside the Project

Each project owns its journey configs inside its own repository at `<ProjectRoot>/.testbench/*.yaml`.

- **Never put the whole app in one giant test.** Split journeys modularly by domain:
  - `onboarding.yaml` — first-launch setup guide, branching choices, permission prompts, re-run setup guide
  - `auth.yaml` — logged-in state checks, session persistence, account screens
  - `pairing.yaml` — desktop/companion LAN discovery, QR/code pairing, sync round-trips
  - `core.yaml` — 2–5 isolated flows covering the app's primary actions
  - `settings.yaml` — Dark/Light theme toggle, Diagnostics & Logs, backup/export, back navigation
  - `web.yaml` / `desktop.yaml` / `static.yaml` — browser (desktop + `412px` mobile), desktop window (`cua-driver`), and static/build checks
- **Match real code:** pull UI labels, `contentDescription`s, `testTag`s, activity/window names, and component log tags directly from the changed source code—never guess selectors.
- **Concrete visual proof:** write specific `visual_expectations` (what the blind video auditor must see on screen) and `forbidden_visuals` (stuck dialogs, blank screens, crash banners, clipped layouts).
- **Privacy & safety:**
  - Set `privacy_blur: true` on flows showing accounts, emails, phone numbers, or personal messages/files.
  - Mark any clean-install/wipe journey `destructive: true` + `precondition: fresh_install` (runs on headless emulator only—never wipes physical logged-in phones).
  - Never hardcode personal paths, device serials, or secrets in `.testbench/*.yaml`.

## 2. Run a Targeted E2E Test for That Specific Change

Run only the affected project and journey—do not waste time running unrelated repos:

```powershell
# Verify logged-in desktop/server apps, connected devices, and Ollama first
uv run --project ../TestBench tb session-check

# Confirm your updated .testbench/*.yaml parses and is discovered
uv run --project ../TestBench tb list-flows -p <project_id>

# Run the targeted journey (add --start-emulator for destructive/onboarding flows)
uv run --project ../TestBench tb run -p <project_id> -j <journey>

# Or run across all repos with uncommitted/new commits since last green run
uv run --project ../TestBench tb run --changed -t smoke
```

- **Paired & logged-in apps:** keep the companion desktop app or local web server open and logged in before running mobile/paired flows.
- **RAM guardrail:** never run Gradle + Ollama + Emulator at the same time (Phase A Gradle build -> Phase B Device run -> `emu down` -> Phase C Ollama video audit).
- **First-time setup / Wi-Fi dashboard:** `uv run --project ../TestBench tb setup` bootstraps local gitignored configs (`config/devices.yaml`, `config/project_paths.yaml`) and opens the Home Wi-Fi Dashboard (`http://<LAN_IP>:8787/`) where project folder paths and devices can be edited in **E2E Settings**.

## 3. Mandatory Artifact Review + 2-Pass Retry (Passing AND Failing)

A green runner exit code is **not** proof of success. On **every** run—whether `PASS` or `FAIL`:

1. **Review all artifacts:** inspect the recorded MP4 video (including exact frame `0.0s`), step screenshots, targeted component logs, and the independent blind video audit verdict (`FALSE_GREEN` catches bugs like stuck startup/consent dialogs that pass naive scripts).
2. **2 extra capture passes on any recording defect:** TestBench automatically validates video readability, frame health (no blank frames or `>= 45%` grey-canvas padding), screenshots, and non-empty logs, and performs up to **2 additional passes** (`capture_retries=2`, 3 total attempts) if any artifact is missing or corrupted—even when the test passed.
3. **Never ship with a broken recording:** if `Video: Issue`, `Screenshots: Issue`, or `Logs: Issue` remains after 3 passes, fix the capture/selector/wait issue and re-run the targeted journey until all artifacts are clean.

## 4. Commit Hygiene

- Commit the updated `<ProjectRoot>/.testbench/*.yaml` alongside your feature/fix in that project's repository.
- Never commit `TestBench/config/devices.yaml`, `TestBench/config/project_paths.yaml`, `reports/`, or `baselines/`.
