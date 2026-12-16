---
name: testbench-e2e
description: Update modular in-repo .testbench/*.yaml user journeys after each major change, run targeted TestBench E2E tests, and review videos/screenshots/logs on pass and fail (2 extra passes on capture issues).
---

# TestBench E2E — Per-Project Journey Workflow

After any **major change** in a project (new feature, screen/navigation update, onboarding, auth, pairing, settings, server/API change, or non-trivial bug fix), update that project's journeys and verify the exact change with `TestBench`.

## 1. Keep Modular Journeys Updated Inside `<ProjectRoot>/.testbench/`

- Split journeys by domain (`onboarding.yaml`, `auth.yaml`, `pairing.yaml`, `core.yaml`, `settings.yaml`, `web.yaml`, `desktop.yaml`, `static.yaml`) — never one monolithic test per app.
- Derive UI labels, `contentDescription`s, `testTag`s, routes, and component log tags from the changed code — never guess.
- Write concrete `visual_expectations` and `forbidden_visuals` so independent video review catches false greens.
- Mark clean-install/wipe flows `destructive: true` + `precondition: fresh_install` (emulator only) and add `privacy_blur: true` for personal/account screens. Never commit personal paths, serials, or secrets.

## 2. Run a Targeted E2E Check for That Change

```powershell
uv run --project ../TestBench tb session-check
uv run --project ../TestBench tb list-flows -p <project_id>
uv run --project ../TestBench tb run -p <project_id> -j <journey>
```

- Keep required companion desktop/web servers open and logged in before running mobile or paired flows.
- Never run Gradle, Ollama, and an emulator simultaneously.

## 3. Review Artifacts on Both Pass & Fail

- Always inspect the recorded video, screenshots, component logs, and blind video verdict — even when the runner reports `PASS`.
- If a recording or capture defect appears, re-run up to **2 extra passes** (3 total) and fix the root cause before finishing.
- Commit updated `.testbench/*.yaml` files with your feature in that project's repo.

For TestBench internals (CLI setup, runner drivers, capture pipeline, report server, and schema), read `TestBench/AGENTS.md` and `TestBench/README.md`.
