---
name: project-demo-video
description: Make a smooth, futuristic 60 fps product demo film (light + dark) from screenshots or recordings with one short JSON file, silent or led by a voiceover with every move on a spoken word. Use for project demos, launch videos, README or portfolio films.
---

# Project demo video

> **Model rule:** Always author and direct demo videos with the **latest Claude Opus model** (e.g., `claude-opus-5-6`) at **`medium` thinking/effort**. If the current session is not on the latest Claude Opus model, delegate video creation via `delegate_task` (`providerInstanceId: "claudeAgent"`, latest Opus model, `options: { effort: "medium" }`).

**Two kinds.** With a voiceover (preferred for launch and portfolio films): read [references/voice-film.md](references/voice-film.md) and use `scripts/voice_film.py`. Making more than one film: give each its own `motion`, `look` and `signoff`, so they do not look like one template. Silent and short: the rest of this page.

One template, one JSON per project. Do not write animation code per film.

```bash
python scripts/render.py demo.json --out DIR --check   # contact sheet, a few seconds
python scripts/render.py demo.json --out DIR           # <file>-light.mp4, <file>-dark.mp4 + posters
```

Needs ffmpeg, Google Chrome and Python Playwright. Output is 1280x800, silent unless `audio` is set, and loops: the last frame equals the first.

## Steps

1. Collect 3 to 5 screenshots or clean recordings, each in light and dark, same crop. Use sample data only.
2. Copy `example.json`, fill it in. Paths are relative to the JSON; `{theme}` becomes `light` or `dark`.
3. Run `--check` and look at the sheet. Zoom into one change with `--check --at 4.7,4.9,5.1`.
4. Render, then watch the change points once more in the MP4.

## Config

| Key | Meaning |
| --- | --- |
| `name`, `tagline`, `url`, `logo`, `file` | Opening and closing card; without `logo` the first letter is used; `file` is the output name |
| `accent`, `accent2` | Glow and progress colours, taken from the app |
| `device` | `phone`, `desktop`, `watch` (square shots) or `tv` |
| `poster` | Second used for the poster image (optional) |
| `audio` | Optional `{music, tap, change}` sound files; `musicGain`, `tapGain`, `changeGain` set the levels |
| `scenes[].shot` | Screenshot, or `clip` + `from` + `speed` for a recording |
| `scenes[].title`, `text` | Up to 5 words, and one short line |
| `scenes[].dur` | Seconds, default 2.8 |
| `scenes[].enter` | Change into this scene, see below |
| `scenes[].tap` | `{x,y}` 0 to 1: where the finger or cursor presses at the end of the scene |
| `scenes[].focus` | `{x,y,z}`: slow camera push in; keep `z` at 1.25 or less, and check no text is cut |

| `enter` | Look | Use when |
| --- | --- | --- |
| `reveal` | Glowing portal opens from the last tap | The tap opens this screen |
| `orbit` | Device turns in 3D, screen changes edge on | A new topic, once per film |
| `depth` | Old screen flies past the camera | Going deeper, or into a recording |
| `push`, `up`, `fade` | Quiet moves | Tabs, sheets, theme change |

## Rules

- Use at least two of `reveal`, `orbit`, `depth`, and never the same one twice in a row.
- Every caption must be true in the current build. Name the feature, not a slogan.
- The tap must sit on the control that really opens the next screen.
- 12 to 18 seconds. Over 2.5 MB: raise `--crf` to 27.
- Sound: use only music and effects whose licence allows publishing. The film must still make sense muted.
- On the web: `muted playsinline`, `preload="none"`, a poster, and no autoplay under reduced motion.

Spring, blur and one-shape techniques follow [product-launch-motion](https://github.com/AbubakrChan/product-launch-motion) (MIT). The code is our own.
