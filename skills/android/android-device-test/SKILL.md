---
name: android-device-test
description: "On-device Android testing and bug repro: AndroidWorld MCP, Maestro/Mobly flows, ARTEMIS (429 key rotation), adb/dev.sh, MIUI-safe installs, release smoke tests."
---

# Android device test

Package `APPLICATION_ID`, module `APP_MODULE`, variant `APP_VARIANT` (`agent-kit.env`). App flows,
prompts, log tags and gotchas: **`.agents/flows/`** (`flows.md` + `*.yaml`); read first.

Use the developer's physical phone (`adb devices -l`). Emulator only when none is attached or asked:
`headless-emulator` (`emu up`), never windowed.

## Pick the driver

- **AndroidWorld MCP (default):** UI tree, taps, apps, permissions, settings, logs, prefs, SQLite;
  start/install steps and tool map in [android-ui-automation](../../rules/android-ui-automation.md).
  `tool-guard` blocks native `adb` equivalents while it runs.
- **HotSwan** (if enabled): `hotswan reload --json` pushes Kotlin edits live to `DevDebug` with state
  kept; opt in via [setup](../hotswan/references/setup.md). `ProdRelease` still needs `release-smoke.sh`.
- **Known repeatable flows:** Maestro in `.agents/flows/`, or Mobly for Python logic / two devices.
- **Really dynamic** (exploration, a11y overlays Maestro can't run): ARTEMIS or AndroidWorld; save a
  found path as a Maestro flow.
- **Below MCP / fallback** (install, `push`/`pull`, `am instrument`, overlay/a11y grants, MCP off): adb / `dev.sh`.

## Maestro

```bash
MAESTRO_CLI_NO_ANALYTICS=1 ~/.maestro/maestro/bin/maestro --platform android --device <serial> --no-reinstall-driver test .agents/flows
```

`--no-reinstall-driver` on Xiaomi/MIUI avoids reinstalling `dev.mobile.maestro(.test)` (USB-install
prompts). Maestro can drive other apps but **cannot test accessibility overlays** (Android unbinds the
service during a run); apps with one keep `launchApp: {stopApp: false}` in every flow.

## ARTEMIS

Basics in the `artemis-mobile-testing` rule. `mobile_get_device_state` for ground truth,
`mobile_inspect_trace` screenshots as evidence; never guess coordinates. Prompts = explicit steps
(current screen, each element by name, what to report). Skip `locked_app_package` when the flow leaves
the app; check at one minute, stop a stalled run and finish with Maestro/adb. `429` /
`RESOURCE_EXHAUSTED`: [artemis-key-rotation.md](references/artemis-key-rotation.md).

## ADB and dev.sh

`D=.agents/skills/android-device-test/scripts/dev.sh`; device cache in `tmp/device-cache/`, dumps
and artifacts in `tmp/` (layout: `templates/cache-layout.txt`).

| Task | Command |
| --- | --- |
| Install | `./gradlew <APP_MODULE>:install<APP_VARIANT>` |
| Install on MIUI (10 s prompt) | `bash .agents/skills/android-device-test/scripts/miui-install.sh <serial> <apk>...` (auto-taps `AdbInstallActivity` Install, `install -r -d` only, never retries) |
| Release smoke | `bash .agents/skills/android-device-test/scripts/release-smoke.sh <serial> <apk> <pkg>` (R8 `ProdRelease`/`ProdBenchmark`: launch, scroll once, live process, zero crash-buffer errors) |
| Grant overlay / a11y | `bash $D grant overlay` / `bash $D grant a11y` |
| Logs / app files | `bash $D log <Tag>` / `bash $D files` |
| Launch (not `monkey`) | `adb shell am start -n "$(adb shell cmd package resolve-activity --brief -c android.intent.category.LAUNCHER <pkg> \| tail -1 \| tr -d '\r')"` |
| Keep awake | `adb shell "svc power stayon true; settings put system screen_off_timeout 600000"` |
| Reset app (wipes data) | `adb shell pm clear <pkg>` |

Must-knows:

- **MIUI/Xiaomi:** never uninstall (`pm clear` instead, update via `install -r -d`); first installs
  show a 10 s `AdbInstallActivity` countdown that `miui-install.sh` taps; never retry failed installs
  in a loop (MIUI locks out USB installs).
- After dependency/plugin changes smoke-test **both** `DevDebug` and `ProdRelease`; apps with a
  desktop companion / local server keep that app running during the smoke so the live path is exercised.
- **MIUI `scrcpy` MP4 colorspace:** MIUI MediaCodec can tag recordings as `ycgco`, breaking `ffmpeg` frame extraction; pass `-vf setparams=colorspace=bt709:color_primaries=bt709:color_trc=bt709` and normalize to `yuv420p` (`+faststart`) for HTML5 playback and keyframe audits.
- PowerShell corrupts binary redirection (`adb exec-out screencap -p > f.png`): use
  `screencap -p /sdcard/s.png` + `adb pull`.

## References

- [gotchas.md](references/gotchas.md): a11y rebinds, `MSYS_NO_PATHCONV`, duplicate wireless devices, instrumentation, rotation, Room.
- [baseline-profile-ci.md](references/baseline-profile-ci.md): flaky managed-device baseline profiles.
- [direct-boot-tv.md](references/direct-boot-tv.md): `directBootAware` launchers and DE storage.
