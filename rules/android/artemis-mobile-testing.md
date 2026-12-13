---
trigger: model_decision
description: When exploring, testing or writing tests against the app on a device with ARTEMIS MCP tools (mobile_run_task, mobile_diagnose, mobile_get_device_state).
---

# ARTEMIS

Full rules: `$ARTEMIS_HOME/mcp_server/rules.md` (read once if not installed via `uv run artemis mcp --install claude|antigravity`). No `mobile_*` tools → `ARTEMIS_HOME` unset or MCP not approved (agent-workflow `docs/ONBOARDING.md`).

- Only for really dynamic flows; fixed steps are Maestro/Mobly flows in `.agents/flows/` ([android-device-test](../skills/android-device-test/SKILL.md)); save stable paths as flows.
- Any error or no device → `mobile_diagnose` (`attempt_fix=true`), then its `next_steps` in order.
- Several devices → ask, pass `device_serial`. `Flash` for short deterministic flows, `Pro` for exploration/reports.
- Artifacts: `adb -s <serial> pull …`. API keys in the ARTEMIS `.env`, never chat.
