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
   - Rule violations from `AGENTS.md` / `global-rules.md`: source file `> 500` lines, new unrequested unit tests, separate `*Previews.kt`, non-Nav3 or broken predictive-back state swap, Android-only deps in CMP common code, missing `ProdRelease` isolation for self-updater.
   - Do not flag subjective style nits or unverified guesses.
4. Reply with terse bullets grouped by severity (`P0` / `P1` / `P2` / `Nit`) and clickable file:line links. If clean, say so in one line.
