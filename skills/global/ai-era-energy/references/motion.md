> Read when: adding animation, a morph, a loop or a new shader in the AI-era energy look.

# Motion

Springs fitted to Google's footage at 60 fps. They are measurements, not published tokens.

| Move | Spring (damping / stiffness) |
| --- | --- |
| Press | 0.88 / 900 |
| Edge that leads (width, front of a pill) | 0.82-0.88 / 650-900 |
| Edge that follows (height, back of a pill, zoom) | 0.80-0.84 / 400 |
| Ambient moves, icon turns | 1.0 / 170 |
| Content out / in | 1.0 / 3000, 1.0 / 900 |
| Hue and light | 1.0 / 110-200 |

## Rules
1. One surface stays and changes shape. Don't crossfade whole widgets.
2. Order: old content out, width, height, new content, icon, and light last.
3. Never `snapTo` before a state change. Retarget the running animation, so fast taps stay continuous.
4. A state change sends light once and it dies. Only a working state loops.
5. Add up time (`t += dt * speed`). Multiplying a clock by a changing speed makes the light jump.
6. Hue moves between neighbours. Compose blends in Oklab, but far hues still pass through grey: keep it short or go through the neighbour.
7. A dragged thumb follows the finger 1:1. Only taps glide.
8. Close every loop: the last colour stop equals the first, a sweep starts and ends outside its shape, and angles round an outline use whole multiples.
9. Morph inside a fixed-size canvas, so glow isn't clipped and neighbours don't move.
10. Words come into focus (blur and alpha) while the light is still opening, not after it.

## Shaders
- Draw light as an overlay with premultiplied alpha, so it works on any surface.
- Read animated values inside `drawBehind`, never in composition. One shader instance per widget: instances share uniforms.
- `pow()` of a negative number and `smoothstep` with equal edges are undefined and differ per GPU. Clamp first.
- Add about 2 % grain to wide dark gradients, or they band.
- Per-corner radii go in as a `float4`, swapped for right-to-left.
- AGSL and SkSL run the same source. Skia builds a new shader for each draw on desktop and iOS; Android reuses one.

## Particles (`androidx.compose.foundation.particles`)
- Official Jetpack Compose particle system landed in `androidx.compose.foundation:foundation:1.14.0-alpha03` (already pinned in AppKit for Android; awaiting JetBrains CMP 1.14 for `commonMain`).
- Core APIs: `Modifier.particles()`, `Modifier.simulateParticles()`, `drawParticles()` (behind and in front of content), `ParticlesState.spawn()`, `ParticleEmitter(particlesPerSecond)`, `TextureAtlas(image, spriteBounds)` (with `GraphicsLayer.toImageBitmap()` for UI dissolve), and `BlendMode.Plus` for additive luminous sparks.
- Use for reward/milestone bursts, tactile spark trails, and dissolving dismissed cards instead of heavy Lottie confetti. Always gate behind `animationsEnabled()` so reduced motion spawns zero particles.
