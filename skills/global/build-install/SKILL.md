---
name: build-install
description: "Build Android release+debug APKs and Desktop MSI/MSIX first, then install on all connected phones and Windows and smoke-test the first screen. Use for /build-install."
---

# Build, install, first-screen smoke

Three strict phases: **build everything** → **install everywhere** → **verify first screen**.

## Scope

- Target apps: those the user names (or the current repo); for "all" or multi-project runs, read `Important Projects.txt` in the workspace root (walk up to the parent workspace folder if running inside a sub-repo) and target only the buildable apps listed there.
- Read workspace and project `AGENTS.md` / `agent-kit.env` for device serials and rules (wireless mDNS, MIUI/HyperOS, secure lock screens), paths to `miui-install.sh` and `release-smoke.sh` (under `agent-workflow/skills/android/android-device-test/scripts/` or `.agents/skills/android-device-test/scripts/`), and any release export folder.

## Phase 1: build all artifacts (no installs yet)

- **One Gradle build at a time** on the machine; projects and tasks strictly sequential.
- Windows flags: `--no-daemon "-Pkotlin.compiler.execution.strategy=in-process"` (quote every `-P...` in PowerShell 5.1 so dots aren't split) and `-q`. If a daemon starts anyway, `./gradlew --stop` at the end.
- Per app (check `settings.gradle.kts` / `agent-kit.env`):
  1. **Android:** `:<androidModule>:assembleDevDebug :<androidModule>:assembleProdRelease`. Take the `arm64-v8a` or universal APK (never `armeabi-v7a`/`x86`) from `build/outputs/apk/dev/debug/` and `build/outputs/apk/prod/release/`; `versionName` from `output-metadata.json`.
  2. **Desktop** (if a desktop module exists): MSIX `:<desktopModule>:packageMsix` (when `msix.gradle.kts`/`packageMsix` is configured); release MSI `:<desktopModule>:packageReleaseMsi "-PappVariant=prod"`; debug MSI `:<desktopModule>:packageMsi "-PappVariant=dev"`. Record exact `.msix`/`.msi` paths.
  3. **Release export** (only if asked): clear old files in the export `Builds` folder; copy release artifacts as `<App>-v<version>-<yyyy-MM-dd_HH-mm>.<ext>`.
- Keep a manifest (app, variant, platform, path, package/display name). Report any build failure clearly before continuing.

## Phase 2: install everywhere

Resolve serials once: `adb devices -l` (+ `adb mdns services` for wireless).

**Windows:** close running instances first (locked binaries fail installs).
- MSIX (signed with a trusted cert): `Add-AppxPackage -Path "<path-to-msix>" -ForceApplicationShutdown`. Unsigned/Store-only (cert error) → note it, install the MSIs.
- Release and debug (`[D]`) MSIs:
  ```powershell
  $p = Start-Process msiexec.exe -ArgumentList "/i `"$msiPath`" /qn /norestart" -Wait -PassThru
  ```
  Exit `1638` (same version installed) → find the product GUID by exact `DisplayName` (`<App>` / `<App> [D]`) under `HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*` and `HKLM:\...`, `msiexec /x <guid> /qn /norestart`, re-run `msiexec /i`.

**Android phones** (both `DevDebug` and `ProdRelease`; never uninstall unless asked):
- Standard/wireless: `adb -s <serial> install -r -t "<apk-path>"`.
- MIUI/HyperOS: **never uninstall** (`adb uninstall`, `pm uninstall`, `manage_app uninstall` forbidden); install only via `bash <path-to>/miui-install.sh <serial> <apk-path>`; **stop after one failed install** and report (MIUI blocks USB installs after repeated failures).

## Phase 3: first-screen smoke (release and debug, every target)

**Android:** check lock first (`adb -s <serial> shell dumpsys window | grep -E "mDreamingLockscreen|isStatusBarKeyguard"`); if securely locked, ask the user to unlock; no input while locked. Per package run `release-smoke.sh <serial> <apk> <pkg>` or the launch-only equivalent:
1. `adb -s <serial> shell cmd package resolve-activity --brief <pkg>`.
2. `adb -s <serial> logcat -b crash -c`; `am force-stop <pkg>`.
3. `adb -s <serial> shell am start -W -n <pkg>/<activity>` (never `monkey`).
4. Wait 4s, one safe mid-screen scroll swipe (catches R8/Compose runtime crashes such as `ComposeUiFlags`), wait 2s.
5. Assert `adb -s <serial> shell pidof <pkg>` non-empty and `adb -s <serial> logcat -d -b crash` has zero fatal entries for `<pkg>`.
6. Keep auto-rotate off: `adb -s <serial> shell settings put system accelerometer_rotation 0`.

**Windows** (release, `[D]`, sideloaded MSIX): launch `%LOCALAPPDATA%\Programs\<App>\<App>.exe` or `explorer.exe shell:AppsFolder\<PackageFamilyName>!<AppId>`; after 4–5s assert `Get-Process` alive with non-zero `MainWindowHandle`; close with `CloseMainWindow()`.

## Output

Table: `App | Version | Build (APK / MSI / MSIX) | <one column per phone> | Desktop | First-Screen Smoke`. Call out skipped devices (offline/locked), unsigned MSIX and crash snippets.
