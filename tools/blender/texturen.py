"""Erzeugt die kachelbaren Materialien aller Welten als zwei Bilder mit je 4x4 Kacheln.

farbe.webp   Farbe
relief.webp  R,G Oberflächennormale, B Rauheit
"""
import sys
import numpy as np
from PIL import Image, ImageDraw
from scipy.spatial import cKDTree

N = 512
rs = np.random.default_rng(7)
Y, X = np.mgrid[0:N, 0:N] / N


def lerp(a, b, t): return a + (b - a) * t
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def hexc(h): return np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])
def norm(a): return (a - a.min()) / (a.max() - a.min())


def noise(beta=2.0, lo=1, hi=200, sx=1.0, sy=1.0):
    """Kachelbares Rauschen: gefiltertes weißes Rauschen im Frequenzraum, 0..1."""
    f = np.fft.fft2(rs.standard_normal((N, N)))
    fy, fx = np.meshgrid(np.fft.fftfreq(N, 1 / N) * sy, np.fft.fftfreq(N, 1 / N) * sx, indexing='ij')
    k = np.hypot(fx, fy); k[0, 0] = 1
    amp = np.where((k >= lo) & (k <= hi), k ** (-beta / 2 - 0.5), 0); amp[0, 0] = 0
    r = np.fft.ifft2(f * amp).real
    return np.clip(r / (r.std() * 5) + 0.5, 0, 1)


def cells(n, jitter=None, stretch=1.0):
    """Kachelbares Voronoi: Abstand F1, F2 und Zellnummer."""
    p = rs.random((n, 2)) if jitter is None else jitter
    q = np.concatenate([p + [i, j] for i in (-1, 0, 1) for j in (-1, 0, 1)])
    d, i = cKDTree(q * [1, stretch]).query(np.stack([X.ravel(), Y.ravel() * stretch], 1), k=2)
    return d[:, 0].reshape(N, N), d[:, 1].reshape(N, N), (i[:, 0] % n).reshape(N, N)


def relief(h, s):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * s * N / 512; dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * s * N / 512
    l = np.sqrt(dx * dx + dy * dy + 1)
    return -dx / l, dy / l  # v zeigt nach oben


def cavity(h, r=6):
    """Vertiefungen dunkler: Höhe gegen ihren weichgezeichneten Mittelwert."""
    f = np.fft.fft2(h); k = np.hypot(*np.meshgrid(np.fft.fftfreq(N), np.fft.fftfreq(N), indexing='ij'))
    return h - np.fft.ifft2(f * np.exp(-2 * (np.pi * k * r) ** 2)).real


out = []
def layer(name, rgb, h, strength, rough, cav=0.0):
    rgb = np.broadcast_to(np.asarray(rgb, float), (N, N, 3)).copy()
    if cav: rgb *= np.clip(1 + cavity(h) * cav, 0.35, 1.35)[..., None]
    nx, ny = relief(h, strength)
    out.append((name, np.clip(rgb, 0, 1), np.stack([nx * 0.5 + 0.5, ny * 0.5 + 0.5, np.broadcast_to(rough, (N, N))], -1)))


def mix(c1, c2, t): return lerp(hexc(c1), hexc(c2), t[..., None])


def strokes(n, length, width, colors, back, spread=np.pi, base=0.0):
    """Viele kurze Halme übereinander, von dunkel (unten) nach hell (oben)."""
    S = 2; im = Image.new('RGB', (N * S, N * S), back); hm = Image.new('L', (N * S, N * S), 0); d, dh = ImageDraw.Draw(im), ImageDraw.Draw(hm)
    for i in range(n):
        f = i / n; x, y = rs.random(2) * N * S; a = base + (rs.random() - 0.5) * 2 * spread; l = length * (0.6 + rs.random() * 0.8) * S
        c = hexc(colors[rs.integers(len(colors))]) * (0.45 + 0.6 * f) * (0.88 + rs.random() * 0.24); c = tuple(int(v) for v in np.clip(c * 255, 0, 255))
        ex, ey = x + np.cos(a) * l, y + np.sin(a) * l; px, py = -np.sin(a) * width * S / 2, np.cos(a) * width * S / 2
        for ox in (-N * S, 0, N * S):
            for oy in (-N * S, 0, N * S):
                if not (-l < x + ox < N * S + l and -l < y + oy < N * S + l): continue
                q = [(x + px + ox, y + py + oy), (x - px + ox, y - py + oy), (ex + ox, ey + oy)]
                d.polygon(q, fill=c); dh.polygon(q, fill=int(60 + 195 * f))
    g = lambda m: np.asarray(m.resize((N, N), Image.BOX), float) / 255
    return g(im), g(hm)


# 0 glatt: feiner Putz, für Lack, Haut, Stoff
h = noise(1.2, 8); layer('glatt', 0.955 + 0.045 * noise(1.6, 3)[..., None] * np.ones(3), h, 0.5, 0.62 + 0.1 * h)
# 1 Rasen
c, h = strokes(15000, 17, 3.2, ['#6f9a3a', '#7da843', '#5d8a31', '#8bb04f', '#95ad55'], '#2c3d17')
c *= (0.86 + 0.28 * noise(2.4, 1, 12))[..., None]; layer('rasen', c, h, 2.2, 0.86)
# 2 Sand mit Windrippeln
w = noise(2.6, 1, 10); r = 0.5 + 0.5 * np.sin(2 * np.pi * (Y * 9 + X * 2 + (w - 0.5) * 2.6)); g = rs.random((N, N)); g = (g + np.roll(g, 1, 0) + np.roll(g, 1, 1)) / 3
h = r * 0.55 * ss(0.3, 0.6, noise(2.6, 1, 6)) + w * 0.8 + g * 0.09
layer('sand', mix('#d3b27c', '#ecd3a1', norm(h)) * (0.88 + 0.24 * g)[..., None], h, 5.5, 0.93, 0.35)
# 3 Fels: gebrochene Platten mit Rissen
wx = (noise(2.2, 2, 30) - 0.5) * 0.12
def warped(n, st):
    global X, Y
    ox, oy = X, Y; X, Y = X + wx, Y + np.roll(wx, 97, 0); r = cells(n, None, st); X, Y = ox, oy; return r
f1, f2, i1 = warped(26, 2.0); g1, g2, i2 = warped(150, 1.6)
h = 0.55 * rs.random(26)[i1] + 0.16 * rs.random(150)[i2] + 0.5 * noise(2.0, 2) + 0.12 * ss(0, 0.02, f2 - f1) + 0.05 * ss(0, 0.01, g2 - g1)
c = mix('#7d7a76', '#a9a49b', noise(1.8, 2)); c = lerp(c, hexc('#8d7f6c'), (0.5 * ss(0.5, 0.75, noise(2.4, 1, 20)))[..., None])
layer('fels', c, h, 5.0, 0.88, 0.9)
# 4 Schnee
h = noise(3.0, 1, 24) * 1.4 + 0.03 * noise(0.6, 60); layer('schnee', mix('#dfe9f5', '#fbfdff', norm(h)), h, 5.0, 0.5 + 0.35 * noise(0.4, 90))
# 5 Erdweg mit Kieseln
f1, f2, i = cells(420); keep = rs.random(420)[i] > 0.52; sz = 0.012 + 0.014 * rs.random(420)[i]; peb = np.where(keep, np.sqrt(np.clip(1 - (f1 / sz) ** 2, 0, 1)), 0)
h = 0.7 * noise(2.2, 2) + 0.2 * peb; c = mix('#8a6a48', '#b89468', noise(1.7, 2)); st = lerp(hexc('#8f8478'), hexc('#cbbfae'), rs.random(420)[i][..., None])
layer('weg', lerp(c, st, ss(0.05, 0.3, peb)[..., None]), h, 6.5, 0.92, 1.1)
# 6 Mauerwerk: unregelmäßige Quader im Verband
rows = 8; row = np.floor(Y * rows).astype(int); v = Y * rows - row; h = np.zeros((N, N)); tone = np.zeros((N, N)); edge = np.zeros((N, N)); wob = (noise(1.8, 4, 60) - 0.5) * 0.05
for r in range(rows):
    n = 4 + rs.integers(0, 2); cut = np.sort((np.arange(n) + rs.uniform(-0.22, 0.22, n)) / n + rs.random() / n) % 1; cut.sort(); m = row == r
    x = X + wob; d = np.min([np.abs((x - k + 0.5) % 1 - 0.5) for k in cut], 0); idx = np.searchsorted(cut, x % 1) % n; t = rs.random(n)
    e = np.minimum(d * rows, np.minimum(v, 1 - v) + wob * 4); edge[m] = e[m]; tone[m] = t[idx][m]
face = ss(0.02, 0.13, edge); h = face * (0.55 + 0.25 * tone) + 0.22 * noise(1.7, 6) * face
c = mix('#8e887f', '#c9c2b5', 0.65 * tone + 0.35 * noise(1.7, 3)); c = lerp(hexc('#6b645a'), c, face[..., None])
layer('mauer', c * 1.12, h, 5.0, 0.9, 0.5)
# 7 Holz: Maserung längs v, hell genug zum Einfärben
g = noise(1.5, 2, 220, 1.0, 14.0); ring = 0.5 + 0.5 * np.sin(2 * np.pi * (X * 5 + 1.6 * noise(2.6, 1, 30, 1.0, 5.0)))
h = 0.6 * g + 0.4 * ring; layer('holz', mix('#b9a284', '#f1e4cd', 0.6 * g + 0.4 * ring), h, 2.2, 0.68 + 0.16 * g, 0.4)
# 8 Dachziegel: überlappende Reihen
rows, cols = 8, 6; row = np.floor(Y * rows).astype(int); v = Y * rows - row; u = (X * cols + 0.5 * (row % 2)) % cols; ci = np.floor(u).astype(int); uf = u - ci
tone = rs.random((rows, cols))[row, ci]; low = 1 - 0.32 * (1 - (2 * uf - 1) ** 2) * 1.0; body = ss(0, 0.06, np.minimum(uf, 1 - uf)); h = (0.35 + 0.65 * v) * body * (0.9 + 0.1 * tone) + 0.05 * noise(1.4, 8)
c = (0.62 + 0.3 * tone + 0.1 * noise(1.6, 3)) * (0.45 + 0.55 * ss(0.0, 0.2, v)) * (0.6 + 0.4 * body)
layer('ziegel', c[..., None] * np.ones(3), h, 3.6, 0.72)
# 9 Rinde
f1, f2, i = cells(70, None, 0.28); h = ss(0, 0.05, f2 - f1) * 0.7 + 0.5 * noise(1.7, 3, 200, 1.0, 3.0); layer('rinde', mix('#6b5a48', '#c4b199', norm(h)), h, 6.0, 0.94, 0.8)
# 10 Geflecht
k = 12; a, b = X * k, Y * k; over = (np.floor(a) + np.floor(b)) % 2; bu = np.sin(np.pi * (a % 1)); bv = np.sin(np.pi * (b % 1))
h = np.where(over > 0, bv ** 0.6 * (0.55 + 0.45 * bu), bu ** 0.6 * (0.55 + 0.45 * bv)); layer('geflecht', (0.5 + 0.5 * h * (0.85 + 0.15 * noise(1.2, 6)))[..., None] * np.ones(3), h, 6.0, 0.75)
# 11 Blatt: Mittelrippe und Adern, je Kachel ein Blatt
vein = 1 - ss(0, 0.035, np.abs(X - 0.5)); side = 1 - ss(0, 0.16, np.abs(((Y + np.abs(X - 0.5) * 0.8) * 7) % 1 - 0.5)); n = noise(1.8, 3)
layer('blatt', (0.8 + 0.14 * n + 0.12 * vein + 0.05 * side)[..., None] * np.ones(3), 0.4 * n + 0.3 * vein, 1.6, 0.58)
# 12 Acker: Pflanzreihen auf Erde
rowp = 0.5 + 0.5 * np.cos(2 * np.pi * (X * 8 + (noise(2, 3, 40) - 0.5) * 0.3)); f1, f2, i = cells(900); pl = ss(0.28, 0.75, rowp) * ss(0.028, 0.006, f1); soil = mix('#6d5236', '#927150', noise(1.6, 3))
gr = lerp(hexc('#5f8433'), hexc('#9fb45a'), rs.random(900)[i][..., None]); h = rowp * 0.5 + pl * 0.5 + 0.1 * noise(1.4, 10); layer('acker', lerp(soil, gr, pl[..., None]), h, 4.0, 0.92, 0.4)
# 13 Dielen
k = 5; bi = np.floor(X * k).astype(int); bf = X * k - bi; shift = rs.random(k)[bi]; end = np.minimum((Y + shift) % 1, 1 - (Y + shift) % 1); g = noise(1.5, 2, 220, 1.0, 14.0); gap = np.minimum(ss(0.0, 0.03, np.minimum(bf, 1 - bf)), ss(0, 0.004, end))
nail = np.zeros((N, N)); 
for nx in (0.22, 0.78): nail = np.maximum(nail, ss(0.0075, 0.005, np.hypot((bf - nx) / k, end - 0.022)))
c = mix('#a5743f', '#d9ab70', 0.7 * g + 0.3 * rs.random(k)[bi]) * (0.25 + 0.75 * gap)[..., None]; layer('dielen', lerp(c, hexc('#4b4540'), nail[..., None]), gap * 0.6 + 0.2 * g, 3.2, 0.6 + 0.2 * g)
# 14 Wasser: Wellen als Relief, Schaumnetz als Farbe
h = noise(2.6, 2, 40) + 0.4 * noise(2.0, 8, 90); f1, f2, i = cells(60); X0 = ss(0.05, 0.0, f2 - f1 - 0.03 * noise(1.4, 4)); layer('wasser', (X0 * (0.35 + 0.65 * noise(1.6, 3)))[..., None] * np.ones(3), h, 7.0, 0.1)
# 15 leuchtend
layer('leuchtet', np.ones(3), np.zeros((N, N)), 0, 0.5)

ziel = sys.argv[-1]
for name, k, q in (('farbe', 1, 84), ('relief', 2, 88)):
    im = np.zeros((N * 4, N * 4, 3))
    for i, l in enumerate(out): im[(i // 4) * N:(i // 4 + 1) * N, (i % 4) * N:(i % 4 + 1) * N] = l[k]
    Image.fromarray((im * 255 + 0.5).astype('uint8')).save(f'{ziel}/{name}.webp', quality=q, method=6)
print([l[0] for l in out])
