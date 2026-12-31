"""render.py <project_dir> stills t1 t2 .. | render.py <project_dir> video out.mp4 [workers] [ss] [step]"""
import http.server
import json
import platform
import subprocess
import sys
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

SKILL_DIR = Path(__file__).resolve().parents[1]
ENGINE_DIR = SKILL_DIR / "engine"


def make_server(proj: Path, sinks: dict):
    class Handler(http.server.BaseHTTPRequestHandler):
        def log_message(self, *a):
            pass

        def do_GET(self):
            path = self.path.split("?", 1)[0]
            if path in ("/", "/index.html"):
                fp = ENGINE_DIR / "index.html"
            elif path.startswith("/engine/"):
                fp = ENGINE_DIR / path[len("/engine/") :]
            else:
                fp = proj / path.lstrip("/")
            if not fp.is_file():
                self.send_error(404)
                return
            ext = fp.suffix.lower()
            ctype = {
                ".html": "text/html",
                ".js": "application/javascript",
                ".json": "application/json",
                ".png": "image/png",
                ".woff2": "font/woff2",
            }.get(ext, "application/octet-stream")
            data = fp.read_bytes()
            self.send_response(200)
            self.send_header("Content-Type", ctype)
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)

        def do_POST(self):
            d = self.rfile.read(int(self.headers["Content-Length"]))
            sinks[self.path](d)
            self.send_response(200)
            self.send_header("Content-Length", "0")
            self.end_headers()

    http.server.ThreadingHTTPServer.request_queue_size = 128
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return f"http://127.0.0.1:{srv.server_port}"


def open_page(pw, url: str, ss: int):
    args = ["--enable-gpu", "--ignore-gpu-blocklist"]
    if platform.system() == "Windows":
        args.insert(0, "--use-angle=d3d11")
    for ch in ("chrome", "msedge", None):
        try:
            kw = dict(headless=True, args=args)
            if ch:
                kw["channel"] = ch
            b = pw.chromium.launch(**kw)
            break
        except Exception:
            continue
    else:
        raise RuntimeError("No Chromium/Chrome/Edge browser found")
    p = b.new_page(viewport=dict(width=1280, height=720))
    p.on("console", lambda m: print("console:", m.text[:300]) if m.type in ("error", "warning") else None)
    p.on("pageerror", lambda e: print("pageerror", e))
    p.goto(f"{url}/index.html?ss={ss}")
    p.wait_for_function("window.ready||window.err", timeout=60000)
    if e := p.evaluate("window.err"):
        sys.exit(e)
    return b, p


def main():
    if len(sys.argv) < 3:
        sys.exit(__doc__)
    proj = Path(sys.argv[1]).resolve()
    mode = sys.argv[2]
    tl = json.loads((proj / "timeline.json").read_text(encoding="utf-8"))
    fps = int(tl.get("fps", 60))
    dur = float(tl["duration"])
    (proj / "work").mkdir(exist_ok=True)
    (proj / "check").mkdir(exist_ok=True)

    sinks = {}
    url = make_server(proj, sinks)

    if mode == "stills":
        ts = [float(x) for x in sys.argv[3:]]
        with sync_playwright() as pw:
            br, p = open_page(pw, url, 2)
            print("GPU:", p.evaluate("window.gpu"))
            for t in ts:
                sinks["/x"] = lambda d, t=t: Image.frombytes("RGBA", (1280, 720), d).transpose(Image.FLIP_TOP_BOTTOM).convert("RGB").save(proj / f"check/s{t:05.2f}.png")
                p.evaluate(f"send({round(t * fps)},'/x')")
                print(json.dumps(p.evaluate(f"layout({t})")))
            br.close()
        c = 2
        rows = -(-len(ts) // c)
        sh = Image.new("RGB", (c * 960, rows * 540))
        for i, t in enumerate(ts):
            sh.paste(Image.open(proj / f"check/s{t:05.2f}.png").resize((960, 540), Image.LANCZOS), ((i % c) * 960, (i // c) * 540))
        out_sheet = proj / "check/stills.png"
        sh.save(out_sheet)
        print("Saved:", out_sheet)
    elif mode == "video":
        outp = Path(sys.argv[3]).resolve()
        n = int(sys.argv[4]) if len(sys.argv) > 4 else 4
        ss = int(sys.argv[5]) if len(sys.argv) > 5 else 2
        step = int(sys.argv[6]) if len(sys.argv) > 6 else 1
        tot = int(round(dur * fps))
        cut = [tot * i // n // step * step for i in range(n)] + [tot]
        t0 = time.time()

        def work(i, a, b):
            seg = proj / f"work/seg{i:02d}.mkv"
            ff = subprocess.Popen(
                ["ffmpeg", "-nostdin", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", "1280x720", "-r", str(fps / step), "-i", "-", "-vf", "vflip,format=gbrp", "-c:v", "ffv1", "-level", "3", str(seg)],
                stdin=subprocess.PIPE,
            )
            sinks[f"/s{i}"] = ff.stdin.write
            with sync_playwright() as pw:
                br, p = open_page(pw, url, ss)
                for f in range(a, b, step):
                    p.evaluate(f"send({f},'/s{i}')")
                br.close()
            ff.stdin.close()
            assert ff.wait() == 0
            return seg

        with ThreadPoolExecutor(n) as ex:
            segs = list(ex.map(lambda i: work(i, cut[i], cut[i + 1]), range(n)))
        lst = proj / "work/segs.txt"
        lst.write_text("".join(f"file '{s.name}'\n" for s in segs), encoding="utf-8")
        aud = proj / "work/audio.wav"
        cmd = ["ffmpeg", "-nostdin", "-v", "error", "-y", "-f", "concat", "-i", str(lst)]
        if aud.exists():
            cmd += ["-i", str(aud), "-map", "0:v", "-map", "1:a", "-c:a", "aac", "-b:a", "256k", "-ar", "48000"]
        cmd += [
            "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p",
            "-c:v", "libx264", "-profile:v", "high", "-preset", "slow", "-crf", "15", "-r", str(fps / step),
            "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv",
            "-movflags", "+faststart", "-t", f"{dur:.3f}", str(outp),
        ]
        subprocess.run(cmd, check=True)
        print(f"Rendered {outp} ({outp.stat().st_size / 1e6:.2f} MB) in {time.time() - t0:.1f}s")
    else:
        sys.exit(__doc__)


if __name__ == "__main__":
    main()
