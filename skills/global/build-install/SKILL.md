---
name: build-install
description: >-
  Build release and debug Android APKs and Desktop MSI/MSIX packages first, then
  install them across all connected devices (Samsung, Mi 11X Pro/MIUI, Windows
  Desktop), and verify first-screen opening on every target. Use when the user
  invokes /build-install or $build-install, or asks to build, install, and smoke
  test release and debug apps across phones and desktop.
---

# Build, Install & First-Screen Smoke Test

Three strict phases: **1. Build all artifacts first** → **2. Install everywhere** → **3. Verify first-screen opening**.

## Scope & Config Discovery

1. **Target apps:**
   - If the user names one or more apps (or runs inside a project repo), target those apps.
   - If the user says "all", read the workspace's `Important Projects.txt` (if present) and target only the buildable apps listed there.
2. **Workspace rules:** Read the workspace `AGENTS.md` (and each project's `AGENTS.md` / `agent-kit.env`) for:
   - Device serials and device-specific rules (wireless mDNS phone, MIUI phone, secure lock screen rules).
   - Path to `miui-install.sh` and `release-smoke.sh` (typically under `agent-workflow/skills/android/android-device-test/scripts/` or `.agents/skills/android-device-test/scripts/`).
   - Optional release export folder (if the user asks to copy release builds there).

## Phase 1 — Build All Artifacts First (No Installs Yet)

Do **not** install anything until every requested target's artifacts are built.

- **One Gradle build at a time** across the entire machine. Run projects and tasks strictly sequentially.
- **Windows flags:** Always pass `--no-daemon "-Pkotlin.compiler.execution.strategy=in-process"` (quote every `-P...` flag in Windows PowerShell 5.1 so dots are not split) and `-q` for quiet output. If a daemon starts anyway, run `./gradlew --stop` when done.
- For each target app, inspect `settings.gradle.kts` / `agent-kit.env` and build all applicable targets:
  1. **Android (`DevDebug` + `ProdRelease` APKs):**
     - Run `:<androidModule>:assembleDevDebug :<androidModule>:assembleProdRelease`.
     - Select the `arm64-v8a` or universal APK (never `armeabi-v7a` or `x86`) from `build/outputs/apk/dev/debug/` and `build/outputs/apk/prod/release/`.
     - Read `versionName` from `output-metadata.json` in the APK output directory.
  2. **Desktop (Windows MSIX + Release/Debug MSIs, when a desktop module exists):**
     - **MSIX** (if `msix.gradle.kts` / `packageMsix` is configured): run `:<desktopModule>:packageMsix`.
     - **Release MSI:** run `:<desktopModule>:packageReleaseMsi "-PappVariant=prod"`.
     - **Debug MSI:** run `:<desktopModule>:packageMsi "-PappVariant=dev"`.
     - Record exact `.msix` and `.msi` paths.
  3. **Optional release export:** If requested, clean old build files in the target export `Builds` folder and copy fresh release artifacts using `<App>-v<version>-<yyyy-MM-dd_HH-mm>.<ext>`.

Record a manifest of all built artifacts (app, variant, platform, file path, package/display name) before moving to Phase 2. If any build fails, report the error clearly before proceeding.

## Phase 2 — Install Everywhere

Run `adb devices -l` (and `adb mdns services` for wireless ADB) once to resolve active serials.

### 1. Windows Desktop
- Close any running instance of the target app before installing so locked binaries do not fail the installer.
- **MSIX** (when built and signed with a trusted cert):
  ```powershell
  Add-AppxPackage -Path "<path-to-msix>" -ForceApplicationShutdown
  ```
  If the MSIX is unsigned/Store-only (certificate error), note it in the report and install the MSIs.
- **Release & Debug (`[D]`) MSIs:**
  ```powershell
  $p = Start-Process msiexec.exe -ArgumentList "/i `"$msiPath`" /qn /norestart" -Wait -PassThru
  ```
  If exit code is `1638` (same version already installed), look up the product GUID by exact `DisplayName` (`<App>` or `<App> [D]`) in `HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*` and `HKLM:\...`, uninstall with `msiexec /x <guid> /qn /norestart`, and re-run `msiexec /i`.

### 2. Standard / Wireless Android Phone (e.g. Samsung)
- Install both `DevDebug` and `ProdRelease` APKs with:
  ```powershell
  adb -s <serial> install -r -t "<apk-path>"
  ```
- Never uninstall existing packages unless explicitly asked.

### 3. Xiaomi / MIUI Phone (e.g. Mi 11X Pro)
- **Never uninstall anything** (`adb uninstall`, `pm uninstall`, `manage_app uninstall` are forbidden).
- Install both `DevDebug` and `ProdRelease` APKs **only** through `miui-install.sh`:
  ```bash
  bash <path-to>/miui-install.sh <serial> <apk-path>
  ```
- **Stop after one failed install** on MIUI and report to the user (MIUI blocks USB installs after repeated failures).

## Phase 3 — First-Screen Opening Smoke Test

Verify **both** Release and Debug builds open their first screen cleanly with zero crashes on every target.

### 1. Android Phones (MIUI + Wireless/Samsung)
- Check lock state before launching UI (`adb -s <serial> shell dumpsys window | grep -E "mDreamingLockscreen|isStatusBarKeyguard"`). If a phone has a secure lock screen and is locked (e.g. Samsung), ask the user to unlock it before sending launches or input — do not send taps/swipes while locked.
- For each installed `ProdRelease` and `DevDebug` package, run `release-smoke.sh <serial> <apk> <pkg>` (or the equivalent launch-only sequence since APKs are already installed in Phase 2):
  1. Resolve launcher activity: `adb -s <serial> shell cmd package resolve-activity --brief <pkg>`.
  2. Clear crash log (`adb -s <serial> logcat -b crash -c`) and `am force-stop <pkg>`.
  3. Launch with `adb -s <serial> shell am start -W -n <pkg>/<activity>` (never `monkey`).
  4. Wait 4s for first render, send one safe middle-screen scroll swipe (catches R8/Compose runtime crashes such as `ComposeUiFlags`), wait 2s.
  5. Assert `adb -s <serial> shell pidof <pkg>` is non-empty and `adb -s <serial> logcat -d -b crash` has zero fatal entries for `<pkg>`.
  6. Keep auto-rotate off: `adb -s <serial> shell settings put system accelerometer_rotation 0`.

### 2. Windows Desktop
- For each installed Release and Debug (`[D]`) desktop app (and MSIX if sideloaded):
  1. Launch the installed executable (from `%LOCALAPPDATA%\Programs\<App>\<App>.exe` or `explorer.exe shell:AppsFolder\<PackageFamilyName>!<AppId>` for MSIX).
  2. Wait 4–5s and verify the process is still alive (`Get-Process`) with a non-zero `MainWindowHandle` (window opened).
  3. Close the window cleanly (`CloseMainWindow()`).

## Output

Report a concise status table covering every target app with columns:
`App | Version | Build (APK / MSI / MSIX) | Samsung | Mi 11X Pro | Desktop | First-Screen Smoke`
Call out any skipped device (offline/locked), unsigned MSIX, or crash log snippet immediately.
