package app.ui.energy

import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.FloatState
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.DrawScope

private const val AWAKE_SECONDS = 2.2f

/**
 * Seconds for the energy shaders. Time runs when something happens (a [wake] value changes), then
 * slows down and stops, so a page nobody touches draws nothing. The speed is added up, never
 * multiplied, so waking it half way never makes the light jump.
 */
@Composable
fun rememberEnergyTime(vararg wake: Any?): FloatState {
  val time = remember { mutableFloatStateOf(4f) }
  val speed = remember { mutableFloatStateOf(0f) }
  val motion = LocalAnimationsEnabled.current
  LaunchedEffect(motion, *wake) {
    if (!motion) return@LaunchedEffect
    var last = withFrameNanos { it }
    var age = 0f
    while (true) {
      val now = withFrameNanos { it }
      val dt = ((now - last) / 1e9f).coerceAtMost(0.05f)
      last = now
      age += dt
      val goal = if (age < AWAKE_SECONDS) 1f else 0f
      speed.floatValue += (goal - speed.floatValue) * (dt * 2.4f).coerceAtMost(1f)
      if (goal == 0f && speed.floatValue < 0.012f) break
      time.floatValue += dt * speed.floatValue
    }
    speed.floatValue = 0f
  }
  return time
}

enum class AuroraShape(internal val mode: Float) {
  /** Rises from the bottom edge. */
  HORIZON(0f),
  /** A planet's edge in the bottom right corner. */
  ARC(1f),
  /** Behind something in the upper part of the area, gone before the bottom. */
  HALO(2f),
}

/** Aurora behind the content. [lift] is how far it reaches, 0 to 1. [gain] and [hue] are read while drawing. */
@Composable
fun Modifier.aurora(
  hue: () -> EnergyHue,
  shape: AuroraShape,
  time: FloatState,
  lift: Float = 0.5f,
  gain: () -> Float = { 1f },
): Modifier {
  val shader = rememberEnergyShader(AURORA)
  val dark = isDarkEnergy
  return drawBehind { drawAurora(shader, hue(), shape, time.floatValue, lift, gain(), dark) }
}

private fun DrawScope.drawAurora(
  shader: EnergyShader?,
  hue: EnergyHue,
  shape: AuroraShape,
  time: Float,
  lift: Float,
  gain: Float,
  dark: Boolean,
  area: Size = size,
) {
  // Text sits on this light: keep it dim at night and pastel by day.
  val shown = gain * if (dark) 0.58f else 0.42f
  if (shown < 0.004f) return
  if (shader == null) {
    val colors = listOf(hue.core.copy(alpha = shown), hue.high.copy(alpha = shown * 0.5f), Color.Transparent)
    val brush =
      when (shape) {
        AuroraShape.HORIZON -> Brush.verticalGradient(colors.reversed(), area.height * (1f - lift), area.height)
        AuroraShape.ARC -> Brush.radialGradient(colors, Offset(area.width, area.height * 1.1f), area.width * lift)
        AuroraShape.HALO -> Brush.radialGradient(colors, Offset(area.width / 2f, area.height * lift), area.height * 0.5f)
      }
    drawRect(brush, size = area)
    return
  }
  shader.set("uRes", area.width.coerceAtLeast(1f), area.height.coerceAtLeast(1f))
  shader.set("uTime", time)
  shader.set("uMode", shape.mode)
  shader.set("uLift", lift)
  shader.set("uGain", shown)
  shader.set("uDark", if (dark) 1f else 0f)
  shader.set(hue)
  drawRect(shader.brush, size = area)
}

/** The light behind a whole screen. One widget at a time owns it, see [StageLight]. */
@Stable
class EnergyStage {
  internal var hue by mutableStateOf<(() -> EnergyHue)?>(null)
  internal var gain by mutableStateOf<() -> Float>({ 1f })
}

val LocalEnergyStage = staticCompositionLocalOf<EnergyStage?> { null }

/** Lights the screen behind the caller in [hue], for as long as the caller is on screen. */
@Composable
fun StageLight(hue: () -> EnergyHue, gain: () -> Float = { 1f }) {
  val stage = LocalEnergyStage.current ?: return
  val nowHue by rememberUpdatedState(hue)
  val nowGain by rememberUpdatedState(gain)
  DisposableEffect(stage) {
    val mine: () -> EnergyHue = { nowHue() }
    stage.hue = mine
    stage.gain = { nowGain() }
    onDispose { if (stage.hue === mine) stage.hue = null }
  }
}

/** How much of the screen, from the top, a [StageLight] covers. */
private const val STAGE_SHARE = 0.62f

@Composable
internal fun Modifier.stageLight(stage: EnergyStage): Modifier {
  val shader = rememberEnergyShader(AURORA)
  val time = rememberEnergyTime(stage.hue != null)
  val dark = isDarkEnergy
  return drawBehind {
    val hue = stage.hue ?: return@drawBehind
    drawAurora(shader, hue(), AuroraShape.HALO, time.floatValue, 0.42f, stage.gain() * 1.5f, dark, Size(size.width, size.height * STAGE_SHARE))
  }
}
