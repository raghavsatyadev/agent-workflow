# CI Baseline Profile reliability

> Read when: a Gradle Managed Device baseline-profile or macrobenchmark run flakes, hangs on idle, or fails only in CI.

Managed-device runs flake on emulators that never go idle. Checklist:

- **No endless animations:** gate every `rememberInfiniteTransition` (shimmer, drift, pulse) behind
  `animationsEnabled()` so a `0` animator scale stops it and UiAutomator can reach idle.
- **Animation scales:** in `@Before`, read each of the three global scales into a map, set `0`, each
  in its own `runCatching` (one failure must not skip the rest); `@After` restores from the map.
- **App start:** `device.wait(Until.hasObject(By.pkg(packageName).depth(0)), timeout)`, not a text match.
- **Idle:** `Configurator.getInstance().waitForIdleTimeout = 500` (ms); the default waits far longer on a busy emulator.
- **Stale nodes:** short retry on `StaleObjectException` around scroll/click helpers.
- **One shard:** `-Pandroid.experimental.androidTest.numManagedDeviceShards=1`.
- **Clean start (local):** `./gradlew --stop` and stop stray emulators before the managed device launches.
- **Locale-safe selectors:** `Modifier.testTag("x")` + `testTagsAsResourceId = true` on the root, then
  `By.res("x")`; never select by visible text.
