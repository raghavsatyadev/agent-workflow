---
description: Stage only your own changes and commit cleanly (no AI attribution, no private agent files)
argument-hint: "[optional: commit message]"
disable-model-invocation: true
---

Create a single git commit for the changes made in this task.

- Check `git status --short` and `git diff --stat`.
- Stage **only** the paths modified by this task (never `git add -A` or `git add .` over another session's edits).
- Never stage secrets, `local.properties`, `secret.properties`, keystores, `.env`, `.claude/`, `.gemini/`, `tmp/`, or private rules/plans (`AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `.agents/`) in app repos.
- Commit with a plain, concise message (use `$ARGUMENTS` if given; otherwise infer from the diff). No AI attribution lines or `Co-Authored-By`.
- Never commit to read-only archive branches (e.g. SCUS `xml`, `jetpack-compose`).
- If pre-commit hooks fail (e.g. ktfmt), fix the reported files and re-commit rather than skipping hooks.
