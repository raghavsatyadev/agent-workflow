package app.ui.energy

import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color

/** One compiled runtime shader. Setting uniforms and drawing allocates nothing. */
expect class EnergyShader {
  fun set(name: String, a: Float)

  fun set(name: String, a: Float, b: Float)

  fun set(name: String, a: Float, b: Float, c: Float)

  fun set(name: String, a: Float, b: Float, c: Float, d: Float)

  val brush: Brush
}

/** Null where the platform has no runtime shaders (Android 12 and older): draw gradients instead. */
@Composable expect fun rememberEnergyShader(source: String): EnergyShader?

internal fun EnergyShader.set(name: String, c: Color) = set(name, c.red, c.green, c.blue)

internal fun EnergyShader.set(hue: EnergyHue) {
  set("uCore", hue.core)
  set("uMid", hue.mid)
  set("uHigh", hue.high)
}

private const val DITHER =
  """
float grain(float2 p) { return fract(sin(dot(p, float2(12.9898, 78.233))) * 43758.5453) - 0.5; }
"""

/**
 * Aurora light, as an overlay with alpha. uMode 0: a horizon rising from the bottom. 1: an orbital
 * arc from the bottom right corner. 2: a halo in the upper part that fades out before the bottom.
 */
internal const val AURORA =
  DITHER +
    """
uniform float2 uRes;
uniform float uTime;
uniform float uMode;
uniform float uLift;
uniform float uGain;
uniform float uDark;
uniform float3 uCore;
uniform float3 uMid;
uniform float3 uHigh;

half4 main(float2 xy) {
    float2 uv = xy / max(uRes, float2(1.0));
    float aspect = uRes.x / max(uRes.y, 1.0);
    float drift = 0.5 + 0.5 * sin(uv.x * 3.1 + uTime * 0.75 + cos(uv.y * 2.4 - uTime * 0.5));
    float drift2 = 0.5 + 0.5 * cos(uv.x * 2.2 - uTime * 0.55 + uv.y * 2.6);
    float field;
    float rim;
    if (uMode < 0.5) {
        float x = uv.x - 0.5;
        float edge = 1.0 - uLift + 0.42 * uLift * x * x * 4.0 + 0.03 * sin(uv.x * 4.0 + uTime * 0.9);
        float d = uv.y - edge;
        field = smoothstep(-0.10, uLift + 0.05, d);
        rim = exp(-abs(d) * 13.0) * 0.55;
    } else if (uMode < 1.5) {
        float2 p = float2(uv.x * aspect, uv.y);
        float2 c = float2(aspect * (0.98 + 0.03 * sin(uTime * 0.5)), 1.12);
        float d = length(p - c) - (uLift + 0.03 * sin(uTime * 0.8));
        field = smoothstep(0.10, -0.55, d);
        rim = exp(-abs(d) * 15.0) * 0.8;
    } else {
        float2 p = float2((uv.x - 0.5) * aspect * 1.15 + 0.03 * sin(uTime * 0.6), uv.y - uLift);
        float r = length(p);
        field = exp(-r * r * 7.5) * smoothstep(1.0, 0.55, uv.y);
        rim = 0.0;
    }
    float t = clamp(field * 0.75 + (uMode > 1.5 ? 0.45 : 0.0) + (drift - 0.5) * 0.5, 0.0, 1.0);
    float3 hue = mix(mix(uHigh, uMid, smoothstep(0.0, 0.5, t)), uCore, smoothstep(0.4, 1.0, t));
    hue = mix(hue, uHigh, drift2 * 0.28);
    float3 rimHue = mix(uHigh, float3(1.0), uDark > 0.5 ? 0.35 : 0.0);
    hue = mix(hue, rimHue, clamp(rim, 0.0, 1.0) * 0.7);
    float a = clamp((field + rim * 0.45) * uGain, 0.0, 1.0);
    hue += grain(xy) * 0.018;
    return half4(half3(clamp(hue, 0.0, 1.0) * a), half(a));
}
"""

/** Light pooled along the inside of a panel's lower edge, as an overlay with alpha. */
internal const val RIM_GLOW =
  DITHER +
    """
uniform float2 uRes;
uniform float4 uCorners;
uniform float uDp;
uniform float uTime;
uniform float uGain;
uniform float uDark;
uniform float3 uCore;
uniform float3 uMid;
uniform float3 uHigh;

half4 main(float2 xy) {
    float2 h = uRes * 0.5;
    float2 p = xy - h;
    float r = p.y < 0.0 ? (p.x < 0.0 ? uCorners.x : uCorners.y) : (p.x < 0.0 ? uCorners.w : uCorners.z);
    float2 q = abs(p) - h + float2(r);
    float d = -(length(max(q, float2(0.0))) + min(max(q.x, q.y), 0.0) - r) / uDp;
    float2 uv = xy / max(uRes, float2(1.0));
    float low = smoothstep(0.15, 1.0, uv.y);
    float inside = max(d, 0.0);
    float band = exp(-inside / 13.0) * low * 0.62;
    float pool = exp(-inside / 46.0) * low * low * 0.42;
    float line = exp(-inside / 1.1) * (0.10 + 0.90 * low) * (uDark > 0.5 ? 0.75 : 0.55);
    float3 hue = mix(uCore, uHigh, 0.5 + 0.5 * sin(uv.x * 3.4 - uTime * 0.95));
    hue = mix(hue, uDark > 0.5 ? float3(0.92, 0.97, 1.0) : uMid, line * 0.45);
    float a = clamp((band + pool) * (uDark > 0.5 ? 1.0 : 0.62) * uGain + line * uGain, 0.0, 1.0);
    hue += grain(xy) * 0.018;
    return half4(half3(clamp(hue, 0.0, 1.0) * a), half(a));
}
"""

/** The four-colour filament round the search pill: opens from the left, dissolves to the right. */
internal const val FILAMENT =
  """
uniform float2 uRes;
uniform float uPad;
uniform float uDp;
uniform float uTime;
uniform float uOpen;
uniform float uDark;

float3 spectrum(float t) {
    float x = fract(t) * 6.0;
    float3 blue = float3(0.184, 0.518, 0.996);
    float3 peri = float3(0.655, 0.651, 0.992);
    float3 rose = float3(0.992, 0.376, 0.624);
    float3 gold = float3(0.988, 0.776, 0.000);
    float3 mint = float3(0.000, 0.678, 0.333);
    float3 cyan = float3(0.467, 0.776, 0.996);
    if (x < 1.0) return mix(blue, peri, smoothstep(0.0, 1.0, x));
    if (x < 2.0) return mix(peri, rose, smoothstep(0.0, 1.0, x - 1.0));
    if (x < 3.0) return mix(rose, gold, smoothstep(0.0, 1.0, x - 2.0));
    if (x < 4.0) return mix(gold, mint, smoothstep(0.0, 1.0, x - 3.0));
    if (x < 5.0) return mix(mint, cyan, smoothstep(0.0, 1.0, x - 4.0));
    return mix(cyan, blue, smoothstep(0.0, 1.0, x - 5.0));
}

half4 main(float2 xy) {
    float2 c = uRes * 0.5;
    float2 h = c - float2(uPad);
    float2 p = xy - c;
    float2 q = abs(p) - h + float2(h.y);
    float d = (length(max(q, float2(0.0))) + min(max(q.x, q.y), 0.0) - h.y) / uDp;
    float x = clamp((p.x + h.x) / max(2.0 * h.x, 1.0), 0.0, 1.0);
    float around = atan(p.y / h.y, p.x / h.x) / 6.2831853 + 0.5;
    float3 hue = spectrum(around - uTime * 0.10);
    float along = (1.0 - smoothstep(0.30, 0.98, x)) * smoothstep(x - 0.12, x + 0.16, uOpen * 1.2);
    float core = exp(-abs(d) * 0.95);
    float bloom = exp(-max(d, 0.0) * 0.26) * smoothstep(uPad / uDp, uPad / uDp * 0.35, d) * step(0.0, d);
    float inner = exp(min(d, 0.0) * 0.22) * 0.30 * step(d, 0.0);
    float a = clamp((core + bloom * 0.62 + inner) * along, 0.0, 1.0);
    if (uDark > 0.5) hue = mix(hue, float3(1.0), core * 0.55 * along);
    return half4(half3(clamp(hue, 0.0, 1.0) * a), half(a));
}
"""
