---
name: release-all
description: "Merge every branch and worktree into the default branch, clean up, smoke-test each app on an emulator, then bump, tag and publish GitHub releases, one project at a time. Use for /release-all."
---

# Release all projects

**One project at a time**, start to finish, to keep context small: merge → bump → build and smoke → tag → next. Print only results (`rc`, `PASS`/`FAIL`, asset names), never whole logs.

**Save lead tokens:** in T3 Code, give each project's checks (build, smoke, look at the screenshot) to its own cheap child through `cross-delegate` (easy tier); elsewhere use a cheap subagent. Children never commit, push or tag. Share one Gradle queue between them. The lead merges, tags and checks the release.

## Scope

- Args: `[project ...]` (default: every project in the workspace registry), `--no-merge`, `--smoke-only`.
- Read the workspace `AGENTS.md` for the project list, the **smoke script**, which emulator each app needs, and push/signing rules.
- Default release set: projects with commits since their last `v*` tag. Show the list and ask **once** (native question UI) before publishing; everything else is only smoke-tested.
- Before each project, search its `AGENTS.md` and `.agents/rules/project.md` for `release`, `archive`, `never merge`. A pre-release check that you can't do (real TV, paired device) means: finish the rest, don't tag that project, ask the user.

## Per project

1. **Survey.** `git fetch --all --prune`; status, stashes, worktrees, local and remote branches, open PRs. Uncommitted work you didn't make: another session is probably on it: skip the project and report it; never stash, reset or commit it.
2. **Merge.** Fast-forward or merge each unmerged branch into the default branch; read both sides of a conflict; build after a real merge; push to `origin` only.
3. **Clean up.** Delete a branch only after `git merge-base --is-ancestor <branch> <default>` succeeds: `git worktree remove` (a clean worktree with submodules needs `--force`), `git branch -d` (never `-D`), `git push origin --delete`. Keep archives, `upstream` branches and data branches with no common history.
4. **Bump.** Copy the last `Bump version` commit: same file, version name +1, `versionCode` +1. Commit, **don't push yet**, so the build you test is the one you release.
5. **Build and smoke.** Use the workspace smoke script on a headless emulator (`headless-emulator` skill), never a physical device. It builds stale apps, installs, opens, scrolls and checks the crash log. No workspace script: `assemble<Variant>`, then `release-smoke.sh <emulator-serial> <apk> <package>` from the `android-device-test` skill.
   - One Gradle build at a time: `-q --no-daemon -Pkotlin.compiler.execution.strategy=in-process`.
   - Desktop, server and plugin projects: run their own check, then start the built app with a throwaway home, config and port so the user's running copy isn't touched.
   - A failure blocks this project's release. Fix it or report it.
6. **Release.** Push the default branch, then `git tag v<version>` and push the tag. While CI runs in the background, start the next project.
7. **Check.** The run for that tag is green, the release is not a draft (publish it if the workflow drafts), and it has every asset the previous release had. On a CI failure: fix, bump again, new tag. Never move or reuse a tag that has a release.

## Finish

- Stop the emulators you started. CI may commit baseline profiles to the default branch after a tag: `git pull --ff-only` before further work there. Bot branches can also reappear; leave them for the next run.
- Report one table: project, version, smoke result, release link. Then list what was skipped and why.
