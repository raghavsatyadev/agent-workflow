---
description: Commit own changes, merge to default branch (master), and push to origin
argument-hint: "[optional: commit message]"
disable-model-invocation: true
---

Commit finished changes and push directly to `origin/<default>` (`master` unless the repo uses another default).

- Do **not** open a feature branch or PR unless the user explicitly asked for one.
- Stage and commit only this task's paths (never secrets, `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `.agents/`, `.claude/`, `.gemini/`, `tmp/`). Plain message, no AI attribution.
- If on a side branch, merge it cleanly into `master` (never force-push; never touch read-only archive branches like SCUS `xml`/`jetpack-compose`).
- Push only to `origin` (never `upstream` or work remotes).
- If `git push` fails with HTTP 403, retry once with:
  `git -c credential.helper= -c "credential.helper=!gh auth git-credential" push origin HEAD`
- Report branch, commit hash, and pushed ref in one short bullet.
