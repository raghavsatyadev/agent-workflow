---
trigger: always_on
description: Kotlin formatting (ktfmt via ci-local.sh or file style) and build verification before calling any task done.
---

# RULE: KOTLIN FORMATTING & BUILD VERIFICATION

Read `APP_MODULE`, `GRADLE_DIR` (default: repo root), and `FORMAT_CHECK` (default: `1`) from `agent-kit.env`.
`.agents/rules/project.md` overrides any command below (extra tasks, wrapper script, memory limits).

## 1. Format Kotlin (right after editing any `.kt` file, before compiling)

- **`FORMAT_CHECK=1`** (default): run `bash scripts/ci-local.sh --fix --format-only`. It fetches the
  ktfmt version CI pins. **Never** use a `ktfmt` from `PATH` (version mismatches fail CI). Don't
  hand-adjust whitespace or re-print the file.
- **`FORMAT_CHECK=0`**: ktfmt is off. Match the style of the file you edit, don't reformat untouched
  lines, and never reformat the whole tree unless asked.

## 2. Verify build (after formatting, before presenting the result)

Run Gradle in `GRADLE_DIR`:

| You edited | Run |
| --- | --- |
| `*.gradle.kts` / `libs.versions.toml` | `./gradlew help -q --console=plain` + release first-screen smoke test (`release-smoke.sh`) |
| Kotlin / XML sources | `./gradlew <APP_MODULE>:compile<APP_VARIANT>Kotlin -q --console=plain` |
| Dependencies, R8/ProGuard, Compose, or before installing/shipping `ProdRelease` | Build `assembleProdRelease` (or `assembleProdBenchmark`) and run `bash .agents/skills/android-device-test/scripts/release-smoke.sh <serial> <apk> <pkg>` on a headless emulator (catches R8/Compose first-screen crashes like `NoClassDefFoundError: ComposeUiFlags`) |

Windows PowerShell: `.\gradlew.bat`. If the build fails: read the error, fix the specific issue, retry. Don't guess imports.
