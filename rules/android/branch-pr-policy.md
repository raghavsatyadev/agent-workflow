---
trigger: always_on
description: Branch, commit, push and PR policy, set per project by GIT_FLOW and BASE_BRANCH in agent-kit.env.
---

# Branches, commits, PRs (strict)

`GIT_FLOW` / `BASE_BRANCH` from `agent-kit.env`; missing `GIT_FLOW` = `direct` (merge finished work into the default branch and push `origin`).

| `GIT_FLOW` | Do |
| --- | --- |
| `direct` | Commit checked work on `BASE_BRANCH`, push `origin` without asking (worktree: `git push origin HEAD:<BASE_BRANCH>`). PRs only when asked. |
| `pr` | Never push `BASE_BRANCH`/`master`/`main`. `git fetch origin && git checkout -b <type>/<slug> origin/<BASE_BRANCH>` (`feat/`, `fix/<n>-`, `refactor/`, `docs/`, `chore/`), `git push -u origin <branch>`, `gh pr create --base <BASE_BRANCH> --body-file tmp/pr_body.md`; hand over the URL. |
| `local` | Commit on the current branch; push only if asked in this conversation. |

- Never force-push, rewrite pushed history, or `git reset --hard` over uncommitted work.
- Never merge or approve a PR (`gh pr merge`, `gh pr review --approve`); bodies via `--body-file`, never `--body`.
- Before committing: `bash scripts/ci-local.sh` green + the [build-and-format](build-and-format.md) build.
- Conventional Commits (`feat:`, `fix(scope):`, `docs:`) unless `project.md` differs.
- Never commit `local.properties`, `secret.properties`, keystores, keys, tokens, or the gitignored private `AGENTS.md`/`CLAUDE.md`/`GEMINI.md`/`.agents/`. Branches from before their purge (2026-12-05): rebase onto `origin/<BASE_BRANCH>`, don't push as is.
