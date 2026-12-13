> Read when: adding, editing, or debugging Android 12+ SplashScreen themes or animated vector drawable (AVD) splash icons.

# SplashScreen & Animated AVD

- Official `androidx.core:core-splashscreen:1.2.0` only, never a custom splash `Activity`. Call `installSplashScreen()` **before** `super.onCreate()`.
- Theme: parent `Theme.SplashScreen`; `windowSplashScreenAnimatedIcon` = an `AnimatedVectorDrawable` of the single-hue app mark; `windowSplashScreenBackground` = the light/dark canvas; `postSplashScreenTheme` = a DayNight app theme (never a light-only theme placed in `values-night/`).
- Keep on screen with `setKeepOnScreenCondition { state == null }` only until first data; hand off with a short exit via `setOnExitAnimationListener`.
- **Frame 0:** inline the start-state `<vector>` inside `<aapt:attr name="android:drawable">` of the `<animated-vector>`, drawn as frame 0 (`trimPathEnd="0"` on strokes, `scaleX/scaleY="0"` on groups). A finished-state vector flashes as a static icon, then snaps back when `startOffset` begins.
- **Geometry:** canvas `288dp`, circular mask `192dp`; keep the overshoot peak `< 96dp` radius or the bounce clips.
- **Never define `Theme.App.Starting` in `values-night/`:** put it in `values/` (plus `values-v31/` if needed). `night` outranks `v31` in qualifier order, so a night copy silently drops the v31 attributes.
- **Handoff timing:** `SplashScreenViewProvider.iconAnimationStartMillis` is wall-clock: remaining = `start + duration - System.currentTimeMillis()`, never `SystemClock.uptimeMillis()`.
