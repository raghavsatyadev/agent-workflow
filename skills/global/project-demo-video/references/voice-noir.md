# `noir`: a film noir in one long room

Everything in the room is grey; only real app pictures have a colour, so the eye goes to the app first. Hard lamps, blind stripes on the wall, light shafts, grain. The dark film is the same room at night. Use it for a story with a narrator in the first person: a case, a search, a debugging tool.

```json
{ "look": { "name": "noir", "passes": 20 }, "style": { "words": "noir" }, "scripts": ["set.js", "story.js"], "riser": false,
  "beats": [{ "type": "noir", "scene": "office", "at": 0, "pics": [{ "img": "src/home-{theme}.jpg" }], "say": ["It was *ten* past nine."] }] }
```

- **Files**: `voice-noir-gl.js` (light and picture), `voice-noir.js` (look, words, class `Noir`, beat), `voice-noir-folk.js` (figures). They need `voice-flatpack.js` and `voice-flatpack-man.js`, whose meshes (`FP.*`, `CM.*`), camera, prints and paths work here too.
- **Scene**: `SCENES.office = { build(C), draw(C, t), light(C, t) }`. Lengths are centimetres, `C.now` is the time of the shot, a camera entry with `at` is a cut.
- **Parts**: `C.bit(mesh, tone, o)` is a grey piece (tone 0 to 1). Kinds: 0 solid, 1 picture, 3 gives its own light, 4 floor, 4.4 wall. Never use a kind above 4.5: the shader reads it as letters.
- **Evidence card**: `C.exhibit(img, [x, y, w, h], width, { pad, r, inner, name })` puts a real cut-out of the app on a board with the same margin on all sides; `.put(M)`, `.on(false)`. `C.cards` keeps the sizes for a margin check.
- **Blind**: `C.blind(w, h, slats, tone)`, `.put(M, up, turn)` with `up` 0 (down) to 1 (packed at the top).
- **Figures**: `C.sleuth({ h })` (coat, hat, no face; `put({ x, z, yaw, lean, la, ra, lw, rw, tip, eyes })`), `C.eyes(r, gap)` and `C.limbs({ arm, leg, al, ll })` give anything eyes, arms and legs.
- **`light`** returns `lamps` (two spots `{ at, to, angle, color, ref, size, edge, gobo: [stripes, share, angle, amount] }`), `window` (the app as a soft lamp), `dome`, `rim`, `haze`, `fog`, `mirror`, `tile`, `exposure`, `bloom`, `contrast`, `vignette`, `grain` and `foot` (the plain strip under the captions). `ref` is the distance at which `color` is what arrives. Keep `haze` below 0.0005 for a room lamp and below 0.005 for a lamp near the camera's subject, or pictures wash out.
- **Captions** stand at the lower left on the plain strip, one line each, slanted; words open like a blind. Mark a word with `*stars*` to make it heavy; there is no accent colour.
- Beat options: `passes` (20), `steps3d` (10), `shadows` (1536), `tex` (`[2048, 1280]`).
