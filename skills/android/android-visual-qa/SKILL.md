---
name: android-visual-qa
description: Visual and motion QA of an Android / CMP app on a headless emulator — boot the lightest AVD, slow animations to 0.5x, drive and audit screens with AndroidWorld MCP, capture mid-swipe predictive back as ffmpeg contact sheets, and check real-device layout traps that previews miss. Use when reviewing screen transitions, predictive back, shared elements, splash, insets or TalkBack labels on a running build.
---

# Android visual & motion QA

Scope: **headless emulator only, always with an explicit `serial`.** Never drive a personal phone
for this playbook. Functional checks on a phone stay in
[android-device-test](../android-device-test/SKILL.md). Design rules come from the global
`material3-expressive` skill; Compose APIs from
[material3-expressive-android](../material3-expressive-android/SKILL.md).

## 1. Boot and prepare

1. Boot the lightest AVD that fits the form factor with the global `headless-emulator` skill
   (`emu up <avd>`, never a windowed emulator). Examples: phone `P10P`, watch `wear_api34`,
   TV `tv_api34`.
2. Lock rotation with AndroidWorld `set_device_settings(serial, orientation = "portrait")`
   (keeps `accelerometer_rotation 0`). Its `animations` flag is only on/off, so set `0.5x` with
   adb; while AndroidWorld MCP runs, the tool-guard needs the one-shot `LM_ENFORCE=0` prefix:
   ```bash
   for k in window_animation_scale transition_animation_scale animator_duration_scale; do
     LM_ENFORCE=0 adb -s <serial> shell settings put global $k 0.5; done
   ```
3. Install the build under test (`./gradlew <app>:install<Variant>`) and launch it.

## 2. Drive and audit with AndroidWorld MCP

Pass `serial` on **every** call. Loop per screen:

- `get_ui` before any tap (use the refs, not guessed coordinates); `tap` / `swipe` with
  `return_ui=true` to get the next screen in one call.
- `accessibility_audit` on each screen: touch targets `< 48dp`, missing or doubled labels.
- `get_last_crash` after every navigation burst; a silent crash looks like "transition did nothing".
- `screenshot` for still evidence (light, dark, `font_scale 1.5`).

## 3. Capture mid-swipe predictive back

A still screenshot cannot show whether the back gesture follows the finger. Record it:

```bash
S=<serial>
LM_ENFORCE=0 adb -s $S shell "screenrecord --time-limit 4 --size 720x1560 /sdcard/back.mp4 & \
  sleep 0.8; input swipe 5 1200 720 1200 1300; wait"
adb -s $S pull /sdcard/back.mp4 tmp/back.mp4
ffmpeg -y -ss 0.8 -i tmp/back.mp4 -t 1.6 -vf "fps=5,scale=270:-1,tile=4x2" -frames:v 1 tmp/back-sheet.png
```

- Swipe from the left edge `x=5` to `x=720` (px) over `1300ms`. The swipe runs inside the same
  shell as `screenrecord` so its start lines up with the recording; `LM_ENFORCE=0` is the
  tool-guard's one-shot bypass for that `input swipe`.
- The sheet tiles `0.8–2.2 s`: frames 1–7 are the drag, frame 8 is just after release. The
  outgoing screen must shrink, slide or fade **progressively** across frames 1–7. A screen that
  stays still and then jumps in frame 8 means a shared element is not seeking (see
  [nav3-predictive-back.md §4b](../cmp-best-practices/references/nav3-predictive-back.md)).
- Repeat for the in-app back arrow and 3-button Back; all three must show the same reversed motion.
- **Restore** all three animation scales to `1.0` (same `LM_ENFORCE=0 adb ... settings put` loop)
  and read them back before ending, even on failure.

## 4. Windows shell traps

- Run scripts through `"C:\Program Files\Git\bin\bash.exe"`. Bare `bash` in PowerShell resolves
  to WSL, which has no `adb` or your `tmp/`.
- Grab stills with `adb shell screencap -p /sdcard/x.png` + `adb pull` (or MCP `screenshot`).
  A PowerShell `>` redirect re-encodes the PNG as UTF-16 and corrupts it
  ([android-device-test gotcha 2](../android-device-test/SKILL.md#gotchas)).
- Git Bash rewrites `/sdcard/...` in some calls; prefix `MSYS_NO_PATHCONV=1` if a path comes out
  as `C:/Program Files/Git/sdcard/...`.

## 5. Layout traps previews don't show

Check these on the emulator with gesture **and** 3-button navigation:

| Trap | Symptom | Fix |
| --- | --- | --- |
| Floating tab bar over system nav bar | bottom dock or last row hidden behind the floating bar | bottom clearance = `padding.calculateBottomPadding() + tabInset`, never `maxOf(...)` |
| Segmented buttons with negative spacing | `accessibility_audit` reports siblings `< 48dp`, taps hit the neighbour | keep each `>= 48dp`, `Arrangement.spacedBy(0.dp)` |
| `CardImage` with its own `contentDescription` inside a clickable card | TalkBack reads the title twice | `contentDescription = null` on decorative images inside a clickable parent, or `clearAndSetSemantics` on the card |
| Wide but short viewport (landscape, tabletop) | bottom bar hidden, no back arrow, no rail | see the two-pane guard in [nav3-predictive-back.md §7](../cmp-best-practices/references/nav3-predictive-back.md) |
| Splash first frame | static icon flashes before the animation starts | see SplashScreen AVD in [material3-expressive-android §6](../material3-expressive-android/SKILL.md) |

## 6. Report

Save sheets and screenshots in the project's `tmp/`, then list per screen: what moved, what froze,
audit findings, and crashes. Stop the AVD with `emu down` when done.
