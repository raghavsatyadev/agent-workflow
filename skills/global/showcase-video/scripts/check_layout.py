"""Verify every headline stays inside the 1280x720 safe area and off the 3D window during holds."""
import json
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parent))
from render import make_server, open_page


def inside(p, q):
    s = [(q[i][0] - q[i - 1][0]) * (p[1] - q[i - 1][1]) - (q[i][1] - q[i - 1][1]) * (p[0] - q[i - 1][0]) for i in range(4)]
    return all(v > 0 for v in s)


def main():
    if len(sys.argv) < 2:
        sys.exit("Usage: check_layout.py <project_dir>")
    proj = Path(sys.argv[1]).resolve()
    T = json.loads((proj / "timeline.json").read_text(encoding="utf-8"))
    fps = int(T.get("fps", 60))
    tot = int(round(float(T["duration"]) * fps))
    whip = lambda t: any(abs(t - p["t"]) < p["d"] / 2 for p in T["poses"][1:])

    url = make_server(proj, {})
    bad = n = 0
    with sync_playwright() as pw:
        br, p = open_page(pw, url, 1)
        for i in range(0, tot, 4):
            t = i / fps
            if whip(t):
                continue
            l = p.evaluate(f"layout({t})")
            h = l["head"]
            if h:
                n += 1
                pts = [(h[0] + (h[2] - h[0]) * a / 20, h[1] + (h[3] - h[1]) * c / 6) for a in range(21) for c in range(7)]
                if h[0] < 16 or h[1] < 16 or h[2] > 1264 or h[3] > 704 or any(inside(q, l["win"]) for q in pts):
                    bad += 1
                    print("BAD", round(t, 2), h, l["win"])
        for c in T.get("clicks", []):
            print("click", c, p.evaluate(f"layout({c})")["cur"])
        br.close()
    print("headline samples", n, "bad", bad)
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
