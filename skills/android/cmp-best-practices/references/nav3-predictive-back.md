# Moved: Pure Android Native Predictive Back & Compose Navigation (`2.10.2`)

> Read when: following a legacy link to `nav3-predictive-back.md`. Read **[predictive-back-navigation.md](predictive-back-navigation.md)** instead.

Pre-release `androidx.navigation3:*`, `org.jetbrains.androidx.navigation3:*`, `NavDisplay`, `AppKit:ui-nav3`, `rememberSceneState`, `SeekToTarget`, and `hold(initialAlpha = 0.99f)` are **retired and prohibited on Android**.

All Android, Wear OS, and Compose Multiplatform navigation & predictive back rules now live in **[predictive-back-navigation.md](predictive-back-navigation.md)**:
- **Android (`androidMain` & single-target Android KMP):** pure Google GA `androidx.navigation:navigation-compose:2.10.2` (`NavHost` + `rememberNavController` + `@Serializable` routes + `SeekableTransitionState` + `NavHostEventHandler`).
- **Wear OS:** `androidx.wear.compose:compose-navigation:1.8.0-beta01` (`SwipeDismissableNavHost`) + `androidx.navigation:navigation-compose:2.10.2`.
- **Multi-target CMP (`desktopMain` / `jvmMain` / `iosMain`):** `org.jetbrains.androidx.navigation:navigation-compose:2.10.0` scoped **strictly** to non-Android source sets behind `@Composable expect fun <App>NavHost(...)`.
- **Shared transitions (`AppKit:ui-nav` `0.2.49+`):** `ProvideNavVisibility` (`LocalNavAnimatedVisibilityScope`) + zero-hack `Modifier.sharedContainer` (`popEnterTransition = { EnterTransition.None }`), `selectTopLevelTab` (`saveState`/`restoreState`), `serializableNavType<T>()`, bottom-to-top conditional `NavigationBackHandler` z-ordering, and the `devDebugRuntimeClasspath` gate.
