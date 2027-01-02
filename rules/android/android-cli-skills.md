---
trigger: model_decision
description: When an Android/CMP task touches R8, Play Policy, security, ANRs, Perfetto, Compose perf, Compose Navigation / predictive back, edge-to-edge, adaptive, Wear, TV, Cast, on-device AI or test harnesses.
---

# Official Android CLI skills (on demand)

Official `android` CLI skills live in `~/.android-skills-ondemand/<name>/SKILL.md`, not loaded
globally. Projects that always need one list it in `agent-kit.env` `ANDROID_SKILLS="..."` (linked by
`link-project.sh`). Otherwise read the matching file before acting (missing: `android skills add <name>`).

| Trigger | `<name>` |
| --- | --- |
| Tablets/desktop/foldables | `adaptive` |
| System bar / IME inset overlap | `edge-to-edge` |
| Recomposition lag, jank | `jetpack-compose-performance` |
| Compose Navigation (`2.10.2`) / predictive back | `navigation-event` (plus `cmp-best-practices` `predictive-back-navigation.md`; never `navigation-3` on Android) |
| R8 keep rules, APK size | `r8-analyzer` |
| Play policy / Data Safety | `play-policy-insights` |
| Intent redirection, IPC/permissions | `android-intent-security`, `android-permissions-security` |
| ANR audit | `anr-audit-and-fix` |
| Perfetto, startup/CPU/memory/battery | `android-profiler`, `perfetto-trace-analysis`, `perfetto-sql` |
| Wear OS apps | `wear-compose-m3` |
| Android TV apps | `leanback-to-compose-tv-migration` |
| Cast/media apps | `media3-cast-integration` |
| On-device AI apps (LiteRT-LM / Gemini Nano) | `litert-lm`, `ml-kit-genai-prompt-api` |
| Screenshot / UI / E2E harness | `testing-setup` (no new unit tests) |
