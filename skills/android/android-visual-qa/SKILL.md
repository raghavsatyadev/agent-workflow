---
name: android-visual-qa
description: "Visual and motion QA of Android/CMP apps on a headless emulator: 2x slow animations, AndroidWorld audits, mid-swipe predictive back contact sheets, inset and TalkBack traps."
---

# Android visual & motion QA

**Headless emulator only, explicit `serial` always**; never a personal phone. Functional phone checks:
[android-device-test](../android-device-test/SKILL.md). Design: `material3-expressive`; Compose APIs:
[material3-expressive-android](../material3-expressive-android/SKILL.md).

## 1. Boot and prepare

1. Lightest AVD for the form factor via `headless-emulator` (`emu up <avd>`, never windowed), e.g.
   phone `P10P`, watch `wear_api34`, TV `tv_api34`.
2. Lock rotation: AndroidWorld `set_device_settings(serial, orientation = "portrait")` (keeps
   `accelerometer_rotation 0`). Its `animations` flag is on/off only, so slow motion via adb. Scales
   are **duration** multipliers: `2.0` = half speed (`0.5` = 2× faster). Under AndroidWorld MCP the
   tool-guard needs the one-shot `LM_ENFORCE=0` prefix:
   ```bash
   for k in window_animation_scale transition_animation_scale animator_duration_scale; do
     LM_ENFORCE=0 adb -s <serial> shell settings put global $k 2.0; done
   ```
3. Install (`./gradlew --no-daemon -Pkotlin.compiler.execution.strategy=in-process <app>:install<Variant>`) and launch.

## 2. Drive and audit (AndroidWorld MCP, `serial` on every call)

- `get_ui` before any tap (refs, not guessed coordinates); `tap`/`swipe` with `return_ui=true`.
- `accessibility_audit` per screen: targets `< 48dp`, missing or doubled labels.
- `get_last_crash` after each navigation burst (a silent crash looks like "transition did nothing").
- `screenshot` stills: light, dark, `font_scale 1.5`.

## 3. Predictive back & motion

**Scope:** every `composable<Route>` destination in `NavHost` (`SwipeDismissableNavHost` on Wear OS),
each card/tile/row/FAB container route, and secondary tab pops (`selectTopLevelTab`); never spot-check
one screen or assume apps match.

**Static & classpath gate first** ([predictive-back-navigation.md §6](../cmp-best-practices/references/predictive-back-navigation.md)):
verify `./gradlew --no-daemon -Pkotlin.compiler.execution.strategy=in-process :<androidModule>:dependencies --configuration devDebugRuntimeClasspath`
resolves `androidx.navigation:navigation-compose-android:2.10.2` (`wear.compose:compose-navigation:1.8.0-beta01` on Wear OS)
and **ZERO** `androidx.navigation3:*` or `org.jetbrains.androidx.navigation*` artifacts on Android;
reject stale Nav3 hacks (`rg -n "navigation3|NavDisplay|rememberSceneState|SeekToTarget|initialAlpha = 0\.99f"`);
note `popEnterTransition = { EnterTransition.None }` is the **required** zero-offscreen-layer background hold
under `navigation-compose:2.10.2` (never flag it as a defect); `rg -n "spring\(|motionScheme"` in
`pop*`/`predictivePop*`/closing chrome (must be fixed-duration tweens); `fullScreen = true` containers carry
the `isMatchFound`-gated `containerShape` clip (never a local named `shape`: `shape = shape` self-assigns);
intra-screen `NavigationBackHandler`s follow bottom-to-top z-order with `isBackEnabled = open && !closing`.

**Then record:** edge-swipe `screenrecord` + `input swipe` + ffmpeg `tile=4x2` contact sheet and the
required `0% -> ~35% -> ~65% -> settled` strip (VFR `-update 1`, `hstack=inputs=4`):
[references/predictive-back-capture.md](references/predictive-back-capture.md).

- Repeat for the in-app back arrow and 3-button Back: all three show the same reversed motion.
- **Restore** all three scales to `1.0` (same `LM_ENFORCE=0` loop) and read them back, even on failure.

## 4. Windows shell traps

- Run scripts via `"C:\Program Files\Git\bin\bash.exe"`; bare `bash` in PowerShell is WSL (no `adb`, no `tmp/`).
- Stills: `adb shell screencap -p /sdcard/x.png` + `adb pull` (or MCP `screenshot`); a PowerShell
  `>` redirect re-encodes the PNG as UTF-16.
- Git Bash may rewrite `/sdcard/...` to `C:/Program Files/Git/sdcard/...`: prefix `MSYS_NO_PATHCONV=1`.

## 5. Layout traps previews miss (gesture **and** 3-button nav)

| Trap | Symptom | Fix |
| --- | --- | --- |
| Floating tab bar over system nav | dock/last row hidden | `padding.calculateBottomPadding() + tabInset`, never `maxOf(...)` |
| Segmented buttons, negative spacing | siblings `< 48dp`, taps hit neighbour | each `>= 48dp`, `Arrangement.spacedBy(0.dp)` |
| `CardImage` with `contentDescription` in a clickable card | TalkBack reads title twice | `contentDescription = null`, or `clearAndSetSemantics` on the card |
| Wide but short viewport | no bar, no back arrow, no rail | two-pane guard, predictive-back-navigation §7 |
| Splash first frame | static icon flashes first | [splash-avd.md](../material3-expressive-android/references/splash-avd.md) |

## 6. Report

Sheets and screenshots in project `tmp/`; per screen: what moved, what froze, audit findings,
crashes. `emu down` when done.
