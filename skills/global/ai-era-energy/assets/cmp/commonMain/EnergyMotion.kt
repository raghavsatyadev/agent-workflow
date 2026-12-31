package app.ui.energy

import androidx.compose.animation.core.FiniteAnimationSpec
import androidx.compose.animation.core.snap
import androidx.compose.animation.core.spring
import androidx.compose.material3.ExperimentalMaterial3ExpressiveApi
import androidx.compose.material3.MotionScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.staticCompositionLocalOf

/** False when the system or the app asks for less motion: every energy effect then holds still. */
val LocalAnimationsEnabled = staticCompositionLocalOf { true }

/** Pass to `MaterialExpressiveTheme(motionScheme = EnergyMotion)`. Overshoot stays under about 1 %. */
@OptIn(ExperimentalMaterial3ExpressiveApi::class)
object EnergyMotion : MotionScheme {
  override fun <T> defaultSpatialSpec(): FiniteAnimationSpec<T> = spring(0.84f, 400f)

  override fun <T> fastSpatialSpec(): FiniteAnimationSpec<T> = spring(0.88f, 900f)

  override fun <T> slowSpatialSpec(): FiniteAnimationSpec<T> = spring(0.90f, 210f)

  override fun <T> defaultEffectsSpec(): FiniteAnimationSpec<T> = spring(1f, 900f)

  override fun <T> fastEffectsSpec(): FiniteAnimationSpec<T> = spring(1f, 3000f)

  override fun <T> slowEffectsSpec(): FiniteAnimationSpec<T> = spring(1f, 200f)
}

@OptIn(ExperimentalMaterial3ExpressiveApi::class)
object AppMotion {
  /** For anything that moves or changes size. */
  @Composable
  fun <T> spatial(fast: Boolean = false): FiniteAnimationSpec<T> =
    if (!LocalAnimationsEnabled.current) snap()
    else if (fast) EnergyMotion.fastSpatialSpec()
    else EnergyMotion.defaultSpatialSpec()

  /** For colour, alpha and light. */
  @Composable
  fun <T> effects(fast: Boolean = false): FiniteAnimationSpec<T> =
    if (!LocalAnimationsEnabled.current) snap()
    else if (fast) EnergyMotion.fastEffectsSpec()
    else EnergyMotion.defaultEffectsSpec()
}
