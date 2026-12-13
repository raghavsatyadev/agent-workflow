---
trigger: model_decision
description: When the user asks for two or more agents to work at the same time, each in its own git worktree.
---

# Parallel agents in worktrees (only when asked)

## Before

1. **Pin the base.** Worktrees can be cut behind `BASE_BRANCH`. Every subagent prompt gets: `"Run git log -1. If HEAD is not <sha>, run git reset --hard <sha> before you start."` Verify:
   ```bash
   git worktree list --porcelain | awk '/^worktree /{print substr($0,10)}' | while read -r d; do
     git -C "$d" merge-base --is-ancestor <sha> HEAD && echo "OK $d" || echo "STALE $d"
   done
   ```
2. **3+ parallel builds: cap Gradle** in `~/.gradle/gradle.properties` (overrides the project file):
   ```properties
   # TEMPORARY parallel-agent cap. DELETE THIS FILE when the wave ends.
   org.gradle.jvmargs=-Xmx3072M -Dkotlin.daemon.jvm.options="-Xmx3072M"
   org.gradle.parallel=false
   org.gradle.workers.max=3
   ```
   `GRADLE_OPTS=-Xmx…` caps nothing (`org.gradle.jvmargs` wins; the Kotlin daemon ignores it). `project.md` may forbid parallel builds.
3. **One device per agent** (shared phones overwrite APKs and grants).

## After

- Delete that `~/.gradle/gradle.properties` (it slows every later build, Studio too).
- `git worktree remove <path>` for merged/stopped branches, then `git worktree prune`; ask before removing uncommitted work.
