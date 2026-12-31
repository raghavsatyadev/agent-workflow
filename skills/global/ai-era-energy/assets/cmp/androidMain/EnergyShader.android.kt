package app.ui.energy

import android.graphics.RuntimeShader
import android.os.Build
import androidx.annotation.RequiresApi
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.ShaderBrush

@RequiresApi(Build.VERSION_CODES.TIRAMISU)
actual class EnergyShader(source: String) {
  private val shader = RuntimeShader(source)

  actual fun set(name: String, a: Float) = shader.setFloatUniform(name, a)

  actual fun set(name: String, a: Float, b: Float) = shader.setFloatUniform(name, a, b)

  actual fun set(name: String, a: Float, b: Float, c: Float) = shader.setFloatUniform(name, a, b, c)

  actual fun set(name: String, a: Float, b: Float, c: Float, d: Float) =
    shader.setFloatUniform(name, a, b, c, d)

  actual val brush: Brush = ShaderBrush(shader)
}

@Composable
actual fun rememberEnergyShader(source: String): EnergyShader? =
  remember(source) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) null
    // A driver that rejects the shader falls back to the gradients.
    else runCatching { EnergyShader(source) }.getOrNull()
  }
