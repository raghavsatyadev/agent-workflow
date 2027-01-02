---
description: Fast high-signal diff review against AGENTS.md rules and local-model diffcheck
argument-hint: "[optional: base ref or PR URL]"
disable-model-invocation: true
---

Run a lean, high-signal review of the current diff (or `$ARGUMENTS` if a ref/PR is specified) without spawning unnecessary subagent swarms.

1. Inspect `git status --short` and `git diff --stat` (or `gh pr diff` if a PR URL was given).
2. Run `~/.local-model/lm-diffcheck` when available for quick automated rule checks; read only the changed hunk ranges.
3. Audit strictly for **high-signal** issues:
   - Compile/type/logic bugs, null/edge crashes, security leaks, or committed secrets/private files (`AGENTS.md`, `.agents/`, `tmp/`).
   - Rule violations from `AGENTS.md` / `global-rules.md`: source file `> 500` lines, new unrequested unit tests, separate `*Previews.kt`, prohibited `navigation3` / JetBrains `org.jetbrains.androidx.navigation` on Android runtime classpath (Android must use pure `androidx.navigation:navigation-compose:2.10.2`, Wear OS `SwipeDismissableNavHost` `1.8.0-beta01`, JetBrains nav `2.10.0` strictly in non-Android CMP source sets) or unconditional/misordered back handlers, Android-only deps in CMP `commonMain`, missing `ProdRelease` isolation for self-updater.
   - Do not flag subjective style nits or unverified guesses.
4. Reply with terse bullets grouped by severity (`P0` / `P1` / `P2` / `Nit`) and clickable file:line links. If clean, say so in one line.
