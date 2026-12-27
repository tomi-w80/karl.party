"""Dino-Vulkan: Saurier, Urwald, Vulkan und das Feld für „Der Boden ist Lava“."""
from organisch import *  # noqa: F403
from modelle import baum, busch, halme, steine

LAVA = '#ff7a24'


def krallen(m, x, y, z, s=1.0, n=3, r=0.03):
    for i in range(n): dx = (i - (n - 1) / 2) * 0.085 * s; m.rohr([(x + dx, y, z + 0.03 * s), (x + dx * 1.3, y - 0.07 * s, z + 0.035 * s), (x + dx * 1.4, y - 0.13 * s, z)], [r * s, r * 0.75 * s, 0.004], 'glatt', '#2f261f', 5)


def trex():
    seed(201); m = Modell(); k = kette((0, 2.15, 1.42, 0.03), (0, 1.6, 1.3, 0.1), (0, 0.95, 1.25, 0.21), (0, 0.4, 1.28, 0.34), (0, -0.1, 1.34, 0.41), (0, -0.52, 1.5, 0.35), (0, -0.78, 1.78, 0.24), (0, -0.95, 1.98, 0.23))
    k += kette((0, -1.0, 2.06, 0.23), (0, -1.3, 2.03, 0.18), (0, -1.6, 1.98, 0.13)) + spiegel(kette((0.1, -0.98, 2.2, 0.075), (0.1, -1.2, 2.17, 0.06), (0.07, -1.5, 2.08, 0.045))) + kette((0, -0.92, 1.83, 0.14), (0, -1.2, 1.72, 0.1), (0, -1.48, 1.68, 0.075))
    k += spiegel(kette((0.27, 0.08, 1.2, 0.27), (0.33, -0.14, 0.82, 0.18), (0.34, 0.16, 0.44, 0.095), (0.34, 0.08, 0.14, 0.085), (0.34, -0.1, 0.07, 0.085)) + kette((0.25, -0.58, 1.4, 0.09), (0.31, -0.74, 1.24, 0.055), (0.29, -0.86, 1.28, 0.04)))
    for dx in (-0.09, 0, 0.09): k += spiegel(kette((0.34 + dx * 0.4, -0.05, 0.07, 0.06), (0.34 + dx * 1.5, -0.27, 0.05, 0.045)))
    guss(m, k, fell('#6f7a38', '#d9c68c', '#39431f', streif=8.0, grenze=0.05), 0.042, 4, 5200)
    m.rohr([(0, -1.02, 1.89), (0, -1.3, 1.85), (0, -1.52, 1.82)], [0.1, 0.095, 0.05], 'glatt', '#7a2a28', 8)
    for sg in (-1, 1):
        auge(m, sg * 0.165, -1.2, 2.13, 0.05, '#f0b01e', True); krallen(m, sg * 0.34, -0.29, 0.03, 1.1); m.ball((sg * 0.06, -1.7, 2.04), 0.018, 'glatt', '#1c1810', 1)
        for i in range(7): y = -1.08 - i * 0.082; x = sg * (0.155 - i * 0.012); m.rohr([(x, y, 1.9 - i * 0.004), (x * 0.96, y - 0.01, 1.8 + (i % 2) * 0.02)], [0.022, 0.003], 'glatt', '#f4ecd6', 5)
        for i in range(5): y = -1.12 - i * 0.085; x = sg * (0.085 - i * 0.007); m.rohr([(x, y, 1.77 - i * 0.012), (x, y, 1.85 - i * 0.01)], [0.018, 0.003], 'glatt', '#f4ecd6', 5)
    return m.fertig(0.8, 0.6)


def langhals():
    seed(202); m = Modell(); k = [(0, 0.1, 1.25, 0.46, 0.75, 0.5)] + kette((0, 2.7, 0.85, 0.025), (0, 1.9, 0.95, 0.09), (0, 1.2, 1.15, 0.2), (0, 0.6, 1.3, 0.36), (0, -0.4, 1.4, 0.36), (0, -0.85, 1.75, 0.23), (0, -1.1, 2.3, 0.16), (0, -1.15, 2.95, 0.125), (0, -1.28, 3.35, 0.12)) + kette((0, -1.32, 3.42, 0.135), (0, -1.55, 3.36, 0.1), (0, -1.68, 3.32, 0.085))
    k += spiegel(kette((0.27, -0.35, 1.1, 0.2), (0.31, -0.37, 0.6, 0.14), (0.31, -0.38, 0.1, 0.145)) + kette((0.27, 0.55, 1.1, 0.23), (0.31, 0.5, 0.6, 0.15), (0.31, 0.56, 0.1, 0.15)))
    guss(m, k, fell('#4f7f86', '#dfe0c4', '#2e5662', freq=3.2, grenze=0.1), 0.05, 5, 4600)
    for sg in (-1, 1):
        auge(m, sg * 0.105, -1.4, 3.47, 0.034, '#3a2414'); m.ball((sg * 0.035, -1.75, 3.37), 0.014, 'glatt', '#1c2422', 1); m.rohr([(sg * 0.02, -1.765, 3.29), (sg * 0.07, -1.68, 3.28), (sg * 0.085, -1.55, 3.3)], 0.008, 'glatt', '#25383a', 4)
        for y in (-0.5, 0.43):
            for i in range(3): m.ball((sg * 0.31 + (i - 1) * 0.085, y, 0.05), (0.04, 0.035, 0.05), 'glatt', '#d9d0b4', 1)
    return m.fertig(0.8, 0.6)


def dreihorn():
    seed(203); m = Modell(); k = [(0, 0.1, 0.72, 0.42, 0.62, 0.4), (0, -0.45, 0.72, 0.33, 0.3, 0.32)] + kette((0, 0.5, 0.72, 0.3), (0, 1.0, 0.55, 0.13), (0, 1.45, 0.4, 0.03)) + kette((0, -0.75, 0.75, 0.25), (0, -1.05, 0.65, 0.17), (0, -1.28, 0.55, 0.09))
    k += spiegel(kette((0.27, -0.42, 0.55, 0.15), (0.3, -0.46, 0.1, 0.115)) + kette((0.29, 0.45, 0.55, 0.18), (0.32, 0.5, 0.1, 0.12)))
    guss(m, k, fell('#a4643a', '#e6cfa0', '#6b3a20', freq=3.4, grenze=0.1), 0.036, 5, 3600)
    n = 15; W = [PI * (-0.12 + 1.24 * i / n) for i in range(n + 1)]; c = Vector((0, -0.72, 0.85)); q = lambda a, r: c + Vector((cos(a) * r, 0.1 + 0.3 * r * max(0.2, sin(a)), sin(a) * r * 0.92))
    for a, b in zip(W, W[1:]):
        for r0, r1, t in ((0.0, 0.36, '#a4643a'), (0.36, 0.56, '#c9854a'), (0.56, 0.68, '#7c3f22')): P = [q(a, r0), q(b, r0), q(b, r1), q(a, r1)]; m.flaeche(P, 'glatt', t); m.flaeche([p + Vector((0, 0.05, 0)) for p in P[::-1]], 'glatt', heller(t, 0.7))
    for i in range(n + 1): p = q(W[i], 0.68); m.ball(p + Vector((0, 0.02, 0)), 0.055, 'glatt', '#ecdfc0', 1)
    for sg in (-1, 1): m.rohr([(sg * 0.13, -0.88, 0.93), (sg * 0.17, -1.15, 1.13), (sg * 0.16, -1.42, 1.38)], [0.065, 0.045, 0.006], 'glatt', '#f1e6cc', 8); auge(m, sg * 0.17, -1.0, 0.78, 0.036, '#3a2010')
    m.rohr([(0, -1.17, 0.7), (0, -1.28, 0.8), (0, -1.33, 0.92)], [0.055, 0.035, 0.005], 'glatt', '#f1e6cc', 7); m.rohr([(0, -1.2, 0.58), (0, -1.34, 0.52), (0, -1.38, 0.43)], [0.1, 0.065, 0.02], 'glatt', '#4b3628', 8)
    return m.fertig(0.8, 0.5)


def ptero():
    """Körper und ein Flügel getrennt, damit er schlagen kann."""
    seed(204); m = Modell(); T = fell('#8c5a34', '#ecd9ae', '#5b3520', freq=4)
    guss(m, [(0, 0.05, 0, 0.16, 0.34, 0.15)] + kette((0, -0.25, 0.04, 0.11), (0, -0.48, 0.14, 0.075), (0, -0.62, 0.22, 0.1)) + kette((0, 0.3, 0, 0.09), (0, 0.52, 0, 0.03)) + spiegel(kette((0.07, 0.28, -0.05, 0.05), (0.09, 0.52, -0.08, 0.025))), T, 0.026, 3, 1100)
    m.rohr([(0, -0.66, 0.23), (0, -0.95, 0.17), (0, -1.28, 0.09)], [0.075, 0.045, 0.006], 'glatt', '#e8a83c', 8); m.rohr([(0, -0.64, 0.17), (0, -0.92, 0.09), (0, -1.15, 0.04)], [0.05, 0.03, 0.005], 'glatt', '#d8922c', 7); m.rohr([(0, -0.6, 0.29), (0, -0.4, 0.42), (0, -0.2, 0.5)], [0.07, 0.05, 0.006], 'glatt', '#c23a2a', 7)
    for sg in (-1, 1): auge(m, sg * 0.075, -0.67, 0.27, 0.026, '#f3d04a')
    a = m.fertig(0.4, 0.4, False); m = Modell(); L = [(0.08, -0.12, 0.03), (0.55, -0.3, 0.1), (1.05, -0.2, 0.08), (1.75, 0.12, 0.0)]; H = [(0.08, 0.32, 0.0), (0.5, 0.34, 0.04), (1.0, 0.33, 0.03), (1.75, 0.16, 0.0)]
    m.rohr(L, [0.055, 0.045, 0.032, 0.008], 'glatt', '#8c5a34', 7)
    for i in range(3):
        for j in range(3):
            g = lambda u, v: Vector(L[i]).lerp(Vector(L[i + 1]), u).lerp(Vector(H[i]).lerp(Vector(H[i + 1]), u), v) + Vector((0, 0, 0.05 * sin(PI * v))); P = [g(0, j / 3), g(1, j / 3), g(1, (j + 1) / 3), g(0, (j + 1) / 3)]; t = misch('#a9683c', '#e2ad72', (j + 0.5) / 3); m.flaeche(P, 'glatt', t); m.flaeche(P[::-1], 'glatt', heller(t, 0.8))
    return a, m.fertig(0, 0.4, False)


def farn(s, r=0.7, n=9):
    seed(s); m = Modell(); [wedel(m, (x * 0.05, y * 0.05, 0.02), (x, y), r * uni(0.8, 1.15), 0.2 * r / 0.7, ('#2f6b2a', '#8fc24a'), 0.62, 9, 0.75) for x, y in kreis(n, 1, uni(0, 1))]
    for x, y in kreis(5, 1, 0.3): wedel(m, (0, 0, 0.05), (x, y), r * 0.6, 0.13, ('#4d8a34', '#b4d868'), 1.1, 7, 0.7)
    return m.fertig(0.3, 0.4, strahlen=14)


def farnbaum(s, h=2.2):
    seed(s); m = Modell(); dx, dy = uni(-0.35, 0.35), uni(-0.2, 0.2); P = [(dx * f * f, dy * f * f, -0.1 + (h + 0.1) * f) for f in (0, 0.2, 0.4, 0.6, 0.8, 1)]; m.rohr(P, [0.2, 0.14, 0.125, 0.12, 0.115, 0.13], 'rinde', '#8f7358', 9)
    for i in range(16):
        f = 0.12 + i / 18; a = i * 2.4; c = Vector((dx * f * f, dy * f * f, h * f)); m.blatt(c + Vector((cos(a), sin(a), 0)) * 0.11, Vector((cos(a), sin(a), 0.9)), Vector((cos(a), sin(a), -0.5)), 0.14, 0.12, '#7a5d43', 'rinde')
    top = Vector(P[-1])
    for k, (nn, l, ho) in enumerate(((9, 1.35, 0.4), (7, 1.1, 0.75), (4, 0.7, 1.2))):
        for x, y in kreis(nn, 1, k * 0.4 + uni(0, 0.3)): wedel(m, top + Vector((x * 0.06, y * 0.06, 0.02 * k)), (x, y), l * uni(0.9, 1.1), 0.27, ('#2c6428', '#86b944'), ho, 11, 1.0)
    return m.fertig(0.45, 0.6, strahlen=16)


def vulkan():
    """Kegel mit Krater als Höhenfeld; Lavabäche folgen Rinnen."""
    seed(207); m = Modell(); bm = bmesh.new(); n = 96; ringe = 44; V = []; o = Vector((4, 7, 2))
    baeche = [(-1.75, 1.0), (-1.15, 0.78), (-2.25, 0.62), (0.4, 0.5), (2.6, 0.7)]
    def naehe(a, r):  # 1 mitten im Bach
        best = 0
        for w, lang in baeche:
            if r > 9.6 * lang: continue
            d = (a - w - 0.17 * sin(r * 1.3 + w * 5) * min(1, r / 4) + PI) % (2 * PI) - PI; best = max(best, 1 - abs(d) * r / (0.36 + 0.03 * r))
        return best
    for j in range(ringe + 1):
        r = 11.5 * (j / ringe) ** 1.15; row = []
        for i in range(n):
            a = i / n * 2 * PI; x, y = cos(a) * r, sin(a) * r; h = 8.2 * math.exp(-r / 4.1) * 1.22; k = noise.ridged_multi_fractal(Vector((cos(a) * 3.2, sin(a) * 3.2, r * 0.22)) + o, 0.9, 2.1, 4, 1.0, 2.0)
            h += (0.42 * (k - 0.9)) * min(1, r / 2.5) * min(1, max(0, (11 - r) / 4)) + 0.2 * noise.fractal(Vector((x, y, 0)) * 0.8, 1, 2, 3)
            kr = 1.75 + 0.2 * noise.noise(Vector((cos(a) * 2, sin(a) * 2, 5)))
            if r < kr: h = min(h, 5.35 + 0.35 * (r / kr) ** 6)
            f = naehe(a, r); h -= 0.16 * max(0, f) if r > 1.7 else 0; row.append(bm.verts.new((x, y, h - 0.9)))
        V.append(row)
    for a, b in zip(V, V[1:]):
        for i in range(n): q = [a[i], b[i], b[(i + 1) % n], a[(i + 1) % n]]; q = q if a is not V[0] else [a[0], b[i], b[(i + 1) % n]]; bm.faces.new(q)
    def rp(f): c = f.calc_center_median(); return math.hypot(c.x, c.y), math.atan2(c.y, c.x), c
    def lava(f): r, a, c = rp(f); return (r < 1.35) or (r > 1.5 and naehe(a, r) > 0.42)
    def ton(v, f):
        r, a, c = rp(f)
        if lava(f): return misch('#8a1000', '#e2500a', min(1, max(0, naehe(math.atan2(v.co.y, v.co.x), math.hypot(v.co.x, v.co.y)) * 1.1 - 0.2)) if r > 1.4 else 0.6)
        return misch(misch('#54484c', '#8f7468', min(1, max(0, 0.5 + noise.noise(v.co * 0.7)))), '#6f7f42', min(1, max(0, (r - 7.6) * 0.45)))
    m.netz(bm, 'fels', '#ffffff', 40, facemat=lambda f: 'leuchtet' if lava(f) else 'fels', facecol=ton); return m.fertig(0.6, 2.0, False)


def nest(einzeln=False, eier=True):
    seed(208); m = Modell()
    if einzeln: ei(m, (0, 0, 0), sub=4); return m.fertig(0.4, 0.4)
    for i in range(70): a = uni(0, 6.28); r = uni(0.4, 0.62); m.rohr([(cos(a) * r, sin(a) * r, uni(0.02, 0.2)), (cos(a + 0.7) * r * uni(0.9, 1.1), sin(a + 0.7) * r * uni(0.9, 1.1), uni(0.04, 0.24))], 0.018, 'rinde', heller('#b99763', uni(0.75, 1.15)), 4, False)
    m.zyl((0, 0, 0), 0.5, 0.07, 'geflecht', '#a98a5c', seg=16); eier and [ei(m, c, k) for c, k in (((-0.17, -0.1, 0.05), 0.85), ((0.19, -0.06, 0.05), 0.9), ((0.0, 0.2, 0.05), 0.85))]; return m.fertig(0.6, 0.4)


def gerippe():
    seed(209); m = Modell(); B = '#eee4cc'; m.rohr([(0.02, -0.9, 0.16), (0, -0.4, 0.4), (0, 0.2, 0.45), (0, 0.8, 0.25), (0.1, 1.3, 0.04)], [0.05, 0.07, 0.07, 0.045, 0.015], 'glatt', B, 7)
    for i in range(6):
        y = -0.4 + i * 0.2; h = 0.42 + 0.06 * sin(i); w = 0.36 + 0.1 * sin(i * 0.6)
        for sg in (-1, 1): m.rohr([(0, y, h), (sg * w, y - 0.05, h * 0.75), (sg * w * 1.05, y - 0.1, 0.12), (sg * w * 0.8, y - 0.12, -0.08)], [0.035, 0.033, 0.026, 0.012], 'glatt', B, 6)
    guss(m, [(0, -1.12, 0.17, 0.17, 0.2, 0.15), (0, -1.38, 0.12, 0.11, 0.2, 0.09)], B, 0.03, 3, 500)
    for sg in (-1, 1): m.ball((sg * 0.12, -1.16, 0.22), 0.055, 'glatt', '#2c231c', 1)
    return m.fertig(0.7, 0.4)


def lavafeld():
    """Rahmen aus schwarzem Gestein, dazu eine Trittplatte in zwei Zuständen."""
    seed(210); m = Modell(); X, Y = 5.45, 8.05
    for sg in (-1, 1):
        for i in range(15): m.stein((sg * (X + uni(-0.05, 0.25)), -Y + (i + 0.5) * Y / 7.5, uni(-0.25, 0.05)), (uni(0.42, 0.62), uni(0.55, 0.75), uni(0.4, 0.75)), 'fels', heller('#7a6a6a', uni(0.7, 1.05)))
        for i in range(10): m.stein((-X + (i + 0.5) * X / 5, sg * (Y + uni(0, 0.2)), uni(-0.25, 0.05)), (uni(0.55, 0.75), uni(0.42, 0.6), uni(0.4, 0.7)), 'fels', heller('#7a6a6a', uni(0.7, 1.05)))
    out = {'rahmen': m.fertig(0.7, 0.6, False)}
    seed(211); m = Modell(); bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=12, y_segments=12, size=0.5); o = Vector((3, 1, 7))
    for v in bm.verts:
        x, y = v.co.x * 2, v.co.y * 2; r = max(abs(x), abs(y)); w = math.atan2(y, x); k = 0.8 * (1 - 0.1 * r ** 6 * abs(sin(2 * w)) + 0.05 * noise.noise(Vector((cos(w) * 2, sin(w) * 2, 1))) * r)
        v.co = Vector((x * k, y * k, -0.02 * r - 0.09 * r ** 10 + 0.05 * noise.fractal(Vector((x, y, 0)) * 1.6 + o, 1, 2, 3) * (1 - r ** 8)))
    for z, k in ((-0.22, 1.02), (-0.5, 0.86)):
        e = bmesh.ops.extrude_edge_only(bm, edges=[e for e in bm.edges if e.is_boundary])['geom']; vs = [v for v in e if isinstance(v, bmesh.types.BMVert)]
        for v in vs: v.co = Vector((v.co.x * k, v.co.y * k, z + 0.07 * noise.noise(v.co * 3)))
    m.netz(bm, 'fels', '#ffffff', 40, facecol=lambda v, f: misch('#4a3c3c', '#94807a', min(1, max(0, v.co.z * 2.6 + 1.0)))); out['platte'] = m.fertig(0.4, 0.4, False)
    return out


def dino():
    a, b = ptero(); out = {'trex': trex(), 'langhals': langhals(), 'dreihorn': dreihorn(), 'ptero': a, 'ptero_fluegel': b, 'farn': farn(205), 'farn2': farn(206, 0.55, 7), 'farnbaum1': farnbaum(212), 'farnbaum2': farnbaum(213, 1.7),
        'urbaum': baum(214, ('#2f5f28', '#7fae3f'), 0, 1.25, 700, 0.24), 'busch': busch(215, ('#33662a', '#8ab648'), '#e8483a', 80, 0.17), 'gras': halme(216, 10, 0.42, ('#3f7a2c', '#a9cf52'), 0.6), 'steine': steine(217, '#a08c88'), 'vulkan': vulkan(), 'nest': nest(), 'ei': nest(True), 'gerippe': gerippe()}
    out.update(lavafeld()); return out
