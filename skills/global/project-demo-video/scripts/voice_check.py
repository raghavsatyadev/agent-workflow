"""Layout checks for voice films, used by voice_film.py --check: text over pictures, cut lift boxes, and sheets to look at."""
from pathlib import Path

from render import ff

JS = Path(__file__).with_suffix(".js")
LIFT = """([src, box, rad]) => { const im = Object.entries(IMG).find(([n]) => url(n) === src)[1], [x, y, w, h] = [box[0] * im.width, box[1] * im.height, box[2] * im.width, box[3] * im.height];
const pad = Math.max(24, 0.12 * w), k = Math.min(620 / (w + 2 * pad), 420 / (h + 2 * pad)), c = document.createElement('canvas'); c.width = 640; c.height = 440; const g = c.getContext('2d');
g.fillStyle = '#808080'; g.fillRect(0, 0, 640, 440); g.translate(320, 220); g.scale(k, k); g.translate(-x - w / 2, -y - h / 2); g.drawImage(im, 0, 0);
g.lineWidth = 1.5 / k; g.strokeStyle = '#f0f'; g.beginPath(); g.roundRect(x, y, w, h, rad * im.width); g.stroke(); return c.toDataURL('image/jpeg', 0.92); }"""


def check_layout(page):
    """Return (messages, lifts). Messages name the beat, the time, the line and what it runs into."""
    page.add_script_tag(content=JS.read_text(encoding="utf-8"))
    out = []
    for o in page.evaluate("checkText()"):
        amount = f"{o['px']} px" if o["what"].startswith(("frame", "other")) else f"{o['px']}% of a word"
        out.append((o["at"], f"beat {o['beat']} ({o['type']}) {o['from']:.1f}-{o['to']:.1f}s: \"{o['line']}\" over {o['what']}, worst {amount} at {o['at']:.2f}s, words: {o['words']}"))
    lifts = page.evaluate("checkLifts()")
    for e in lifts:
        if e["bad"]:
            out.append((e["peak"], f"beat {e['beat']} {e['kind']} {e['box']} at {e['t']:.1f}s, look at it: " + "; ".join(e["bad"])))
    return out, lifts


def beat_times(page):
    """Start, middle and end of every beat and step, away from the transitions."""
    return page.evaluate("""() => B.flatMap((b, i) => { const a = (i ? b.t0 : 0) + (b.tr ? b.tr.d / 2 : 0.3), z = b.end - (B[i + 1]?.tr ? B[i + 1].tr.d / 2 : 0) - 0.08;
      const cuts = [a, ...(b.counts || []).map((c) => c.t + 0.45), ...b.steps.map((s) => s.t + 0.6), z].filter((t) => t >= a && t <= z).sort((p, r) => p - r), out = [];
      cuts.forEach((t, j) => { if (j) out.push((cuts[j - 1] + t) / 2); out.push(t); });
      return out.filter((t, j) => !j || t - out[j - 1] > 0.15).map((t) => +t.toFixed(2)); })""")


def lift_sheet(page, lifts, work, out):
    """Each lift and drop box drawn on its own screenshot: the pink line must follow the element's edge."""
    import base64
    for i, e in enumerate(lifts):
        data = page.evaluate(LIFT, [e["src"], e["box"], e["rad"]])
        (Path(work) / f"lift{i:03d}.jpg").write_bytes(base64.b64decode(data.split(",")[1]))
    ff("-framerate", 1, "-i", Path(work) / "lift%03d.jpg", "-vf", f"tile=4x{-(-len(lifts) // 4)}:padding=6", "-frames:v", 1, out)
