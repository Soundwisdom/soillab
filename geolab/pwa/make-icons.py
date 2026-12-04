"""Draws the GeoLab app icons (run once; the PNGs are committed). Needs Pillow."""
from PIL import Image, ImageDraw
import os

ACCENT = (156, 61, 27)
OUT = os.path.join(os.path.dirname(__file__), 'icons')
os.makedirs(OUT, exist_ok=True)
S = 1024


def mark(d, box):
    """Soil strata under a rising grading curve, inside box (x0, y0, x1, y1)."""
    x0, y0, x1, y1 = box
    w, h = x1 - x0, y1 - y0
    white = (255, 255, 255)
    # three strata, thinning upward, with a gap between each (base, subbase, surfacing)
    bands = [(0.80, 1.00, 255), (0.62, 0.76, 230), (0.50, 0.58, 205)]
    for t0, t1, a in bands:
        d.rounded_rectangle([x0, y0 + t0 * h, x1, y0 + t1 * h], radius=0.03 * w, fill=white + (a,))
    # chippings on the surface layer
    for k in range(7):
        cx = x0 + (k + 0.5) * w / 7
        r = 0.035 * w
        d.ellipse([cx - r, y0 + 0.43 * h - r, cx + r, y0 + 0.43 * h + r], fill=white)
    # grading (S-) curve above
    pts = []
    for i in range(41):
        t = i / 40
        s = 1 / (1 + 2.718281828 ** (-(t - 0.5) * 9))
        pts.append((x0 + t * w, y0 + 0.36 * h - s * 0.34 * h))
    d.line(pts, fill=white, width=int(0.045 * w), joint='curve')
    r = 0.04 * w
    for px, py in (pts[0], pts[-1]):
        d.ellipse([px - r, py - r, px + r, py + r], fill=white)


def icon(maskable):
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im, 'RGBA')
    if maskable:
        d.rectangle([0, 0, S, S], fill=ACCENT + (255,))
        pad = 0.25 * S  # keep the mark inside the 80% safe zone
    else:
        d.rounded_rectangle([0, 0, S - 1, S - 1], radius=0.22 * S, fill=ACCENT + (255,))
        pad = 0.19 * S
    mark(d, (pad, pad, S - pad, S - pad))
    return im


any_icon, mask_icon = icon(False), icon(True)
for size in (192, 512):
    any_icon.resize((size, size), Image.LANCZOS).save(os.path.join(OUT, f'icon-{size}.png'))
    mask_icon.resize((size, size), Image.LANCZOS).save(os.path.join(OUT, f'maskable-{size}.png'))
# iOS ignores transparency: use the full-bleed version
mask_icon.convert('RGB').resize((180, 180), Image.LANCZOS).save(os.path.join(OUT, 'apple-touch-icon.png'))
any_icon.resize((32, 32), Image.LANCZOS).save(os.path.join(OUT, 'favicon-32.png'))
print('icons written to', OUT)
