"""Draws every wall, floor and ground texture and packs them into assets/textures.webp (8 x 5 tiles of 512 px)
and assets/thumbs.webp (the same grid at 224 px, for the cards).

Run:  python tools/make_textures.py            (needs numpy and pillow)
Light is painted into the pictures here, once, so the game itself does no lighting work for them.
The order of TILES must match LAYERS in js/surfaces.js.
"""
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

S, OUT = 1024, 512
Y, X = np.mgrid[0:S, 0:S].astype(np.float32) / S
ROOT = Path(__file__).resolve().parent.parent


def rgb(h): return np.array([(h >> 16) & 255, (h >> 8) & 255, h & 255], np.float32) / 255
def lerp(a, b, t): return a + (b - a) * t
def clamp(a, lo=0.0, hi=1.0): return np.clip(a, lo, hi)
def step(a, b, x): t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t)
def mixc(c1, c2, t): return rgb(c1)[None, None] * (1 - t[..., None]) + rgb(c2)[None, None] * t[..., None]
def flat(c): return np.broadcast_to(rgb(c), (S, S, 3)).copy()


def blur(a, sigma):
    """Gaussian blur that wraps round the edges, so every texture tiles."""
    f = np.fft.fftfreq(S) * S
    k = np.exp(-2 * (np.pi * sigma / S) ** 2 * (f[:, None] ** 2 + f[None, :] ** 2))
    return np.fft.ifft2(np.fft.fft2(a) * k).real.astype(np.float32)


def noise(seed, beta=2.0, lo=1, hi=400, sx=1.0, sy=1.0):
    """Tiling cloud noise, 0..1. Higher beta is smoother; sx / sy > 1 stretches it along x / y."""
    r = np.random.default_rng(seed)
    f = np.fft.fftfreq(S) * S
    q = np.hypot(f[:, None] * sy, f[None, :] * sx)
    amp = np.where((q >= lo) & (q <= hi), 1 / np.maximum(q, 1) ** (beta / 2 + .5), 0)
    a = np.fft.ifft2(np.fft.fft2(r.standard_normal((S, S))) * amp).real
    a = (a - a.mean()) / (a.std() + 1e-9)
    return clamp(a * .2 + .5).astype(np.float32)


def cells(n, seed, jitter=.8, wx=None, wy=None, m=None):
    """Tiling cell pattern on a jittered n x m grid: nearest distance, second nearest, cell id, offset to the centre."""
    m = m or n
    r = np.random.default_rng(seed)
    jx, jy = r.random((m, n)) * jitter + (1 - jitter) / 2, r.random((m, n)) * jitter + (1 - jitter) / 2
    px, py = (X + (0 if wx is None else wx)) * n, (Y + (0 if wy is None else wy)) * m
    ix, iy = np.floor(px).astype(int), np.floor(py).astype(int)
    f1 = np.full((S, S), 9., np.float32); f2 = f1.copy(); cid = np.zeros((S, S), int); ox = np.zeros((S, S), np.float32); oy = ox.copy()
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            cx, cy = ix + dx, iy + dy; a, b = cx % n, cy % m
            ux, uy = px - (cx + jx[b, a]), py - (cy + jy[b, a])
            d = np.hypot(ux, uy); near = d < f1
            f2 = np.where(near, f1, np.minimum(f2, d)); cid = np.where(near, b * n + a, cid)
            ox = np.where(near, ux, ox); oy = np.where(near, uy, oy); f1 = np.where(near, d, f1)
    return f1, f2, cid, ox, oy


def per_cell(cid, seed, lo=0., hi=1.):
    v = np.random.default_rng(seed).random(cid.max() + 1); return (lo + v[cid] * (hi - lo)).astype(np.float32)


def relief(alb, h, depth=6., amb=.45, dif=.75, spec=0., gloss=20., lx=-.55, ly=-.6, lz=.6):
    """Light a height map from the top left and paint the result over the colour."""
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * depth * S / 100
    gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * depth * S / 100
    inv = 1 / np.sqrt(gx * gx + gy * gy + 1); nx, ny, nz = -gx * inv, -gy * inv, inv
    L = np.array([lx, ly, lz]); L = L / np.linalg.norm(L)
    d = clamp(nx * L[0] + ny * L[1] + nz * L[2])
    out = alb * (amb + dif * d)[..., None]
    if spec:
        H = L + np.array([0, 0, 1]); H = H / np.linalg.norm(H)
        out = out + (spec * clamp(nx * H[0] + ny * H[1] + nz * H[2]) ** gloss)[..., None]
    return out


def strokes(img, n, length, width, cols, seed, angle, spread=.4, curl=0., taper=True):
    """Short hairs drawn dark to light, wrapped at the edges. angle(x, y) gives the way they lie."""
    im = Image.fromarray((clamp(img) * 255).astype(np.uint8)); d = ImageDraw.Draw(im); r = np.random.default_rng(seed)
    for i in range(n):
        x, y = r.random() * S, r.random() * S; a = angle(x / S, y / S) + r.normal() * spread; L = length * (.6 + .8 * r.random())
        t = i / n; c = cols[min(len(cols) - 1, int(t * len(cols)))]; k = .82 + .36 * r.random()
        c = tuple(int(min(255, v * 255 * k)) for v in rgb(c)); pts = [(x, y)]; b = r.normal() * curl
        for _ in range(4):
            a += b; x += np.cos(a) * L / 4; y += np.sin(a) * L / 4; pts.append((x, y))
        for ox in (-S, 0, S):
            for oy in (-S, 0, S):
                if any(-20 < p[0] + ox < S + 20 and -20 < p[1] + oy < S + 20 for p in (pts[0], pts[-1])):
                    q = [(p[0] + ox, p[1] + oy) for p in pts]; d.line(q[:3], fill=c, width=width); d.line(q[2:], fill=c, width=max(1, width - 1) if taper else width)
    return np.asarray(im).astype(np.float32) / 255


def grid(nx, ny, gap, offset=0.):
    """Brick or tile grid: distance inside each tile edge (0 in the joint), tile id, position inside the tile."""
    v = Y * ny; j = np.floor(v).astype(int); u = X * nx + (j % 2) * offset; i = np.floor(u).astype(int) % nx
    fu, fv = u - np.floor(u), v - j
    e = np.minimum(np.minimum(fu, 1 - fu) / nx, np.minimum(fv, 1 - fv) / ny)
    return step(gap, gap * 1.8, e), j * nx + i, fu, fv


# ---------------------------------------------------------------- the 28 texture words
def smooth():
    w = noise(2, 3, 1, 12); v = np.abs(noise(3, 2.6, 1, 60) + (w - .5) * .6 - .5); v2 = np.abs(noise(4, 2.4, 2, 90) - .5)
    return mixc(0xf3f1ec, 0x9aa0a8, clamp((1 - step(0, .03, v)) * .6 + (1 - step(0, .012, v2)) * .22)) * (.97 + .05 * noise(5, 3)[..., None])

def rough():
    f1, f2, *_ = cells(9, 15, .9, (noise(16, 2, 3, 80) - .5) * .16, (noise(17, 2, 3, 80) - .5) * .16); h = noise(11, 1.5, 3) * .8 + noise(12, .7, 20) * .3 + blur(clamp(f2 - f1), 4) * .5; pits = step(.6, .72, noise(13, 1.2, 8, 70)); h = h - pits * .25
    return relief(mixc(0x9a8f82, 0xd0c5b4, noise(14, 1.6)) * (1 - .4 * pits)[..., None], h, 5.2, .32, 1.0)

def grainy():
    f1, f2, c, *_ = cells(74, 21, .95); t = per_cell(c, 22); h = clamp(1 - f1 * 1.15) ** .6
    a = mixc(0xc79a56, 0xf3d9a0, t); a = np.where((per_cell(c, 23) > .93)[..., None], rgb(0x7c5a34), a); a = np.where((per_cell(c, 24) > .95)[..., None], rgb(0xfffaf0), a)
    return relief(a, h * .16, 5, .42, .85, .12, 30)

def bumpy():
    f1, f2, c, *_ = cells(8, 31, .55); r = clamp(1 - f1 / .56); h = np.sqrt(clamp(1 - (1 - r) ** 2)) * step(0, .12, f2 - f1)
    a = mixc(0x9b9287, 0xe2d8c8, per_cell(c, 32)) * (.93 + .14 * noise(33, 1.2, 8)[..., None]); a = np.where((h < .06)[..., None], rgb(0x5d554c), a)
    return relief(a, blur(h, 5) * 1.0, 2.6, .34, .95, .15, 24)

def glossy():
    e, c, u, v = grid(4, 4, .006); a = mixc(0x0f8f9c, 0x18a9b4, per_cell(c, 42)); sh = np.exp(-(((u - v) * 1.0 + .18) / .10) ** 2) * .55 + np.exp(-(((u - v) + .42) / .035) ** 2) * .4
    win = step(.06, .09, u) * step(.06, .09, v) * (1 - step(.30, .33, u)) * (1 - step(.24, .27, v)); a = a * (1.12 - .3 * v)[..., None] + (sh * .6 + win * .55)[..., None]
    rim = clamp(1 - np.minimum(np.minimum(u, 1 - u), np.minimum(v, 1 - v)) / .04) * .22; a = a + rim[..., None] * np.where((u + v < 1)[..., None], 1, -1)
    return a * e[..., None] + rgb(0xe8f0ef) * (1 - e)[..., None]

def fluffy():
    """Soft tufts: every tuft is a ball of fine hair that spreads out from its middle."""
    f1, f2, c, ox, oy = cells(5, 51, .8, (noise(52, 2, 3, 40) - .5) * .09, (noise(53, 2, 3, 40) - .5) * .09); t = np.arctan2(oy, ox); k = per_cell(c, 54, 0, 6.3); r = clamp(f1 / .8); fine = noise(55, 1.4, 12, 200)
    hair = .5 + .25 * np.sin(t * 23 + k * 5 + r * 5 + fine * 9) + .25 * np.sin(t * 41 - k * 3 - r * 4 + fine * 14); gap = step(0, .34, f2 - f1); lit = clamp(.62 + .42 * (1 - r) + .16 * (-ox - oy) + (hair - .5) * .3 * (r + .2)) * (.55 + .45 * gap)
    return mixc(0x7f86a8, 0xfffdf8, blur(clamp(lit * 1.08), 1.6))

def furry():
    st = step(.52, .6, noise(61, 3, 2, 9, 1, 3)); a = mixc(0x5a3115, 0x2a160b, st); w = noise(62, 3, 1, 5)
    ang = lambda x, y: 1.45 + (w[int(y * S) % S, int(x * S) % S] - .5) * 2.2
    a = strokes(a, 17000, 74, 4, [0x4c2811, 0x7d471d, 0xa9672b, 0xcf8a40, 0xe9ad62], 63, ang, .16, .07); return a * (1 - .5 * st[..., None]) * (.85 + .3 * noise(64, 3, 2, 12)[..., None])

def silky():
    w = noise(71, 4.5, 1, 3); f = 2 * np.pi * (3 * X + Y) + (w - .5) * 9; h = .5 + .32 * np.sin(f) + .18 * np.sin(2 * f + 1.3 + (noise(72, 4, 1, 4) - .5) * 5); h = blur(h, 6); k = clamp(h)
    return mixc(0x8d3f78, 0xf3a9cf, k ** 1.25) + (clamp((k - .72) / .28) ** 2 * .42)[..., None] + (np.sin(Y * S * np.pi / 2) * .010)[..., None]

def velvety():
    f = 2 * np.pi * 3 * X + (noise(81, 4.5, 1, 3) - .5) * 4; fold = .5 + .5 * np.sin(f); brush = noise(82, 3, 2, 16); t = clamp(.24 + .34 * fold + (brush - .5) * .45)
    a = mixc(0x3a062c, 0xc22c86, t) + (clamp(t - .55) * .35)[..., None] * rgb(0xff9ad0); return a * (.84 + .32 * noise(83, 0, 110, 500)[..., None])

def prickly():
    r = .5 + .5 * np.cos(X * 6 * 2 * np.pi); a = relief(mixc(0x1f4a26, 0x5b9a4a, r) * (.9 + .2 * noise(91, 1.5)[..., None]), r * .5, 3.2, .4, .8)
    im = Image.fromarray((clamp(a) * 255).astype(np.uint8)); d = ImageDraw.Draw(im); q = np.random.default_rng(92)
    for i in range(6):
        for j in range(7):
            cx, cy = i / 6 * S, (j + (i % 2) * .5) / 7 * S; ang = np.sort(q.random(11) * 2 * np.pi); L = 50 + q.random(11) * 34
            for ox in (-S, 0, S):
                for oy in (-S, 0, S):
                    x, y = cx + ox, cy + oy
                    if not (-90 < x < S + 90 and -90 < y < S + 90): continue
                    d.ellipse([x - 13, y - 13, x + 13, y + 13], fill=(214, 198, 150))
                    for t, l in zip(ang, L):
                        ex, ey = x + np.cos(t) * l, y + np.sin(t) * l; nx, ny = -np.sin(t) * 4, np.cos(t) * 4
                        d.polygon([(x + nx + 5, y + ny + 7), (x - nx + 5, y - ny + 7), (ex + 5, ey + 7)], fill=(20, 48, 26)); d.polygon([(x + nx, y + ny), (x - nx, y - ny), (ex, ey)], fill=(255, 246, 214))
    return np.asarray(im).astype(np.float32) / 255

def goo(seed, c1, c2, c3, n, spec):
    f1, f2, c, *_ = cells(n, seed, .9, (noise(seed + 1, 3, 1, 8) - .5) * .25, (noise(seed + 2, 3, 1, 8) - .5) * .25, m=max(2, n // 2)); h = blur(clamp(1 - f1), 14) * .9 + noise(seed + 3, 3.5, 1, 10) * .5
    g = clamp((h - .35) * 1.2); a = np.where((g < .5)[..., None], mixc(c1, c2, g * 2), mixc(c2, c3, g * 2 - 1)); b = blur(h, 3)
    q = np.random.default_rng(seed + 5)
    for _ in range(26):
        x, y, r = q.random(), q.random(), .006 + q.random() * .017; dx, dy = np.abs(X - x), np.abs(Y - y); dd = np.hypot(np.minimum(dx, 1 - dx), np.minimum(dy, 1 - dy)); b = b + np.sqrt(clamp(1 - (dd / r) ** 2)) * r * 3.2
    return relief(a, b, 3.4, .62, .55, spec, 42)

def sticky():
    """Honey: thick, golden, dripping down in layers."""
    q = np.random.default_rng(105); H = np.zeros((S, S), np.float32); shade = np.ones((S, S), np.float32); n = 5
    for layer in range(2):
        y = np.mod(Y - layer / 2, 1); u = np.mod(X * n + layer * .5, n); i = np.floor(u).astype(int); fu = u - i - .5; ln = (.16 + .27 * q.random(n))[i]; wd = (.27 + .12 * q.random(n))[i]
        reach = .07 + .035 * (np.abs(fu) * 2) ** 2 + np.where(np.abs(fu) < wd, ln + wd / n * (np.sqrt(clamp(1 - (fu / wd) ** 2)) - 1), 0); body = step(.42, .58, blur(np.where(y < reach, 1., 0.), 6)); th = blur(body, 15) * body
        sh = blur(np.roll(np.roll(body, 16, 0), 9, 1), 9); shade = np.where(body > .5, 1., shade * (1 - .5 * sh)); H = np.where(body > .02, np.maximum(th * 1.0 + .1 * layer, H * (1 - body)), H)
    a = mixc(0xb36408, 0xffc233, clamp(H * 1.05 + (noise(104, 3, 1, 9) - .5) * .4)) * shade[..., None]; b = blur(H, 4)
    for _ in range(26):
        x, yy, r = q.random(), q.random(), .006 + q.random() * .014; dx, dy = np.abs(X - x), np.abs(Y - yy); b = b + np.sqrt(clamp(1 - (np.hypot(np.minimum(dx, 1 - dx), np.minimum(dy, 1 - dy)) / r) ** 2)) * r * 4
    return relief(a, b, 2.8, .6, .55, .8, 26)

def slimy(): return goo(111, 0x1f5a12, 0x57b32a, 0xb7f25a, 7, .85)

def slippery():
    n = noise(121, 3, 1, 10); a = mixc(0x9fd3ee, 0xeffaff, n); w = noise(122, 2.5, 1, 20)
    sheen = np.exp(-((np.mod(X + Y + (w - .5) * .15, 1) - .3) / .09) ** 2) * .3 + np.exp(-((np.mod(X + Y + (w - .5) * .15, 1) - .52) / .03) ** 2) * .35; im = Image.new('L', (S, S)); d = ImageDraw.Draw(im); q = np.random.default_rng(123)
    for _ in range(26):
        x, y, t, L = q.random() * S, q.random() * S, q.random() * 6.3, 120 + q.random() * 380; pts = [(x + np.cos(t + k * .07) * L * k / 6, y + np.sin(t + k * .07) * L * k / 6) for k in range(7)]
        for ox in (-S, 0, S):
            for oy in (-S, 0, S): d.line([(px + ox, py + oy) for px, py in pts], fill=int(90 + q.random() * 120), width=2)
    s = blur(np.asarray(im).astype(np.float32) / 255, 1); return a * (.86 + .1 * n[..., None]) + (sheen + s * .5)[..., None]

def woven():
    n = 8; u, v = X * n, Y * n; i, j = np.floor(u), np.floor(v); fu, fv = u - i, v - j; over = (i + j) % 2 == 0
    ph = np.where(over, fv, fu); al = np.where(over, fu, fv); h = np.sqrt(clamp(1 - ((ph - .5) / .47) ** 2)) * (.45 + .55 * np.sin(np.pi * al)); fib = .5 + .5 * np.sin(ph * 2 * np.pi * 7)
    c = np.where(over, i * 0 + j + (i // 2) * 8, i + 64 + (j // 2) * 8).astype(int); a = mixc(0xa8743a, 0xe6bd80, clamp(per_cell(c, 131, .2, .8) + (fib - .5) * .35)); return relief(a, blur(h, 2) * .75, 3.4, .32, .9, .1, 20)

def woolly():
    n, m = 9, 12; u = X * n; i = np.floor(u); fu = u - i; s = np.abs(fu - .5) * 2; v = Y * m + s * .85; j = np.floor(v); fv = v - j; side = np.minimum(s, 1 - s) * 2
    h = np.sqrt(clamp(1 - ((fv - .5) / .52) ** 2)) * clamp(side * 2.2 + .25); fib = noise(141, .6, 40, 300)
    a = mixc(0x9e2430, 0xea5c5c, clamp(h * .8 + (fib - .5) * .9)); a = relief(a, blur(h, 3) * .8 + fib * .05, 3.2, .36, .85); return strokes(a, 2600, 30, 1, [0xd84a50, 0xf59a92], 142, lambda x, y: x * 91 + y * 53, 3, .4)

def ridged():
    p = X * 12; h = .5 + .5 * np.cos(p * 2 * np.pi); a = flat(0x7f9db3) * (.95 + .1 * noise(151, 2, 2, 60, 12, 1)[..., None]); return relief(a, h * .62, 3.0, .32, .95, .35, 14, ly=-.1)

def cracked():
    f1, f2, c, *_ = cells(5, 161, .85, (noise(162, 2, 3, 60) - .5) * .09, (noise(163, 2, 3, 60) - .5) * .09); g1, g2, *_ = cells(13, 164, .9, (noise(165, 2, 5, 60) - .5) * .05, (noise(166, 2, 5, 60) - .5) * .05)
    e = step(.015, .085, f2 - f1); e2 = step(.0, .05, g2 - g1) * .5 + .5; a = mixc(0xa9764a, 0xdcae7c, clamp(per_cell(c, 167, .2, .8) + (noise(168, 1.5) - .5) * .5)); h = blur(e, 5) * .55 + e2 * .12 + noise(169, 1, 8) * .1
    return relief(a, h, 3.4, .4, .85) * (.16 + .84 * e * (.6 + .4 * e2))[..., None]

def leathery():
    f1, f2, c, *_ = cells(30, 171, .95, (noise(172, 2, 3, 40) - .5) * .05, (noise(173, 2, 3, 40) - .5) * .05); cr = step(0, .22, f2 - f1); wr = step(0, .03, np.abs(noise(174, 3, 1, 14) - .5))
    a = mixc(0x7a4422, 0xa86a3a, noise(175, 2.6)) * (.84 + .16 * cr)[..., None]; return relief(a, blur(cr, 3) * .05 + blur(wr, 5) * .16 + noise(176, 3, 1, 8) * .5, 3.0, .45, .7, .32, 14) * (.86 + .14 * wr)[..., None]

def rubbery():
    n = 8; u, v = X * n, Y * n; fu, fv = u - np.floor(u) - .5, v - np.floor(v) - .5; d = np.hypot(fu, fv); h = 1 - step(.29, .36, d)
    a = flat(0x34373d) * (.92 + .16 * noise(181, 0, 100, 500)[..., None]); a = a + (h * .05)[..., None]; return relief(a, blur(h, 3) * .28, 3.6, .7, .55, .22, 10)

def spongy():
    h = np.ones((S, S), np.float32) * .9; q = np.random.default_rng(191)
    for n, r0 in ((5, .24), (9, .27), (17, .30), (30, .30)):
        f1, f2, c, *_ = cells(n, 192 + n, .9, (noise(193 + n, 2, 4, 60) - .5) * .02, (noise(194 + n, 2, 4, 60) - .5) * .02); r = per_cell(c, 195 + n, .1, 1.) * r0 * 1.3; h = np.minimum(h, .9 - np.sqrt(clamp(1 - (f1 / np.maximum(r, .01)) ** 2)) * r / n * 7)
    a = mixc(0xa86f08, 0xffd84f, clamp((h - .35) / .5)) * (.94 + .12 * noise(196, 1, 30)[..., None]); return relief(a, blur(h, 2), 2.6, .5, .65)

def scaly():
    n, m = 7, 10; H = np.zeros((S, S), np.float32); T = H.copy(); R = np.zeros((S, S), int)
    for k in range(-2, m + 3):                      # rows from the top down: each row tucks under the one above
        for off in range(-1, n + 1):
            u, v = (X - (off + .5 * (k % 2) + .5) / n) * n, (Y - k / m) * m / 1.9; d = np.hypot(u / .56, v); t = (d < 1) & (v > -.1) & (R == 0)
            H = np.where(t, 1 - d ** 3, H); T = np.where(t, d, T); R = np.where(t, 1 + (k % m) * n + off % n, R)
    a = mixc(0x0c5a5e, 0x37c3a4, clamp(1.1 - T + (per_cell(R, 201) - .5) * .4)); rim = step(.86, .97, T); a = a * (1 - .62 * rim[..., None]) + (step(.7, .84, T) * (1 - rim) * .28)[..., None] * rgb(0xd9ffe9)
    return relief(a, blur(H, 3) * .4, 2.4, .5, .65, .35, 22)

def jagged():
    """Rows of broken rock with sharp, uneven points."""
    im = Image.new('RGB', (S, S), (44, 50, 60)); d = ImageDraw.Draw(im); q = np.random.default_rng(211); rows = 7
    for j in range(-2, rows + 3):
        r = np.random.default_rng(300 + j % rows); x = 0.; pts = []
        while x < S - 40: pts.append((x, r.random())); x += 46 + r.random() * 92
        for k, (x0, h) in enumerate(pts):
            x1 = pts[k + 1][0] if k + 1 < len(pts) else S; base = (j + 1.25) / rows * S; top = base - S / rows * (.75 + 1.25 * h); tip = x0 + (x1 - x0) * (.2 + .6 * r.random()); lean = (r.random() - .5) * 46; tone = .78 + .3 * r.random(); mid = x0 + (x1 - x0) * (.35 + .3 * r.random())
            for ox in (-S, 0, S):
                L = lambda c, v=tone: tuple(int(min(255, z * v)) for z in c)
                d.polygon([(x0 - 16 + ox, base + 40), (tip + lean + ox, top), (mid + ox, base + 40)], fill=L((176, 188, 202))); d.polygon([(mid + ox, base + 40), (tip + lean + ox, top), (x1 + 16 + ox, base + 40)], fill=L((82, 92, 108)))
                d.polygon([(x0 - 16 + ox, base + 40), (tip + lean + ox, top), (x0 + (mid - x0) * .3 + ox, base + 40)], fill=L((214, 222, 232)))
    a = np.asarray(im).astype(np.float32) / 255; return a * (.86 + .28 * noise(214, 1.2, 6)[..., None])

def flaky():
    n = noise(221, 2.1, 3, 40) + (noise(222, 1.2, 20, 200) - .5) * .16; m = step(.5, .512, n); near = step(.5, .58, n); a = mixc(0x6e4a30, 0x9a6d47, noise(223, 1.4, 2, 300, 1, 9)) * (1 - m)[..., None] + (flat(0x8fc4d8) * (.92 + .12 * noise(224, 2)[..., None])) * m[..., None]
    a = a + ((1 - near) * m * .2)[..., None]; sh = clamp(np.roll(np.roll(m, 9, 0), 9, 1) - m) * .55; ck = np.abs(noise(225, 2.2, 3, 60) - .5); a = a * (1 - (1 - step(0, .012, ck)) * m * .5)[..., None]; return relief(a * (1 - blur(sh, 2))[..., None], blur(m, 1.5) * .22, 3.6, .5, .7)

def padded():
    n = 4; a_, b_ = (X + Y) * n, (X - Y) * n; h = (np.abs(np.sin(a_ * np.pi)) * np.abs(np.sin(b_ * np.pi))) ** .55; a = relief(mixc(0xc88a9a, 0xf6cdd2, h), h * 1.1, 2.4, .36, .85, .22, 12)
    u, v = a_ - np.round(a_), b_ - np.round(b_); d = np.hypot(u, v); bt = 1 - step(.075, .1, d); ring = (1 - step(.1, .2, d)) * .45; a = a * (1 - ring)[..., None]; return a * (1 - bt)[..., None] + rgb(0xd98aa2) * bt[..., None]

def coarse():
    n = 26; wx, wy = (noise(231, 2, 2, 30) - .5) * .02, (noise(232, 2, 2, 30) - .5) * .02; u, v = (X + wx) * n, (Y + wy) * n; i, j = np.floor(u), np.floor(v); fu, fv = u - i, v - j; over = (i + j) % 2 == 0; tu, tv = per_cell((i % n).astype(int), 233, .28, .5), per_cell((j % n).astype(int), 234, .28, .5)
    w, wd = np.where(over, fv, fu), np.where(over, tv, tu); al = np.where(over, fu, fv); h = np.sqrt(clamp(1 - ((w - .5) / wd) ** 2)) * (.5 + .5 * np.sin(np.pi * al)); fib = noise(235, .4, 60, 400)
    a = mixc(0x6d5230, 0xcfae78, clamp(h * .9 + (fib - .5) * .8)); a = relief(a, h * .3 + fib * .06, 3.4, .4, .8); return strokes(a, 700, 40, 2, [0xb89560, 0xe0c696], 236, lambda x, y: x * 71 + y * 37, 3, .25)

def wrinkled():
    h = np.zeros((S, S), np.float32); q = np.random.default_rng(241); wx, wy = noise(242, 3, 1, 6) - .5, noise(243, 3, 1, 6) - .5
    for n, amp in ((3, 1.), (5, .7), (8, .4)):                      # creases where two flat folds of paper meet
        for s in range(2):
            f1, f2, c, ox, oy = cells(n, 244 + n * 3 + s, 1., wx * .15, wy * .15); t = per_cell(c, 245 + n + s, 0, 6.3); h = h + amp * np.abs(ox * np.cos(t) + oy * np.sin(t)) / n * 1.2 + amp * .12 * clamp(f2 - f1) / n
    return relief(flat(0xf3e9d6) * (.97 + .05 * noise(249, 2)[..., None]), blur(h, 2.2), 7.5, .42, .78, .04, 10)

def polished():
    j = np.floor(Y * 5).astype(int); fy = Y * 5 - j; n = noise(253, 1.7, 2, 900, 16, 1); r = np.random.default_rng(254).random(5); fx = np.mod(X * 2 + r[j], 1); c = j * 2 + np.floor(np.mod(X * 2 + r[j], 2)).astype(int); a = mixc(0x4a1f0c, 0x9c5224, clamp(n * 1.1 - .05 + (per_cell(c, 255) - .5) * .35))
    joint = np.minimum(np.minimum(fy, 1 - fy) / 5, np.minimum(fx, 1 - fx) / 2); a = a * (.45 + .55 * step(0, .003, joint))[..., None]; w = (noise(256, 4, 1, 3) - .5) * .16; q = np.mod(X + Y + w, 1)
    return a + (np.exp(-((q - .35) / .10) ** 2) * .34 + np.exp(-((q - .6) / .025) ** 2) * .22)[..., None] * rgb(0xfff0dc)

def splintery():
    n = noise(261, 1.3, 2, 900, 1, 18); j = np.floor(X * 5).astype(int); fx = X * 5 - j; ck = step(.60, .68, noise(262, 1.5, 3, 500, 1, 30)); a = mixc(0x6d5c4a, 0xc0aa88, clamp(n * 1.2 - .1 + (per_cell(j, 263) - .5) * .3)); e = step(0, .04, np.minimum(fx, 1 - fx)); a = relief(a, n * .4 - ck * .5 + e * .3, 3.2, .42, .8) * (1 - .6 * ck)[..., None] * (.3 + .7 * e)[..., None]
    im = Image.fromarray((clamp(a) * 255).astype(np.uint8)); d = ImageDraw.Draw(im); q = np.random.default_rng(264)
    for _ in range(64):                                             # sharp slivers of wood lifting off the boards
        x, y, L, w, t = q.random() * S, q.random() * S, 60 + q.random() * 120, 5 + q.random() * 7, (q.random() - .5) * .5; ex, ey = x + np.sin(t) * L, y - np.cos(t) * L
        for ox in (-S, 0, S):
            for oy in (-S, 0, S):
                if not (-200 < x + ox < S + 200 and -200 < y + oy < S + 200): continue
                d.polygon([(x - w + ox + 9, y + oy + 5), (x + w + ox + 9, y + oy + 5), (ex + ox + 13, ey + oy + 12)], fill=(38, 28, 20)); d.polygon([(x - w + ox, y + oy), (x + w + ox, y + oy), (ex + ox, ey + oy)], fill=(222, 190, 136)); d.polygon([(x - w + ox, y + oy), (x - w * .2 + ox, y + oy), (ex + ox, ey + oy)], fill=(250, 228, 184))
    return np.asarray(im).astype(np.float32) / 255

# ---------------------------------------------------------------- plain floors, wall tiles and the ground outside
def oak():
    n = noise(301, 1.7, 2, 900, 16, 1); j = np.floor(Y * 8).astype(int); fy = Y * 8 - j; r = np.random.default_rng(302).random(8); q = np.mod(X * 2 + r[j], 2); fx = q - np.floor(q); c = j * 2 + np.floor(q).astype(int); a = mixc(0xb08a5c, 0xddbd92, clamp(n + (per_cell(c, 303) - .5) * .35)); joint = np.minimum(np.minimum(fy, 1 - fy) / 8, np.minimum(fx, 1 - fx) / 2); return a * (.6 + .4 * step(0, .0028, joint))[..., None]

def tiles(seed, n, m, c1, c2, grout, gap, off=0.):
    e, c, u, v = grid(n, m, gap, off); a = mixc(c1, c2, per_cell(c, seed)) * (.98 + .04 * noise(seed + 1, 2)[..., None]); return a * e[..., None] + rgb(grout) * (1 - e)[..., None]

def porcelain(): return tiles(311, 3, 3, 0xdad2c5, 0xe4ddd1, 0xc0b6a7, .0022)
def bathfloor(): return tiles(321, 5, 5, 0xe2e6e4, 0xf0f1ee, 0xb5bab6, .003)
def walltile(): return tiles(331, 4, 8, 0xeaf1f1, 0xf7faf9, 0xbfcaca, .0024, .5)
def grass(): return strokes(mixc(0x3f6d2a, 0x5f9440, noise(341, 1.6)), 16000, 26, 3, [0x477a2e, 0x5a8f3a, 0x6da548, 0x82b85a], 342, lambda x, y: -1.57, .5, .1)
def pavers(): return tiles(351, 2, 2, 0xcfc8ba, 0xdad4c8, 0xa59d8f, .004) * (.95 + .1 * noise(352, .8, 10)[..., None])
def gravel():
    f1, f2, c, *_ = cells(44, 361, .95); return relief(mixc(0xb09d79, 0xeadfc8, per_cell(c, 362)), clamp(1 - f1) * .2, 4, .45, .8)
def concrete(): return tiles(371, 2, 2, 0xbdbab3, 0xc6c3bc, 0x98948b, .003) * (.94 + .12 * noise(372, 1.1, 3)[..., None])
def water():
    f1, f2, *_ = cells(6, 381, .9, (noise(382, 3, 1, 10) - .5) * .1, (noise(383, 3, 1, 10) - .5) * .1); w = 1 - step(0, .16, f2 - f1); return mixc(0x2aa3bd, 0xb9f4fa, clamp(blur(w, 4) * .85 + (noise(384, 3, 1, 8) - .5) * .35))
def white(): return np.ones((S, S, 3), np.float32)


TILES = [white, smooth, rough, grainy, bumpy, glossy, fluffy, furry, silky, velvety, prickly, sticky, slimy, slippery, woven, woolly,
         ridged, cracked, leathery, rubbery, spongy, scaly, jagged, flaky, padded, coarse, wrinkled, polished, splintery,
         oak, porcelain, bathfloor, walltile, grass, pavers, gravel, concrete, water]


def render(name):
    a = clamp(globals()[name]()); a = np.concatenate([a, a[:64]], 0); a = np.concatenate([a, a[:, :64]], 1)
    k = OUT + 32; im = Image.fromarray((a * 255 + .5).astype(np.uint8)).resize((k, k), Image.LANCZOS)   # a wrapped margin keeps the resized edges seamless
    b = np.asarray(im)[16:16 + OUT, 16:16 + OUT]
    return name, b


if __name__ == '__main__':
    names = [f.__name__ for f in TILES]; only = sys.argv[1:]
    with ProcessPoolExecutor(6) as ex: done = dict(ex.map(render, only or names))
    if only:
        sheet = Image.new('RGB', (OUT * min(4, len(only)), OUT * ((len(only) + 3) // 4)))
        for i, n in enumerate(only): sheet.paste(Image.fromarray(done[n]), (i % 4 * OUT, i // 4 * OUT))
        sheet.save(ROOT / 'assets' / '_preview.png'); sys.exit()
    big, small = Image.new('RGB', (OUT * 8, OUT * 5), 'white'), Image.new('RGB', (224 * 8, 224 * 5), 'white')
    for i, n in enumerate(names):
        t = Image.fromarray(done[n]); big.paste(t, (i % 8 * OUT, i // 8 * OUT)); small.paste(t.resize((224, 224), Image.LANCZOS), (i % 8 * 224, i // 8 * 224))
    big.save(ROOT / 'assets' / 'textures.webp', quality=80, method=6); small.save(ROOT / 'assets' / 'thumbs.webp', quality=80, method=6)
    print(len(names), 'textures packed')
