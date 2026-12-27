"""Karls Riesenküche: Toaster, Geschirr und Gemüse aus der Sicht eines Zuckerwürfels."""
from organisch import *  # noqa: F403
from modelle import busch

CHROM = '#d8dde4'


def klotz(m, c, s, r, mat='glatt', t='#ffffff', seg=3, dreh=(0, 0, 0), facecol=None, taper=1.0):
    """Quader mit runden Kanten. c ist die Mitte, r der Radius der Kanten."""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: k = taper if v.co.z > 0 else 1; v.co = Vector((v.co.x * s[0] * k, v.co.y * s[1] * k, v.co.z * s[2]))
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=r, segments=seg, affect='EDGES', profile=0.5)
    m.netz(bm, mat, t, 42, facecol=facecol, mat=Matrix.Translation(c) @ Matrix.Rotation(dreh[2], 4, 'Z') @ Matrix.Rotation(dreh[1], 4, 'Y') @ Matrix.Rotation(dreh[0], 4, 'X'))


def brotscheibe(m, c, k=1.0, t='#dba45c', rand='#8a4f22', dick=0.2, dreh=0.0):
    """Toastscheibe, steht aufrecht und zeigt mit der Fläche nach -Y."""
    U = [(-0.5, 0.0), (-0.52, 0.55), (-0.62, 0.68), (-0.6, 0.88), (-0.42, 1.0), (-0.15, 1.02), (0.15, 1.02), (0.42, 1.0), (0.6, 0.88), (0.62, 0.68), (0.52, 0.55), (0.5, 0.0)]
    M = Matrix.Translation(c) @ Matrix.Rotation(dreh, 4, 'Z') @ Matrix.Scale(k, 4); mi = Vector((0, 0, 0.52)); d = dick / 2; f = lambda p, y, g: M @ Vector((mi.x + (p[0] - mi.x) * g, y, mi.z + (p[1] - mi.z) * g))
    n = len(U); R = Matrix.Rotation(dreh, 3, 'Z')
    for i in range(n):
        a, b = U[i], U[(i + 1) % n]
        for sg in (-1, 1):
            y = sg * d; q = [f(a, y, 0.9), f(b, y, 0.9), M @ Vector((0, y, 0.52))]; m.flaeche(q if sg < 0 else q[::-1], 'sand', heller(t, uni(0.95, 1.05)), nor=R @ Vector((0, sg, 0)))
            q = [f(a, y * 0.86, 1), f(b, y * 0.86, 1), f(b, y, 0.9), f(a, y, 0.9)]; m.flaeche(q if sg < 0 else q[::-1], 'sand', misch(t, rand, 0.55))
        m.flaeche([f(a, d * 0.86, 1), f(b, d * 0.86, 1), f(b, -d * 0.86, 1), f(a, -d * 0.86, 1)], 'sand', rand)


def toaster():
    """Schlitze laufen in X-Richtung. Der Hebel ist ein eigenes Modell, damit er sich bewegen kann."""
    seed(401); m = Modell(); T = '#e8553f'
    klotz(m, (0, 0, 1.2), (3.3, 1.75, 1.9), 0.42, 'glatt', T, 5); klotz(m, (0, 0, 0.27), (3.36, 1.8, 0.26), 0.09, 'metall', CHROM, 2); klotz(m, (0, 0, 2.13), (2.75, 1.24, 0.12), 0.05, 'metall', CHROM, 2)
    for x in (-1.25, 1.25):
        for y in (-0.6, 0.6): m.zyl((x, y, 0), 0.16, 0.18, 'glatt', '#2a2630', seg=14)
    for y in (-0.29, 0.29): m.box((0, y, 2.175), (2.3, 0.33, 0.05), 'glatt', '#19141a', b=0); m.box((0, y, 2.205), (2.1, 0.1, 0.02), 'leuchtet', '#d8501a', b=0); [m.rohr([(-1.15, y + s * 0.18, 2.2), (1.15, y + s * 0.18, 2.2)], 0.028, 'metall', CHROM, 6) for s in (-1, 1)]
    # Front: Zierleiste, Drehknopf mit Skala, Lämpchen
    m.rohr([(-1.15, -0.885, 1.62), (1.15, -0.885, 1.62)], 0.03, 'metall', CHROM, 6); m.rohr([(-1.15, -0.885, 0.75), (1.15, -0.885, 0.75)], 0.03, 'metall', CHROM, 6)
    m.dreh([(0, 0.17), (0.2, 0.16), (0.23, 0.12), (0.25, 0.0)][::-1], (0.72, -0.87, 1.18), 'glatt', '#f4ecda', 24, (PI / 2, 0, 0)); m.box((0.72, -1.05, 1.27), (0.05, 0.03, 0.15), 'glatt', '#e8553f', b=0)
    for i in range(6): a = PI * (1.25 - i * 0.3); m.ball((0.72 + cos(a) * 0.35, -0.875, 1.18 + sin(a) * 0.35), 0.022 + i * 0.006, 'glatt', '#fff6e2', 1)
    m.box((1.655, 0, 1.25), (0.02, 0.12, 1.05), 'glatt', '#19141a', b=0); m.rohr([(-1.6, 0.4, 0.4), (-1.9, 0.6, 0.12), (-2.3, 1.1, 0.06), (-2.2, 1.9, 0.06), (-2.9, 2.5, 0.06)], 0.06, 'glatt', '#2a2630', 7)
    a = m.fertig(0.65, 1.0, strahlen=26); m = Modell(); klotz(m, (0.16, 0, 0), (0.34, 0.5, 0.17), 0.06, 'glatt', '#2a2630', 3); m.box((0, 0, 0), (0.1, 0.09, 0.12), 'metall', CHROM, b=0.01); return a, m.fertig(0.2, 0.3, False)


def toast(t, rand): seed(402); m = Modell(); brotscheibe(m, (0, 0, -0.6), 1.25, t, rand, 0.2); return m.fertig(0.2, 0.4, False)


def brokkoli(s, h=1.0):
    seed(s); m = Modell(); G = lambda p, n: heller(misch('#8fae5a', '#cfdc9a', min(1, max(0, 0.6 - p.z * 0.45 + 0.25 * noise.noise(p * 5)))), 1)
    K = [(cos(a) * r, sin(a) * r * 0.95, z * h, q) for a, r, z, q in [(uni(0, 1) + i * 1.05, 0.56, uni(1.18, 1.4), uni(0.38, 0.46)) for i in range(6)]] + [(uni(-0.08, 0.08), uni(-0.08, 0.08), 1.72 * h, 0.52)]
    k = kette((0, 0, -0.05, 0.27), (0, 0, 0.5 * h, 0.2), (0, 0, 0.9 * h, 0.23))
    for x, y, z, q in K: k += kette((x * 0.1, y * 0.1, 0.6 * h, 0.13), (x * 0.65, y * 0.65, z - 0.32, 0.12), (x, y, z - 0.1, 0.14))
    guss(m, k, G, 0.06, 3, 700)
    for x, y, z, q in K:
        o = Vector((x, y, z)) * 3; dunkel, hell = farbe('#285a22'), farbe('#79a83e')
        m.ball((x, y, z), (q, q, q * 0.78), 'rasen', '#fff', 3, 0.34, 3.4, facecol=lambda v, f: heller(misch(dunkel, hell, min(1, max(0, 0.35 + v.co.length / q * 0.9 - 0.62 + 0.55 * noise.noise(v.co * 11 + o)))), 1.35))
    return m.fertig(0.75, 0.6, strahlen=18)


def kraeuter():
    """Tontopf mit Basilikum."""
    seed(405); m = Modell(); m.dreh([(0, 0), (0.44, 0), (0.62, 0.74), (0.7, 0.74), (0.72, 0.98), (0.62, 0.98), (0.59, 0.84), (0, 0.84)], (0, 0, 0), 'glatt', '#c06a42', 26, wander=0.03); m.zyl((0, 0, 0.82), 0.6, 0.04, 'acker', '#6b4a34', seg=20)
    for x, y in kreis(9, 0.32) + kreis(5, 0.12) + [(0, 0)]:
        h = uni(0.7, 1.15); p = Vector((x, y, 0.84)); e = Vector((x * 2.1, y * 2.1, 0.84 + h)); m.rohr([p, (p + e) / 2 + Vector((0, 0, 0.08)), e], 0.022, 'blatt', '#7fae4a', 4, False)
        for i in range(4):
            q = p.lerp(e, 0.4 + i * 0.2); a0 = uni(0, 3)
            for j in range(3): a = a0 + j * 2.09; d = Vector((cos(a), sin(a), 0.25)); m.blatt(q, d, Vector((-d.x * 0.3, -d.y * 0.3, 1)), uni(0.3, 0.42), 0.24, heller(misch('#3a7d2a', '#86c24a', i / 3 * 0.7 + uni(0, 0.3)), uni(0.9, 1.1)), 'blatt', -0.2, bent=(d * 0.3 + Vector((0, 0, 1))).normalized())
    return m.fertig(0.7, 0.6, strahlen=18)


def tomate(s=1.0):
    seed(406); m = Modell(); R = 0.5 * s; m.dreh(rund([(0, 0), (R * 0.7, 0.04), (R, R * 0.75), (R * 0.82, R * 1.4), (R * 0.35, R * 1.58), (0, R * 1.46)], 3), (0, 0, 0), 'glatt', '#d6281e', 20, falten=0.04, nf=5)
    for x, y in kreis(5, 1, 0.3): d = Vector((x, y, 0.1)); m.blatt(Vector((0, 0, R * 1.5)), d, Vector((0, 0, 1)), R * 0.75, R * 0.3, '#4c8a2c', 'blatt', 0.3)
    m.rohr([(0, 0, R * 1.45), (0.03, 0, R * 1.85)], 0.035 * s, 'blatt', '#5c8f35', 6); return m.fertig(0.6, 0.5, strahlen=20)


def zitrone():
    """Ganze Zitrone und daneben eine halbe mit Fruchtfleisch."""
    seed(407); m = Modell(); m.dreh(rund([(0, -0.52), (0.07, -0.46), (0.28, -0.3), (0.36, 0), (0.28, 0.3), (0.09, 0.45), (0, 0.5)], 3), (-0.38, 0.12, 0.35), 'sand', '#f2c81e', 18, (0, PI / 2, 0.5))
    c = Vector((0.42, -0.2, 0.36)); m.dreh([(0, 0.36), (0.17, 0.32), (0.31, 0.18), (0.36, 0)][::-1], c, 'sand', '#f2c81e', 20, (-PI / 2 - 0.35, 0, 0)); R = Matrix.Rotation(-0.35, 3, 'X')
    P = lambda a, r, y=-0.004: c + R @ Vector((cos(a) * r, y, sin(a) * r)); n = 40
    for i in range(n):
        a, b = i / n * 2 * PI, (i + 1) / n * 2 * PI
        for r0, r1, t in ((0, 0.05, '#fff6d0'), (0.05, 0.3, None), (0.3, 0.36, '#fff3c4')): m.flaeche([P(b, r0), P(a, r0), P(a, r1), P(b, r1)] if r0 else [P(b, r1), P(0, 0), P(a, r1)], 'glatt', t or ('#fff1b0' if i % 5 == 0 else '#f7d742'), nor=R @ Vector((0, -1, 0)))
    return m.fertig(0.6, 0.5, strahlen=20)


def erdbeere():
    seed(408); m = Modell(); o = Vector((0, 0, 0))
    P = rund([(0, 0), (0.12, 0.04), (0.33, 0.36), (0.36, 0.6), (0.22, 0.78), (0, 0.76)], 3); m.dreh(P, (0, 0, 0), 'glatt', '#d81e2c', 18)
    def breite(z): return next((a[0] + (b[0] - a[0]) * (z - a[1]) / max(1e-6, b[1] - a[1]) for a, b in zip(P, P[1:]) if a[1] <= z <= b[1]), 0)
    for i in range(46): z = 0.07 + 0.63 * (i / 46); a = i * 2.4; r = breite(z) * 0.985; m.ball((cos(a) * r, sin(a) * r, z), (0.016, 0.016, 0.026), 'glatt', '#f6d06a', 1)
    for x, y in kreis(8, 1): d = Vector((x, y, -0.05)); m.blatt(Vector((0, 0, 0.79)), d, Vector((0, 0, 1)), 0.33, 0.15, '#4f9a34', 'blatt', 0.25)
    m.rohr([(0, 0, 0.76), (0.04, 0, 0.95)], 0.03, 'blatt', '#6fa84a', 5); return m.fertig(0.5, 0.4, strahlen=18)


def pilz():
    seed(409); m = Modell()
    for x, y, k in ((0, 0, 1.0), (0.48, 0.16, 0.66)): m.dreh(rund([(0.14, 0), (0.12, 0.2), (0.15, 0.42)], 3), (x, y, 0), 'glatt', '#efe2c8', 14, s=(k, k, k)); m.dreh(rund([(0.1, 0.36), (0.4, 0.34), (0.45, 0.42), (0.36, 0.64), (0.16, 0.76), (0, 0.78)], 3), (x, y, 0), 'sand', '#d9b48a', 20, s=(k, k, k))
    return m.fertig(0.65, 0.4, strahlen=18)


def moehre():
    """Möhrenscheiben, locker gestapelt."""
    seed(410); m = Modell()
    for x, y, z, r, a in ((0, 0, 0, 0.42, 0), (0.1, 0.05, 0.17, 0.36, 0.09), (-0.55, -0.2, 0, 0.33, 0), (0.12, -0.6, 0, 0.3, 0)):
        m.dreh([(0, 0), (r, 0), (r + 0.02, 0.08), (r, 0.16), (r * 0.52, 0.165), (0, 0.165)], (x, y, z), 'glatt', '#ee7a1e', 18, (a, a, 0)); m.dreh([(r * 0.5, 0), (0, 0.006)], (x, y, z + 0.168), 'glatt', '#f7a64a', 14, (a, a, 0))
    return m.fertig(0.6, 0.4, strahlen=18)


def zucker():
    seed(411); m = Modell()
    for x, y, z, a in ((-0.3, 0.1, 0, 0.2), (0.32, 0.18, 0, -0.35), (0.02, 0.12, 0.52, 0.5), (0.05, -0.5, 0, 0.9)): klotz(m, (x, y, z + 0.26), (0.52, 0.52, 0.52), 0.045, 'schnee', heller('#ffffff', uni(0.95, 1)), 2, (0, 0, a))
    for _ in range(22): m.ball((uni(-0.9, 0.9), uni(-0.95, 0.7), 0.02), uni(0.02, 0.045), 'schnee', '#ffffff', 1)
    return m.fertig(0.55, 0.4, strahlen=18)


def keks():
    """Trittstein: Keks mit Schokostücken, flach."""
    seed(412); m = Modell(); m.ball((0, 0, 0.0), (0.33, 0.33, 0.09), 'sand', '#d9a262', 3, 0.12, 2.6)
    for x, y in [(cos(i * 2.4) * 0.25 * math.sqrt((i + 0.6) / 8), sin(i * 2.4) * 0.25 * math.sqrt((i + 0.6) / 8)) for i in range(8)]: m.box((x, y, 0.082 - (x * x + y * y) * 0.6), (0.055, 0.05, 0.035), 'glatt', '#4a2817', (0, 0, uni(0, 3)), 0.008)
    return m.fertig(0.3, 0.3)


def streusel(s):
    """Bunte Zuckerstreusel und Krümel für den Boden."""
    seed(s); m = Modell(); F = ('#f0508a', '#ffd23a', '#58b8f0', '#7fcf5a', '#ffffff', '#ff8a3a')
    for i in range(5): a = uni(0, 3.1); p = Vector((uni(-0.26, 0.26), uni(-0.26, 0.26), 0.03)); m.ball(p, (0.105, 0.034, 0.034), 'glatt', F[(i + s) % 6], 1, r=(0, 0, a))
    for _ in range(4): m.ball((uni(-0.3, 0.3), uni(-0.3, 0.3), 0.015), uni(0.018, 0.04), 'schnee', '#ffffff', 1)
    return m.fertig(0)


# ==================== Geschirr ====================
def tasse():
    seed(420); m = Modell(); W = '#f6f2ea'; m.dreh(rund([(0.3, 0.03), (0.75, 0.05), (1.12, 0.16)], 3) + [(1.14, 0.19), (0.75, 0.11), (0, 0.09)], (0, 0, 0), 'glatt', W, 30); m.dreh([(1.05, 0.155), (1.1, 0.165), (1.1, 0.172), (1.05, 0.165)], (0, 0, 0.012), 'glatt', '#3f78b8', 30)
    m.dreh([(0, 0.1), (0.34, 0.1), (0.36, 0.18)] + rund([(0.4, 0.2), (0.66, 0.5), (0.72, 1.1)], 4) + [(0.73, 1.13), (0.68, 1.1), (0.64, 0.95), (0, 0.95)], (0, 0, 0), 'glatt', W, 30); m.dreh([(0.7, 0), (0.733, 0.02), (0.738, 0.09), (0.71, 0.11)], (0, 0, 0.93), 'glatt', '#3f78b8', 30)
    m.zyl((0, 0, 0.93), 0.655, 0.05, 'glatt', '#5a3018', seg=26); m.dreh([(0.5, 0), (0.62, 0.012), (0.655, 0)], (0, 0, 0.982), 'glatt', '#b98350', 26)
    m.rohr([(0.66, 0, 0.92), (0.95, 0, 0.98), (1.1, 0, 0.75), (0.98, 0, 0.5), (0.6, 0, 0.42)], [0.06, 0.065, 0.065, 0.06, 0.05], 'glatt', W, 9)
    return m.fertig(0.65, 0.8, strahlen=24)


def teller():
    """Tellerstapel mit Gabel."""
    seed(421); m = Modell()
    for i, t in enumerate(('#7fb6d8', '#f6f2ea', '#f2c14e', '#f6f2ea')): m.dreh([(0, 0), (0.6, 0), (0.66, 0.04), (1.2, 0.16), (1.22, 0.2), (0.7, 0.1), (0, 0.08)], (uni(-0.04, 0.04), uni(-0.04, 0.04), i * 0.13), 'glatt', t, 30)
    return m.fertig(0.7, 0.6, strahlen=22)


def besteck():
    """Gabel und Löffel, liegend, Länge 4."""
    seed(422); m = Modell(); m.rohr([(0, -2.08, 0.1), (0, -2, 0.1), (0, -1.6, 0.12), (0, 0.3, 0.13), (0, 0.95, 0.1)], [0.01, 0.17, 0.15, 0.075, 0.12], 'metall', CHROM, 8); klotz(m, (0, 1.12, 0.1), (0.52, 0.42, 0.09), 0.04, 'metall', CHROM, 2)
    for i in range(4): x = -0.2 + i * 0.133; m.rohr([(x, 1.25, 0.1), (x, 1.65, 0.07), (x, 2.05, 0.14)], [0.045, 0.042, 0.015], 'metall', CHROM, 6)
    m.rohr([(0.9, -2.08, 0.1), (0.9, -2, 0.1), (0.9, -1.6, 0.12), (0.9, 0.4, 0.13), (0.9, 0.95, 0.1)], [0.01, 0.17, 0.15, 0.075, 0.1], 'metall', CHROM, 8); m.ball((0.9, 1.45, 0.13), (0.38, 0.58, 0.1), 'metall', CHROM, 3); m.ball((0.9, 1.45, 0.205), (0.29, 0.47, 0.045), 'metall', '#aab2c0', 2)
    return m.fertig(0.5, 0.5, strahlen=18)


def nudelholz():
    seed(423); m = Modell(); m.dreh(rund([(0, -2.2), (0.13, -2.15), (0.16, -1.85), (0.1, -1.55)], 3) + [(0.1, -1.42), (0.38, -1.4), (0.42, -1.33), (0.42, 1.33), (0.38, 1.4), (0.1, 1.42)] + rund([(0.1, 1.55), (0.16, 1.85), (0.13, 2.15), (0, 2.2)], 3), (0, 0, 0.42), 'holz', '#d3a061', 22, (0, PI / 2, 0)); return m.fertig(0.55, 0.7, strahlen=20)


def brett():
    """Schneidebrett mit Käse und Messer."""
    seed(424); m = Modell(); klotz(m, (0, 0, 0.14), (3.6, 2.3, 0.26), 0.08, 'holz', '#c08a50', 2); m.dreh([(0.1, 0), (0.17, 0), (0.17, 0.02), (0.1, 0.02)], (1.55, 0.85, 0.265), 'glatt', '#5a3a22', 16)
    A, B, C = Vector((-1.35, 0.55, 0.28)), Vector((0.5, 0.85, 0.28)), Vector((0.35, -0.45, 0.28)); H = Vector((0, 0, 0.85)); K = '#f4c23c'; bm = bmesh.new(); V = [bm.verts.new(p) for p in (A, B, C, A + H, B + H, C + H)]
    for f in ((2, 1, 0), (3, 4, 5), (0, 1, 4, 3), (1, 2, 5, 4), (2, 0, 3, 5)): bm.faces.new([V[i] for i in f])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bmesh.ops.bevel(bm, geom=bm.edges[:], offset=0.05, segments=2, affect='EDGES'); m.netz(bm, 'glatt', K, 40)
    n = (C - A).cross(H).normalized(); n = n if n.y < 0 else -n
    for u, z, r in ((0.3, 0.45, 0.13), (0.55, 0.62, 0.1), (0.62, 0.25, 0.16), (0.82, 0.5, 0.12), (0.42, 0.16, 0.07)): p = A.lerp(C, u) + Vector((0, 0, z)); m.ball(p, (r, 0.03, r), 'glatt', '#c98f1c', 2, r=(0, 0, math.atan2(n.x, -n.y)))
    m.box((0.1, -0.85, 0.32), (1.9, 0.3, 0.03), 'metall', CHROM, b=0); klotz(m, (1.5, -0.82, 0.35), (0.95, 0.24, 0.14), 0.05, 'glatt', '#2a2630', 2); return m.fertig(0.6, 0.8, strahlen=24)


def streuer(t, deckel, n):
    seed(425); m = Modell(); m.dreh(rund([(0.36, 0), (0.42, 0.1), (0.3, 0.75), (0.33, 1.0)], 3) + [(0.33, 1.02), (0, 1.02)], (0, 0, 0), 'glatt', t, 22); m.dreh([(0.34, 0), (0.35, 0.08), (0.3, 0.24), (0.16, 0.34), (0, 0.36)], (0, 0, 1.0), 'metall', deckel, 22)
    for x, y in kreis(n, 0.13): m.ball((x, y, 1.35), 0.025, 'glatt', '#2a2630', 1)
    return m.fertig(0.6, 0.5, strahlen=20)


def marmelade():
    seed(426); m = Modell(); m.dreh([(0, 0), (0.55, 0), (0.62, 0.08), (0.62, 0.95), (0.52, 1.1), (0.52, 1.16), (0, 1.16)], (0, 0, 0), 'glatt', '#a81e34', 26); m.dreh([(0.625, 0), (0.635, 0.01), (0.635, 0.55), (0.625, 0.56)], (0, 0, 0.24), 'glatt', '#fbf3df', 26)
    m.dreh([(0.0, 0.2), (0.5, 0.2), (0.56, 0.14), (0.58, 0.0), (0.72, -0.16)][::-1], (0, 0, 1.12), 'geflecht', '#d9534a', 28, falten=0.05, nf=12); m.rohr([(cos(i / 20 * 2 * PI) * 0.58, sin(i / 20 * 2 * PI) * 0.58, 1.1) for i in range(21)], 0.025, 'glatt', '#fff3dc', 5, False)
    m.ball((0, -0.63, 0.52), (0.13, 0.02, 0.15), 'glatt', '#d81e2c', 2); [m.blatt(Vector((0, -0.655, 0.66)), Vector((x, -0.1, 0.35)), Vector((0, -1, 0)), 0.13, 0.07, '#4f9a34', 'blatt') for x in (-1, 0, 1)]; return m.fertig(0.6, 0.6, strahlen=20)


def kuchen():
    """Napfkuchen mit Zuckerguss auf einer Platte."""
    seed(427); m = Modell(); m.dreh([(0, 0), (0.5, 0), (0.55, 0.12), (1.45, 0.2), (1.48, 0.26), (0, 0.24)], (0, 0, 0), 'glatt', '#dcecf4', 32)
    bm = bmesh.new(); n, k = 72, 16; V = []; dun, hel, gus = farbe('#9a5a28'), farbe('#d08c48'), farbe('#fff8ee')
    for i in range(n):
        a = i / n * 2 * PI; w = 0.09 * cos(a * 12); V.append([bm.verts.new(((0.68 + cos(b) * (0.5 + w * max(0, cos(b) * 0.6 + sin(b) * 0.6))) * cos(a), (0.68 + cos(b) * (0.5 + w * max(0, cos(b) * 0.6 + sin(b) * 0.6))) * sin(a), 0.72 + sin(b) * (0.5 + w * 0.7) * (1.15 if sin(b) > 0 else 0.95))) for b in [j / k * 2 * PI for j in range(k)]])
    for i in range(n):
        for j in range(k): bm.faces.new((V[i][j], V[(i + 1) % n][j], V[(i + 1) % n][(j + 1) % k], V[i][(j + 1) % k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); lauf = lambda a: 0.94 + 0.17 * sin(a * 7) + 0.1 * sin(a * 11 + 1)
    oben = lambda f: (lambda c: c.z > lauf(math.atan2(c.y, c.x)))(f.calc_center_median()); m.netz(bm, 'sand', '#fff', 50, facemat=lambda f: 'schnee' if oben(f) else 'sand', facecol=lambda v, f: gus if oben(f) else misch(dun, hel, min(1, max(0, 0.5 + 3 * noise.noise(v.co * 4) * 0.4))))
    for i in range(6): a = i / 6 * 2 * PI + 0.2; m.ball((cos(a) * 0.68, sin(a) * 0.68, 1.36), 0.14, 'glatt', '#c4162a', 2)
    return m.fertig(0.6, 0.7, strahlen=22)


def topf():
    """Großer Kochtopf mit Suppe, Durchmesser 9, für den Hintergrund."""
    seed(430); m = Modell(); R = 4.5; m.dreh([(0, 0), (R - 0.3, 0), (R, 0.3), (R, 4.6), (R + 0.18, 4.75), (R + 0.12, 4.9), (R - 0.15, 4.8), (R - 0.2, 3.9), (0, 3.9)], (0, 0, 0), 'metall', '#c6ccd6', 48); m.dreh([(R + 0.01, 0), (R + 0.05, 0.05), (R + 0.05, 0.55), (R + 0.01, 0.6)], (0, 0, 0.5), 'metall', '#c07a48', 48)
    m.zyl((0, 0, 3.92), R - 0.2, 0.05, 'glatt', '#d8742a', seg=48)
    for i in range(26): a = uni(0, 6.28); r = 3.9 * math.sqrt(uni(0, 1)); m.ball((cos(a) * r, sin(a) * r, 3.98), (uni(0.25, 0.5), uni(0.25, 0.5), 0.14), 'glatt', ('#f2992e', '#7fae3a', '#e8c95a', '#c8401e')[i % 4], 2)
    for sg in (-1, 1): m.rohr([(sg * R, -0.9, 3.5), (sg * (R + 0.8), -0.85, 3.6), (sg * (R + 0.95), 0, 3.6), (sg * (R + 0.8), 0.85, 3.6), (sg * R, 0.9, 3.5)], 0.2, 'glatt', '#2a2630', 9)
    m.rohr([(1.5, 1.0, 3.9), (4.6, 3.0, 8.2)], [0.22, 0.26], 'holz', '#c99a5e', 9); return m.fertig(0.5, 2.0, strahlen=20)


def kessel():
    """Pfeifkessel in Emaille."""
    seed(431); m = Modell(); T = '#3f8f94'; m.dreh([(0, 0), (2.5, 0)] + rund([(2.75, 0.3), (2.9, 1.2), (2.3, 2.7), (1.3, 3.3)], 4) + [(1.2, 3.35), (0, 3.35)], (0, 0, 0), 'glatt', T, 36); m.dreh([(1.35, 0), (1.3, 0.15), (0.6, 0.42), (0, 0.45)], (0, 0, 3.28), 'glatt', T, 30); m.ball((0, 0, 3.95), 0.24, 'glatt', '#2a2630', 2); m.dreh([(1.34, 0), (1.42, 0.06), (1.34, 0.12)], (0, 0, 3.22), 'metall', CHROM, 30)
    m.rohr([(-2.3, 0, 1.5), (-3.2, 0, 2.2), (-3.7, 0, 3.2)], [0.62, 0.45, 0.3], 'glatt', T, 14); m.rohr([(-1.6, 0, 3.0), (-1.5, 0, 4.8), (0, 0, 5.4), (1.5, 0, 4.8), (1.6, 0, 3.0)], [0.1, 0.13, 0.2, 0.13, 0.1], 'glatt', '#2a2630', 9); return m.fertig(0.55, 1.6, strahlen=20)


def milch():
    seed(432); m = Modell(); m.box((0, 0, 2.6), (2.6, 2.6, 5.2), 'glatt', '#fbfaf4', b=0.05); W = farbe('#3f86c8')
    for z0, z1, t in ((0.02, 1.7, '#3f86c8'), (3.6, 3.85, '#3f86c8')): m.box((0, 0, (z0 + z1) / 2), (2.63, 2.63, z1 - z0), 'glatt', t, b=0)
    for i in range(7): m.ball((-1.1 + i * 0.37, -1.3, 1.72 + 0.12 * sin(i * 2.1)), (0.26, 0.03, 0.22), 'glatt', '#3f86c8', 2)
    A = [(-1.3, 5.2), (1.3, 5.2), (0, 6.5)]
    m.flaeche([(-1.3, -1.3, 5.2), (1.3, -1.3, 5.2), (1.3, 0, 6.5), (-1.3, 0, 6.5)], 'glatt', '#fbfaf4'); m.flaeche([(1.3, 1.3, 5.2), (-1.3, 1.3, 5.2), (-1.3, 0, 6.5), (1.3, 0, 6.5)], 'glatt', '#fbfaf4')
    for sg in (-1, 1): m.flaeche([(sg * 1.3, -sg * 1.3, 5.2), (sg * 1.3, sg * 1.3, 5.2), (sg * 1.3, 0, 6.5)], 'glatt', '#e4e8ec')
    m.box((0, 0, 6.75), (2.6, 0.12, 0.6), 'glatt', '#3f86c8', b=0.02)
    # Eine Kuh schaut von der Packung
    m.ball((0, -1.31, 2.75), (0.55, 0.05, 0.62), 'glatt', '#ffffff', 2); m.ball((0, -1.34, 2.38), (0.42, 0.06, 0.28), 'glatt', '#f2a8a8', 2); m.ball((-0.32, -1.34, 3.0), (0.22, 0.04, 0.28), 'glatt', '#2a2630', 2)
    for sg in (-1, 1): m.ball((sg * 0.68, -1.32, 3.05), (0.24, 0.04, 0.13), 'glatt', '#2a2630', 2, r=(0, sg * 0.4, 0)); m.ball((sg * 0.19, -1.37, 2.9), 0.065, 'glatt', '#ffffff' if sg < 0 else '#2a2630', 1); m.ball((sg * 0.14, -1.4, 2.4), 0.05, 'glatt', '#a8505a', 1)
    m.dreh([(0.36, 0), (0.38, 0.05), (0.38, 0.3), (0, 0.32)], (0.45, -0.62, 5.82), 'glatt', '#d8433a', 16, (PI / 4, 0, 0)); return m.fertig(0.5, 1.4, strahlen=18)


def obstschale():
    seed(433); m = Modell(); m.dreh([(0, 0), (1.5, 0), (1.6, 0.2)] + rund([(2.2, 0.5), (3.5, 1.4), (4.0, 2.3)], 4) + [(4.08, 2.36), (3.9, 2.35), (3.3, 1.5), (0, 0.6)], (0, 0, 0), 'glatt', '#f0e6d0', 40, falten=0.0); m.dreh([(3.86, 0), (3.99, 0.16), (4.0, 0.2), (3.9, 0.05)], (0, 0, 1.98), 'glatt', '#3f78b8', 40)
    for x, y, z, r, t in ((-1.6, -1.1, 2.0, 1.15, '#c8281e'), (0.7, -1.6, 2.05, 1.12, '#86b03a'), (1.9, 0.3, 2.1, 1.1, '#ee8a1e'), (-0.9, 1.3, 2.1, 1.15, '#ee8a1e'), (0.3, 0.1, 3.0, 1.15, '#d8432a')):
        o = '#ee8a1e' == t; m.dreh(rund([(0, -0.82), (0.55, -0.8), (0.98, 0.05), (0.78, 0.78), (0.2, 0.84), (0, 0.68)], 3) if not o else rund([(0, -0.9), (0.62, -0.68), (0.94, 0), (0.62, 0.68), (0, 0.9)], 3), (x, y, z), 'sand' if o else 'glatt', t, 22, (uni(-0.3, 0.3), uni(-0.3, 0.3), 0), s=(r, r, r)); m.rohr([(x, y, z + 0.6 * r), (x + 0.08, y, z + 1.15 * r)], 0.05, 'rinde', '#6b4a2c', 5)
    for i in range(3): b = i * 0.42; m.rohr([(2.6 - b * 0.4, 1.4 - b, 2.7), (1.5 - b, 1.9 - b, 3.75), (-0.2 - b, 1.9 - b, 4.2), (-1.9 - b * 0.7, 1.5 - b, 3.6), (-2.3 - b * 0.7, 1.4 - b, 3.3)], [0.12, 0.42, 0.46, 0.34, 0.08], 'glatt', '#f2cc3a', 7)
    return m.fertig(0.65, 1.6, strahlen=22)


def brotlaib():
    seed(434); m = Modell(); bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=4, radius=1); dun, hel = farbe('#8a4a1e'), farbe('#e0b070')
    schnitt = lambda x, y: max(0, 1 - min(abs(x - y * 0.35 + d) for d in (-1.9, -0.65, 0.65, 1.9)) / 0.28)
    for v in bm.verts:
        q = v.co; s = Vector((q.x * 3.4, q.y * 1.75, q.z * 1.7 if q.z > 0 else q.z * 0.6)); f = schnitt(s.x, s.y) * max(0, q.z); s.z += 0.6 - 0.22 * f; v.co = s + s.normalized() * 0.05 * noise.noise(s * 2)
    m.netz(bm, 'sand', '#fff', 60, facecol=lambda v, f: heller(misch(dun, hel, min(1, schnitt(v.co.x, v.co.y) * max(0, v.co.z - 1.0) * 1.3 + max(0, 0.7 - v.co.z) * 0.7)), 1 + 0.2 * noise.noise(v.co * 3)))
    for i, x in enumerate((4.1, 4.75)): klotz(m, (x, 0.1 * i, 0.14 + i * 0.12), (1.3, 2.7, 0.26), 0.1, 'sand', '#f0d8a8', 2, (0, -0.12 * i, 0.1))
    return m.fertig(0.55, 1.2, strahlen=18)


def kueche():
    a, h = toaster()
    return {'toaster': a, 'hebel': h, 'toast': toast('#ffd796', '#c07a38'), 'toast_schwarz': toast('#5a4438', '#2c201c'), 'brokkoli1': brokkoli(403), 'brokkoli2': brokkoli(404, 0.82), 'kraeuter': kraeuter(), 'petersilie': busch(413, ('#2f7a2a', '#8cc84a'), None, 70, 0.17), 'tomate': tomate(), 'zitrone': zitrone(), 'erdbeere': erdbeere(), 'pilz': pilz(), 'moehre': moehre(), 'zucker': zucker(), 'keks': keks(), 'streusel1': streusel(414), 'streusel2': streusel(415),
        'tasse': tasse(), 'teller': teller(), 'besteck': besteck(), 'nudelholz': nudelholz(), 'brett': brett(), 'salz': streuer('#eef4f8', CHROM, 6), 'pfeffer': streuer('#4a3a36', CHROM, 3), 'marmelade': marmelade(), 'kuchen': kuchen(), 'topf': topf(), 'kessel': kessel(), 'milch': milch(), 'obstschale': obstschale(), 'brotlaib': brotlaib()}
