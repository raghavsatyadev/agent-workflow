# Voice-led films

One shape changes into every object (search bar, tab, logo, phone, monitor, full-colour page) and never cuts.
Every move starts on a spoken word, so voice, motion and music stay together. You write JSON, no animation code.

## Steps

1. Write 60 to 75 words: the problem, the app's name, two or three real features, one trust line, name again with "Free, and open source." Short sentences. Every claim must be true in the current build.
2. Make the voice once, with word timings. ElevenLabs returns `words` with `start` and `end`. Put `voice.mp3` and `words.json` (`[["Looking", 0.33, 0.4], ...]`) next to `film.json`. Every take costs credits: never repeat one because of a timing problem, change the JSON.
3. Pick a look, a motion and a way to end that no other film of yours has ([Make each film its own](#make-each-film-its-own)). Fill `film.json`. Look at each screenshot first and measure `tap`, `lift` and `drop` boxes on it.
4. `python scripts/voice_film.py film.json --out DIR --check` writes a sheet of 24 frames per theme in seconds. Look at it. Use `--at 12.1,12.4,12.7` for single moments.
   - It also prints `LAYOUT` lines: beat number (the first is 1), seconds, the line and how far it lies over a device, a card, a logo or another text. Fix every one. Text on its own card or pill is not reported.
   - A `lift` line ending in "look at it" is a hint: open `<file>-<theme>-lifts.jpg`, which draws each box on its screenshot.
   - `--beats` takes the start, middle and end of every beat and step, `--keep` saves each frame, `--shot-scale 2` shows edges and corners as the full film has them. Look at both themes.
5. `python scripts/voice_film.py film.json --out DIR` renders light and dark with sound: `<file>-<theme>.mp4` at 1920x1200 for a website and `<file>-<theme>-full.mp4` at 2560x1600 to keep or share. Never publish at 1280x800: it looks blurry on phones and large screens. Render one film at a time.
6. `python scripts/film_qa.py DIR/<file>-light.mp4 DIR/<file>-dark.mp4` must pass: no blank or frozen stretch, right loudness, right stream format.

## film.json

```json
{ "name": "App", "logo": "logo.png", "accent": "#0854ed", "accentDark": "#3d74ff", "file": "voice-film", "beats": [
  { "type": "pill", "text": "android jobs", "button": "Search" },
  { "type": "wall", "say": ["A lot", "*of tabs.*"], "items": [{ "img": "a.png", "label": "Site A" }] },
  { "type": "logo", "say": ["App", "watches your saved searches"] },
  { "type": "screen", "device": "phone", "side": "right", "shot": "jobs-{theme}.jpg", "say": "*One* list", "steps": [
    { "at": "open", "tap": [0.4, 0.3], "shot": "detail-{theme}.jpg", "from": [0.4, 0.3] },
    { "say": "What fits", "lift": [0.05, 0.4, 0.9, 0.12], "to": [0.5, 0.5] } ] },
  { "type": "statement", "icon": "lock", "snapAt": "phone", "say": ["Your data stays", "on your phone"] },
  { "type": "end", "say": ["App", "Free and open source", "~github.com/owner/app"] } ] }
```

**Time.** `at` is a spoken word: `"sync"`, `"one#2"` (second use), `"sync-0.2"` (0.2 s earlier). Without `at`, a beat or step starts on its first shown word.

**Until.** A step's text stays until the next step. `"until"` on a step (or on a `stage` beat) takes it away earlier, for example before the camera moves on.

**Loop.** The film ends by going back to its first beat, which suits a `pill`. If the first beat starts empty, the end would be blank: set `"loop": false` and the end card stays.

**`say`** is text on screen, one string or one per line. Each word appears when the voice says it, in spoken order. `*word*` uses the accent colour, `13=thirteen` shows 13 when "thirteen" is said, `~word` is shown but not spoken. Skip words freely, but keep the order.

| Beat | What it does |
| --- | --- |
| `pill` | Search bar or command with a button (`text`, `button`). Good first beat; the film loops back to it |
| `wall` | The problem: a wall of tiles (`items`, best with 6 or more different ones) that collapses into the next beat |
| `logo`, `ring` | App icon; `ring` adds `items` (icons or short labels) around it, one by one between the words `from` and `until` |
| `screen` | A real screenshot in a `device`: `phone`, `desktop`, `tv`, `watch` or `window`. `side`: `left`, `right` (text beside it) or `top` (text above). `scale` optional. `count: {to, at, end}` runs a big number between two words |
| `statement` | The shape fills the frame with the accent colour. `icon: "lock"` closes on `snapAt` |
| `end` | Icon, name, second line, link. `link` sets the size of the link (0.2 of the name) |
| `cards` | Pictures or labels in a `layout`: `fan`, `shelf` (`turn`: degrees per place), `sleeve`, `rows` and more. Text above them moves them down. Flat art with a clear background is drawn without a card. For a cropped card, `r` must be at least as round as the corner in the picture |
| `dial` | A ring around a device that empties with `count: [{at, v}]`; `center.views: [{shot, at}]` changes its screen. A last `v` of 0 takes the number away and centres the text |

| Step inside a `screen` | What it does |
| --- | --- |
| `tap: [x, y]` | Finger or cursor presses there |
| `shot`, `from: [x, y]` | Opens the next screen from that point. Same size as the first shot |
| `clip`, `from_s`, `dur`, `speed` | The same, with a recording |
| `lift: [x, y, w, h]`, `to: [x, y]` | That part of the real screen lifts toward the viewer. Box edges must follow a card's edges, and `radius` its corners. `to: "here"` lifts it in place; `liftDark` is the box when the dark screenshot differs |
| `drop: [x, y, w, h]`, `cover`, `coverDark` | That part flies in and lands on the word. `cover` is the colour behind it (`{theme}` expands; `coverDark` overrides it in dark mode) |
| `cam: {x, y, z, tilt}` | Camera goes to that point. `{}` goes back. A push hides the text, so say something new after it |

`pair` on a phone screen shows two devices working together: `{device, shot, at, after, afterAt, from}`. The second device slides out on `at` and changes to `after` on `afterAt`.

All positions are 0 to 1 of the screenshot. `accent` needs white text to stay readable on it, else set `onAccent` (and `onAccentDark`). Image paths are relative to `film.json`; `../` works.

## Make each film its own

Without these keys a film looks as it always did. Two films must not share the same look, motion and transition. Pick all three first, then write the beats. Numbers are px in a 1280x800 frame, unless they are 0 to 1 of a picture. `at` and other times are spoken words.

### `motion`: one way to move, for everything

```json
{ "motion": "weight" }
{ "motion": { "name": "string", "z": 0.3 } }
```

| Name | Feels like |
| --- | --- |
| `snap` | Hard and fast, no overshoot |
| `glide` | Slow, no visible start or stop |
| `spring` | Jumps past its place and comes back |
| `weight` | Falls, lands on the word, the shadow closes. `land`: strength of the landing |
| `string` | Swings for a while, like a plucked string |
| `mech` | Even speed, like a motor. `steps`: ticks, `speed`: faster or slower |

It drives the shape, camera, devices, cards, layers, curves, lifts, text and transitions. `w` (speed) and `z` (1 = no bounce) change a preset. A preset also picks the text effect; `style.words` overrides it with `slide`, `pop`, `print`, `drop` or an older one.

### `look`: the ground, colours, type and place of the text

```json
{ "look": "paper" }
{ "look": { "name": "night", "curtain": true, "lights": [{ "x": 900, "y": 300, "r": 600, "on": "awake", "off": "goodnight" }] } }
```

| Name | Ground | Own keys |
| --- | --- | --- |
| `paper` | Paper with fibres, ink frames, no shadows | `rule`: `none`, `lines`, `table` (with `columns: [x]`); `border`: `true` or `{open: word}` |
| `night` | Dark stage with lamps, lit bezels | `lights: [{x, y, r, v, color, on, off, moves}]`, `curtain` |
| `desk` | Wood or felt seen from above | `wood: false` with `color`, `lamp: [x, y]` or `false`, `tilt` |
| `field` | One flat strong colour, huge narrow type | `color`, `dark`, `second`, `pop`, `split: {dir, at}`, `splitColor`, `strip: {h, color, side}` |
| `draft` | Millimetre paper, thin arrows to the device | `grid`, `corners`, `arrows` (`false` hides them) |
| `real` | A quiet colour taken from the first clip | `ground` |
| `studio` | A coloured sweep with one soft lamp, real depth and shadows; made for the [`stage`](#stage-real-things-on-a-set) beat | `floor`, `wall` (each `{light, dark}`), `lamp: {pos, key, fill, size}`, `shine` (gloss of the floor), `pool`, `passes` |
| `aurora` | Slow flowing colour with depth, drawn on the graphics card; deep at night, daylight in the light theme. Made for the [`aurora`](#aurora-one-line-that-listens) beat | |
| `bento` | Tiles on a cool ground, one loud colour, daylight through a window; made for the [`bento`](#bento-tiles-that-act) beat | `ground`, `a` (the loud colour), `pen` |
| `glass` | A real room with soft window light and panes of frosted glass; made for the [`room`](#room-panes-of-glass-in-a-real-room) beat | |
| `magic` | A small theatre: follow spot, velvet, polished floor, gloves and real silk; a black stage, a yellow matinee in the light theme. Made for the [`magic`](#magic-a-small-theatre-with-gloves-and-real-silk) beat | `ground`, `ink`, `pop` (each `{light, dark}`), `passes` |

`style` keys win over the look. `place` on a beat or step puts its text elsewhere:

```json
{ "type": "screen", "say": "One *thumb*", "place": { "x": 60, "y": 590, "w": 1100, "align": "l", "size": 110, "rot": -2 } }
```

### `signoff`: the end without an end card

The maker's line, "Name · link · free, open source", printed on something already in the film. It is not spoken. Use it instead of an `end` beat; the film then does not loop.

```json
{ "signoff": { "link": "github.com/owner/app", "at": "nobody", "on": "sheet", "x": 76, "y": 745 } }
```

- `at` must come before the last word ends. On the film it belongs to the last beat; it can also sit on one beat.
- `on`: `sheet`, `card:0`, `back:0`, `footage` or `layer:<id>`. It then moves with that thing and `x`, `y` count from its corner. Without `on` it stands on the ground.
- `size` is 26 by default and shrinks only when the line does not fit `w` or the room. Under 25 px it cannot be read on a phone and `--check` reports it. `icon` puts the app icon in front.
- Also: `w` (longest width), `align`, `rot`, `color`, `do: "type"`, `name`, `note`, `text` (replaces the whole line).
- `--check` reports it when it is late, too small or too weak in contrast. On a clip it needs a calm area.

### `sheet`: a form that fills itself in

```json
{ "type": "sheet", "look": "register", "title": "Class 4B", "say": "the *register*", "rows": [
  { "text": "KeePassDX", "note": "2.1", "do": "tick", "at": "register" },
  { "text": "Travel twice a week", "do": "strike", "at": "week", "fix": "once" },
  { "text": "NewPipe", "do": "type", "at": "again", "then": [{ "do": "question", "at": "missing" }] } ] }
```

- `look`: `letter`, `diary`, `register`, `recipe`, `leaflet`, `memo`, `guide` (times go in `note`).
- `do`: `write`, `type`, `scribble` (`n` lines), `tick`, `cross`, `strike` (`fix`), `underline`, `empty`, `tap`, `question`, `tally` (`n`), `dots`, `double` (closing line).
- Also: `box`, `sub`, `foot`, `rot`, `radius`, `top` (y of the first row).

### `footage`: a real clip, never full frame by default

```json
{ "type": "footage", "src": "clips/drawer.mp4", "art": "art/drawer.svg", "shape": "window", "start": 1.2, "dur": 4,
  "say": "in the *drawer*", "push": 1.08, "crop": [0, 0, 1, 0.9], "moves": [{ "at": "drawer", "h": 120, "dim": 0.8 }] }
```

- `shape`: `window`, `circle`, `strip`, `full`; `x`, `y` (centre), `w`, `h`, `radius` change it. `moves` animates these and `dim`.
- `rate`, `reverse`, `hold` (a word where it stops), `grade` (brightness or CSS filter), `focus: [x, y]`.
- `px`: width of the frames taken from the clip (default 1400). Raise it for a large picture.
- No file at `src`: `art` stands in, or a plain scene, and the script prints a note. The film still renders.
- Generated clips carry a mark in a corner. Keep it visible, nothing over it, and credit the tool in `credit`.
- Works as a layer too: `"layers": [{ "type": "footage", ... }]`.

### `stage`: real things on a set

Set `"look": "studio"` on the film. One beat, one continuous scene: cards, phones and panels stand on a sweep, are lit by a real lamp and act on spoken words. Lengths are cm, turns are degrees.

```json
{ "type": "stage", "say": "Two cards", "until": "argue",
  "camera": [{ "x": 0, "y": 8, "z": 0, "dist": 60, "pitch": 4, "fov": 24 }, { "at": "phone", "x": 54, "dist": 45, "w": 6 }],
  "actors": [
    { "id": "a", "img": "a.png", "back": { "img": "a-back.png" }, "x": -6, "moves": [
      { "at": "first", "z": 10, "yaw": 0, "w": 8 }, { "at": "first", "do": "hop", "n": 2 }, { "at": "says", "do": "talk", "until": "back" } ] },
    { "id": "p", "kind": "phone", "shot": "home-{theme}.png", "x": 60, "moves": [
      { "at": "opens", "shot": "pay-{theme}.png", "from": [0.5, 0.3] }, { "at": "cards", "lift": [0.04, 0.37, 0.92, 0.45], "radius": 0.117, "until": "and" } ] } ],
  "sweep": [{ "at": "phone", "floor": { "light": "#8fd3a5", "dark": "#14563a" } }],
  "steps": [{ "say": "The first says", "place": { "x": 84, "y": 170, "w": 640, "size": 76 } }] }
```

- `kind`: `card` (default, 8.56 x 5.4), `phone`, `panel` (a `clip` from second `play`, or `still`), `block`, `light` (a glowing bar). `w`, `h`, `d`, `r`, `edge`, `gloss` change it, `from` and `until` say when it is there. 16 pieces at most, lifted parts included; one panel plays at a time.
- A move springs to `x`, `y`, `z`, `yaw`, `pitch`, `roll`, `s`; `w` is the speed, `damp: 1` has no bounce. The film's `motion` does not change it.
- Gestures (`do`) lie on top: `hop` (`n`, `d`, `h`, `lean`), `waddle` (`by`, `bz`, `n`, `tilt`, `turn`), `talk` (`until`, `hz`, `amp`, `freeze` with `thaw`), `shake`, `nod`. They make a small table sound; `quiet` turns it off.
- `lift` takes a part of the screen out toward the viewer: `zoom`, `out`, `dx`, `dy`, `dim` (how dark the rest gets). Keep `zoom` at 1.02 to 1.1: nearness already makes it larger. Measure the box and the corner `radius` (share of the picture's width) on the screenshot. A piece at the right of the frame drifts right when it comes closer: pull it back with a negative `dx`.
- `crowd: [{at, x, s, r, until}]` throws shadows of up to 6 people on the wall.
- Keep the camera's opening (`ap`) small, 0.12 or less, so card faces stay sharp. Pan between two places on one sweep instead of cutting.
- Needs a graphics card with Vulkan: the script starts Chrome with it when a film has a `stage`. Blur comes from the 24 passes per picture, so leave `--blur` at 1.

### `crew`: people, a wrist, a phone that sees, and the photos

Set `"look": "studio"` on the film. One beat holds the whole film. People have no faces, only a nose: character comes from posture. Lengths are decimetres, a grown-up is about 17 high; `x` to the right, `z` to the viewer. Full example: the CameraButton film.

```json
{ "type": "crew", "at": 0,
  "people": [{ "id": "a", "x": -6, "coat": "#f0792b", "wear": "beanie", "pose": "prop", "moves": [{ "at": "Nine", "pose": "shrug", "lean": -15, "w": 11, "damp": 0.5 }, { "at": "Walk", "walk": [9, 7], "d": 1.6, "steps": 8 }] }],
  "wire": { "start": 10, "color": { "light": "#ffffff", "dark": "#fff3da" }, "bends": [{ "at": "Nine", "to": 9 }] },
  "props": [{ "id": "phone", "kind": "phone", "x": 1, "y": 9, "z": 42, "w": 1.56, "h": 0.78, "live": "camera" },
    { "id": "wrist", "kind": "wrist", "shot": "watch.png", "from": "Eight", "x": 1, "y": 9.6, "z": 44.6, "moves": [{ "at": "red", "tap": [0.5, 0.5] }, { "at": "Four", "run": [{ "shot": "c0.png" }, { "shot": "c1.png" }], "until": "so" }] }],
  "shots": [{ "at": -1, "cam": { "x": -3, "y": 11, "dist": 62 }, "only": [], "wire": { "x": -14, "z": -3, "h": 16 } }],
  "snaps": [{ "id": "one", "at": "That's" }], "flash": ["That's"], "still": [{ "from": "One", "to": "That's" }], "hush": [{ "from": "One", "to": "That's" }] }
```

- **People**: `size`, `build`, colours `coat legs shoes skin hair hat extra`, `scarf`, `watch`, `wear` (`short`, `long`, `bun`, `cap`, `beanie`). Poses: down, stiff, hips, cross, pockets, prop, watch, tap, chin, cup, wave, hold, shrug, sneeze, hug, hugL, hugR. A move may also set `yaw lean bow twist sway dip`, the head (`hy hp hr`), one hand (`lx ly lz rx ry rz`) or the hat (`hatx haty hatz hata`). `do`: toe, hop, nod, shake, bump, wave. `walk` goes there in `steps` steps.
- **Wire**: one thin tube that bends from number to number (0 to 9, `line`; it can start as 10). Every shot places it (`x y z h yaw r color`), `"wire": false` hides it.
- **Props**: `block` (`bag: true` adds a pocket and a handle), `phone` (from `live` on its screen is a real picture of the set, seen from `phoneCam`), `wrist` (a round watch: square app pictures, `run` plays a row of them, `lift`, `tap`, `do: "buzz"`), `print` (a photo from `snaps`).
- **Snaps** are taken by the set itself at `at`, from `snapCam`, on white-edged paper. `old` fades it, `thumb` puts a thumb over the lens, `sign` and `note` print the app's icon, name and address on the edge: a sign-off inside the picture. Its text must be 25 px or more in the frame; `--check` cannot measure it.
- **Shots** start with a hard cut; `keys` move the camera inside one. `only` lists the props in the shot, `hide` the people that are not there, `bare: true` says that the people are only a soft background, so text may lie over them.
- `still` stops all breathing, `hush` takes the music out completely, `flash` lights the set and plays a shutter. For a longer silence than the voice has, put a pause into a copy of the voice and move its word times.
- `pens`: `[{at, until, on, x, y, r, ry, color, dark}]` draw a ring on a print (`dark`: its colour in the dark film).
- Limits: 16 slabs, 512 limbs (a person has about 25, the wire 44), 40 groups. About 80 ms for a 2560x1600 picture. Needs a graphics card with Vulkan, like `stage`.

### `aurora`: one line that listens

Set `"look": "aurora"` on the film. One beat, one continuous scene: a line of light is the character. It has a pose, moves with the voice and the music (read from the film's own sound, the same in every render), carries small earphones and lights the edges of phones near it.

```json
{ "type": "aurora",
  "line": [{ "y": 520 }, { "at": "much", "y": 545, "bumps": [[330, -185, 135]], "w": 11, "z": 0.4, "from": 330 }],
  "sing": [{ "v": 60 }, { "at": "Nobody", "v": 7 }], "voice": [{ "v": 10 }], "tremble": [{ "v": 0 }, { "at": "hard", "v": 5 }],
  "buds": [{ "id": "l", "ring": "left", "x": 330, "yaw": 28, "size": 92, "moves": [{ "at": "earphones", "do": "drop" }, { "at": "back", "do": "fling" }] }],
  "things": [{ "id": "p", "img": "app-{theme}.jpg", "x": 1010, "w": 344, "yaw": -9 },
    { "id": "g", "kind": "piece", "of": "p", "img": "graph-{theme}.jpg", "box": [0.06, 0.25, 0.89, 0.16], "r": 0.05, "at": "shows", "until": "Find", "x": 905, "y": 418, "w": 590 }],
  "tone": [{ "at": "much", "low": 8, "high": -9 }, { "at": "back" }],
  "steps": [{ "say": "This is a *song.*", "place": { "x": 640, "y": 190, "w": 1100, "size": 128, "align": "c" } }] }
```

- `line`: poses. `bumps: [[x, dy, width]]` push it up (negative) or down, `w` is the speed, `z` 1 has no bounce; the change starts at x = `from` and runs outward.
- Life on top, as keys `[{at, v, w}]`: `sing` px with the music (bass left, treble right), `voice` px with the voice, `tremble` nerves. `pulses` (`x`, `dy`, `w`, `d`) are single shoves, `run` a light along the line, `heat` a hot stretch.
- `ghost` is a dashed second line, `strands` splits the line in three (`split`, `focus`), `pull` puts a handle on it, `ceil` a soft ceiling that it cannot pass.
- `things`: phones and pieces. A piece leaves its phone's screen and goes back; `box` and `r` are shares of the picture and of the piece, `dim` darkens the phone behind it. `moves` take `img` (with `from` it opens from that point), `tap` and the pose. `frames: [{img}]` follow `pull`, so a real drag plays under the handle.
- `buds` stand on the line and lean with it. `yaw` 0 looks right, 90 at the viewer, 180 left. `under: true` lets one pass behind the phones. Gestures: `drop`, `fling`, `fall`, `hop`, `nod`, `shake`, `tremble`.
- `tone` makes the music itself sound wrong from a word on (`low`, `mid`, `high` in dB) and right again later. `count` is a number that counts up.
- Needs a graphics card with Vulkan, like `stage`.

### `cabin`: a film shot in the front of a car

One beat is the whole film. It cuts between real clips that fill the frame, a close view of a phone camera (`lens`) and a car set: an old phone in a mount, a new one beside it, small pictures that stand on the dashboard, and the road outside, out of focus. Light theme is a drive at dusk, dark theme a drive at night. Lengths are cm, turns are degrees.

```json
{ "type": "cabin", "at": 0, "size": 44, "say": "I used to be somebody's phone.", "steps": [{ "say": "I ride on the windshield now" }],
  "drive": [{ "v": 14 }, { "at": "Hard", "v": 0, "d": 0.5 }, { "at": "slow", "v": 9 }],
  "shots": [
    { "film": { "type": "footage", "src": "drawer-{theme}.mp4", "start": 0, "dur": 6, "px": 1920, "blend": true }, "push": 0.003, "dim": [{ "at": "batteries", "to": 0.85, "d": 0.9 }] },
    { "at": "But-0.3", "lens": true, "open": "still", "fade": 0.3 },
    { "at": "job", "x": -3, "y": 9.5, "dist": 58, "yaw": -4, "pitch": 5, "fov": 24 } ],
  "actors": [
    { "id": "old", "kind": "old", "shot": "role-{theme}.png", "x": -7, "y": 30, "grip": "job+0.1", "moves": [{ "at": "So", "y": 11.6, "w": 3 }, { "at": "full", "lift": [0.03, 0.5, 0.94, 0.07], "zoom": 2.1, "out": 3, "dx": 12.6, "until": "Then" }] },
    { "id": "p", "kind": "print", "img": "road-{theme}.jpg", "x": 8, "from": "record", "s": 0, "moves": [{ "at": "record", "s": 1, "w": 13, "damp": 0.62 }, { "at": "kept", "amber": 1 }] } ] }
```

- `shots`: `film` (a clip over the whole frame; `blend` mixes neighbouring pictures of a 24 fps clip, `still: 0` holds one, `push` grows it by that share a second), `lens` (`open` is the word on which it wakes up) or a camera in the car. `push` of a car shot is the drift forward in cm a second, `to` moves the camera, `sun` makes it hotter, `fade` dissolves from the shot before (not between two car shots). `park: true` puts the car on a driveway in front of a house (set `drive` to 0 and `blur` to about 0.0075), `foot: 1` makes the dark foot under the words dense; near a screen (`dist` under 45) it gets dense by itself.
- Close on a screen: `dist` 14 with `fov` 26 makes the screen of a phone about 800 px of 1280 wide, so its small print is about 25 px high. The shaking of the road gets smaller the nearer the camera is. Give `tex: [1440, 3200]` on the beat and screen pictures of at least 1440 px so that they stay sharp.
- `drive` is the speed in m/s. A hard stop throws the camera, the phone in its mount and the picture forward; without `d` the speed jumps, for a cut.
- `kind`: `old` (scratched, thick, in a mount; `grip` closes the jaws, `mount: false` leaves it out), `new` (thin and shiny; `y` is its middle, 7.7 stands on the dashboard; `lit: 0` is a dark screen), `print` (`w`, `h`, stands on `y`; `amber` lights its edge, `mask` with `face: [x, y, radius]` blurs a face, `[x, y, rx, ry]` puts a flat grey oval over it). Moves and gestures are those of `stage`. 24 pieces at most, the mount is 6 of them.
- `brake`: a car in front whose lights come on at `at` and which comes near (`far` to `near` m). `visitor`: a cat on the bonnet (`x`, `y`, `eyes`, `turn`). `thread`: a lit line from actor `a` to `b` that pulls tight on `tight`.
- `label`: a paper label with icon, name and `link`, glued on a flat wall of the last clip. `quad` is its four corners in the 1280 x 800 frame; the shot needs `label: true`. `pad` is the room left of the text (24), `line` how far the printed line stands from the edge (9), `dy` moves the text down; cut `w` and the corners to the length of the text so that all four margins are even. Look at the corners in a still.
- `caption` is the middle of the spoken line in the frame (736). 702 keeps it 64 px from the lower edge; frame the car shots a little wider then.
- `sounds`: `[{ "kind", "at", "gain", "pan" }]` with `drawer`, `clack`, `creak`, `brake`, `rattle`, `card`, `slide`, `meow`. The hum of the road follows `drive` by itself; `quiet: true` on a shot that is not in the car (a drawer) keeps it out.
- The words are light in both themes and lie on a dark foot, like subtitles: end no line in a comma and keep it clear of the mark of the clips. Needs a graphics card with Vulkan, like `stage`; `passes` (20) is the quality, `res` (1.5) the size of the car picture.

### `room`: panes of glass in a real room

Set `"look": "glass"` on the film. One beat, several places: a real clip or picture is the room, and pieces of frosted glass that carry real app screens sit, hop, nod and slouch in it. The glass blurs and bends what is behind it. Needs a graphics card with Vulkan, like `stage`.

```json
{ "type": "room", "plate": "src/plate/{n}.jpg", "track": [[1, 0, 0], [1.002, -1.4, -0.8]],
  "shots": [{ "at": 0, "frames": [{ "at": 0, "f": 1 }, { "at": "seat", "f": 96, "ease": 1 }] },
    { "at": "side", "frames": [{ "at": 0, "f": 1 }], "cam": [{ "at": 0, "x": 640, "y": 420, "z": 1.45 }], "blur": 17, "door": { "dir": "right", "d": 0.9 } }],
  "light": { "light": [{ "at": 0, "amb": [1.4, 1.4, 1.5], "sun": [1, 0.9, 0.6], "sky": [1, 1, 1], "x": 470, "y": 60, "slant": -0.4, "soft": 0.1 }], "dark": [] },
  "panes": [{ "id": "hero", "in": 0, "seat": "chair", "w": 371, "h": 395, "img": "src/card-{theme}.png", "x": 840,
    "moves": [{ "at": "job", "walk": 0, "n": 3 }, { "at": "real", "do": "fidget" }],
    "parts": [{ "id": "chip", "img": "src/chip-{theme}.png", "x": 0, "y": 112, "w": 300, "at": "Interesting", "how": "stamp" }] }] }
```

- `plate` + `track`: numbered frames of a clip and how its camera moved against frame 1 (`[scale, x, y]`). `frames` says which frame shows when, so a push of the clip can be stopped or run back. `cam` (px of the picture, `z` zoom) crops further and stays inside the picture; the clip's sparkle mark is then drawn again in its usual place. `img` instead of `frames` uses a still picture.
- `door`: the place changes behind a frosted door that slides over the frame; `false` is a cut. `lamp: [x, y, radius, strength]` (or `{light, dark}`) makes a round part of the room lighter, or darker below 0: use it under a caption that is hard to read, `blur` in px, `shift` moves the patch of light.
- `light`: keys of the day per theme. `amb` is the room, `sun` the patch the window throws, `sky` the window. `d` seconds to change, `linear` for quick days.
- `panes`: `seat` is `chair`, `row` (x counts chairs; the seat positions belong to the JobFinder pictures and are constants in `PRIM.room`) or none, then `x`, `yb` (lower edge) in px. Pose: `yaw`, `pitch`, `roll`, `bend` (slouch), `head` (the top turns more), `lift`, `s`, `op`, `life` (0 holds still). `do`: `hop`, `land`, `nod`, `shake`, `fidget`, `shiver`, `bow`, `hit`. `walk` goes to x in `n` hops, `glint` runs light over it, `tap` shows a touch, `img` swaps the print.
- `parts` lie on their pane and move with it. `view` shows that many px of a long picture, moved with `scroll` 0 to 1. `hold: 1` on the pane draws only its parts.
- Glass: `frost` (blur), `tint`, `glass: [light, dark]`, `thick`, `fade`. Pictures are PNGs; where they are clear the glass shows. `ghost: 1` leaves a pane out of the text check: only for one that carries the text itself or stands behind other glass.
- `pointer: [{at, x, y, o}]` is a mouse pointer.

### `lounge`: a living room lit by its television

One beat is the whole film. A sofa with two people seen from behind, popcorn, a lamp that is off, a big TV on the wall and a phone on the table. The picture on the TV is a texture that is drawn anew for every frame, and its colours are the light of the room. Dark theme is night, light theme the blue hour with daylight in the window. Lengths are cm, turns are degrees.

```json
{ "type": "lounge", "at": 0, "res": 1.5, "passes": 24,
  "tv": [{ "scene": "soap1" }, { "at": "After", "img": "src/settings-tv.jpg" }, { "at": "remote", "img": "src/home2.jpg", "soft": 0.12 }],
  "shots": [
    { "x": 0, "y": 250, "z": 0, "dist": 800, "fov": 17, "sy": -1.08, "push": 7 },
    { "at": "phone", "aim": true, "pu": 0.5, "pv": 0.3, "dist": 24, "pitch": -9, "fov": 24, "sx": -0.6, "ap": 0.22, "res": 2 } ],
  "people": [{ "moves": [{ "at": "advert", "sink": 0.6, "nod": 8 }] }, { "moves": [{ "at": "advert", "hand": 2, "w": 6 }] }],
  "phone": { "x": 26, "z": 148, "y": 49, "lean": 5, "moves": [{ "shot": "src/a-{theme}.jpg" }, { "at": "choose", "tap": [0.1, 0.56], "shot": "src/b-{theme}.jpg", "dur": 0.1 }] },
  "rows": [{ "at": "phone", "until": "After", "time": "8:04", "x": 0, "y": 590, "w": 540, "h": 186 }],
  "still": [{ "from": "nine", "to": "It" }], "hush": [{ "from": "clock", "to": "film" }] }
```

- `tv`: what is on. `img` is a picture, `scene` a scene of the film's own script (`SCENES.name = { tv(c, t, x, b) }`, draws 1920 x 1080 on a canvas). A new one comes in as a channel change with its click; `soft` seconds of dissolve instead; `quiet` mutes the click; `flash: false` cuts without the dark and bright pictures of a channel change; `zoom`, `zd`, `focus` move in on a picture.
- `shots`: the camera cuts at each `at`. It looks at `x, y, z` from `dist` with `yaw`, `pitch` and `fov`; `sx, sy` shift the picture without tilting it, `ap` blurs what is out of focus, `push` is cm nearer per second, `to: [{ at, dist, fov, ... , w }]` moves during the shot. `aim: true` looks at the point `pu, pv` of the phone's screen. `held: { x, y, z, lean, yaw }` puts the phone elsewhere for one shot, for example in front of the TV. `lit` (the TV) and `exp` lift a dark picture, `lift` only in the dark theme, `lamp` (about 0.02, dark theme only) is a faint light on the backs of the people, `phone: false` leaves the phone out of the layout check.
- `people`: 0 has short hair and a hoodie, 1 a bun and stripes. `sink` 0 sits up, 1 has given up; `lean`, `fwd`, `nod`, `tilt`, `look` (below 0 turns to the right, so person 0 looks at person 1 with -66 and person 1 back with 66), `x`; `hand` 0 lap, 1 popcorn, 2 mouth; `w` and `damp` are the spring.
- `phone.moves`: `shot` changes the screen in `dur` seconds, `tap` and `drag` show the touch, `on` 0 to 1 is the screen light.
- `rows`: a line of the programme guide under the words. Place the words of a step in it with `place`.
- `still` stops breathing, camera and sway between two words. `hush` stops the music there, for a joke. `jump` makes popcorn fly. `sounds`: `crunch`, `zap` and the kinds of `cabin`.
- Film key `riser: false` leaves out the noise that climbs into the main word.
- Needs a graphics card with Vulkan. About 30 to 60 ms per frame with four workers.

### `bento`: tiles that act

Set `"look": "bento"` on the film. One beat, one canvas. The blocks are in `voice-bento.js`, the story is the film's own file, like `hud`: `"scripts": ["class.js"]`, and `{ "type": "bento", "scene": "class", "at": 0, "pics": [{ "img": "src/home-{theme}.png" }] }` calls `SCENES.class = { init(B, beat), draw(P, t, B) }`. Full example: the ReleaseDeck film.

```js
B.plan([{ t: -9, a: 'aKc/dOb' }, { t: when('Quiet'), a: 'TaKc/TdOb', cols: [500, 1, 1, 1], w: 19, z: 0.6, lag: { b: 0.1 } }], [...'TaKcdOb']);
const words = B.say(['Quiet', 'please.'], { size: 80, until: 'KeePass-0.2' });   // in spoken order
P.tile(B.rect('T', t), { fill: B.a }, (c, w, h) => P.words(words, t, w, h, '#fff', B.rest('T', t)));
```

- **Layouts** are text, one letter per tile, `/` between rows, `.` for an empty cell. `cols` and `rows`: up to 20 is a share, above it is px. All edges run on one spring, so gaps stay exact. A tile that is not in a layout leaves over the nearest frame edge. `put` places one freely, `lag` makes one late.
- **Pen `P`**: `tile` (`rot`, `sx`, `sy`, `lift`, `dash`, `shape` for another outline), `words`, `text`, `icon`, `shot` (part of an app picture: `x`, `y`, `w` in px of the picture), and the red pen `tick`, `ring`, `under`, `stroke`. `light(t)` lays the window's light over everything.
- **Padding.** `BENTO.pad` (40 px, so words in a tile at the edge stay 64 px from the frame) is the margin of `words` on every side; `--check` reports a line that goes over it. For app pictures use `B.fit([x0, y0, x1, y1], W, H)`: it gives the view that puts this box of the picture in the middle of a `W` x `H` tile with the pad around it. In `shot`, `back: [x, y]` takes the colour of the tile from a point of the picture, `clip` hides what lies outside a box, and `fade: [top, bottom]` (0 to 1) lets a list that goes on run out softly. `text` with `ink: 1` puts the visible letters on `x`. `ring` takes `{ pad, loose }` where a neighbour is near.
- `B.hop(t, at, height)` gives a jump with a small squash, `B.track` springs a value or a list from key to key.
- `--check` stops with a message when words do not fit their tile at rest or when text, also the text in an app picture (`type`: its size in the picture), is under 25 px. Everything else on the canvas must be checked by eye.
- In a film of one beat set `CUES.musicEnd` in `init`: the music goes to its calm section there. `"riser": false` on the film takes out the noise before `drop`.

### `talk`: two speakers

```json
{ "type": "talk", "a": { "x": 760, "y": 560, "w": 440, "pic": { "device": "phone", "shot": "p-{theme}.jpg", "x": 1090, "y": 400, "h": 520 } },
  "b": { "x": 84, "y": 120, "w": 520, "pic": { "device": "desktop", "shot": "d-{theme}.jpg", "x": 330, "y": 420, "h": 300 } },
  "lines": [{ "by": "a", "say": ["Are you", "*awake?*"] }, { "by": "b", "say": "I am locked" }] }
```

Who speaks is lit, the other waits in the dark. A `pic` takes `on`, `off` and `views: [{shot, at}]`.

### `cards`: records, lists and card tricks

```json
{ "type": "cards", "layout": "sleeve", "blend": "together", "items": [
  { "img": "a.jpg", "play": "track", "stop": "flip", "back": { "title": "Side one", "lines": ["1 Morning"] }, "states": [{ "at": "back", "face": 1 }] } ] }
{ "type": "cards", "layout": "rows", "items": [{ "label": "A" }, { "label": "B" }, { "label": "C" }], "order": [{ "at": "match", "order": [2, 0, 1] }] }
{ "type": "cards", "layout": "fan", "back": "pattern", "items": [{ "img": "a.jpg" }, { "img": "b.jpg" }], "hop": [{ "at": "any" }],
  "pick": [{ "at": "difficult", "i": 1, "refuse": true, "times": 2 }, { "at": "this", "i": 0, "to": [930, 300], "keep": true }] }
```

- `play` slides the record out and turns it, `stop` puts it back, `blend` brings two records together.
- `order` lists the items from the top. `back`: `plain`, `card`, `pattern` or `{title, lines}`; `states: [{at, face: 1}]` turns a card face down.
- `pick`: `refuse` pulls the card back, `keep` leaves it out, `until` ends it. `hop` without `i` makes all of them jump.

### `words` with `edit`: a sentence that gets corrected

```json
{ "type": "words", "mode": "edit", "text": "I love this alot", "x": 640, "y": 300, "align": "c", "size": 52,
  "edits": [{ "at": "typo", "find": "alot", "mark": true }, { "at": "fixed", "find": "alot", "to": "a lot" }],
  "shake": { "at": "harm", "find": "alot" }, "dot": { "at": "count" } }
```

`find` can be several words. `mark` draws a wavy pen line, `dot` drops the full stop. `w` allows line breaks.

### `curve`: two lines become one

```json
{ "type": "curve", "box": [112, 330, 1056, 300], "keys": [{ "at": "song", "y": [0, 0.4, -0.2, 0.1] }],
  "lines": [{ "dash": true, "keys": [{ "at": "song", "y": [0.3, -0.4, 0.2, 0] }] }],
  "merge": { "at": "same" }, "bracket": [{ "at": "before", "from": 0.1, "to": 0.5 }] }
```

`merge` lays a second line (`line`, default 0) on the first. `bracket` marks a stretch and can move. A line takes `color`, `sw`, `dash`.

### `split` and spot

```json
{ "type": "split", "a": { "device": "phone", "shot": "p-{theme}.jpg", "pos": { "x": 300, "y": 420, "h": 600 } },
  "b": { "device": "desktop", "shot": "d-{theme}.jpg", "pos": { "x": 860, "y": 360, "h": 400 } } }
{ "at": "thinks", "loupe": { "kind": "spot", "boxes": [{ "box": [0.03, 0.2, 0.3, 0.3] }, { "at": "builds", "box": [0.35, 0.2, 0.3, 0.3] }] } }
```

`pos` puts each device where you want it (centre and height). The second line is a step in a `screen`: one spot walks over the picture.

### `troupe`: shapes as actors (look `shapes`)

`"look": { "name": "shapes", "ground": { "light": "#c9b6ff", "dark": "#1c0c38" } }`: bright flat Material 3 Expressive shapes, no gradient, no shadow. One `troupe` beat holds the whole film; a later one with `"same": true` goes on in the same scene (use it for the sign-off, so the music ends in time). Every colour is `"#rrggbb"` or `{ light, dark }`. Works at film speed: about 200 shapes per frame. Full example: the Bulk YouTube Search film.

```json
{ "type": "troupe", "bpm": 122, "say": ["Dear", "*cousin*"], "place": { "x": 70, "y": 230, "w": 600, "size": 148 }, "color": "#1d0a33", "pop": "#c81900",
  "ground": [{ "color": "#c9b6ff" }, { "at": "sent-0.4", "color": "#ffb3d1", "from": [200, 200], "shape": "burst" }],
  "actors": [{ "id": "me", "shape": "cookie9", "color": "#ff4b33", "x": 980, "y": 410, "s": 430, "eyes": {}, "lid": 0.6, "moves": [{ "at": "cousin", "do": "nod" }, { "at": "slept", "shape": "squircle", "open": 0, "w": 8 }] }],
  "crowd": { "shapes": ["circle", "heart"], "colors": { "light": ["#1048f5"], "dark": ["#4d7dff"] }, "list": [[0, 0], [1, 0]], "moves": [{ "form": "off", "side": "right" }, { "at": "two", "form": "grid", "box": [660, 34, 586, 732], "cols": 13, "size": 42, "by": 0.5 }] },
  "windows": [{ "id": "app", "shot": "home-{theme}.jpg", "from": "Bulk-0.3", "shape": "cookie9", "x": 965, "y": 420, "w": 2, "h": 2, "view": [0.02, 0.2, 0.98], "moves": [{ "at": "Bulk-0.3", "shape": "rect", "wide": 550, "h": 480, "r": 26 }] }] }
```

- **Shapes**: circle, squircle, cookie4/6/7/9/12, clover4/8, flower, sunny, burst, boom, tri, pent, gem, diamond, heart, shield, pill, rect, arch, cup, slant. A move with another `shape` morphs there.
- **Moves** are springs to `x y s wide h r rot open lid gx gy` (`gx`/`gy`: where the eyes look) and `color`: `w` is the speed (8), `damp` 1 has no bounce. `do` is a gesture: hop, shake, squash, thump, nod, sway, breathe, dance, look, spin, turning.
- **Ground**: the next colour grows out of `from` as a `shape`. Start it at the text and before its first word, or white letters stand on the old colour.
- **Crowd**: forms grid (`hole`, `jitter`, `brick`), lines, row, queue (`gate`, `passed`), points, point, ring, off. Moods idle, hop, dance, sway, sleep, look, search, still; `acts` wave, bump, nod. `sort`: id, hue, mix. An actor with `of` and `hold` is crowd member number `of`, taken out by hand.
- **Windows**: `view` is `[x0, y0, x1]` of the picture (0 to 1), the height follows from the window. A move may have a new `shot` with `from` (where it opens), a new `view`, or `tap`. Changing `shot` and `view` together scrolls over the new picture; for a clean cut use `dur` 0.01 and `w` 400, and give the new height in a second move with its own `w`. A window with `z` above the crowd's (2) hides the crowd behind it.
- **Words** `"style": { "words": "voice" }`: every word swells in weight and width while it is spoken. A 4th value in `words.json` (0 to 1) is its loudness. A swollen word is wider than `place.w`; `--check` measures it.

### `hud`: a film drawn in lines of light

Set `"look": "hud"` on the film. Everything is drawn on one canvas from the film's own code: glowing lines in the dark theme; saturated lines with white bodies and a sun shadow in the light one. Look `hud` options: `ground` and the two sides `a` and `b`, each `{ "light": ..., "dark": ... }`.

```json
{ "look": { "name": "hud", "a": { "light": "#d8112f", "dark": "#ff5f6d" } }, "scripts": ["actors.js", "fight.js"], "tail": 1.7,
  "beats": [{ "type": "hud", "scene": "fight" }] }
```

- **`scripts`** (any look): the film's own code, next to `film.json`, loaded after the template. It registers `SCENES.fight = { ground(c, H), init(H, b), draw(P, t, H) }`. `ground` paints the 640x400 backdrop once, `init` finds the word times, `draw` makes one frame. Several workers draw different parts of the film, so a frame may depend on `t` only: use `rnd(i, j)`, never `Math.random`, and keep no state between frames.
- **Pen `P`**: `path`, `line`, `box`, `dot`, `text`, `limb` (two bones with a joint), `at(x, y, scale, turn, draw, alpha)`, `only` (clip). `fill: H.bg` gives a thing a body, so lines behind it do not show through. `glow: 0` keeps a line out of the light. `text` with `out` is outlined.
- **`P.screen(img, view, x, y, w, h, { spots })`**: part of an app picture in a target frame; `spots` lights rows. It returns `x(u)`, `y(v)`, so a hand can hit the real row. Pictures are named on the beat: `"pics": [{ "shot": "src/list-{theme}.png" }]`.
- **`H` (HUD)**: `spring`, `ramp`, `bump`, `track` (values over time), `shake` (after a hit only), `ring`, `sparks`, `captions` and `caption` (spoken words at the foot), `play` (scenes with a slow push and a slanted cut; times must rise).
- `--check` sees the app pictures only. Text on the canvas has to be checked by eye, in both themes.
- An action must differ from film to film: make new actors, not the boxers of ADB Menu again.

### `clay`: a miniature made of modelling clay

Set `"look": "clay"` and one beat of type `clay`. Real 3D: thumb marks, soft shadows, depth of field, lamps. Figures move 12 times a second as in stop motion; the camera and app pictures stay smooth. Look options: `sky`, `ink`, `pop` (each `{ "light", "dark" }`) and `passes` (soft light, default 24).

```json
{ "look": { "name": "clay", "pop": { "light": "#b3401b", "dark": "#ffb27d" } }, "style": { "words": "clay" }, "scripts": ["set.js", "story.js"],
  "beats": [{ "type": "clay", "scene": "bakery", "at": 0, "pics": [{ "img": "src/shop-{theme}.png" }], "words": { "green": { "light": "#1f7d3c", "dark": "#63d383" } }, "say": ["Once upon a time"], "steps": [] }] }
```

- The film's own script registers `SCENES.bakery = { build(C), draw(C, t) }`. `build` makes every piece once, `draw` puts all of them in place for time `t` and keeps nothing between frames. Lengths are cm, turns are degrees, y is up.
- **Pieces**: `C.part(mesh, { x, y, z, rx, ry, rz, col, top, spec, bump, lum })`, later `C.move(p, { ... })` and `p.on`. Meshes come from `CM`: `box`, `ball`, `lathe`, `roll`, `ring`, `plate`, `grid`, `join`. `lump` is how handmade it looks; keep it under 0.07 on a frame around a picture, or clay pokes through. `kind: 4` is the ground with a path.
- **App pictures**: `C.plate(img, width, { ... })`. `p.b`, `p.open` and `p.from` open a second picture from a point; `p.hl = { box, col, k }` marks a row, in shares of the picture. Put the plate 0.8 cm in front of its board, keep the camera straight in front, and take narrow pictures so the text is large.
- **Letters**: `C.sign('All is|well', w, h, { size, ink, col })`.
- **Figures** (`voice-clay-folk.js`): `C.figure({ h, body, head, add })`, then `f.put({ x, z, yaw, lean, hyaw, hpitch, la, ra, sq, walk })`. The feeling is in the posture. `C.act(base, keys)` gives poses over time, `C.walk(keys)` a walk with steps.
- **Camera**: `C.camera([{ at, x, y, z, dist, yaw, pitch, ap, to: [...] }])`: a cut at each entry, a glide at each `to`. Cut only in a pause. Keep feet above y 620, the words stand below. A cut belongs just before a step of 1/12 s of the film, else a figure changes a few frames before or after it.
- **Light**: set `C.env` in `draw` (key light, sky, bounce, up to 9 lamps, exposure, bloom). For the night change these and the colour of the path: pale words need a dark path.
- `C.mark(name, piece)` tells `--check` where a picture or a face is.
- Look at stills with 16 pictures a sheet first; that takes seconds. The bakery, its people, the smug green test and the mouse belong to TestBench: build another place and other figures.

### `tide`: places by the sea, a water line, time that turns round

Set `"look": { "name": "real" }` and one beat of type `tide`. Real 3D pieces stand in the light of a clip: soft shadows, depth of field, motion blur, wet glass, water. A wavy water line can cross the frame and join two places in one picture.

```json
{ "look": { "name": "real" }, "scripts": ["world/deep.js", "world/story.js"], "music": "music", "dynamics": true,
  "beats": [{ "type": "tide", "scene": "loss", "film": { "type": "footage", "src": "src/sea.mp4", "start": 0, "dur": 5.9, "px": 1600 }, "pics": [{ "img": "src/list-{theme}.png" }], "say": ["The phone is at"], "steps": [] }] }
```

- The film's own script registers `SCENES.loss = { build(T), draw(T, t), over(T, t, b) }`. `build` makes each place once, `draw` poses everything for time `t`, `over` moves HTML things (a clock line) and the caption colours. `draw` is called for several moments of one frame, so keep no state. Lengths are cm, turns are degrees, y is up.
- **Places**: `T.set('deep')`, then pieces; `T.envs.deep` is its light and background, `T.camera('deep', { x, y, z, dist, yaw, pitch, fov, ap })` its lens. In `draw` set `T.view = { a: 'boat', b: 'deep', line: { y, ... }, post, star }`: `b` stands below the water line. Leave `line` and `b` out for one place.
- **Pieces**: `T.part(mesh, { kind, x, y, z, rx, ry, rz, col, gloss, sharp, thin, mir, bump, lum, bend })`, meshes from `CM`. Kinds: `plain`, `screen`, `sand`, `glow`, `wood`, `bubble`, `paper`, `cloth`, `rock`, `skin`. `bend` moves fish, weed and cloth.
- **App pictures**: `T.phone(img)`, `T.laptop(img)`, `T.plate(img, width, { border })`; `T.put(g, place)` moves the whole thing, `T.show(screen, img, previous, k, from)` changes its picture. Go close: a phone needs half of the frame height before its text can be read on a small screen.
- **Clip**: `T.film` is the second of the clip on screen. Let it fall and the clip runs backwards. When water or a thing covers the mark of the clip's maker, set `star` to draw it again on its place.
- **Sounds**: `CUES.tide.push({ kind, t, v, d })` in `build`. Kinds are in `scripts/voice_tide_sounds.py` (`sink`, `wash`, `unsplash`, `stop`, `tap`, `tick`, `tada` and others).
- **Speed**: `passes` (default 18) is soft light and motion blur, `res` (1.5) the inner size. About 80 ms a frame. `--check` only places things and is quick; look at stills for the light.
- `T.mark(name, plate, set)` tells `--check` where a picture is.
- The sea bed, the crab, the paper boat and the kitchen belong to PhoneBackup: build another place.

**`tail`** (any look): seconds to hold the last picture longer, for a `signoff` on the last word. **`bell`** is a sound cue: a ring bell (`CUES.bell = [times]` in a scene's `init`). `needle` (a scene sound) sets a needle on a record.

### `flatpack`: a product studio for exact parts

Set `"look": "flatpack"` and one beat of type `flatpack`. Real 3D like `clay`, but clean: matt and satin parts with crisp edges on an endless grey floor, soft contact shadows, softbox reflections, machine-like movement, real motion blur. Dark is the same studio at night with a rim light. Give one accent colour to one thing.

```json
{ "look": { "name": "flatpack", "passes": 24 }, "style": { "words": "flatpack" }, "scripts": ["set.js", "story.js"], "riser": false,
  "beats": [{ "type": "flatpack", "scene": "bench", "at": 0, "pics": [{ "img": "src/home.png" }], "say": ["..."] }] }
```

- **Scene**: a script fills `SCENES.bench = { build(C), draw(C, t) }`. `dark` is known only inside `build`: choose colours and lights there, never at the top of a file.
- **Parts**: `C.part(mesh, { col, rough, metal, gloss, lum })`, `C.plate(img, w)` for an app picture (`p.b`, `p.open`, `p.from`, `p.feather`: a second picture opens from a point), `C.print(text, h, { align })` for letters on a surface, `C.arrow(points)`. Meshes: `FP.box`, `FP.slab` (rounded, `hole: [w, h, r, up]`), `FP.turned`, `FP.roll`, `FP.dashes`, `FP.join`.
- **Movement**: `FP.run(from, [start, end, to])` and `FP.ease` start and stop like a machine, without springs. Times are seconds of the voice.
- **Camera**: `C.camera([{ at, x, y, z, dist, yaw, pitch, sx, sy, to: [[a, b, { dist }]] }])`; `sx`, `sy` move the picture in the frame to leave room for the words. A shot with `at` is a cut.
- **The leaflet figure** (`voice-flatpack-man.js`): `C.man({ h })`, `.put({ x, z, yaw, lean, la, ra, lw, rw, ... })`; `C.path` walks, `C.pose` holds poses, `lw`/`rw` put a hand on a point.
- `C.mark(name, part)` gives the layout check a box. Beat options: `passes` (24), `steps3d` (12 places a frame, fewer show copies), `tex`, `letters`, `shadows`.
- `"riser": false` in film.json (any look) drops the noise that swells before the main word.

### `flatlay`: a table filmed from straight above

Set `"look": "flatlay"` and one beat of type `flatlay`: a cooking video, or any table top. The camera hangs over one endless tiled table and walks along it without a cut; things that belong on a wall (cupboard, fridge, shelf) are shown from the front, as in a flat-lay picture. Same renderer idea as `flatpack` (24 passes for soft shadows, depth and motion blur; needs WebGL2). First used by Media Server Setup Kit.

```json
{ "look": { "name": "flatlay", "passes": 24 }, "style": { "words": "flatlay" }, "scripts": ["set.js", "story.js", "sound.js"], "riser": false, "loop": false,
  "beats": [{ "type": "flatlay", "scene": "kitchen", "at": 0, "pics": [{ "img": "src/logo.png" }], "say": ["..."] }] }
```

`SCENES.kitchen = { build(C), draw(C, t) }`. cm, degrees, x right, z down the picture, y up to the camera. Numbers in `C.track` and `C.walk` are seconds of the voice here (add `LEAD` yourself when you compare with `t`).

- **Parts**: `C.part(mesh, { mat, col, col2, rough, gloss, metal, lum, alpha, cast })`. `mat`: `plain`, `wood`, `dough` (`alpha`: how often it was folded, `k2`: 0..1 of the ribbon in `col2`), `linen`, `speckle` (enamel), `crumb` (biscuit, popcorn), `smoke` (soft puff, `alpha`), `film` (a picture out of focus; `lum` 0..1 turns it on, `env.film` paints it). Upright meshes (`FP.slab`, `CM.plate`) are put down with `C.lay(p, { x, y, z, ry })`.
- **Prints**: `C.sheet(w, h, (P) => { P.fill(..); P.text(s, x, y, size, { font: 'mono', wght, align }); P.img(..) }, { curl, r })`. Every line is written down in `p.sheet.ink`, so a script can measure margins at full size. Type of 1.5 cm is about 30 px of 1280 at `dist` 100.
- **Kit**: `C.spoon()` is the actor (`put({ x, z, y, yaw, pitch, look: [x, z], open, wide, mood })`; the handle is 21 cm and points down at yaw 0), `C.blink`, `C.bowl(R, H)`, `C.jar(label, w, h)`, `C.tag(text, size, { to, hole: 'r' | false })`, `C.towel(w, h, heightUnder)`, `C.heap(n, R, H)` and `FT.corn` (popcorn), `C.group([[part, offset, flat]])`.
- **Camera**: `C.walk([{ x, z, dist }, { at, x, z, dist, w, d }])`. `dist` 100 shows 62 x 39 cm. Parts more than `C.far` (85 cm) from the camera are left out; keep places 60 to 80 cm apart and close tall doors before you leave, they throw long shadows.
- **Light**: `C.env = { key, dome, bounce, room, window: [strength, time, offset, turn], pool: [x, z, r, strength], lamps: [up to 2], film, exposure, bloom, vignette }`. It can change in `draw`.
- **Words** are dusted on the table and move with it. A step can have `ink`, `pop` (colours) and `blend: "normal"` when it stands on something dark, and `plain` for clean edges.
- **Sound**: one beat is the whole film, so set `CUES.musicEnd`.

### `overprint`: a record sleeve that moves

Set `"look": "overprint"` and one beat of type `overprint`. Flat 2D print of the sixties: a key ink and two inks on card. Inks mix where they overlap, sit a hair out of place, have grain and shade with dots. App pictures are not printed and stay crisp. Needs WebGL 2; about 5 minutes for both themes.

```json
{ "look": { "name": "overprint" }, "style": { "words": "overprint" }, "scripts": ["owl.js", "story.js"], "riser": false,
  "beats": [{ "type": "overprint", "scene": "side", "at": 0, "pics": [{ "img": "src/home-{theme}.png" }], "say": ["Side A *track one*"] }] }
```

- **Scene**: a script fills `SCENES.side = { init(P), draw(P, t) }`; `draw` ends with `P.print([palette])`. A palette is `{ g ground, s card, k, a, b }`, each a colour or `{ light, dark }`. Read `dark` inside functions only.
- **Layers**: `P.layer('under' | 'photo' | 'over')`. App pictures go on `photo`, all else on the other two. Inks: `K`, `A`, `B`, `AB`, `KA`, `KB`, `W` (bare card), or `[k, a, b]` from 0 to 255; `over: true` prints on top of what is there. On a dark ground print thin things in `W`, not `K`.
- **Things**: `P.fill`, `line`, `text`, `img`, `shade(path, key, box, tone)` for dots, `record`, `cover`, `phone(shot, x, y, w, h, { next, k, from, slide })`, `tap`. `P.words(t, { ink, pop, span, hold })` prints the captions; `hold` (film seconds) keeps a caption while the next one joins it.
- **Changes**: `P.wipe = [xa, xb, tilt, 1]` gives three palettes from left to right, so a sleeve can cross the picture between two scenes. `P.circ = [x, y, r, 1]` lets the second palette grow out of a cover.
- **Checks**: set `P.log = []`, then `P.note(name, ink, card)` and all captions collect their boxes for a margin table. The owl and the sleeves belong to OpenPlayer: draw another host.

### `magic`: a small theatre with gloves and real silk

Set `"look": "magic"` and one beat of type `magic`. Real 3D: a polished floor, a follow spot, velvet, gloves without a body, cards, phones and a cloth that is simulated, not drawn. Dark is a black stage; light is a yellow matinee. Look options: `ground`, `ink`, `pop` (each `{ "light", "dark" }`) and `passes` (soft light, default 18).

```json
{ "look": { "name": "magic" }, "style": { "words": "magic" }, "scripts": ["stage.js", "act1.js"],
  "beats": [{ "type": "magic", "scene": "trick", "at": 0, "pics": ["src/home-{theme}.png", { "img": "src/list-{theme}.png", "source": true }], "tex": [1280, 2048],
    "sounds": [{ "kind": "silk", "at": "cloth", "gain": 0.5 }], "hush": [{ "from": "vanish", "to": "back" }], "say": ["Watch closely"], "steps": [] }] }
```

- The film's own script registers `SCENES.trick = { build(M), draw(M, t) }`, as in `clay`: `build` makes every piece once, `draw` puts all of them in place for time `t` and keeps nothing between frames. Lengths are cm, turns are degrees, y is up, the audience is at +z.
- **Beat keys**: `pics` (`"source": true`: only cut from by `M.crop`, so it takes no picture memory), `tex` (size of one picture in memory, default `[1024, 2048]`), `sounds`, `hush` (the music goes down from one word to another), `passes`, `steps_` (moments of time in one frame, default 9; fewer show ghost copies of a fast hand), `shadows` (default 2048).
- **Pieces**: `M.part(mesh, { ... })` with the meshes of `CM` and `magicSlab(w, h, d, r)`. `kind`: 0 solid, 1 picture, 3 light, 4 silk, 5 velvet, 7 floor, 8 cotton. `M.put(p, m)` moves it, `M.hide(p, ...)` takes it away.
- **Pictures**: `M.plate(img, width)`, `M.card(img, width, { back })`, `M.phone(img)`. A phone has `put(m)`, `show(a, b, k, from)` (picture `b` opens over `a` from a point) and `uv(u, v)` (where a finger must land).
- **Even margins**: `M.sheet(name, w, h, bg, pad, draw)` measures the ink and builds the plate around it, so all four sides are `pad`. `M.crop(name, img, box, pad, min, size)` does the same with a part of an app picture. The results are in `MAGIC_PADS`. Keep a card's own edge out of `box`: it counts as ink.
- **Gloves**: `M.glove({ left, col, stitch, badge, sleeve })`, then `g.set(m, from, to, k, add)`. Poses: `open`, `relax`, `pinch`, `grip`, `point`, `fist`; `add` bends each finger by degrees. `g.gone = true` leaves an empty sleeve. The palm looks along z, the fingers along y; aim the fingertip, not the wrist.
- **Silk**: `M.silk({ col, shine })` and `MAGIC_SILK.sim({ n, size, from, to, pre, pins, boxes, start, grip, rub, part, partTo, its })` once in `build`, then `silk.show(sim, t)`. `pins: [{ grab: [u, v], at: (t) => [x, y, z] or null }]`: `null` lets go. `boxes` are what it falls on: give the phone and its foot. With two pins it starts as a sheet over a line; `part` pushes the halves apart so that it falls on both sides. A simulation of 2 s takes about a second.
- **Velvet**: `M.drape({ w, h })` with `set((u, v) => [x, y, z])`.
- **Time**: `M.track([[at, value, speed, damp], ...])` (springs) and `M.poses([[at, pose], ...])`. In both, a string is a spoken word and a number is **seconds of the film**; `when(5)` is second 5 of the voice, 0.6 s earlier.
- **Light**: set `M.env` in `draw` (`key`, `dome`, `rim`, `spot { at, r, soft, rest }`, `lamps`, `mirror`, `exposure`, `bloom`, `lid` 0 to 1 closes two eyelids over the frame, `lidColor` when black would hide the caption). Keep the key near 1.2: more burns white gloves and white app pictures.
- **Camera**: `M.camera([{ at, x, y, z, dist, yaw, pitch, ap, to: [...] }])`, as in `clay`. Keep feet and cloth above y 620, the words stand below.
- `M.mark(name, plate)` tells `--check` where a picture is.
- **Sounds** (`voice_sounds_magic.py`): `roll`, `snap`, `knock`, `silk`, `poof`, `tap`, `boing`, `curtain`.
- Look at a cloth drop and a vanish in steps of 0.05 s: a fingertip through the silk shows for two frames only. The black and yellow stage, the blue glove and the tug of war belong to WardenPlus: build another act.

### `noir`: a film noir in one long room

Set `"look": "noir"` and one beat of type `noir`. A grey 3D office with hard lamps, blind stripes and a detective; only real app pictures have a colour. Details: [voice-noir.md](voice-noir.md).

### `glow`: two screens lighting a dark room

Set `"look": "glow"` and one beat of type `glow`. A wide architectural night room (midnight slate in dark, twilight blue-grey in light) where two live-sampled screens — a desktop monitor on the left and a phone on the right — cast real coloured light pools onto the plaster wall, anisotropic reflections onto the floorboards, and illuminate drifting dust motes. Needs WebGL 2.

```json
{ "look": { "name": "glow" }, "style": { "words": "glow" }, "scripts": ["room.js"], "riser": false, "loop": false,
  "beats": [{ "type": "glow", "scene": "night", "at": 0, "pics": [{ "img": "src/deck-{theme}.jpg" }], "say": ["Are you *awake?*"] }] }
```

- **Scene**: a script fills `SCENES.<name> = { init(G, beat), draw(G, t, beat) }`. `G.start(cfg, t)` renders the WebGL2 room with `camX`, `camY`, `zoom`, `pcBox`/`pcCol`/`pcOn`, `phBox`/`phCol`/`phOn`/`phEdge`, `pulse`, `amb`, `dusk`.
- **Devices**: `G.furniture(...)`, `G.monitor({ x, y, w, h, shot, next, mix, on, rot, nodY, led, shock })`, `G.phone({ x, y, h, shot, next, mix, from, on, profile, edgeGlow, rot, hopY, tap, spot, ring })`. `profile` 0 to 1 turns the phone smoothly from full front screen to a thin glowing rim edge in the dark.
- **Atmosphere & words**: `G.signal(ax, ay, bx, by, p, col)` sends a glowing arc between devices; `G.houseWifi(cx, cy, a, t)` draws local Wi-Fi ripples under a subtle roof line; `G.caption(...)` draws speaker-positioned dialogue with `G.log` margin tracking; `G.signoffCard(...)` draws the in-world closing plaque with even 4-side padding. `G.sample(img)` reads live average RGB from any screenshot.

### Transitions

```json
{ "enter": { "mode": "flip", "axis": "top" } }
{ "enter": { "mode": "gate", "look": "curtain", "color": "#7a1f2b" } }
{ "enter": { "mode": "wave", "dir": "left", "height": 60 } }
```

On a beat, or for all beats as `"style": { "enter": ... }`. `flip` turns a page at the side, `x` over the middle or `top` like a calendar. A transition needs a short pause in the voice before it; the script says how long when it is missing.

## Music

`~/.agents/film-music/music.json` names one track and its sections (`intro`, `full`, `calm`, in seconds, on the beat). The drop lands on the film's main word: the counter, or `"drop": "word"` in `film.json`; it works without a `hit` too. The track is levelled, so it never falls away or jumps, and the dip under the voice is slow. `"dynamics": true` keeps the loud and quiet parts of the track. No folder means voice and effects only. Do not commit the track. Credits go into the file's metadata.

## AI clips and music (Google Vids or Flow)

- Music: good for a track of your own. Instrumental, plain words for mood and instruments. Vids exports MP4 only, so take the sound out with ffmpeg, then measure `bpm` and the sections for `music.json`.
- Clips: 1080p at most, so never full frame in a 2560x1600 film. Small insert or background only, and never in place of the real app screen.
- Clip prompt: one beat, one camera move (`static shot` for none), one light, and "No dialogue, ambient sound only". A model does not see your other clips, so repeat place, clothes and props each time.
- Voice: keep the current one. Vids gives no word timings, and every move here needs them.
- Read the current terms before you publish anything generated.

## Check before you call it done

- Mute the first 3 seconds: a stranger can tell what the problem is, and frame 1 is not empty.
- Every word on screen appears when it is spoken, and no text covers another text or the device (`--check` prints no overlap line), also not while beats change.
- No line of the backdrop runs through a text. A phone picture shows the state the voice describes.
- Lift boxes cut no letters. The tap sits on the control that opens the next screen.
- At least one tap, one lift or drop, and one change of device or camera. No beat longer than 5 seconds without a move.
- Watch the finished films in 0.1 s steps at every change of place: things cut at the frame edge show only there.
- The music alone changes less than 4 dB within 2 seconds.
- It still makes sense muted, and the claims match the current build.
