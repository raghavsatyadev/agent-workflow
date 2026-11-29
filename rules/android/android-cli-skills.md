---
trigger: model_decision
description: When an Android/CMP task touches R8/ProGuard, Play Policy, security, ANRs, Perfetto profiling, Compose performance, Navigation 3, edge-to-edge, adaptive layouts, Wear OS, Android TV, Media3 Cast, on-device AI (LiteRT/Gemini Nano), or testing harnesses.
---

# Official Android CLI Skills (On-Demand Catalog)

To avoid bloating every session with 20+ unrelated skills, official `android` CLI skills live in
`~/.android-skills-ondemand/<name>/SKILL.md` (not loaded globally). Projects that permanently need a
specific skill list it in `agent-kit.env` (`ANDROID_SKILLS="..."`) and link it via `link-project.sh`.

For occasional or specialized tasks, read the matching `SKILL.md` directly before acting (or install
it if missing with `android skills add <name>`):

| Task / trigger | Read `~/.android-skills-ondemand/<name>/SKILL.md` |
| --- | --- |
| Multi-form-factor UI, tablets/desktop/foldables | `adaptive` |
| Status/nav bar or IME inset overlap | `edge-to-edge` |
| Recomposition lag or Compose jank | `jetpack-compose-performance` |
| Jetpack Navigation 3 / predictive back | `navigation-3`, `navigation-event` |
| R8 keep rules, ProGuard, APK size shrinking | `r8-analyzer` |
| Google Play policy / Data Safety audit | `play-policy-insights` |
| Intent redirection or IPC/permissions audit | `android-intent-security`, `android-permissions-security` |
| ANR stack dumps or main-thread ANR audit | `anr-audit-and-fix` |
| Perfetto traces, startup/CPU/memory/battery profiling | `android-profiler`, `perfetto-trace-analysis`, `perfetto-sql` |
| Wear OS Material 3 watch UI | `wear-compose-m3` *(CameraButton only)* |
| Android TV Compose / Leanback migration | `leanback-to-compose-tv-migration` *(TVFreedom only)* |
| Media3 Cast / Chromecast playback | `media3-cast-integration` *(OpenPlayer only)* |
| On-device LLM (LiteRT-LM / Gemini Nano) | `litert-lm`, `ml-kit-genai-prompt-api` *(GrammarFix / AI apps)* |
| Screenshot / UI / E2E test harness setup | `testing-setup` *(remember global rule: no new unit tests)* |
