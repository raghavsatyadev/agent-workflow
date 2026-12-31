package app.ui.energy

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.tween
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.translate
import androidx.compose.ui.unit.dp

/**
 * The "ask anything" pill: a four-colour filament that opens from the left the first time it is
 * seen and dissolves towards the right. The only place all four colours meet. The bloom reaches
 * 18dp past the pill, so leave the pill unclipped.
 */
@Composable
fun Modifier.filamentPill(): Modifier {
  val shader = rememberEnergyShader(FILAMENT)
  val motion = LocalAnimationsEnabled.current
  var opened by rememberSaveable { mutableStateOf(false) }
  val open = remember { Animatable(if (opened || !motion) 1f else 0f) }
  LaunchedEffect(Unit) {
    opened = true
    if (open.value < 1f) open.animateTo(1f, tween(1_100, easing = CubicBezierEasing(0.3f, 0f, 0.1f, 1f)))
  }
  val time = rememberEnergyTime()
  val dark = isDarkEnergy
  val fill = MaterialTheme.colorScheme.surfaceContainerLowest
  return drawBehind {
      drawRoundRect(fill, cornerRadius = CornerRadius(size.height / 2f))
      if (shader == null) {
        val colors = listOf(EnergyHue.Cobalt.core, EnergyHue.Coral.high, EnergyHue.Gold.core, Color.Transparent)
        drawRoundRect(Brush.horizontalGradient(colors), cornerRadius = CornerRadius(size.height / 2f), style = Stroke(2.dp.toPx()))
        return@drawBehind
      }
      val pad = 18.dp.toPx()
      val area = Size(size.width + pad * 2f, size.height + pad * 2f)
      shader.set("uRes", area.width, area.height)
      shader.set("uPad", pad)
      shader.set("uDp", density)
      shader.set("uTime", time.floatValue)
      shader.set("uOpen", open.value)
      shader.set("uDark", if (dark) 1f else 0f)
      translate(-pad, -pad) { drawRect(shader.brush, size = area) }
    }
}
