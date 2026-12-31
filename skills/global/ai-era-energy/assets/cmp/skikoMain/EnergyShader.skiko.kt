package app.ui.energy

import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.ShaderBrush
import androidx.compose.ui.graphics.asComposeShader
import org.jetbrains.skia.RuntimeEffect
import org.jetbrains.skia.RuntimeShaderBuilder

/** Desktop and iOS. Skia bakes the uniforms into each shader, so [brush] makes a new one per draw. */
actual class EnergyShader(source: String) {
  private val builder = RuntimeShaderBuilder(RuntimeEffect.makeForShader(source))

  actual fun set(name: String, a: Float) = builder.uniform(name, a)

  actual fun set(name: String, a: Float, b: Float) = builder.uniform(name, a, b)

  actual fun set(name: String, a: Float, b: Float, c: Float) = builder.uniform(name, a, b, c)

  actual fun set(name: String, a: Float, b: Float, c: Float, d: Float) = builder.uniform(name, a, b, c, d)

  actual val brush: Brush
    get() = ShaderBrush(builder.makeShader().asComposeShader())
}

@Composable
actual fun rememberEnergyShader(source: String): EnergyShader? =
  remember(source) { runCatching { EnergyShader(source) }.getOrNull() }
