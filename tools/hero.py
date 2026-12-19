#!/usr/bin/env python3
"""Draw the hero painting: a harbour at golden hour, cut into numbered spaces.

Writes the SVG between the board markers in index.html and assets/share/source.html. Run it again after
changing the scene. Needs numpy and Pillow, only on this computer.

    python3 tools/hero.py
"""
import math
import pathlib
import random
import re

import numpy as np
from PIL import Image, ImageDraw

W, H = 640, 480
ROOT = pathlib.Path(__file__).resolve().parent.parent

# Number, name and paint. Numbers follow the order a painter would meet them.
COLORS = [
    (1, "Mist", "#d3e9e3"),
    (2, "Peach", "#f6cfae"),
    (3, "Cream", "#fbecd3"),
    (4, "Marigold", "#ffb82e"),
    (5, "Sage", "#86b5a5"),
    (6, "Lagoon", "#0daba8"),
    (7, "Deep water", "#0a7a76"),
    (8, "Pine", "#0b4f4b"),
    (9, "Coral", "#ed523a"),
]

rng = random.Random(7)


def curve(fn, x0=0, x1=W, step=8):
    xs = list(range(x0, x1 + 1, step))
    if xs[-1] != x1:
        xs.append(x1)
    return [(x, fn(x)) for x in xs]


def band(top, bottom):
    return curve(top) + list(reversed(curve(bottom)))


def clip(poly, a, b):
    """Keep the part of poly to the right of the directed line a->b, in screen coordinates."""
    def inside(p):
        return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) >= 0

    def cross(p, q):
        x1, y1 = p
        x2, y2 = q
        x3, y3 = a
        x4, y4 = b
        d = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4)
        if abs(d) < 1e-9:
            return q
        t = ((x1 - x3) * (y3 - y4) - (y1 - y3) * (x3 - x4)) / d
        return (x1 + t * (x2 - x1), y1 + t * (y2 - y1))

    out = []
    for i, cur in enumerate(poly):
        prev = poly[i - 1]
        if inside(cur):
            if not inside(prev):
                out.append(cross(prev, cur))
            out.append(cur)
        elif inside(prev):
            out.append(cross(prev, cur))
    return out


def strips(poly, cuts):
    """Split poly with slanted cuts, each (x at top, x at bottom)."""
    edges = [(-400, -400)] + cuts + [(W + 400, W + 400)]
    pieces = []
    for left, right in zip(edges, edges[1:]):
        piece = clip(poly, (left[1], H + 50), (left[0], -50))  # right of left cut
        piece = clip(piece, (right[0], -50), (right[1], H + 50))  # left of right cut
        if len(piece) >= 3:
            pieces.append(piece)
    return pieces


def ellipse(cx, cy, rx, ry, turn=0.0, n=40, wobble=0.0):
    pts = []
    for i in range(n):
        t = 2 * math.pi * i / n
        r = 1 + wobble * math.sin(3 * t + cx)
        x, y = rx * r * math.cos(t), ry * r * math.sin(t)
        pts.append((cx + x * math.cos(turn) - y * math.sin(turn), cy + x * math.sin(turn) + y * math.cos(turn)))
    return pts


def lens(x0, x1, y, thick):
    top = [(x, y - thick * math.sin(math.pi * (x - x0) / (x1 - x0))) for x in np.linspace(x0, x1, 14)]
    bottom = [(x, y + 0.4 * thick * math.sin(math.pi * (x - x0) / (x1 - x0))) for x in np.linspace(x1, x0, 14)]
    return top + bottom


def cloud(cx, cy, w):
    pts = []
    for i in range(48):
        t = 2 * math.pi * i / 48
        bump = 1 + 0.18 * max(0, math.sin(4 * t)) if math.sin(t) < 0 else 1
        x = cx + w * math.cos(t) * bump
        y = cy + 0.32 * w * math.sin(t) * (0.55 if math.sin(t) > 0 else 1.25 * bump)
        pts.append((x, y))
    return pts


# The scene, back to front. Each entry is (color number, polygon).
spaces = []

sky1 = lambda x: 78 + 14 * math.sin(x / 85) + 6 * math.sin(x / 31 + 2)
sky2 = lambda x: 160 + 12 * math.sin(x / 105 + 1) + 5 * math.sin(x / 40)
far = lambda x: 262 - 58 * math.exp(-((x - 120) / 125) ** 2) - 44 * math.exp(-((x - 560) / 105) ** 2) + 4 * math.sin(x / 17)
horizon = lambda x: 296.0

for poly in strips(band(lambda x: 0.0, sky1), [(150, 120), (330, 360), (500, 470)]):
    spaces.append((1, poly))
for poly in strips(band(sky1, sky2), [(110, 140), (260, 240), (420, 450), (560, 540)]):
    spaces.append((2, poly))
for poly in strips(band(sky2, far), [(180, 210), (300, 280), (470, 500)]):
    spaces.append((3, poly))
spaces.append((3, cloud(205, 64, 70)))
spaces.append((3, cloud(520, 118, 58)))
spaces.append((1, cloud(92, 150, 44)))
spaces.append((4, ellipse(392, 222, 44, 44, n=64)))
for poly in strips(band(far, horizon), [(200, 230), (430, 400)]):
    spaces.append((5, poly))

sea_a = lambda x: 296 + 0.0 * x
sea_b = lambda x: 336 + 7 * math.sin(x / 47 + 1)
sea_c = lambda x: 398 + 9 * math.sin(x / 61)
for poly in strips(band(sea_a, sea_b), [(380, 360), (520, 540)]):
    spaces.append((6, poly))
for poly in strips(band(sea_b, sea_c), [(370, 350), (470, 500), (580, 560)]):
    spaces.append((7, poly))
for poly in strips(band(sea_c, lambda x: float(H)), [(330, 360), (500, 470)]):
    spaces.append((6, poly))
spaces.append((4, lens(348, 436, 314, 11)))
spaces.append((4, lens(360, 426, 354, 11)))
spaces.append((4, lens(372, 416, 382, 10)))
spaces.append((3, lens(440, 540, 432, 12)))
spaces.append((3, lens(556, 630, 460, 11)))
spaces.append((1, lens(560, 630, 388, 11)))

# A small boat with a coral hull and a cream sail.
spaces.append((9, [(470, 352), (556, 352), (542, 370), (482, 370)]))
spaces.append((3, [(512, 346), (512, 282), (548, 346)]))
spaces.append((2, [(506, 346), (506, 300), (482, 346)]))

# The headland: pine on top, warm cliffs below, and a village on the grass.
head = lambda x: 214 + 122 * (x / 330) ** 1.7 + 5 * math.sin(x / 19)
ledge = lambda x: head(x) + 74 * (1 - (x / 330) ** 2) + 6 * math.sin(x / 23)
grass = curve(head, 0, 330) + list(reversed(curve(ledge, 0, 330)))
cliff = curve(ledge, 0, 330) + [(300, 382), (262, 432), (240, H), (0, H)]
for poly in strips(grass, [(120, 150), (230, 250)]):
    spaces.append((8, poly))
for poly in strips(cliff, [(70, 110), (170, 140), (250, 220)]):
    spaces.append((2, poly))
for x, w, h in [(30, 30, 26), (74, 34, 32), (124, 28, 24), (166, 32, 28)]:
    base = head(x + w / 2) + h + 16
    top = base - h
    spaces.append((3, [(x, base), (x, top), (x + w, top), (x + w, base)]))
    spaces.append((9, [(x - 5, top + 1), (x + w / 2, top - 16), (x + w + 5, top + 1)]))

spaces.append((3, lens(36, 150, 372, 12)))
spaces.append((3, lens(120, 220, 430, 12)))

# Rocks at the foot of the headland.
spaces.append((7, ellipse(262, 452, 40, 16, turn=-0.2, wobble=0.08)))
spaces.append((8, ellipse(322, 468, 26, 11, turn=0.15, wobble=0.1)))


def rasterize():
    ids = Image.new("I", (W * 2, H * 2), -1)
    draw = ImageDraw.Draw(ids)
    for i, (_, poly) in enumerate(spaces):
        draw.polygon([(x * 2, y * 2) for x, y in poly], fill=i)
    return np.array(ids)


def chamfer(mask):
    """Distance in pixels from each pixel in mask to the nearest pixel outside it."""
    inf = 10 ** 6
    d = np.where(mask, inf, 0).astype(np.float64)
    h, w = d.shape
    d = np.pad(d, 1, constant_values=0)
    r2 = math.sqrt(2)
    for y in range(1, h + 1):
        row, up = d[y], d[y - 1]
        np.minimum(row[1:-1], up[1:-1] + 1, out=row[1:-1])
        np.minimum(row[1:-1], up[:-2] + r2, out=row[1:-1])
        np.minimum(row[1:-1], up[2:] + r2, out=row[1:-1])
        for x in range(1, w + 1):
            if row[x] > row[x - 1] + 1:
                row[x] = row[x - 1] + 1
    for y in range(h, 0, -1):
        row, down = d[y], d[y + 1]
        np.minimum(row[1:-1], down[1:-1] + 1, out=row[1:-1])
        np.minimum(row[1:-1], down[:-2] + r2, out=row[1:-1])
        np.minimum(row[1:-1], down[2:] + r2, out=row[1:-1])
        for x in range(w, 0, -1):
            if row[x] > row[x + 1] + 1:
                row[x] = row[x + 1] + 1
    return d[1:-1, 1:-1]


def labels(ids):
    out = {}
    for i in range(len(spaces)):
        ys, xs = np.nonzero(ids == i)
        if len(xs) == 0:
            continue
        y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
        sub = ids[y0:y1, x0:x1] == i
        dist = chamfer(sub)
        y, x = np.unravel_index(np.argmax(dist), dist.shape)
        out[i] = ((x0 + x) / 2, (y0 + y) / 2, dist[y, x] / 2, int(sub.sum()) / 4)
    return out


def path(poly):
    pts = " ".join(f"{x:.1f},{y:.1f}" for x, y in poly)
    return "M" + pts.replace(" ", "L", 1).replace(" ", " L") + "Z"


def svg():
    found = labels(rasterize())
    small = [i for i in range(len(spaces)) if i not in found or found[i][2] < 5.5]
    if small:
        raise SystemExit(f"Spaces too small to number, change the scene: {small}")
    keep = list(range(len(spaces)))
    paint = {n: hexa for n, _, hexa in COLORS}
    lines = [
        f'<svg class="board" viewBox="0 0 {W} {H}" role="group" aria-label="A picture of a harbour at golden hour, '
        f'cut into {len(keep)} numbered spaces" xmlns="http://www.w3.org/2000/svg">',
        '<defs><filter id="bloom" x="-10%" y="-10%" width="120%" height="120%">'
        '<feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="4" result="n"/>'
        '<feDisplacementMap in="SourceGraphic" in2="n" scale="16" xChannelSelector="R" yChannelSelector="G"/>'
        '</filter></defs>',
        f'<rect class="paper" width="{W}" height="{H}"/>',
    ]
    numbers = []
    for k, i in enumerate(keep):
        n, poly = spaces[i]
        x, y, r, area = found[i]
        size = max(9.5, min(17, r * 0.95))
        lines.append(f'<path class="space" id="s{k}" data-n="{n}" d="{path(poly)}"/>')
        numbers.append(f'<text class="num" data-for="s{k}" x="{x:.1f}" y="{y:.1f}" font-size="{size:.1f}" data-room="{r:.1f}">{n}</text>')
    lines.append('<g class="numbers" aria-hidden="true">' + "".join(numbers) + "</g>")
    lines.append("</svg>")
    tray = ['<ol class="tray" aria-label="Paints">']
    for n, name, hexa in COLORS:
        tray.append(
            f'<li><button class="well" type="button" data-n="{n}" style="--paint:{hexa}" '
            f'aria-label="{n}, {name}"><span>{n}</span></button></li>'
        )
    tray.append("</ol>")
    return "\n".join(lines), "\n".join(tray), len(keep)


def main():
    board, tray, count = svg()
    page = ROOT / "index.html"
    html = page.read_text()
    html = re.sub(r"(<!-- board:start -->).*?(<!-- board:end -->)", lambda m: m[1] + "\n" + board + "\n" + m[2], html, flags=re.S)
    html = re.sub(r"(<!-- tray:start -->).*?(<!-- tray:end -->)", lambda m: m[1] + "\n" + tray + "\n" + m[2], html, flags=re.S)
    page.write_text(html)
    share = ROOT / "assets/share/source.html"
    text = share.read_text()
    text = re.sub(r"(<!-- board:start -->).*?(<!-- board:end -->)", lambda m: m[1] + "\n" + board + "\n" + m[2], text, flags=re.S)
    share.write_text(text)
    print(f"{count} spaces, {len(COLORS)} paints")


if __name__ == "__main__":
    main()
