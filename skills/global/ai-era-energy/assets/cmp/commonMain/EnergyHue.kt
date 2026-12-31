package app.ui.energy

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.snap
import androidx.compose.animation.core.spring
import androidx.compose.foundation.background
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.getValue
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.sp

/**
 * One energy colour. It never fades to a paler self: as it gets brighter it turns into a
 * neighbouring hue ([core] to [mid] to [high]). [ink] is the same hue, dark enough
 * for text on a light page.
 */
@Immutable
data class EnergyHue(val core: Color, val mid: Color, val high: Color, val ink: Color, val inkHigh: Color) {
  companion object {
    /** Pick one hue as the app's own: actions, selection, navigation. */
    val Emerald = EnergyHue(Color(0xFF00C163), Color(0xFF52CFC0), Color(0xFF77C6FE), Color(0xFF00713A), Color(0xFF00708A))

    /** Give each other hue one meaning in the app and keep it. */
    val Gold = EnergyHue(Color(0xFFFCC600), Color(0xFFFEB47A), Color(0xFFFEB3E6), Color(0xFF8A5A00), Color(0xFFB23A6B))
    val Coral = EnergyHue(Color(0xFFFA403D), Color(0xFFFD5780), Color(0xFFFF86BC), Color(0xFFB3261E), Color(0xFFB0255F))
    val Cobalt = EnergyHue(Color(0xFF2F84FE), Color(0xFF7E9BFD), Color(0xFFA7A6FD), Color(0xFF1656B8), Color(0xFF5A4FCF))
    val Violet = EnergyHue(Color(0xFF8A63FF), Color(0xFFB583FB), Color(0xFFF39BE6), Color(0xFF5B3BC4), Color(0xFF9A3796))
    val Aqua = EnergyHue(Color(0xFF00B9C9), Color(0xFF4FC3EE), Color(0xFFA3B8FF), Color(0xFF006A78), Color(0xFF2C5BB5))
    val Amber = EnergyHue(Color(0xFFFF8A1F), Color(0xFFFF9A6B), Color(0xFFFFB0C8), Color(0xFF9A4A00), Color(0xFFB03A5A))

    /** A hue grown from any colour, such as a payment card's art. Near-greys stay calm. */
    fun from(color: Color): EnergyHue {
      val (h, s, _) = color.toHsv()
      if (s < 0.12f) return EnergyHue(Color(0xFF8FA3C8), Color(0xFFA9B4DC), Color(0xFFC9C6F2), Color(0xFF44536F), Color(0xFF5A5A86))
      // Turn towards the nearer cool or pink neighbour, the way the four base hues do.
      val turn = if (h in 60f..260f) 34f else -30f
      val sat = s.coerceIn(0.55f, 0.95f)
      return EnergyHue(
        core = hsv(h, sat, 0.98f),
        mid = hsv(h + turn * 0.5f, sat * 0.78f, 1f),
        high = hsv(h + turn, sat * 0.55f, 1f),
        ink = hsv(h, 0.9f, 0.5f),
        inkHigh = hsv(h + turn, 0.8f, 0.55f),
      )
    }
  }
}

fun lerp(a: EnergyHue, b: EnergyHue, t: Float) =
  EnergyHue(lerp(a.core, b.core, t), lerp(a.mid, b.mid, t), lerp(a.high, b.high, t), lerp(a.ink, b.ink, t), lerp(a.inkHigh, b.inkHigh, t))

/** Glides to the next hue instead of cutting. Read the result while drawing. */
@Composable
fun rememberGlidingHue(hue: EnergyHue): () -> EnergyHue {
  val spec = if (LocalAnimationsEnabled.current) spring<Color>(1f, 160f) else snap()
  val core by animateColorAsState(hue.core, spec, label = "core")
  val mid by animateColorAsState(hue.mid, spec, label = "mid")
  val high by animateColorAsState(hue.high, spec, label = "high")
  val ink by animateColorAsState(hue.ink, spec, label = "ink")
  val inkHigh by animateColorAsState(hue.inkHigh, spec, label = "ink-high")
  return { EnergyHue(core, mid, high, ink, inkHigh) }
}

/** Fill colours for a control. The same bright light in both themes, always under [OnEnergy]. */
fun EnergyHue.fill(): List<Color> = listOf(core, mid, high)

/** Text and icons on an energy fill: near-black reads on every hue, white does not. */
val OnEnergy = Color(0xFF07130D)

val isDarkEnergy: Boolean
  @Composable get() = MaterialTheme.colorScheme.background.luminance() < 0.5f

/** The one big figure on a screen. */
@Composable
fun energyNumerals(size: TextUnit = 56.sp): TextStyle =
  MaterialTheme.typography.displayMedium.copy(
    fontWeight = FontWeight.SemiBold,
    fontSize = size,
    lineHeight = size * 1.1f,
    letterSpacing = size * -0.025f,
    fontFeatureSettings = "tnum",
  )

/** [energyNumerals] for money earned: gold turning into blossom pink. Leave Text's color unset. */
@Composable
fun rewardNumerals(size: TextUnit = 56.sp): TextStyle {
  val hue = EnergyHue.Gold
  val colors = if (isDarkEnergy) listOf(hue.core, hue.mid, hue.high) else listOf(Color(0xFFBF7500), Color(0xFFD63F7E))
  return energyNumerals(size).copy(brush = Brush.linearGradient(colors))
}

private fun Color.toHsv(): Triple<Float, Float, Float> {
  val max = maxOf(red, green, blue)
  val span = max - minOf(red, green, blue)
  val h =
    when {
      span == 0f -> 0f
      max == red -> 60f * (((green - blue) / span) % 6f)
      max == green -> 60f * ((blue - red) / span + 2f)
      else -> 60f * ((red - green) / span + 4f)
    }
  return Triple((h + 360f) % 360f, if (max == 0f) 0f else span / max, max)
}

private fun hsv(h: Float, s: Float, v: Float) = Color.hsv((h + 720f) % 360f, s.coerceIn(0f, 1f), v)
