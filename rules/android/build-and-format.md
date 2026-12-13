---
trigger: always_on
description: Kotlin formatting (ktfmt via ci-local.sh or file style) and build verification before calling any task done.
---

# Kotlin formatting & build verification

`APP_MODULE`, `GRADLE_DIR` (default repo root), `FORMAT_CHECK` (default `1`) from `agent-kit.env`; `.agents/rules/project.md` overrides commands.

## 1. Format (after editing `.kt`, before compiling)

- `FORMAT_CHECK=1`: `bash scripts/ci-local.sh --fix --format-only` (fetches CI's pinned ktfmt). **Never** a `ktfmt` from `PATH`; never hand-adjust whitespace.
- `FORMAT_CHECK=0`: match the file's style, don't touch other lines or reformat the tree.

## 2. Verify (in `GRADLE_DIR`, before presenting)

| Edited | Run |
| --- | --- |
| `*.gradle.kts` / `libs.versions.toml` | `./gradlew help -q --console=plain` + `release-smoke.sh` |
| Kotlin / XML | `./gradlew <APP_MODULE>:compile<APP_VARIANT>Kotlin -q --console=plain` |
| Dependencies, R8/ProGuard, Compose, or shipping `ProdRelease` | `assembleProdRelease` (or `assembleProdBenchmark`) + `bash .agents/skills/android-device-test/scripts/release-smoke.sh <serial> <apk> <pkg>` on a headless emulator (catches first-screen crashes like `NoClassDefFoundError: ComposeUiFlags`) |

PowerShell: `.\gradlew.bat`. On failure read the error and fix that issue; don't guess imports.
