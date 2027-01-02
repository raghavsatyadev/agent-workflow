# Predictive back capture

> Read when: recording a predictive back gesture to prove the outgoing screen follows the finger (contact sheet + frame strip).

A still screenshot cannot show whether back follows the finger. Record it:

```bash
S=<serial>
LM_ENFORCE=0 adb -s $S shell "screenrecord --time-limit 4 --size 720x1560 /sdcard/back.mp4 & \
  sleep 0.8; input swipe 5 1200 720 1200 1300; wait"
adb -s $S pull /sdcard/back.mp4 tmp/back.mp4
ffmpeg -y -ss 0.8 -i tmp/back.mp4 -t 1.6 -vf "fps=5,scale=270:-1,tile=4x2" -frames:v 1 tmp/back-sheet.png
```

- Left-edge swipe `x=5` → `x=720` (px) over `1300ms`, in the same shell as `screenrecord` so it lines
  up; `LM_ENFORCE=0` is the tool-guard's one-shot bypass for that `input swipe`.
- The sheet tiles `0.8–2.2 s`: frames 1–7 = drag, frame 8 = just after release. The outgoing screen
  must shrink/slide/fade **progressively** over 1–7. Still then jumping at 8 = a shared element or
  transition not seeking ([predictive-back-navigation.md](../../cmp-best-practices/references/predictive-back-navigation.md) §4).

## Frame strip (required before done)

For every modified app with container transforms or custom pops, cut `0% -> ~35% -> ~65% -> settled`
from the same recording, per route. Drag runs `0.8–2.1 s`; the finger ends at `x=720`, ~65% of a
1080 px screen (scale `x` to `0.65 × width` elsewhere):

```bash
for t in 0.85 1.5 2.05; do
  ffmpeg -y -loglevel error -ss $t -i tmp/back.mp4 -frames:v 1 -vf scale=270:-1 tmp/back-$t.png; done
# settled = last frame. screenrecord is VFR and stops emitting frames once the UI settles, so
# -ss 3.0 / -sseof -0.1 can seek past the final PTS; -update 1 overwrites with each decoded frame.
ffmpeg -y -loglevel error -i tmp/back.mp4 -vf scale=270:-1 -update 1 tmp/back-settled.png
ffmpeg -y -loglevel error -i tmp/back-0.85.png -i tmp/back-1.5.png -i tmp/back-2.05.png \
  -i tmp/back-settled.png -filter_complex hstack=inputs=4 tmp/back-strip.png
```

Fail if `~35%` equals `0%` (frozen container), the backdrop bleeds or shows square corners, chrome
lingers past `~35%`, or the shape is still mid-bounce at `settled` (check overshoot on the 8-frame
sheet/video).
