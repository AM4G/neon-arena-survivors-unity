#!/usr/bin/env python3
"""Generate the app icon set (no external vector tools needed).

Produces:
  icons/icon-{48,72,96,144,192,512,1024}.png   PWA / store art
  android-res/mipmap-*/ic_launcher.png          Android legacy launcher icons
  android-res/mipmap-*/ic_launcher_round.png    Android round icons
The CI pipeline copies android-res/ over the generated Capacitor project.
"""
import math, pathlib
from PIL import Image, ImageDraw, ImageFilter

ROOT = pathlib.Path(__file__).resolve().parent.parent
S = 1024
BG_TOP = (18, 22, 52)
BG_BOT = (5, 6, 15)
CYAN = (126, 244, 255)
BLUE = (60, 130, 255)
VIOLET = (168, 85, 247)


def radial(size, inner, outer, r0, r1):
    img = Image.new('RGB', (size, size), outer)
    px = img.load()
    cx = cy = size / 2
    for y in range(size):
        for x in range(size):
            d = math.hypot(x - cx, y - cy)
            t = min(1.0, max(0.0, (d - r0) / max(1.0, r1 - r0)))
            px[x, y] = tuple(int(inner[i] + (outer[i] - inner[i]) * t) for i in range(3))
    return img


def lerp(c1, c2, t):
    return tuple(int(c1[i] + (c2[i] - c1[i]) * t) for i in range(3))


def vertical_gradient(size, top, bot):
    img = Image.new('RGB', (size, size))
    d = ImageDraw.Draw(img)
    for y in range(size):
        d.line([(0, y), (size, y)], fill=lerp(top, bot, y / size))
    return img


def build(size=S, rounded=True):
    ss = 2  # supersample
    W = size * ss
    canvas = Image.new('RGBA', (W, W), (0, 0, 0, 0))

    # ---- background ----
    bg = vertical_gradient(W, BG_TOP, BG_BOT).convert('RGBA')
    glow_bg = Image.new('RGBA', (W, W), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow_bg)
    gd.ellipse([W * 0.12, W * 0.10, W * 0.88, W * 0.86], fill=(40, 90, 200, 90))
    glow_bg = glow_bg.filter(ImageFilter.GaussianBlur(W * 0.10))
    bg.alpha_composite(glow_bg)

    # ---- glow rings ----
    for rad, alpha, width in [(0.40, 70, 8), (0.31, 90, 5), (0.49, 40, 3)]:
        ring = Image.new('RGBA', (W, W), (0, 0, 0, 0))
        rd = ImageDraw.Draw(ring)
        r = W * rad
        rd.ellipse([W / 2 - r, W / 2 - r, W / 2 + r, W / 2 + r],
                   outline=(120, 220, 255, alpha), width=max(2, int(W * width / 1024)))
        ring = ring.filter(ImageFilter.GaussianBlur(W * 0.006))
        bg.alpha_composite(ring)

    # ---- diamond core with cyan→violet gradient ----
    mask = Image.new('L', (W, W), 0)
    md = ImageDraw.Draw(mask)
    cx = cy = W / 2
    R = W * 0.245
    pts = [(cx, cy - R), (cx + R * 0.86, cy), (cx, cy + R), (cx - R * 0.86, cy)]
    md.polygon(pts, fill=255)
    grad = Image.new('RGB', (W, W))
    gp = grad.load()
    for y in range(W):
        for x in range(W):
            t = max(0.0, min(1.0, ((x - (cx - R)) / (2 * R)) * 0.55 + ((y - (cy - R)) / (2 * R)) * 0.45))
            c = lerp(CYAN, BLUE, t) if t < 0.55 else lerp(BLUE, VIOLET, (t - 0.55) / 0.45)
            gp[x, y] = c
    core = grad.convert('RGBA')
    core.putalpha(mask)
    # inner shadow so the diamond has volume
    shade = Image.new('RGBA', (W, W), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shade)
    sd.polygon([(cx, cy - R * 0.1), (cx + R * 0.8, cy + R * 0.1), (cx, cy + R), (cx - R * 0.8, cy + R * 0.1)],
               fill=(60, 20, 120, 60))
    shade.putalpha(Image.composite(shade.split()[3], Image.new('L', (W, W), 0), mask))
    core.alpha_composite(shade)

    halo = core.filter(ImageFilter.GaussianBlur(W * 0.05))
    bg.alpha_composite(halo)
    bg.alpha_composite(core)

    # ---- centre pupil ----
    d = ImageDraw.Draw(bg)
    pr = W * 0.072
    d.ellipse([cx - pr, cy - pr, cx + pr, cy + pr], fill=(6, 12, 28, 255))
    hr = W * 0.030
    d.ellipse([cx + W * 0.012 - hr, cy - W * 0.012 - hr, cx + W * 0.012 + hr, cy - W * 0.012 + hr],
              fill=(255, 255, 255, 255))

    if rounded:
        m = Image.new('L', (W, W), 0)
        ImageDraw.Draw(m).rounded_rectangle([0, 0, W - 1, W - 1], radius=int(W * 0.22), fill=255)
        bg.putalpha(m)

    return bg.resize((size, size), Image.LANCZOS)


def main():
    icons = ROOT / 'icons'
    icons.mkdir(exist_ok=True)
    for s in (48, 72, 96, 144, 192, 512, 1024):
        build(s).save(icons / f'icon-{s}.png')
    build(512, rounded=False).save(icons / 'icon-maskable-512.png')

    # Android launcher icons
    dens = {'mdpi': 48, 'hdpi': 72, 'xhdpi': 96, 'xxhdpi': 144, 'xxxhdpi': 192}
    base = ROOT / 'android-res'
    for name, px in dens.items():
        d = base / f'mipmap-{name}'
        d.mkdir(parents=True, exist_ok=True)
        build(px).save(d / 'ic_launcher.png')
        # round variant: circular mask
        im = build(px, rounded=False)
        m = Image.new('L', (px, px), 0)
        ImageDraw.Draw(m).ellipse([0, 0, px - 1, px - 1], fill=255)
        im.putalpha(m)
        im.save(d / 'ic_launcher_round.png')

    print('icons written:', len(list(icons.glob('*.png'))), 'pwa +', len(list(base.rglob('*.png'))), 'android')


if __name__ == '__main__':
    main()
