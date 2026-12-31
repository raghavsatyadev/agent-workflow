package app.ui.energy

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.semantics.ProgressBarRangeInfo
import androidx.compose.ui.semantics.progressBarRangeInfo
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp

/** A meter: energy up to the value, a crisp gap, then the empty track. */
@Composable
fun EnergyBar(progress: () -> Float, hue: EnergyHue, modifier: Modifier = Modifier, thickness: Dp = 10.dp) {
  val track = MaterialTheme.colorScheme.surfaceContainerHighest
  val colors = barColors(hue, isDarkEnergy)
  val rtl = LocalLayoutDirection.current == LayoutDirection.Rtl
  Canvas(
    modifier.fillMaxWidth().height(thickness).semantics {
      progressBarRangeInfo = ProgressBarRangeInfo(progress().coerceIn(0f, 1f), 0f..1f)
    }
  ) {
    energyBar(0f, 0f, size.width, size.height, progress(), colors, track, rtl)
  }
}

internal fun barColors(hue: EnergyHue, dark: Boolean) =
  if (dark) listOf(hue.core, hue.mid, hue.high) else listOf(hue.core, hue.mid)

internal fun DrawScope.energyBar(
  left: Float,
  top: Float,
  width: Float,
  height: Float,
  progress: Float,
  colors: List<Color>,
  track: Color,
  rtl: Boolean = false,
) {
  val p = progress.coerceIn(0f, 1f)
  val r = CornerRadius(height / 2f)
  val lit = if (p <= 0.002f) 0f else (width * p).coerceAtLeast(height)
  val from = if (lit == 0f) 0f else lit + 3.dp.toPx()
  val rest = width - from
  if (rest >= height) drawRoundRect(track, Offset(if (rtl) left else left + from, top), Size(rest, height), r)
  if (lit > 0f) {
    val x = if (rtl) left + width - lit else left
    val ramp = if (rtl) colors.reversed() else colors
    drawRoundRect(Brush.horizontalGradient(ramp, x, x + lit), Offset(x, top), Size(lit, height), r)
  }
}
