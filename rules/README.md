# Rules (`rules/`)

Global agent rules live in [`config/global-rules.md`](../config/global-rules.md).
This folder holds rules linked per project.

## Android (`rules/android/`)

Linked, together with [`skills/android`](../skills/README.md#android), into each Android / Compose
Multiplatform project's `.agents/` as relative, gitignored symlinks (read natively by Antigravity,
`agy` CLI, and T3 Code Antigravity, and indexed from `AGENTS.md` for Claude Code and T3 Code Claude):

```bash
bash scripts/link-project.sh ../MyApp               # link (profile auto) + managed .gitignore block
bash scripts/link-project.sh ../MySite --profile non-android  # shared rules only, retire Android links
bash scripts/link-project.sh ../MyApp --replace     # also swap real copies & retire old kit files
bash scripts/link-project.sh ../MyApp --init-entry  # also add missing CLAUDE.md / GEMINI.md pointers
bash scripts/link-project.sh ../MyApp --check       # report missing, dead, or non-link entries
```

### Profiles

| Profile | Skills | Rules |
| --- | --- | --- |
| `android` | every `skills/android/*` (incl. `material3-expressive-android`) + `ANDROID_SKILLS` | every `rules/android/*.md` |
| `non-android` | none from the kit (stray Android skill links are retired); repo-local skills still go to `.claude/skills/` | `branch-pr-policy`, `parallel-agents` only (`android-cli-skills`, `android-ui-automation`, `artemis-mobile-testing`, `build-and-format` are retired) |

`auto` (default) uses `PROJECT_PROFILE` from `agent-kit.env` if set, else `android` when
`agent-kit.env` sets `APP_MODULE`, `APPLICATION_ID` or `ANDROID_SKILLS`, or a tracked Gradle file
applies `com.android.application` / `com.android.library` / `com.android.kotlin.multiplatform.library`.
Both profiles retire the old per-project `material3-expressive` (it is a global skill now).
`--check` flags stray Android entries in non-Android repos and missing/stale M3E links in Android ones.

Enable Windows Developer Mode (`ms-settings:developers`) so file and directory links are real
relative symlinks with zero copies. `ANDROID_SKILLS` links into `~/.android-skills-ondemand` are
absolute on purpose: a relative path climbing past the drive root breaks under MSYS.

| Rule | Applies | What it says |
| --- | --- | --- |
| [build-and-format](android/build-and-format.md) | always | Format edited `.kt` files via `scripts/ci-local.sh` (or match style when `FORMAT_CHECK=0`) and verify Gradle compiles before finishing |
| [branch-pr-policy](android/branch-pr-policy.md) | always | Branch, commit, push, and PR policy from `GIT_FLOW` and `BASE_BRANCH` |
| [android-ui-automation](android/android-ui-automation.md) | device UI work | Drive devices with AndroidWorld MCP (start/install, never uninstall on MIUI, `release_ui_agent`) |
| [android-cli-skills](android/android-cli-skills.md) | on trigger | Which official `android` CLI skill to read from `~/.android-skills-ondemand` for R8, Play policy, perf, predictive back, Wear, TV, Cast, on-device AI |
| [artemis-mobile-testing](android/artemis-mobile-testing.md) | ARTEMIS use | On-demand ARTEMIS guidelines (full rules live in `$ARTEMIS_HOME/mcp_server/rules.md`) |
| [parallel-agents](android/parallel-agents.md) | on request | Running multiple agents in parallel git worktrees (Claude worktrees or Antigravity `share`/`branch`) |

### Per-project values (`agent-kit.env`)

Each project keeps an `agent-kit.env` at its root; shared skills and rules read it.

| Key | Meaning |
| --- | --- |
| `APP_MODULE` | Gradle module of the app, e.g. `:app` |
| `APP_VARIANT` | Build variant, e.g. `Debug` |
| `APPLICATION_ID` | App package name on the device |
| `BASE_BRANCH` | Branch that work starts from and PRs target |
| `GIT_FLOW` | `direct` (merge into base and push, the default), `pr` (branch + PR), or `local` (commit only) |
| `GRADLE_DIR` | Folder holding `gradlew`, when not the repo root |
| `FORMAT_CHECK` | `1` (default) runs ktfmt via `ci-local.sh`, `0` keeps each file's own style |
| `PROJECT_PROFILE` | `android` or `non-android`; overrides `link-project.sh` auto-detection |
| `ANDROID_SKILLS` | Space-separated official Android CLI skills to link from `~/.android-skills-ondemand` into `.agents/skills/` |
| `START_SERVICES` | Services the `SessionStart` hook starts (`androidworld`, `chrome`; `none`/`off`/`false` disables). Unset: `androidworld` for Android projects; `AW_AUTO_START_SERVICES=0` turns it off |

### What stays in the project

Only its own files: `.agents/rules/project.md` (theme path, build quirks, strings, and test
policy), `.agents/flows/` (Maestro flows and `flows.md`), and any project-only rules or skills. App
IDs, device names, and other private facts go there, never here (this repo is public).
