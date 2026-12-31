"""Build crisp 3x upscaled app screenshots + procedural atmospheric bokeh backdrop."""
import json
import shutil
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

SKILL_DIR = Path(__file__).resolve().parents[1]
DEFAULT_FONT = SKILL_DIR.parent / "project-demo-video/template/google-sans-flex-latin.woff2"


def crisp_upscale(im: Image.Image, k: int = 3) -> Image.Image:
    im = im.convert("RGB")
    up = im.resize((im.width * k, im.height * k), Image.LANCZOS)
    g = lambda i: np.asarray(i.filter(ImageFilter.GaussianBlur(2)), np.float32)
    lo, hi = g(up.filter(ImageFilter.MinFilter(9))), g(up.filter(ImageFilter.MaxFilter(9)))
    a = np.asarray(up, np.float32)
    r = hi - lo
    n = np.clip((a - lo) / np.maximum(r, 1), 0, 1)
    s = n * n * (3 - 2 * n)
    w = np.clip((r - 24) / 40, 0, 1) * 0.8
    return Image.fromarray(np.clip(a + (s - n) * r * w, 0, 255).astype(np.uint8))


def build_backdrop(out_dir: Path, seed: int = 7) -> None:
    W, H = 1600, 900
    y, x = np.mgrid[0:H, 0:W].astype(np.float32)
    x /= W
    y /= H
    img = np.zeros((H, W, 3), np.float32)
    rng = np.random.default_rng(seed)

    def blob(cx, cy, sx, sy, rot, col, amt, p=2):
        c, s = np.cos(rot), np.sin(rot)
        u = ((x - cx) * c + (y - cy) * s) / sx
        v = (-(x - cx) * s + (y - cy) * c) / sy
        m = np.exp(-(np.abs(u) ** p + np.abs(v) ** p))
        img[...] += m[..., None] * np.array(col, np.float32) * amt

    blob(0.45, 0.5, 0.8, 0.8, 0, (0.02, 0.035, 0.08), 1)
    m = np.exp(-(np.abs((x - 0.24) / 0.17) ** 3 + np.abs((y - 0.36) / 0.36) ** 3))
    slats = 0.80 + 0.20 * np.sin((y + x * 0.22) * 62)
    mull = 1 - 0.45 * np.exp(-((x - 0.25 - (y - 0.4) * 0.06) / 0.012) ** 2)
    img += (m * slats * mull)[..., None] * np.array((0.10, 0.42, 0.78), np.float32) * 0.95
    blob(0.20, 0.30, 0.09, 0.22, 0.2, (0.45, 0.75, 0.85), 0.40)
    blob(0.30, 0.62, 0.20, 0.07, -0.35, (0.75, 0.16, 0.22), 0.42)
    blob(0.08, 0.75, 0.12, 0.20, 0, (0.03, 0.16, 0.42), 0.80)
    blob(0.36, 0.14, 0.13, 0.07, -0.3, (1.0, 0.52, 0.16), 0.85)
    blob(0.62, 0.10, 0.16, 0.06, 0.2, (1.0, 0.45, 0.12), 0.50)
    blob(0.70, 0.80, 0.13, 0.05, -0.2, (1.0, 0.50, 0.14), 0.60)
    for cx, cy, l, r, k in (
        (0.90, 0.50, 0.05, 0.6, 1.0),
        (0.80, 0.90, 0.14, -0.12, 1.0),
        (0.97, 0.72, 0.08, 0.4, 0.8),
        (0.64, 0.96, 0.12, -0.1, 0.7),
        (0.88, 0.30, 0.06, 1.0, 0.35),
    ):
        for d, col in (
            (-0.018, (1.0, 0.22, 0.10)),
            (-0.006, (1.0, 0.70, 0.32)),
            (0.004, (0.9, 0.95, 1.0)),
            (0.02, (0.10, 0.38, 1.0)),
        ):
            blob(cx, cy + d, l, 0.016, r, col, 0.62 * k)
        blob(cx, cy + 0.02, l * 1.7, 0.09, r, (0.05, 0.20, 0.62), 0.75 * k)

    b = np.stack(
        [
            np.asarray(
                Image.fromarray((np.clip(img[..., c], 0, 1.6) / 1.6 * 255).astype(np.uint8)).filter(
                    ImageFilter.GaussianBlur(20)
                ),
                np.float32,
            )
            for c in range(3)
        ],
        -1,
    )
    b = 255 * (b / 255 * 1.25) / (1 + 0.25 * b / 255)
    Image.fromarray(np.clip(b + rng.uniform(-0.7, 0.7, b.shape), 0, 255).astype(np.uint8)).save(out_dir / "backdrop.png")

    bk = np.zeros((H, W, 3), np.float32)
    for _ in range(26):
        r = rng.uniform(10, 46)
        cx, cy = rng.uniform(0, W), rng.uniform(0, H)
        q = rng.random()
        col = np.array((1.0, 0.60, 0.26) if q < 0.42 else (0.25, 0.55, 1.0) if q < 0.88 else (1.0, 0.28, 0.22), np.float32)
        d = np.hypot(x * W - cx, y * H - cy)
        disc = np.clip((r - d) / 4 + 0.5, 0, 1) * (0.65 + 0.35 * (d / r) ** 4)
        bk += disc[..., None] * col * rng.uniform(0.05, 0.20)
    Image.fromarray(np.clip(bk * 255 + rng.uniform(-0.5, 0.5, bk.shape), 0, 255).astype(np.uint8)).save(out_dir / "bokeh.png")


def main():
    if len(sys.argv) < 2:
        sys.exit("Usage: build_assets.py <project_dir>")
    proj = Path(sys.argv[1]).resolve()
    tl = json.loads((proj / "timeline.json").read_text(encoding="utf-8"))
    assets_cfg = tl.get("assets", {})
    out = proj / "assets"
    out.mkdir(parents=True, exist_ok=True)
    (proj / "work").mkdir(exist_ok=True)
    (proj / "check").mkdir(exist_ok=True)

    src_dir = (proj / assets_cfg["srcDir"]).resolve() if "srcDir" in assets_cfg else proj
    names = sorted({s["n"] for s in tl["screens"]})
    images = {n: Image.open(src_dir / f"{n}.png").convert("RGB") for n in names}

    for sync in assets_cfg.get("syncRegions", []):
        dst, src, r = sync["target"], sync["source"], sync["rect"]
        if dst in images and src in images:
            images[dst].paste(images[src].crop((r[0], r[1], r[0] + r[2], r[1] + r[3])), (r[0], r[1]))

    scale = int(assets_cfg.get("upscale", 3))
    target_w = int(tl.get("app", {}).get("width", 1280))
    target_h = int(tl.get("app", {}).get("height", 800))

    def prep_desktop(kv):
        name, im = kv
        if (im.width, im.height) != (target_w, target_h):
            im = im.resize((target_w, target_h), Image.LANCZOS)
        crisp_upscale(im, scale).save(out / f"{name}.png", compress_level=1)

    with ThreadPoolExecutor(min(6, len(images))) as ex:
        list(ex.map(prep_desktop, images.items()))

    phone_cfg = tl.get("phone")
    if phone_cfg and phone_cfg.get("screens"):
        p_src = (proj / phone_cfg["srcDir"]).resolve()
        p_names = sorted({s["n"] for s in phone_cfg["screens"]})
        p_scale = int(phone_cfg.get("upscale", 2))
        p_w, p_h = int(phone_cfg.get("width", 540)), int(phone_cfg.get("height", 1205))
        def prep_phone(name):
            im = Image.open(p_src / f"{name}.png").convert("RGB")
            if (im.width, im.height) != (p_w, p_h):
                im = im.resize((p_w, p_h), Image.LANCZOS)
            crisp_upscale(im, p_scale).save(out / f"phone-{name}.png", compress_level=1)
        with ThreadPoolExecutor(min(4, len(p_names))) as ex:
            list(ex.map(prep_phone, p_names))
        print(f"Built {len(p_names)} companion phone screens")

    if "icon" in assets_cfg:
        shutil.copy2((proj / assets_cfg["icon"]).resolve(), out / "icon.png")
    font_src = (proj / assets_cfg["font"]).resolve() if "font" in assets_cfg else DEFAULT_FONT
    if font_src.exists():
        shutil.copy2(font_src, out / "font.woff2")
    else:
        sys.exit(f"Font not found: {font_src}")

    build_backdrop(out, seed=int(assets_cfg.get("backdropSeed", 7)))
    print(f"Built {len(images)} upscaled screens + backdrop/bokeh in {out}")


if __name__ == "__main__":
    main()
