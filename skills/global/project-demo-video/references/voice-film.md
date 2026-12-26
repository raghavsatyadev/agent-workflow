# Voice-led films

One shape changes into every object (search bar, tab, logo, phone, monitor, full-colour page) and never cuts.
Every move starts on a spoken word, so voice, motion and music stay together. You write JSON, no animation code.

## Steps

1. Write 60 to 75 words: the problem, the app's name, two or three real features, one trust line, name again with "Free, and open source." Short sentences. Every claim must be true in the current build.
2. Make the voice once, with word timings. ElevenLabs returns `words` with `start` and `end`. Put `voice.mp3` and `words.json` (`[["Looking", 0.33, 0.4], ...]`) next to `film.json`. Every take costs credits: never repeat one because of a timing problem, change the JSON.
3. Fill `film.json`. Look at each screenshot first and measure `tap`, `lift` and `drop` boxes on it.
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

## Music

`~/.agents/film-music/music.json` names one track and its sections (`intro`, `full`, `calm`, in seconds, on the beat). The drop lands on the film's main word: the counter, or `"drop": "word"` in `film.json`. No folder means voice and effects only. Do not commit the track. Credits go into the file's metadata.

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
- It still makes sense muted, and the claims match the current build.
