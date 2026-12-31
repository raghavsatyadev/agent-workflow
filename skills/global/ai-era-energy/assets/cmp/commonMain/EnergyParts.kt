package app.ui.energy

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Icon
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.LocalTextStyle
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.graphics.BlendMode
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.CompositingStrategy
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.painter.Painter
import androidx.compose.ui.semantics.ProgressBarRangeInfo
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.progressBarRangeInfo
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import kotlin.math.sin

/** Material's filled button with an energy fill. Turned off, it is plain glass. */
@Composable
fun EnergyButton(
  onClick: () -> Unit,
  modifier: Modifier = Modifier,
  enabled: Boolean = true,
  hue: EnergyHue = EnergyHue.Emerald,
  content: @Composable RowScope.() -> Unit,
) {
  val scheme = MaterialTheme.colorScheme
  val dark = isDarkEnergy
  val press = remember { MutableInteractionSource() }
  val pressed = rememberPress(press)
  val level = animateFloatAsState(if (enabled) 1f else 0f, AppMotion.effects(), label = "button-level")
  val fill = remember(hue) { hue.fill() }
  val ink = if (enabled) OnEnergy else scheme.onSurface.copy(alpha = 0.45f)
  CompositionLocalProvider(LocalContentColor provides ink, LocalTextStyle provides MaterialTheme.typography.labelLarge) {
    Row(
      modifier
        .minimumInteractiveComponentSize()
        .pressScale(pressed, 0.04f)
        .clip(CircleShape)
        .drawBehind {
          drawRect(scheme.surfaceContainerHigh)
          energyFill(fill, pressed.value, level.value)
        }
        .clickable(press, indication = null, enabled = enabled, role = Role.Button, onClick = onClick)
        .heightIn(min = 48.dp)
        .padding(horizontal = 22.dp, vertical = 10.dp),
      verticalAlignment = Alignment.CenterVertically,
      horizontalArrangement = Arrangement.Center,
      content = content,
    )
  }
}

/** An icon drawn in its hue with a soft pool of light behind it. On a filled key it takes the key's ink. */
@Composable
fun EnergyIcon(painter: Painter, hue: EnergyHue, onKey: Boolean, modifier: Modifier = Modifier, size: Dp = 24.dp) {
  val dark = isDarkEnergy
  val level = animateFloatAsState(if (onKey) 0f else 1f, AppMotion.effects(), label = "icon-level")
  val colors = if (dark) listOf(hue.core, hue.high) else listOf(hue.core, hue.ink)
  val ink = OnEnergy
  Box(
    modifier
      .drawBehind {
        val reach = this.size.width * 1.15f
        drawCircle(
          Brush.radialGradient(listOf(hue.core.copy(alpha = if (dark) 0.42f else 0.26f), Color.Transparent), center, reach),
          reach,
          alpha = level.value,
        )
      }
      .size(size)
      .graphicsLayer { compositingStrategy = CompositingStrategy.Offscreen }
      .drawWithContent {
        drawContent()
        drawRect(ink, blendMode = BlendMode.SrcIn)
        drawRect(Brush.linearGradient(colors), alpha = level.value, blendMode = BlendMode.SrcAtop)
      }
  ) {
    Icon(painter, null, Modifier.size(size))
  }
}

/** A loader: one soft body of energy that keeps changing shape. Runs only while it is shown. */
@Composable
fun EnergyBlob(modifier: Modifier = Modifier, size: Dp = 56.dp, hue: EnergyHue = EnergyHue.Emerald) {
  val shader = rememberEnergyShader(BLOB)
  val motion = LocalAnimationsEnabled.current
  val time = remember { mutableFloatStateOf(0f) }
  LaunchedEffect(motion) {
    if (!motion) return@LaunchedEffect
    val start = withFrameNanos { it }
    while (true) withFrameNanos { time.floatValue = (it - start) / 1e9f }
  }
  Canvas(modifier.size(size).semantics { progressBarRangeInfo = ProgressBarRangeInfo.Indeterminate }) {
    if (shader == null) {
      drawCircle(Brush.linearGradient(listOf(hue.high, hue.core)), this.size.minDimension * (0.36f + 0.04f * sin(time.floatValue * 2.4f)))
      return@Canvas
    }
    shader.set("uRes", this.size.width, this.size.height)
    shader.set("uTime", time.floatValue)
    shader.set(hue)
    drawRect(shader.brush)
  }
}

/** Bloom, squircle, pebble, clover and back: a closed loop, so there is no restart to see. */
private const val BLOB =
  """
uniform float2 uRes;
uniform float uTime;
uniform float3 uCore;
uniform float3 uMid;
uniform float3 uHigh;

half4 main(float2 xy) {
    float2 p = (xy - uRes * 0.5) / max(min(uRes.x, uRes.y) * 0.5, 1.0);
    float turn = uTime * 0.55;
    float2 q = float2(p.x * cos(turn) - p.y * sin(turn), p.x * sin(turn) + p.y * cos(turn));
    float r = length(q);
    float a = atan(q.y, q.x);
    float bloom = 0.62 + 0.075 * cos(10.0 * a);
    float squircle = 0.62 / pow(max(pow(max(abs(cos(a)), 0.0001), 3.2) + pow(max(abs(sin(a)), 0.0001), 3.2), 0.0001), 0.3125);
    float pebble = 0.62 + 0.09 * cos(2.0 * a + 0.5);
    float clover = 0.60 + 0.13 * cos(4.0 * a);
    float t = fract(uTime * 0.22) * 4.0;
    float edge = mix(bloom, squircle, smoothstep(0.0, 1.0, t));
    edge = mix(edge, pebble, smoothstep(1.0, 2.0, t));
    edge = mix(edge, clover, smoothstep(2.0, 3.0, t));
    edge = mix(edge, bloom, smoothstep(3.0, 4.0, t));
    float d = r - edge;
    float soft = 2.5 / max(min(uRes.x, uRes.y), 1.0);
    float body = smoothstep(soft, -soft, d);
    float mist = exp(-max(d, 0.0) * 7.0) * 0.45 * smoothstep(1.0, 0.8, length(p));
    float light = clamp(0.55 - p.x * 0.45 - p.y * 0.55, 0.0, 1.0);
    float3 col = mix(uCore, uMid, smoothstep(0.2, 0.85, light));
    col = mix(col, uHigh, smoothstep(0.45, 0.98, light) * 0.85);
    float alpha = clamp(body + mist * (1.0 - body), 0.0, 1.0);
    return half4(half3(mix(uMid, col, body) * alpha), half(alpha));
}
"""
