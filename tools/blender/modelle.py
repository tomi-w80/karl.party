"""Baut alle Modelle von Karl Party. Aufruf: python modelle.py <zielordner> [welt ...]"""
import math
import os
import sys

import bpy  # noqa: F401  (lädt Blender samt bmesh und mathutils)
import bmesh
from mathutils import Matrix, Vector, noise

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bau import Modell, farbe, heller, rnd, schreibe, seed, uni  # noqa: E402

PI = math.pi
sin, cos = math.sin, math.cos
def kreis(n, r=1.0, o=0.0): return [(cos(i / n * 2 * PI + o) * r, sin(i / n * 2 * PI + o) * r) for i in range(n)]
def misch(a, b, f): a, b = farbe(a), farbe(b); return [x + (y - x) * f for x, y in zip(a, b)]
def zufall(): return Vector((uni(-1, 1), uni(-1, 1), uni(-1, 1))).normalized()


# ==================== Pflanzen ====================
def krone(m, c, r, n, farben, gr=0.2, mitte=None, kern='#33541f'):
    """Laubwolke: dunkler Kern, darüber einzelne Blätter mit weichen Normalen."""
    c = Vector(c); r = Vector(r); m.ball(c, r * 0.8, 'blatt', kern, 1, 0.3, 1.8); mitte = Vector(mitte) if mitte else c
    for _ in range(n):
        d = zufall(); p = c + Vector((d.x * r.x, d.y * r.y, d.z * r.z)) * uni(0.72, 1.08); aus = ((p - mitte).normalized() + d * 0.7).normalized()
        q = (aus * 0.55 + zufall() * 0.9 + Vector((0, 0, -0.25))).normalized(); f = 0.5 + 0.5 * d.z
        m.blatt(p, q, (aus + zufall() * 0.5).normalized(), gr * uni(0.75, 1.3), gr * uni(0.5, 0.75), heller(misch(farben[0], farben[1], min(1, max(0, f * 0.75 + uni(-0.1, 0.35)))), uni(0.85, 1.12)), bent=(aus + Vector((0, 0, 0.25))).normalized())


def ast(m, a, d, l, r, tiefe, enden, seg=6):
    pts, rad = [a.copy()], [r]; p = a.copy(); d = d.normalized()
    for i in range(4):
        d = (d + zufall() * 0.22 + Vector((0, 0, 0.1))).normalized(); p = p + d * l / 4; pts.append(p.copy()); rad.append(r * (1 - 0.16 * (i + 1)))
    m.rohr(pts, rad, 'rinde', '#d8cbb8', seg)
    if tiefe == 0: enden.append(p); return
    for i in range(3 if tiefe > 1 else 2):
        w = zufall(); w.z = abs(w.z) * 0.4; ast(m, pts[-1 - (i % 2)], (d * 0.7 + w).normalized(), l * 0.62, r * 0.42, tiefe - 1, enden, max(4, seg - 2))


def baum(s, farben, apfel=0, h=1.0, blaetter=880, gr=0.195, fern=False):
    seed(s); m = Modell(); enden = []
    for x, y in kreis(5, 1, 0.4): m.rohr([(x * 0.05, y * 0.05, 0.3), (x * 0.17, y * 0.17, 0.08), (x * 0.38, y * 0.38, -0.06)], [0.1, 0.08, 0.03], 'rinde', '#d8cbb8', 5)
    top = Vector((uni(-0.08, 0.08), uni(-0.08, 0.08), 0.95 * h)); m.rohr([(0, 0, -0.1), (0.02, 0, 0.12), (top.x * 0.4, top.y * 0.5, 0.5 * h), top], [0.2, 0.15, 0.12, 0.11], 'rinde', '#d8cbb8', 9)
    if not fern:
     for x, y in kreis(5, 1, uni(0, 6)): ast(m, top - Vector((0, 0, uni(0, 0.25))), Vector((x, y, uni(0.5, 1.0))), 0.62, 0.065, 1, enden)
     ast(m, top, Vector((0, 0, 1)), 0.75, 0.08, 1, enden)
    cl = [(0, 0, 1.95 * h, 0.62)] + [(x, y, 1.52 * h + uni(-0.12, 0.2), uni(0.42, 0.55)) for x, y in kreis(6, 0.56, uni(0, 6))]; mi = (0, 0, 1.45 * h); g = sum(q[3] ** 2 for q in cl)
    for x, y, z, r in cl: krone(m, (x, y, z), (r, r, r * 0.82), int(blaetter * r * r / g), farben, gr, mi)
    for i in range(apfel):
        x, y, z, r = cl[i % len(cl)]; d = zufall(); d.z = -abs(d.z) * 0.5 + 0.1; d.y = -abs(d.y) if i % 3 else d.y; p = Vector((x, y, z)) + d.normalized() * r * 1.02
        m.dreh([(0, -0.075), (0.05, -0.07), (0.088, 0), (0.07, 0.065), (0.02, 0.055), (0, 0.045)], p, 'glatt', misch('#c21f22', '#e8a13a', uni(0, 0.35)), 9)
    return m.fertig(0.62, 0.7, strahlen=20)


def busch(s, farben, blueten=None, n=100, gr=0.145):
    seed(s); m = Modell()
    for x, y, z, r in [(0, 0, 0.3, 0.42), (0.3, 0.1, 0.22, 0.3), (-0.28, 0.12, 0.2, 0.28), (0.04, -0.26, 0.2, 0.29)]: krone(m, (x, y, z), (r, r, r * 0.85), n, farben, gr, (0, 0, 0.05))
    if blueten:
        for _ in range(16):
            d = zufall(); d.z = abs(d.z) * 0.8 + 0.25; p = Vector((d.x * 0.5, d.y * 0.46, 0.18 + d.z * 0.5))
            for x, y in kreis(5, 1, uni(0, 1)): m.blatt(p, Vector((x, y, 0.5)), Vector((0, 0, 1)), 0.07, 0.06, blueten, 'glatt')
            m.ball(p, 0.018, 'glatt', '#f3c74a', 1)
    return m.fertig(0.7, 0.5, strahlen=20)


def nadelbaum(s, schnee):
    seed(s); m = Modell(); H = 2.5; m.rohr([(0, 0, -0.1), (0, 0, 0.2), (0.02, 0, H * 0.96)], [0.14, 0.1, 0.012], 'rinde', '#a98f78', 7)
    m.dreh([(0.42, 0.42), (0.28, 1.0), (0.13, 1.75), (0, 2.35)], (0, 0, 0), 'blatt', '#12291c', 9)
    for k in range(11):
        f = k / 10; z = 0.36 + f * 1.95; L = 0.86 * (1 - f) ** 0.85 + 0.1; n = max(5, int(11 - f * 5)); o = uni(0, 6)
        for x, y in kreis(n, 1, o):
            l = L * uni(0.85, 1.1); d = Vector((x, y, -0.32 + 0.35 * f)).normalized(); q = d.cross(Vector((0, 0, 1))).normalized(); a = Vector((0, 0, z)); t = misch('#1c4a2c', '#3f7f49', uni(0, 0.8)); nn = (Vector((x, y, 0.9))).normalized()
            for j in range(5):
                g = (j + 0.6) / 5; p = a + d * l * g + Vector((0, 0, -0.1 * g * g * l)); w = 0.30 * l * (1.12 - g) + 0.05
                for sg in (-1, 1): m.blatt(p, d * 0.75 + q * sg + Vector((0, 0, uni(-0.15, 0.1))), Vector((0, 0, 1)), w * 1.35, w * 0.52, heller(t, uni(0.8, 1.2)), bent=nn)
            m.blatt(a + d * l * 0.75 + Vector((0, 0, -0.06 * l)), d + Vector((0, 0, -0.1)), Vector((0, 0, 1)), 0.32 * l + 0.05, 0.12, heller(t, 1.15), bent=nn)
            if schnee:
                p = a + d * l * 0.2 + Vector((0, 0, 0.035)); e = a + d * l * uni(0.86, 1.0) + Vector((0, 0, 0.015 - 0.09 * l)); mi = (p + e) / 2 + Vector((0, 0, 0.05)); w = q * l * 0.27; n1 = (nn + Vector((0, 0, 1.2))).normalized()
                for A in ([p, mi + w, e], [p, e, mi - w]): m.tri([v for v in A], [n1, (n1 + (A[1] - mi) * 0.8).normalized(), (n1 + (A[2] - mi) * 0.8).normalized()], [(0, 0), (0.2, 0), (0, 0.2)], [farbe('#ffffff')] * 3, 'schnee')
    return m.fertig(0.6, 0.6, strahlen=18)


def halme(s, n, h, farben, neig=0.5, breit=0.045, streu=0.16, aehre=None):
    seed(s); m = Modell()
    for _ in range(n):
        a = uni(0, 6.28); r = streu * math.sqrt(uni(0, 1)); p = Vector((cos(a) * r, sin(a) * r, -0.03)); w = Vector((cos(a), sin(a), 0)) * neig * uni(0.3, 1.2); l = h * uni(0.6, 1.15); q = Vector((-sin(a + uni(-1, 1)), cos(a), 0)).normalized() * breit * uni(0.7, 1.2)
        c0, c1 = heller(farben[0], 0.7), heller(misch(farben[0], farben[1], uni(0.3, 1)), uni(0.9, 1.1)); mi = p + Vector((0, 0, l * 0.55)) + w * l * 0.3; e = p + Vector((0, 0, l * 0.93)) + w * l; nn = (Vector((0, 0, 1)) + w * 0.5).normalized()
        A, B, C, D = p - q / 2, p + q / 2, mi - q * 0.38, mi + q * 0.38; cm = [(x + y) / 2 for x, y in zip(c0, c1)]
        m.tri([A, B, D], [nn] * 3, [(0.4, 0), (0.6, 0), (0.6, 0.5)], [c0, c0, cm], 'blatt'); m.tri([A, D, C], [nn] * 3, [(0.4, 0), (0.6, 0.5), (0.4, 0.5)], [c0, cm, cm], 'blatt'); m.tri([C, D, e], [nn] * 3, [(0.4, 0.5), (0.6, 0.5), (0.5, 1)], [cm, cm, c1], 'blatt')
        if aehre and rnd.random() < 0.35: m.ball(e, (0.018, 0.018, 0.075), 'glatt', aehre, 1)
    return m.fertig(0)


def sonnenblume():
    seed(5); m = Modell(); m.rohr([(0, 0, -0.05), (0.03, 0, 0.45), (0, 0, 0.85), (0, -0.06, 0.95)], [0.03, 0.026, 0.02, 0.024], 'blatt', '#5f8a35', 6)
    for i, z in enumerate((0.25, 0.42, 0.6)):
        a = i * 2.2; m.blatt(Vector((0.02, 0, z)), Vector((cos(a), sin(a), 0.25)), Vector((0, 0, 1)), 0.3, 0.2, '#5a8a34')
    c = Vector((0, -0.09, 0.97)); n = Vector((0, -0.85, 0.5)).normalized(); u = Vector((1, 0, 0)); v = n.cross(u)
    for ring, (l, o) in enumerate(((0.24, 0), (0.2, 0.2))):
        for x, y in kreis(15, 1, o): d = u * x + v * y; m.blatt(c + d * 0.09 + n * 0.012 * ring, d + n * 0.12, n, l, 0.085, misch('#f0a51c', '#ffd23a', uni(0, 1)), 'blatt')
    m.dreh([(0.125, 0), (0.12, 0.03), (0.07, 0.045), (0, 0.035)], c, 'geflecht', '#5d3a1c', 14, (math.acos(n.z), 0, 0), rep=3)
    return m.fertig(0.6, 0.3, strahlen=16)


def rosen():
    seed(9); m = Modell()
    for i in range(5):
        x, y = uni(-0.2, 0.2), uni(-0.2, 0.2); h = uni(0.42, 0.75); m.rohr([(x * 0.4, y * 0.4, -0.04), (x, y, h * 0.6), (x * 1.1, y * 1.1, h)], [0.017, 0.014, 0.012], 'blatt', '#4d7a34', 5); p = Vector((x * 1.1, y * 1.1, h)); t = misch('#d6246e', '#ff8fc0', uni(0, 1))
        for k in range(3):
            for a, b in kreis(6, 1, k * 0.5): m.blatt(p + Vector((0, 0, 0.012 * k)), Vector((a, b, 0.35 + k * 0.75)), Vector((0, 0, 1)), 0.12 - k * 0.022, 0.1, heller(t, 1 - k * 0.1), 'blatt', 0.35)
        m.ball(p + Vector((0, 0, 0.05)), 0.03, 'glatt', '#f6cf4d', 1)
        for z in (0.35, 0.6): a = uni(0, 6); m.blatt(Vector((x * 0.8, y * 0.8, h * z)), Vector((cos(a), sin(a), 0.4)), Vector((0, 0, 1)), 0.15, 0.085, '#4d7f36')
    return m.fertig(0.55, 0.3, strahlen=16)


def steine(s, t='#ffffff', moos=False):
    seed(s); m = Modell(); m.stein((0, 0, 0.13), (0.44, 0.36, 0.32), 'fels', t, 3); m.stein((0.42, -0.1, 0.05), (0.19, 0.16, 0.14), 'fels', t); m.stein((-0.3, -0.27, 0.03), (0.13, 0.1, 0.1), 'fels', t); return m.fertig(0.8, 0.6)


# ==================== Bauteile ====================
def bretterwand(m, x0, x1, z0, z1, y, breite, farben, m_='holz', dicke=0.05, quer=False, achse='x', loch=()):
    """Wand aus einzelnen Brettern; loch: Rechtecke (x0, x1, z0, z1), die frei bleiben."""
    a0, a1 = (z0, z1) if quer else (x0, x1); n = max(1, round((a1 - a0) / breite)); w = (a1 - a0) / n
    for i in range(n):
        a = a0 + w * (i + 0.5); seg = [(x0, x1) if quer else (z0, z1)]
        for lx0, lx1, lz0, lz1 in loch:
            la, lb, sa, sb = (lz0, lz1, lx0, lx1) if quer else (lx0, lx1, lz0, lz1)
            if la < a < lb: seg = [t for s0, s1 in seg for t in ((s0, min(s1, sa)), (max(s0, sb), s1)) if t[1] - t[0] > 0.02]
        for s0, s1 in seg:
            c = ((s0 + s1) / 2, a) if quer else (a, (s0 + s1) / 2); s = (s1 - s0, dicke, w * 0.96) if quer else (w * 0.96, dicke, s1 - s0); yy = y + uni(-0.006, 0.006); t = heller(farben, uni(0.86, 1.08))
            if achse == 'x': m.box((c[0], yy, c[1]), s, 'holz', t, b=0.008)
            else: m.box((yy, c[0], c[1]), (s[1], s[0], s[2]), 'holz', t, b=0.008)


def ziegeldach(m, breit, tief, hoch, z, t, ueber=0.18, reihen=9, spalten=12, schnee=False):
    """Satteldach, First entlang X, mit einzeln gelegten Ziegeln."""
    l = math.hypot(tief / 2 + ueber, hoch * (tief / 2 + ueber) / (tief / 2)); w = math.atan2(hoch, tief / 2)
    for sg in (-1, 1):
        def ort(s, h=0.0): return (sg * (cos(w) * s + sin(w) * h), z + hoch - sin(w) * s + cos(w) * h)
        y, zz = ort(l / 2, -0.03); m.box((0, y, zz), (breit + ueber * 2, l, 0.05), 'holz', '#7a5a3c', (-sg * w, 0, 0), 0.01)
        for r in range(reihen):
            for c in range(spalten):
                bw = (breit + ueber * 2) / spalten; y, zz = ort((r + 0.5) * l / reihen, 0.03 + uni(0, 0.008)); m.box((-breit / 2 - ueber + (c + 0.5) * bw, y, zz), (bw * 0.95, l / reihen * 1.25, 0.03), 'glatt', heller(t, uni(0.78, 1.12)), (-sg * (w - 0.07), 0, uni(-0.015, 0.015)), 0.008)
        if schnee:
            bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=18, y_segments=10, size=0.5); o = Vector((uni(0, 9), uni(0, 9), 0))
            for v in bm.verts:
                rand = min(0.5 - abs(v.co.x), 0.5 - abs(v.co.y)); d = 0.15 * min(1, rand * 9) ** 0.5 + 0.04 * noise.noise(v.co * 5 + o); x, s = v.co.x * (breit + ueber * 2.2), (v.co.y + 0.5) * l * 0.98; y, zz = ort(s, 0.045 + d); v.co = Vector((x, y, zz))
            if sg > 0: bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
            bm.normal_update()
            if sum(f.normal.z for f in bm.faces) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
            m.netz(bm, 'schnee', '#ffffff', 60)
    m.rohr([(-breit / 2 - ueber, 0, z + hoch + 0.045), (breit / 2 + ueber, 0, z + hoch + 0.045)], 0.06, 'glatt', heller(t, 0.85), 8)


def fenster(m, x, y, z, b, h, rahmen='#f4efe4', licht=False, kreuz=True, sy=-1):
    m.box((x, y, z), (b, 0.03, h), 'leuchtet' if licht else 'metall', '#ffcf7a' if licht else '#6f8ea6', b=0)
    for sg in (-1, 1): m.box((x + sg * b / 2, y + sy * 0.02, z), (0.06, 0.07, h + 0.1), 'holz', rahmen, b=0.01); m.box((x, y + sy * 0.02, z + sg * h / 2), (b + 0.1, 0.07, 0.06), 'holz', rahmen, b=0.01)
    if kreuz: m.box((x, y + sy * 0.025, z), (0.03, 0.04, h), 'holz', rahmen, b=0); m.box((x, y + sy * 0.025, z), (b, 0.04, 0.03), 'holz', rahmen, b=0)


# ==================== Gemeinsames ====================
def krone_gold():
    seed(2); m = Modell(); G = '#ffc83d'; m.dreh([(0.33, 0.02), (0.43, 0.0), (0.45, 0.05), (0.43, 0.1), (0.415, 0.12), (0.42, 0.3), (0.45, 0.33), (0.43, 0.37), (0.38, 0.37), (0.37, 0.05)], (0, 0, 0), 'metall', G, 40)
    m.ball((0, 0, 0.26), (0.36, 0.36, 0.26), 'glatt', '#8f1230', 3, 0.14, 2.4)
    for i, (x, y) in enumerate(kreis(6)):
        a = math.atan2(y, x); q = Vector((-sin(a), cos(a), 0)); o = Vector((x, y, 0)); z = lambda h: Vector((0, 0, h))
        for w, sg in ((0.16, 1), (0.16, -1)): m.rohr([o * 0.41 + q * w * sg + z(0.33), o * 0.42 + q * w * sg * 0.62 + z(0.45), o * 0.45 + z(0.66)], [0.035, 0.032, 0.022], 'metall', G, 6)
        m.flaeche([o * 0.41 + q * 0.16 + z(0.33), o * 0.41 - q * 0.16 + z(0.33), o * 0.445 + z(0.64)][:: -1], 'metall', G); m.flaeche([o * 0.405 + q * 0.16 + z(0.33), o * 0.405 - q * 0.16 + z(0.33), o * 0.44 + z(0.64)], 'metall', G)
        m.ball(o * 0.45 + z(0.7), 0.062, 'glatt', '#f7f1e6', 2); m.ball(o * 0.435 + z(0.21), (0.055, 0.055, 0.065), 'metall', '#e0263c' if i % 2 else '#2f6bff', 2); m.ball(o * 0.415 + q * 0.21 * 1.0 + z(0.21), 0.028, 'glatt', '#fff6e6', 1)
    return m


def karl():
    seed(4); m = Modell(); R = '#6d2bb3'; HAUT = '#eab48e'
    m.dreh([(0.0, 0.03), (0.6, 0.03), (0.61, 0.1), (0.54, 0.4), (0.42, 0.75), (0.34, 1.0), (0.28, 1.12), (0, 1.14)], (0, 0, 0), 'glatt', R, 54, falten=0.07, nf=11)
    for x, y in kreis(26, 0.6): m.ball((x, y, 0.09), (0.095, 0.095, 0.09), 'glatt', '#f6f1ea', 1, 0.2)
    for i, (x, y) in enumerate(kreis(9, 0.66, 0.2)): m.ball((x, y, 0.1), (0.02, 0.02, 0.035), 'glatt', '#2a2220', 1)
    for z, r in ((1.03, 0.36), (1.12, 0.3)):
        for x, y in kreis(20, r): m.ball((x, y, z), 0.085, 'glatt', '#f6f1ea', 1, 0.2)
    m.box((0, -0.42, 0.62), (0.14, 0.05, 0.8), 'metall', '#e8b23a', (-0.3, 0, 0), 0.01)
    for sg in (-1, 1):
        m.rohr([(sg * 0.24, -0.02, 1.0), (sg * 0.46, -0.1, 0.86), (sg * 0.56, -0.28, 0.72)], [0.14, 0.15, 0.17], 'glatt', R, 12, False); m.dreh([(0.13, 0), (0.19, 0), (0.19, 0.07), (0.13, 0.07)], (sg * 0.555, -0.27, 0.7), 'glatt', '#f6f1ea', 14, (0.9, sg * 0.35, 0)); m.ball((sg * 0.585, -0.36, 0.69), (0.085, 0.095, 0.08), 'glatt', HAUT, 2)
        for k in range(3): m.ball((sg * 0.585 + (k - 1) * 0.045, -0.43, 0.67), (0.024, 0.045, 0.026), 'glatt', HAUT, 1)
    m.ball((0, -0.03, 1.46), (0.34, 0.33, 0.37), 'glatt', HAUT, 3)
    for sg in (-1, 1):
        m.ball((sg * 0.335, -0.02, 1.45), (0.05, 0.07, 0.09), 'glatt', HAUT, 1); m.ball((sg * 0.125, -0.31, 1.54), (0.06, 0.045, 0.062), 'glatt', '#ffffff', 2); m.ball((sg * 0.12, -0.348, 1.54), (0.033, 0.016, 0.036), 'glatt', '#3a2413', 1)
        m.rohr([(sg * 0.05, -0.345, 1.63), (sg * 0.13, -0.35, 1.665), (sg * 0.22, -0.3, 1.63)], [0.018, 0.03, 0.014], 'glatt', '#8a3a18', 6); m.ball((sg * 0.2, -0.26, 1.42), (0.075, 0.05, 0.055), 'glatt', '#e59a7a', 1)
    m.ball((0, -0.37, 1.455), (0.062, 0.07, 0.06), 'glatt', '#e2a07c', 2)
    m.ball((0, -0.12, 1.24), (0.33, 0.26, 0.27), 'rinde', '#c05a26', 3, 0.14, 2.5)
    for _ in range(230):
        a = uni(-1.75, 1.75); z = uni(0.98, 1.42); w = 0.33 * math.sqrt(max(0.02, 1 - ((z - 1.24) / 0.34) ** 2)); p = Vector((sin(a) * w, -0.12 - cos(a) * w * 0.82, z)); d = Vector((sin(a) * 0.35, -0.25, -1)); m.blatt(p, d, Vector((sin(a), -cos(a), 0.1)), uni(0.11, 0.19), 0.045, misch('#a8481c', '#e0813c', uni(0, 1)), 'blatt', bent=Vector((sin(a), -cos(a), 0.35)).normalized())
    for sg in (-1, 1): m.rohr([(0, -0.4, 1.385), (sg * 0.11, -0.4, 1.37), (sg * 0.23, -0.31, 1.40), (sg * 0.29, -0.27, 1.46)], [0.04, 0.05, 0.03, 0.008], 'rinde', '#cf6a2c', 7)
    m.dazu(krone_gold(), (0, -0.02, 1.69), 0, 0.88); return m


def allgemein():
    out = {'krone': krone_gold().fertig(0.55, 0.5, False), 'karl': karl().fertig(0.75, 0.6)}
    for name, holz in (('rahmen_holz', True), ('rahmen_stein', False)):
        seed(6); m = Modell(); W, H = 5.18, 7.78
        for sg in (-1, 1):
            if holz: m.box((sg * W, 0, 0.08), (0.36, H * 2 + 0.36, 0.34), 'holz', '#a9713f', b=0.04, wander=0.1); m.box((0, sg * H, 0.08), (W * 2 - 0.36, 0.36, 0.34), 'holz', '#a9713f', b=0.04, wander=0.1)
            else:
                for i in range(18): m.box((sg * W, -H + (i + 0.5) * H / 9, 0.06), (uni(0.34, 0.42), H / 9 * 0.97, uni(0.32, 0.4)), 'fels', '#e6dfe8', b=0.035, wander=0.12)
                for i in range(12): m.box((-W + (i + 0.5) * W / 6, sg * H, 0.06), (W / 6 * 0.97, uni(0.34, 0.42), uni(0.32, 0.4)), 'fels', '#e6dfe8', b=0.035, wander=0.12)
        m.box((0, 0, -0.62), (W * 2 + 0.3, H * 2 + 0.3, 1.1), 'holz' if holz else 'mauer', '#8a5f38' if holz else '#d8d0dc', b=0, teil=1.2)
        for sx in (-1, 1):
            for sy in (-1, 1):
                if holz: m.zyl((sx * W, sy * H, -1.1), 0.27, 1.5, 'holz', '#8f5c30', seg=14, b=0.03)
                else: m.box((sx * W, sy * H, -0.2), (0.6, 0.6, 1.1), 'fels', '#d5ccd8', b=0.05)
        out[name] = m.fertig(0.8, 0.6)
    seed(3); m = Modell(); m.ball((0, 0, 0), (0.42, 0.34, 0.34), 'glatt', '#a9763f', 4, 0.16, 1.5, (0, 0.3, 0), facecol=lambda v, f: misch('#8a5a2c', '#c9975a', max(0, min(1, 0.5 + noise.noise(v.co * 9))))); m.rohr([(0.08, 0, 0.3), (0.1, 0, 0.45), (0.16, 0, 0.55)], 0.028, 'geflecht', '#3a2c20', 6); m.ball((0.17, 0, 0.58), 0.08, 'leuchtet', '#ffb03a', 1); out['kartoffel'] = m.fertig(0.4, 0.3, False)
    seed(3); m = Modell(); m.ball((0, 0, 0), 0.48, 'metall', '#2c2f36', 3); m.zyl((0, 0, 0.44), 0.13, 0.1, 'metall', '#3a3d46', seg=14, b=0.015); m.rohr([(0, 0, 0.5), (0.04, 0, 0.64), (0.13, 0, 0.7)], 0.028, 'geflecht', '#c9b48c', 6); m.ball((0.15, 0, 0.72), 0.085, 'leuchtet', '#ffa62e', 1); out['bombe'] = m.fertig(0.3, 0.3, False)
    seed(3); m = Modell(); m.dreh([(0, 0.03), (0.3, 0.03), (0.33, 0.06), (0.39, 0.06), (0.4, 0.045), (0.4, -0.045), (0.39, -0.06), (0.33, -0.06), (0.3, -0.03), (0, -0.03)], (0, 0, 0), 'metall', '#ffc636', 32, (PI / 2, 0, 0))
    for sg in (-1, 1):
        for a, b, w in (((-0.1, 0.17), (-0.1, -0.17), 0.05), ((-0.08, 0.0), (0.12, 0.17), 0.045), ((-0.06, 0.02), (0.13, -0.17), 0.045)): m.rohr([(a[0] * sg, sg * 0.035, a[1]), (b[0] * sg, sg * 0.035, b[1])], w * 0.7, 'metall', '#e79f12', 6)
    out['taler'] = m.fertig(0.4, 0.2, False)
    seed(8); m = Modell(); m.dreh([(0, 0.06), (0.17, 0.06), (0.2, 0.0), (0.2, -0.1), (0, -0.1)], (0, 0, 0), 'fels', '#fff4e4', 11, wander=0.0); m.p = [[(x * (1 + 0.14 * sin(3 * math.atan2(y, x))), y * (1 + 0.1 * cos(2 * math.atan2(y, x))), z) for x, y, z in t] for t in m.p]; out['trittstein'] = m.fertig(0.3, 0.2, False)
    seed(8); m = Modell(); m.rohr([(0, 0, -0.2), (0.01, 0, 1.3)], [0.07, 0.06], 'holz', '#8a6440', 9)
    for i, (z, h) in enumerate(((1.05, 0.28),)):
        for sg in (-0.5, 0.5): m.box((0, -0.3, z + sg * h * 0.5), (0.05, 0.8, h * 0.48), 'holz', '#e0a94c', b=0.01, wander=0.1)
        for sg in (-1, 1): m.flaeche([(0.025 * sg, -0.7, z + 0.2), (0.025 * sg, -0.7, z - 0.2), (0.025 * sg, -0.98, z)][:: sg], 'holz', '#e0a94c')
    out['wegweiser'] = m.fertig(0.6, 0.4)
    return out


# ==================== Schrebergarten ====================
def zwerg():
    seed(11); m = Modell(); m.dreh([(0, 0), (0.2, 0), (0.24, 0.1), (0.25, 0.26), (0.19, 0.46), (0.1, 0.54), (0, 0.55)], (0, 0, 0.1), 'glatt', '#2f5ba8', 18)
    for sg in (-1, 1): m.ball((sg * 0.1, -0.06, 0.05), (0.095, 0.15, 0.07), 'glatt', '#4a2f1d', 2); m.rohr([(sg * 0.2, 0, 0.5), (sg * 0.29, -0.08, 0.38), (sg * 0.2, -0.2, 0.33)], [0.07, 0.065, 0.055], 'glatt', '#2f5ba8', 8); m.ball((sg * 0.18, -0.22, 0.33), 0.055, 'glatt', '#e6ad86', 1)
    m.dreh([(0.245, 0), (0.262, 0.01), (0.262, 0.05), (0.245, 0.06)], (0, 0, 0.3), 'glatt', '#3a2417', 18); m.box((0, -0.262, 0.33), (0.08, 0.02, 0.07), 'metall', '#e9b83c', b=0.005)
    m.ball((0, 0, 0.72), (0.17, 0.165, 0.18), 'glatt', '#e8b18b', 3); m.ball((0, -0.17, 0.72), 0.045, 'glatt', '#dd8f6e', 1); m.ball((0, -0.075, 0.6), (0.17, 0.13, 0.19), 'rinde', '#fffaf0', 3, 0.16, 3)
    for sg in (-1, 1): m.ball((sg * 0.062, -0.152, 0.765), 0.02, 'glatt', '#20160f', 1); m.ball((sg * 0.06, -0.165, 0.685), (0.075, 0.035, 0.03), 'rinde', '#fffaf0', 1)
    m.rohr([(0, 0, 0.8), (0, 0.01, 0.98), (0.02, 0.05, 1.13), (0.08, 0.1, 1.24), (0.12, 0.12, 1.27)], [0.19, 0.14, 0.085, 0.04, 0.012], 'glatt', '#c8262b', 14); m.dreh([(0.17, 0), (0.2, 0.0), (0.205, 0.04), (0.17, 0.06)], (0, 0, 0.79), 'glatt', '#a81c22', 16)
    return m.fertig(0.8, 0.4)


def laube():
    seed(12); m = Modell(); W, T, H = 2.5, 1.9, 1.75; m.box((0, 0, -0.12), (W + 0.16, T + 0.16, 0.44), 'mauer', '#d8d2c8', b=0.02)
    f, tuer = (0.28, 1.0, 0.75, 1.4), (-0.92, -0.2, 0.0, 1.45); m.box((0, 0, H / 2 + 0.1), (W - 0.1, T - 0.1, H - 0.05), 'holz', '#6f4a34', b=0)
    bretterwand(m, -W / 2, W / 2, 0.1, H + 0.08, -T / 2, 0.16, farbe('#c0564a'), quer=True, loch=(f, tuer)); bretterwand(m, -W / 2, W / 2, 0.1, H + 0.08, T / 2, 0.16, farbe('#c0564a'), quer=True)
    for sg in (-1, 1):
        bretterwand(m, -T / 2, T / 2, 0.1, H + 0.08, sg * W / 2, 0.16, farbe('#c0564a'), quer=True, achse='y')
        for sy in (-1, 1): m.box((sg * W / 2, sy * T / 2, H / 2 + 0.08), (0.13, 0.13, H + 0.05), 'holz', '#f1ebdd', b=0.015)
        for k in range(7):
            h = 0.86 * (1 - (k + 0.5) / 7); m.box((sg * (W / 2 - 0.01), 0, H + 0.1 + (k + 0.5) * 0.86 / 7), (0.05, T * h / 0.86, 0.118), 'holz', heller('#c0564a', uni(0.88, 1.08)), b=0.008)
    ziegeldach(m, W, T, 0.86, H + 0.1, '#6d5a63', 0.24, 9, 13); fenster(m, 0.64, -T / 2 - 0.0, 1.08, 0.7, 0.62)
    for sg in (-1, 1): m.box((0.64 + sg * 0.5, -T / 2 - 0.05, 1.08), (0.26, 0.04, 0.72), 'holz', '#3f7a52', b=0.01)
    bretterwand(m, -0.9, -0.22, 0.04, 1.42, -T / 2 - 0.02, 0.17, farbe('#4c8a62')); m.ball((-0.3, -T / 2 - 0.08, 0.72), 0.035, 'metall', '#e9c25a', 1)
    for sg in (-1, 1): m.box((-0.56 + sg * 0.4, -T / 2 - 0.03, 0.75), (0.09, 0.08, 1.5), 'holz', '#f1ebdd', b=0.012)
    m.box((-0.56, -T / 2 - 0.03, 1.5), (0.92, 0.08, 0.1), 'holz', '#f1ebdd', b=0.012); m.box((-0.56, -T / 2 - 0.3, 0.02), (0.95, 0.5, 0.1), 'fels', '#e8e2d8', b=0.02)
    m.box((0.64, -T / 2 - 0.16, 0.68), (0.84, 0.2, 0.16), 'holz', '#8a5f3a', b=0.015)
    for i in range(16):
        p = Vector((0.27 + i * 0.049, -T / 2 - 0.16 + uni(-0.06, 0.06), 0.78 + uni(0, 0.1))); t = ('#e2403f', '#f29ab8', '#ffd04a')[i % 3]
        for x, y in kreis(5, 1, uni(0, 1)): m.blatt(p, Vector((x, y, 0.6)), Vector((0, 0, 1)), 0.075, 0.06, t, 'glatt')
        m.blatt(p - Vector((0, 0, 0.03)), Vector((uni(-1, 1), -1, -0.4)), Vector((0, -0.5, 1)), 0.13, 0.07, '#4f8538')
    # Regentonne
    m.dreh([(0, 0), (0.24, 0), (0.29, 0.3), (0.27, 0.62), (0.24, 0.62), (0.24, 0.56), (0, 0.56)], (W / 2 + 0.38, -0.5, 0), 'holz', '#9a7146', 18, rep=6)
    for z in (0.12, 0.46): m.dreh([(0.27, 0), (0.3, 0), (0.3, 0.05), (0.27, 0.05)], (W / 2 + 0.38, -0.5, z), 'metall', '#6b6f75', 18)
    m.rohr([(W / 2 + 0.1, -T / 2 - 0.15, H + 0.1), (W / 2 + 0.16, -0.75, H - 0.1), (W / 2 + 0.36, -0.55, 0.75)], 0.035, 'metall', '#9aa2a8', 7)
    return m.fertig(0.85, 0.9)


def beet():
    seed(13); m = Modell(); m.box((0, 0, 0.12), (2.1, 0.95, 0.22), 'weg', '#8f7460', b=0, teil=0.25)
    for sg in (-1, 1): m.box((0, sg * 0.52, 0.13), (2.3, 0.07, 0.3), 'holz', '#a77c50', b=0.012); m.box((sg * 1.12, 0, 0.13), (0.07, 1.0, 0.3), 'holz', '#a77c50', b=0.012)
    for i, x in enumerate((-0.82, -0.42, 0.0, 0.42, 0.82)):
        for k in range(4):
            for a, b in kreis(7 - k, 1, k * 0.7 + i): m.blatt(Vector((x, -0.22, 0.25 + 0.02 * k)), Vector((a, b, 0.25 + k * 0.6)), Vector((0, 0, 1)), 0.2 - k * 0.025, 0.2 - k * 0.03, misch('#5b9340', '#b6dd84', k / 3), 'blatt', 0.4)
    for i in range(9):
        x = -0.92 + i * 0.23; m.dreh([(0, 0), (0.045, 0.0), (0.04, 0.03), (0, 0.04)], (x, 0.24, 0.225), 'glatt', '#ee7a22', 8)
        for _ in range(8): m.blatt(Vector((x, 0.24, 0.25)), Vector((uni(-0.5, 0.5), uni(-0.5, 0.5), 1)), zufall(), uni(0.2, 0.32), 0.05, misch('#4f8f38', '#86c257', uni(0, 1)))
    return m.fertig(0.8, 0.5)


def sprenger():
    m = Modell(); m.dreh([(0, 0), (0.16, 0), (0.16, 0.04), (0.05, 0.08), (0.05, 0.36), (0.08, 0.38), (0.08, 0.44), (0, 0.46)], (0, 0, 0), 'metall', '#c9ced4', 14)
    for sg in (-1, 1): m.rohr([(0, 0, 0.41), (sg * 0.3, 0, 0.42), (sg * 0.44, sg * 0.05, 0.47)], [0.03, 0.026, 0.02], 'metall', '#d8a63c', 7)
    return m.fertig(0.5, 0.3)


def zaun():
    seed(14); m = Modell()
    for i in range(6): x = -0.75 + i * 0.3; m.box((x, 0, 0.3), (0.11, 0.035, 0.72), 'holz', heller('#efe8da', uni(0.9, 1.05)), b=0.01); m.flaeche([(x - 0.055, -0.0175, 0.66), (x + 0.055, -0.0175, 0.66), (x, -0.0175, 0.74)], 'holz', '#efe8da'); m.flaeche([(x + 0.055, 0.0175, 0.66), (x - 0.055, 0.0175, 0.66), (x, 0.0175, 0.74)], 'holz', '#efe8da')
    for z in (0.2, 0.48): m.box((0, 0.035, z), (1.8, 0.035, 0.07), 'holz', '#e3dbcb', b=0.008)
    return m.fertig(0.6, 0.4)


LAUB = ('#55852f', '#a9d05c'); EICHE = ('#5d8238', '#b3c65c')
def garten():
    return {'apfel1': baum(21, LAUB, 13), 'apfel2': baum(22, ('#4f822d', '#9ccb55'), 11), 'baum_fern': baum(28, LAUB, 0, 1.0, 170, 0.4, True), 'busch_fern': busch(29, LAUB, None, 16, 0.33), 'busch': busch(23, ('#3f7030', '#86b552')), 'busch2': busch(24, ('#4a7a35', '#8fbb5a'), '#f7e9f2'),
        'gras': halme(25, 11, 0.4, ('#4c7f2e', '#a5c95a')), 'sonnenblume': sonnenblume(), 'rosen': rosen(), 'zwerg': zwerg(), 'laube': laube(), 'beet': beet(), 'sprenger': sprenger(), 'zaun': zaun()}


# ==================== Nordseeinsel ====================
def strandkorb(t):
    seed(31); m = Modell(); G = '#dcb983'; W, T = 1.05, 0.78
    m.box((0, 0, 0.27), (W, T, 0.46), 'geflecht', G, b=0.03); m.box((0, -0.03, 0.54), (W - 0.12, T - 0.1, 0.12), 'glatt', t, b=0.04)
    for k in (-1, 1): m.box((k * (W / 2 - 0.02), -0.02, 0.76), (0.09, T - 0.06, 0.5), 'geflecht', G, b=0.025); m.box((k * (W / 2 - 0.02), -0.05, 1.02), (0.12, T - 0.02, 0.05), 'holz', '#f0e4cc', b=0.012)
    # gewölbte Haube
    bm = bmesh.new(); n, bg = 12, 9; prof = []
    for i in range(n + 1):
        f = i / n
        if f < 0.45: g = f / 0.45; prof.append((0.32 + 0.03 * g, 0.6 + g * 0.62))
        else: a = (f - 0.45) / 0.55 * PI * 0.62; prof.append((0.35 - 0.36 * sin(a) * 1.02 - 0.0, 1.22 + 0.36 * (1 - cos(a)) * 0.0 + 0.36 * sin(a) * 0.62 - 0.1 * (a / 2) ** 2))
    for sh in (0, 0.05):
        V = [[bm.verts.new((-W / 2 + W * j / bg, y + (sh if i < 6 else sh * 0.4), z + (sh if i >= 5 else 0))) for j in range(bg + 1)] for i, (y, z) in enumerate(prof)]
        for i in range(n):
            for j in range(bg): q = (V[i][j], V[i][j + 1], V[i + 1][j + 1], V[i + 1][j]); bm.faces.new(q if not sh else q[::-1])
    streifen = lambda v, f: misch(t, '#fbf6ea', 1.0 if int((f.calc_center_median().x + W / 2) / W * bg) % 2 else 0.0)
    m.netz(bm, 'glatt', t, 60, facecol=streifen, facemat=lambda f: 'glatt')
    for k in (-1, 1):
        P = [Vector((k * W / 2, y, z)) for y, z in prof]; c = Vector((k * W / 2, 0.1, 0.95))
        for a, b in zip(P, P[1:]): m.flaeche([c, a, b] if k > 0 else [c, b, a], 'geflecht', G, uv=[(c.y * 2, c.z * 2), (a.y * 2, a.z * 2), (b.y * 2, b.z * 2)], nor=Vector((k, 0, 0))); m.flaeche([c, b, a] if k > 0 else [c, a, b], 'geflecht', G, uv=[(c.y * 2, c.z * 2), (a.y * 2, a.z * 2), (b.y * 2, b.z * 2)], nor=Vector((-k, 0, 0)))
        m.rohr([p + Vector((k * 0.01, 0, 0.01)) for p in P], 0.025, 'holz', '#f0e4cc', 6)
    for i in range(5): m.box((-0.4 + i * 0.2, 0.24, 0.85), (0.17, 0.08, 0.5), 'glatt', t if i % 2 == 0 else '#fbf6ea', (0.12, 0, 0), 0.03)
    m.box((0.3, -0.42, 0.3), (0.05, 0.05, 0.1), 'metall', '#c9ced4', b=0.01); m.box((0, -T / 2 - 0.02, 0.17), (W - 0.1, 0.06, 0.2), 'geflecht', '#c9a56e', b=0.015)
    return m.fertig(0.85, 0.6)


def leuchtturm():
    seed(32); m = Modell(); m.dreh([(0, -0.5), (1.3, -0.5), (1.22, 0.32), (1.1, 0.4), (0, 0.4)], (0, 0, 0), 'mauer', '#e9e3d8', 28)
    R = lambda z: 0.86 - 0.075 * (z - 0.4); z = 0.4
    for i in range(5): m.dreh([(R(z + 0.88 * k / 3), z + 0.88 * k / 3) for k in range(4)], (0, 0, 0), 'mauer', '#d8433c' if i % 2 == 0 else '#fffdf6', 30, rep=4); z += 0.88
    m.dreh([(R(z), 0), (0.86, 0.12), (0.88, 0.2), (0, 0.2)], (0, 0, z), 'glatt', '#e8e2d6', 28); g = z + 0.2
    for x, y in kreis(16, 0.8): m.rohr([(x, y, g), (x, y, g + 0.32)], 0.014, 'metall', '#40454d', 5)
    for h in (0.17, 0.32): m.rohr([(x, y, g + h) for x, y in kreis(28, 0.8) + kreis(28, 0.8)[:1]], 0.015, 'metall', '#40454d', 5, False)
    m.dreh([(0.46, 0), (0.46, 0.14), (0.42, 0.14)], (0, 0, g), 'glatt', '#c23a34', 20); m.dreh([(0.4, 0.14), (0.4, 0.72)], (0, 0, g), 'metall', '#bcd3dd', 16); m.dreh([(0, 0.2), (0.16, 0.2), (0.22, 0.42), (0.16, 0.64), (0, 0.64)], (0, 0, g), 'leuchtet', '#ffe9a0', 12)
    for x, y in kreis(8, 0.42): m.rohr([(x, y, g + 0.12), (x, y, g + 0.74)], 0.02, 'metall', '#40454d', 5)
    m.dreh([(0.56, 0.72), (0.55, 0.78), (0.4, 0.95), (0.2, 1.1), (0.09, 1.16), (0.09, 1.22), (0, 1.27)], (0, 0, g), 'metall', '#a83530', 24); m.ball((0, 0, g + 1.32), 0.07, 'metall', '#e8b93c', 2); m.rohr([(0, 0, g + 1.3), (0, 0, g + 1.7)], 0.012, 'metall', '#40454d', 5)
    for zz, a in ((1.5, -1.35), (2.5, -1.9), (3.5, -1.2)): r = R(zz) + 0.0; d = Vector((cos(a), sin(a), 0)); m.box(d * r + Vector((0, 0, zz)), (0.26, 0.1, 0.36), 'holz', '#f7f3ea', (0, 0, a + PI / 2), 0.015); m.box(d * (r + 0.04) + Vector((0, 0, zz)), (0.17, 0.06, 0.27), 'metall', '#54708a', (0, 0, a + PI / 2), 0)
    m.box((0, -0.86, 0.82), (0.46, 0.14, 0.86), 'holz', '#f7f3ea', b=0.02); bretterwand(m, -0.18, 0.18, 0.4, 1.2, -0.94, 0.12, farbe('#2f6f86')); m.box((0, -1.2, 0.18), (0.8, 0.4, 0.2), 'fels', '#e8e2d8', b=0.02); m.box((0, -1.45, 0.06), (0.95, 0.4, 0.2), 'fels', '#e8e2d8', b=0.02)
    return m.fertig(0.8, 0.9)


def rumpf(m, L, B, H, t, innen=None, streifen='#ffffff'):
    """Bootsrumpf aus Spanten; Bug zeigt nach +X."""
    n, k = 16, 8; V = []; bm = bmesh.new()
    for i in range(n + 1):
        f = i / n; x = (f - 0.5) * L; w = B / 2 * (1 - max(0, (f - 0.55) / 0.45) ** 2.2) * (0.82 + 0.18 * min(1, f * 4)); deck = H * (0.62 + 0.34 * abs(f - 0.4) ** 1.6 * 2); kiel = -H * 0.45 * (1 - max(0, (f - 0.75) / 0.25) ** 2); row = []
        for j in range(k * 2 + 1): a = (j / (k * 2) - 0.5) * 2; s = abs(a) ** 0.55; row.append(bm.verts.new((x + (0.14 * L * (abs(a)) * max(0, f - 0.7)), math.copysign(w * min(1, 1.15 * abs(a) ** 0.45), a) if a else 0, kiel + (deck - kiel) * abs(a) ** 1.7)))
        V.append(row)
    for a, b in zip(V, V[1:]):
        for j in range(k * 2): bm.faces.new((a[j], b[j], b[j + 1], a[j + 1]))
    bm.faces.new(V[0]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-4)
    m.netz(bm, 'glatt', t, 50, facecol=lambda v, f: farbe(streifen) if v.co.z > H * 0.44 else farbe('#7a2a26') if v.co.z < -H * 0.05 else farbe(t))
    m.dreh([(1, 0), (0, 0)], (-0.02 * L, 0, H * 0.46), 'dielen', '#d9c3a0', 24, s=(L * 0.44, B * 0.45, 1), rep=2); return m


def kutter():
    seed(33); m = Modell(); rumpf(m, 2.5, 0.95, 0.6, '#2458a6')
    m.box((-0.5, 0, 0.62), (0.7, 0.56, 0.62), 'holz', '#f5f1e6', b=0.03); m.box((-0.48, 0, 0.96), (0.86, 0.7, 0.06), 'holz', '#c4463a', b=0.015)
    for sg in (-1, 1): m.box((-0.5, sg * 0.285, 0.72), (0.42, 0.02, 0.2), 'metall', '#49657c', b=0)
    m.box((-0.145, 0, 0.72), (0.02, 0.4, 0.2), 'metall', '#49657c', b=0); m.rohr([(0.25, 0, 0.25), (0.25, 0, 1.75)], [0.035, 0.02], 'holz', '#b98d58', 8); m.rohr([(0.25, 0, 0.7), (0.95, 0, 1.4)], 0.02, 'holz', '#b98d58', 6); m.rohr([(0.25, 0, 1.7), (1.35, 0, 0.62)], 0.006, 'glatt', '#d8d2c4', 4); m.rohr([(0.25, 0, 1.7), (-1.1, 0, 0.6)], 0.006, 'glatt', '#d8d2c4', 4)
    m.zyl((-0.72, 0.1, 0.98), 0.06, 0.26, 'metall', '#2d3137', seg=10); m.flaeche([(-1.0, 0, 0.95), (-1.0, 0, 1.2), (-1.35, 0, 1.08)], 'glatt', '#d8433c'); m.flaeche([(-1.35, 0, 1.08), (-1.0, 0, 1.2), (-1.0, 0, 0.95)], 'glatt', '#d8433c')
    for sg in (-1, 1):
        for x in (-0.7, 0.05, 0.6): m.dreh([(0.07, -0.03), (0.11, -0.02), (0.11, 0.02), (0.07, 0.03)], (x, sg * 0.5, 0.2), 'glatt', '#f0eee8', 10, (PI / 2, 0, 0))
    return m.fertig(0.8, 0.6, False)


def buhne():
    seed(34); m = Modell()
    for i in range(12):
        for sg in (-1, 1): h = uni(0.5, 0.85) * (1 - i * 0.03); m.zyl((sg * 0.12 + uni(-0.02, 0.02), -i * 0.25, -0.6), uni(0.085, 0.11), h + 0.6, 'holz', heller('#8d7a64', uni(0.7, 1.0)), seg=8, b=0.015)
    return m.fertig(0.8, 0.5, False)


def nordsee():
    return {'korb_rot': strandkorb('#c8323a'), 'korb_blau': strandkorb('#2a5fb0'), 'strandhafer': halme(35, 26, 0.74, ('#7d8f45', '#d3cf8a'), 0.55, 0.032, 0.15, '#dcc48a'), 'steine': steine(36, '#f2f2f0'), 'leuchtturm': leuchtturm(), 'kutter': kutter(), 'buhne': buhne()}


# ==================== Burg ====================
def zinnen(m, x, y, z, rad, n, t):
    for i, (a, b) in enumerate(kreis(n, rad)): m.box((x + a, y + b, z), (0.2, 0.32, 0.34), 'mauer', t, (0, 0, math.atan2(b, a)), 0.02, wander=0.05)


def zelt(t):
    seed(48); m = Modell(); bm = bmesh.new(); n = 24; rings = []
    for r, z in ((0.92, 0.0), (0.9, 0.62), (1.02, 0.66), (0.62, 1.0), (0.32, 1.35), (0.1, 1.75), (0.04, 1.86)): rings.append([bm.verts.new((cos(i / n * 2 * PI) * r * (1 + 0.035 * cos(i * PI)), sin(i / n * 2 * PI) * r * (1 + 0.035 * cos(i * PI)), z)) for i in range(n)])
    for a, b in zip(rings, rings[1:]):
        for i in range(n): bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    m.netz(bm, 'glatt', t, 40, facecol=lambda v, f: farbe('#f3ead6') if int((math.atan2(f.calc_center_median().y, f.calc_center_median().x) + PI) / (2 * PI) * 12) % 2 else farbe(t))
    for x, y in kreis(12, 1.0, PI / 12): m.flaeche([(x * 1.02, y * 1.02, 0.67), (x * 1.02 - y * 0.2, y * 1.02 + x * 0.2, 0.67), (x * 1.03 - y * 0.1, y * 1.03 + x * 0.1, 0.52)][::-1], 'glatt', t)
    m.flaeche([(-0.2, -0.95, 0.0), (0.2, -0.95, 0.0), (0.0, -0.93, 0.6)], 'glatt', '#2c2128'); m.rohr([(0, 0, 1.8), (0, 0, 2.25)], 0.02, 'holz', '#b58453', 6); m.ball((0, 0, 1.92), 0.05, 'metall', '#e4b43e', 1)
    for sg in (1, -1): m.flaeche([(0.02, 0, 2.22), (0.02, 0, 2.02), (0.38, 0.03, 2.12)][::sg], 'glatt', t)
    for x, y in kreis(6, 1.0): m.rohr([(x, y, 0.66), (x * 1.4, y * 1.4, 0.0)], 0.008, 'glatt', '#d8ccb0', 4, False)
    return m.fertig(0.8, 0.8)


def burg():
    out = {'eiche1': baum(41, EICHE, 0, 1.0), 'eiche2': baum(42, ('#74903a', '#cdc75c'), 0, 1.08), 'busch': busch(43, ('#456330', '#8a9d4c')), 'gras': halme(44, 11, 0.4, ('#55753a', '#b3bb66')), 'steine': steine(45, '#e8dcea')}
    seed(46); m = Modell(); S = '#d9cfd6'; D = '#b9adb8'
    for x, y, h, dach in ((-3.6, -3, 4, '#a8433a'), (3.6, -3, 4, '#a8433a'), (-3.6, 3.4, 5, '#46618f'), (3.6, 3.4, 5, '#46618f')):
        m.dreh([(1.22, -1.6), (1.12, 0.1), (1.0, 0.35), (0.95, h * 0.5), (0.95, h - 0.3)], (x, y, 0), 'mauer', S, 26, rep=4); m.dreh([(0.95, -0.3), (1.14, -0.05), (1.16, 0.18), (0.8, 0.18)], (x, y, h), 'mauer', D, 26, rep=5)
        for a, b in kreis(14, 1.05): m.box((x + a, y + b, h - 0.24), (0.14, 0.13, 0.2), 'fels', '#cfc4cd', (0, 0, math.atan2(b, a)), 0.015)
        zinnen(m, x, y, h + 0.33, 1.05, 11, S); m.dreh([(0.78, 0.18), (0.78, 0.55)], (x, y, h), 'mauer', S, 20, rep=3)
        prof = []; k = 9
        for i in range(k): f = i / k; g = (i + 1) / k; r = lambda q: 1.02 * (1 - q) ** 1.12; prof += [(r(f), 0.5 + f * 2.1), (r(g) + 0.035, 0.5 + g * 2.1 - 0.02)]
        m.dreh(prof + [(0, 2.62)], (x, y, h), 'ziegel', dach, 26, rep=5, glatt=30); m.rohr([(x, y, h + 2.5), (x, y, h + 3.25)], 0.025, 'metall', '#5a5560', 6); m.ball((x, y, h + 2.66), 0.07, 'metall', '#e4b43e', 1)
        P = [(x + 0.02 + i * 0.13, y + 0.05 * sin(i * 1.3), h + 3.2 - i * 0.015) for i in range(6)]
        for a, b in zip(P, P[1:]):
            q = [a, (a[0], a[1], a[2] - 0.34 + (a[0] - x) * 0.18), (b[0], b[1], b[2] - 0.34 + (b[0] - x) * 0.18), b]; m.flaeche(q, 'glatt', '#d9a52c'); m.flaeche(q[::-1], 'glatt', '#d9a52c')
        for z, a in ((h * 0.4, -PI / 2 + (0.5 if x < 0 else -0.5)), (h * 0.72, -PI / 2)):
            d = Vector((cos(a), sin(a), 0)); m.box(Vector((x, y, z)) + d * 0.94, (0.36, 0.12, 0.62), 'fels', '#c9bdc6', (0, 0, a + PI / 2), 0.02); m.box(Vector((x, y, z)) + d * 0.985, (0.2, 0.06, 0.44), 'leuchtet', '#ffb84d', (0, 0, a + PI / 2), 0)
    def mauer(x0, y0, x1, y1):
        w = 0.7; laengs = abs(x1 - x0) > abs(y1 - y0); L = max(abs(x1 - x0), abs(y1 - y0)); c = ((x0 + x1) / 2, (y0 + y1) / 2); s = (L, w) if laengs else (w, L)
        m.box((*c, 0.45), (*s, 4.1), 'mauer', S, b=0, teil=0.9); m.box((*c, 2.54), (s[0] + (0 if laengs else 0.16), s[1] + (0.16 if laengs else 0), 0.12), 'fels', '#d2c7d0', b=0.02)
        n = max(2, round(L / 0.55))
        for i in range(n):
            q = -L / 2 + (i + 0.5) * L / n
            for sg in (-1, 1): p = (c[0] + q, c[1] + sg * 0.29) if laengs else (c[0] + sg * 0.29, c[1] + q); m.box((*p, 2.8), (L / n * 0.55, 0.16, 0.42) if laengs else (0.16, L / n * 0.55, 0.42), 'mauer', S, b=0.018, wander=0.05)
    for x in (-3.6, 3.6): mauer(x, -2.5, x, 2.9)
    for y in (-3, 3.4):
        for sg in (-1, 1): mauer(sg * 1.35, y, sg * 2.95, y)
    # Torpfeiler
    for y in (-3, 3.4):
        for sg in (-1, 1): m.box((sg * 1.36, y, 0.75), (0.42, 0.92, 4.7), 'mauer', '#cabec8', b=0.03); m.dreh([(0.36, 0), (0.3, 0.16), (0.12, 0.4), (0, 0.44)], (sg * 1.36, y, 3.1), 'ziegel', '#a8433a' if y < 0 else '#46618f', 4, (0, 0, PI / 4), 20, rep=2)
    # Palas
    m.box((-2.15, 0.6, 1.0), (1.7, 2.5, 3.0), 'mauer', '#e0d5d2', b=0, teil=0.8); hm = Modell(); ziegeldach(hm, 2.5, 1.7, 1.15, 0, '#7a4f8f', 0.14, 9, 13); m.dazu(hm, (-2.15, 0.6, 2.5), PI / 2)
    for y0, sg in ((-0.65, -1), (1.85, 1)):
        for k in range(8): w = 1.68 * (1 - (k + 0.5) / 8); m.box((-2.15, y0, 2.5 + (k + 0.5) * 1.15 / 8), (w, 0.1, 1.15 / 8), 'mauer', '#e0d5d2', b=0)
    for y in (-0.2, 0.6, 1.4): m.box((-1.29, y, 1.65), (0.08, 0.42, 0.72), 'fels', '#c9bdc6', b=0.02); m.box((-1.25, y, 1.65), (0.05, 0.26, 0.54), 'leuchtet', '#ffb84d', b=0)
    out['burg'] = m.fertig(0.85, 1.1)
    # Katapult
    seed(47); m = Modell(); H = '#9a6c42'
    for sg in (-1, 1): m.box((sg * 0.45, 0, 0.42), (0.13, 2.0, 0.16), 'holz', H, b=0.02); m.box((sg * 0.45, 0.1, 0.95), (0.13, 0.15, 1.1), 'holz', H, b=0.02); m.box((sg * 0.45, 0.42, 0.85), (0.09, 0.1, 1.05), 'holz', H, (0.62, 0, 0), 0.015); m.box((sg * 0.45, -0.24, 0.85), (0.09, 0.1, 1.05), 'holz', H, (-0.62, 0, 0), 0.015)
    for y in (-0.85, -0.1, 0.85): m.box((0, y, 0.42), (0.86, 0.12, 0.12), 'holz', H, b=0.015)
    m.rohr([(-0.55, 0.1, 1.45), (0.55, 0.1, 1.45)], 0.06, 'holz', '#7a5230', 8); m.rohr([(0, 0.95, 0.62), (0, 0.1, 1.42), (0, -0.95, 2.35)], [0.085, 0.07, 0.05], 'holz', '#b58453', 8); m.rohr([(-0.36, 0.1, 0.62), (0.36, 0.1, 0.62)], 0.1, 'geflecht', '#c9ac78', 10); m.dreh([(0.0, 0.0), (0.16, 0.04), (0.23, 0.16), (0.2, 0.16), (0.13, 0.08), (0, 0.05)], (0, -1.05, 2.4), 'metall', '#4e5159', 14, (0.7, 0, 0)); m.box((0, 0.98, 0.5), (0.42, 0.34, 0.38), 'fels', '#c8bcc6', b=0.03)
    for x in (-0.58, 0.58):
        for y in (-0.7, 0.7):
            m.dreh([(0.26, -0.05), (0.33, -0.05), (0.33, 0.05), (0.26, 0.05), (0.26, -0.05)], (x, y, 0.33), 'holz', '#7a5230', 18, (0, PI / 2, 0)); m.zyl((x - 0.08, y, 0.33), 0.07, 0.16, 'metall', '#4e5159', seg=10, r=(0, PI / 2, 0))
            for a, b in kreis(8, 1): m.rohr([(x, y + a * 0.05, 0.33 + b * 0.05), (x, y + a * 0.28, 0.33 + b * 0.28)], 0.022, 'holz', H, 5, False)
    for x, y, z in ((1.05, 0.5, 0.17), (1.3, 0.2, 0.17), (0.95, 0.12, 0.17), (1.1, 0.3, 0.42)): m.ball((x, y, z), 0.18, 'fels', '#b9aeb8', 2, 0.08)
    out['katapult'] = m.fertig(0.8, 0.7)
    out['zelt_rot'] = zelt('#b93a34'); out['zelt_gelb'] = zelt('#d8a033')
    seed(49); m = Modell(); m.rohr([(0, 0, -0.55), (0, 0, 0)], [0.035, 0.05], 'holz', '#7a5230', 7); m.dreh([(0.05, -0.02), (0.11, 0.1), (0.09, 0.1), (0.04, 0.02)], (0, 0, 0), 'metall', '#4e5159', 10); out['fackel'] = m.fertig(0.5, 0.3, False)
    return out


# ==================== Karlspitze ====================
def kuh():
    seed(51); m = Modell(); o = Vector((3.1, 7.7, 1.2)); fleck = lambda v, f: farbe('#5a3420') if noise.noise(Vector((f.calc_center_median().x * 3.4, f.calc_center_median().y * 2.6, f.calc_center_median().z * 2.8)) + o) > 0.04 else farbe('#f5efe6')
    m.ball((0, 0.02, 0.6), (0.25, 0.47, 0.25), 'glatt', '#fff', 4, 0.05, 1.2, facecol=fleck); m.ball((0, 0.32, 0.64), (0.23, 0.2, 0.22), 'glatt', '#fff', 3, facecol=fleck); m.ball((0, -0.3, 0.66), (0.21, 0.2, 0.23), 'glatt', '#fff', 3, facecol=fleck)
    for x in (-0.14, 0.14):
        for y in (-0.3, 0.34): m.rohr([(x, y, 0.5), (x * 1.05, y + 0.02, 0.28), (x, y, 0.07)], [0.09, 0.052, 0.045], 'glatt', '#efe6da', 8); m.zyl((x, y, -0.02), 0.058, 0.09, 'glatt', '#33241c', seg=8)
    m.rohr([(0, -0.38, 0.76), (0, -0.52, 0.86)], [0.14, 0.12], 'glatt', '#5a3420', 10); m.ball((0, -0.6, 0.88), (0.125, 0.17, 0.13), 'glatt', '#5a3420', 3); m.ball((0, -0.7, 0.86), (0.05, 0.1, 0.1), 'glatt', '#f5efe6', 2); m.ball((0, -0.755, 0.8), (0.1, 0.07, 0.075), 'glatt', '#e6a79a', 2)
    for sg in (-1, 1):
        m.ball((sg * 0.035, -0.82, 0.81), 0.014, 'glatt', '#5a2d28', 1); m.ball((sg * 0.105, -0.66, 0.92), 0.024, 'glatt', '#120c08', 1); m.ball((sg * 0.19, -0.53, 0.93), (0.085, 0.025, 0.045), 'glatt', '#5a3420', 1, r=(0, sg * 0.35, sg * 0.3)); m.rohr([(sg * 0.07, -0.53, 0.98), (sg * 0.15, -0.54, 1.05), (sg * 0.15, -0.57, 1.13)], [0.024, 0.018, 0.006], 'glatt', '#e6dcc4', 6)
    m.ball((0, 0.22, 0.39), (0.11, 0.12, 0.07), 'glatt', '#eab0a4', 2); m.rohr([(0, 0.48, 0.74), (0, 0.55, 0.6), (0.02, 0.54, 0.3)], [0.028, 0.02, 0.016], 'glatt', '#f5efe6', 6); m.ball((0.02, 0.54, 0.26), (0.03, 0.03, 0.07), 'rinde', '#4a2c1c', 1)
    m.dreh([(0.115, 0), (0.135, 0), (0.135, 0.045), (0.115, 0.045)], (0, -0.43, 0.76), 'glatt', '#a8322c', 14, (0.7, 0, 0)); m.dreh([(0.055, 0), (0.05, 0.06), (0.03, 0.09), (0, 0.095)], (0, -0.52, 0.6), 'metall', '#e4b43e', 10)
    return m.fertig(0.8, 0.5)


def huette():
    seed(52); m = Modell(); W, T = 2.3, 1.9; H = 1.5; m.box((0, 0, 0.0), (W + 0.14, T + 0.14, 0.9), 'mauer', '#e6dfd6', b=0, teil=0.7); z0 = 0.45
    m.box((0, 0, 1.0), (W - 0.15, T - 0.15, 1.1), 'holz', '#5a3b26', b=0); n = 7; h = (H - z0) / n; loch = ((-0.95, -0.4), (0.4, 0.95))
    for i in range(n):
        z = z0 + (i + 0.5) * h
        for sg in (-1, 1):
            t = heller('#a87146', uni(0.85, 1.08))
            m.rohr([(-W / 2 - 0.14, sg * T / 2, z), (W / 2 + 0.14, sg * T / 2, z)], h * 0.54, 'holz', t, 8); m.rohr([(sg * W / 2, -T / 2 - 0.14, z + h * 0.1), (sg * W / 2, T / 2 + 0.14, z + h * 0.1)], h * 0.54, 'holz', heller('#a87146', uni(0.85, 1.08)), 8)
    for sg in (-1, 1): 
        for k in range(8): f = 1 - (k + 0.5) / 8; m.box((0, sg * (T / 2 - 0.02), H + (k + 0.5) * 0.115), (W * f, 0.07, 0.112), 'holz', heller('#8f5d38', uni(0.85, 1.08)), b=0.01)
    d = Modell(); ziegeldach(d, T, W, 0.92, 0, '#6e5442', 0.36, 8, 9, True); m.dazu(d, (0, 0, H + 0.02), PI / 2)
    for x in (-0.68, 0.68): fenster(m, x, -T / 2 - 0.1, 1.02, 0.42, 0.42, licht=True); [m.box((x + sg * 0.33, -T / 2 - 0.12, 1.02), (0.18, 0.035, 0.5), 'holz', '#3f7a52', b=0.01) for sg in (-1, 1)]; m.box((x, -T / 2 - 0.2, 0.75), (0.55, 0.16, 0.12), 'holz', '#8f5d38', b=0.012); [m.ball((x - 0.22 + i * 0.088, -T / 2 - 0.2, 0.85), 0.05, 'blatt', '#d8323a' if i % 2 else '#4f8538', 1, 0.3) for i in range(6)]
    m.box((0, -T / 2 - 0.09, 0.88), (0.56, 0.06, 0.95), 'holz', '#f1ebdd', b=0.015); bretterwand(m, -0.22, 0.22, 0.44, 1.3, -T / 2 - 0.13, 0.145, farbe('#6d4227')); m.box((0, -T / 2 - 0.4, 0.3), (0.8, 0.5, 0.22), 'fels', '#e8e2d8', b=0.02)
    m.box((-0.6, 0.3, 2.35), (0.32, 0.32, 0.95), 'mauer', '#d8d0c8', b=0.02); m.box((-0.6, 0.3, 2.88), (0.42, 0.42, 0.1), 'schnee', '#ffffff', b=0.03)
    for i in range(3):
        for k in range(6 - i): m.rohr([(W / 2 + 0.25, -0.6 + k * 0.17 + i * 0.085, 0.12 + i * 0.145), (W / 2 + 0.72, -0.6 + k * 0.17 + i * 0.085, 0.12 + i * 0.145)], 0.08, 'rinde', '#c9a983', 7)
    return m.fertig(0.85, 0.9)


def gipfel():
    """Bergkette als Höhenfeld mit Graten; steile Flächen sind Fels, flache tragen Schnee."""
    seed(53); m = Modell(); bm = bmesh.new(); nx, ny = 96, 34; V = []
    for j in range(ny + 1):
        row = []
        for i in range(nx + 1):
            x, y = (i / nx - 0.5) * 27, (j / ny - 0.5) * 11; h = 0
            for px, py, r, hh in ((0, 0, 6.4, 7.6), (6.6, 0.4, 5.0, 4.9), (-7.0, 0.5, 5.2, 5.2), (3.4, 1.4, 4.0, 4.2), (-3.4, 1.6, 4.0, 4.4)):
                d = math.hypot((x - px), (y - py) * 1.35) / r; h = max(h, hh * max(0, 1 - d) ** 0.92)
            g = noise.ridged_multi_fractal(Vector((x * 0.34, y * 0.42, 1.7)), 0.95, 2.1, 5, 1.0, 2.0); h = h * (0.74 + 0.17 * g) + 0.28 * noise.fractal(Vector((x, y, 4)) * 0.9, 1, 2, 4) * min(1, h) - 1.0
            row.append(bm.verts.new((x + 0.2 * noise.noise(Vector((x, y, 9))), y, h)))
        V.append(row)
    for a, b in zip(V, V[1:]):
        for i in range(nx):
            if max(a[i].co.z, a[i + 1].co.z, b[i].co.z, b[i + 1].co.z) > -0.95: bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
    def art(f): c = f.calc_center_median(); return 'schnee' if f.normal.z > 0.74 - 0.045 * (c.z - 2.2) + 0.3 * noise.noise(c * 0.9) and c.z > 0.8 else 'fels'
    m.netz(bm, 'fels', '#c6cddb', 28, facemat=art, facecol=lambda v, f: farbe('#ffffff') if art(f) == 'schnee' else farbe('#b4b9c6')); return m.fertig(0.85, 2.4, False)


def alpen():
    out = {'tanne1': nadelbaum(54, False), 'tanne2': nadelbaum(55, False), 'schneetanne1': nadelbaum(56, True), 'schneetanne2': nadelbaum(57, True), 'gras': halme(58, 11, 0.36, ('#4f7d3c', '#a3c46a')), 'steine': steine(59, '#eef1f6'), 'kuh': kuh(), 'huette': huette(), 'gipfel': gipfel()}
    seed(60); m = Modell()
    for k in range(6): 
        a = (k * 1.1, 0); 
        for x, y in kreis(5, 1, k): m.blatt(Vector((cos(k * 2.4) * 0.1 * k * 0.5, sin(k * 2.4) * 0.05 * k, 0.16 + 0.02 * (k % 3))), Vector((x, y, 0.5)), Vector((0, 0, 1)), 0.075, 0.055, '#3557c9' if k % 2 else '#f2d64a', 'glatt')
    for _ in range(14): m.blatt(Vector((uni(-0.2, 0.2), uni(-0.15, 0.15), -0.02)), Vector((uni(-0.4, 0.4), uni(-0.4, 0.4), 1)), zufall(), uni(0.14, 0.24), 0.05, '#5b8f45')
    out['enzian'] = m.fertig(0)
    m = Modell(); m.rohr([(0, 0, -0.6), (0, 0, 2.7)], [0.11, 0.075], 'metall', '#7f8b98', 12); m.box((0, 0, 2.7), (0.95, 0.1, 0.12), 'metall', '#7f8b98', b=0.02); m.zyl((0, 0, -0.3), 0.24, 0.42, 'fels', '#e6e6ea', seg=12, b=0.03)
    for sg in (-1, 1): 
        for y in (-0.12, 0.12): m.dreh([(0.03, -0.03), (0.075, -0.03), (0.06, 0), (0.075, 0.03), (0.03, 0.03)], (sg * 0.42, y, 2.62), 'metall', '#3d444c', 12, (0, PI / 2, 0))
    out['liftmast'] = m.fertig(0.5, 0.4)
    m = Modell(); m.box((0, 0, 0), (0.62, 0.46, 0.2), 'glatt', '#d23b32', b=0.05); m.box((0, 0, 0.36), (0.6, 0.44, 0.09), 'glatt', '#d23b32', b=0.03); m.box((0, 0, 0.2), (0.56, 0.4, 0.26), 'metall', '#9fb9c8', b=0.02); m.rohr([(0, 0, 0.38), (0, 0.06, 0.6), (0, 0, 0.96)], 0.022, 'metall', '#4a5058', 6)
    for x in (-0.28, 0, 0.28): m.box((x, 0, 0.2), (0.03, 0.43, 0.28), 'glatt', '#f3f0ea', b=0)
    out['gondel'] = m.fertig(0.5, 0.4, False); return out


# ==================== Karl-Orbit ====================
def planet(s, farben, band, sub=5, krater=False):
    seed(s); m = Modell(); bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1); o = Vector((s, s * 2, 3)); F = [Vector(farbe(c)) for c in farben]; K = [(zufall(), uni(0.1, 0.3)) for _ in range(26)] if krater else []
    def ton(p):
        w = noise.fractal(Vector((p.x, p.y, p.z)) * 2.2 + o, 0.9, 2.1, 5); v = (p.z * band + w * 0.9) if band > 2 else (noise.fractal(p * 1.6 + o, 0.8, 2.2, 6) * 1.6 + 1.2); f = (v % len(F) + len(F)) % len(F); i = int(f); t = f - i; t = t * t * (3 - 2 * t); c = F[i].lerp(F[(i + 1) % len(F)], t); return [min(1, x * (1 + 0.25 * w)) for x in c]
    T = {}
    for v in bm.verts:
        p = v.co.copy(); c = ton(p); h = 1 + (0.0 if band > 2 else 0.018 * noise.fractal(p * 3 + o, 1, 2, 4))
        for k, r in K:
            d = (p - k).length / r
            if d < 1.25: h += r * (0.16 * (d * d - 1) if d < 1 else 0.05 * (1.25 - d) * 4 * r); c = [x * (0.78 if d < 0.9 else 1.12) for x in c]
        v.co = p * h; T[v.index] = c
    m.netz(bm, 'glatt' if band > 2 else 'fels', '#ffffff', 80, facecol=lambda v, f: T[v.index]); return m


def weltraum():
    out = {'planet_gas': planet(61, ['#c98658', '#f0cda0', '#a85a3c', '#e8b887'], 7).fertig(0), 'planet_eis': planet(62, ['#3f9aa0', '#a8dcd8', '#2a6f86'], 5, 4).fertig(0), 'planet_fels': planet(63, ['#a05a72', '#c98a94', '#7a3d5a'], 1, 4, True).fertig(0.5, 0.2, False), 'planet_blau': planet(64, ['#23508f', '#2f6db0', '#5c8f5a', '#c9b98a', '#2a5a9c'], 1).fertig(0)}
    m = Modell()
    for r0, r1, t in ((1.32, 1.5, '#b99a78'), (1.53, 1.78, '#e6d2ae'), (1.82, 1.96, '#9c8264')):
        for sg in (1, -1): m.dreh([(r0, 0), (r1, 0)][::sg], (0, 0, 0.002 * sg), 'glatt', t, 72)
    out['ring'] = m.fertig(0)
    for i in (1, 2):
        seed(65 + i); m = Modell(); bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=4, radius=1); o = Vector((i * 7, 2, 5)); K = [(zufall(), uni(0.22, 0.5)) for _ in range(14)]
        for v in bm.verts:
            p = v.co.copy(); h = 1 + 0.34 * noise.fractal(p * 1.1 + o, 0.9, 2, 5)
            for k, r in K:
                d = (p - k).length / r
                if d < 1: h -= 0.2 * r * (1 - d * d) * 1.6
            v.co = Vector((p.x * 0.86, p.y * 0.7, p.z * 0.66)) * h
        m.netz(bm, 'fels', '#a99ac2', 45); 
        for _ in range(4):
            d = zufall(); d.z = abs(d.z) + 0.2; d.normalize(); a = d * 0.55; l = uni(0.25, 0.5); q = d.cross(Vector((0.3, 0.8, 0.1))).normalized(); w = d.cross(q); R = [a + (q * cos(k * PI / 3) + w * sin(k * PI / 3)) * 0.075 for k in range(6)]; O = [p + d * l * 0.85 for p in R]; S = a + d * (l + 0.12)
            for k in range(6): k2 = (k + 1) % 6; m.flaeche([R[k], R[k2], O[k2], O[k]], 'metall', '#8fe6ea'); m.flaeche([O[k], O[k2], S], 'metall', '#c4fbff')
        out[f'asteroid{i}'] = m.fertig(0.7, 0.4, False)
    seed(68); m = Modell(); bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=4, radius=1)
    for v in bm.verts:
        p = v.co.copy(); r = math.hypot(p.x, p.y); n = noise.fractal(p * 1.9 + Vector((4, 4, 4)), 0.9, 2, 5)
        z = -0.06 if p.z > -0.12 else -0.06 + (p.z + 0.12) * 1.75 * (1 + 0.5 * n); k = 0.93 * (1 + 0.12 * n) * (1 if p.z > -0.12 else max(0.12, 1 + (p.z + 0.12) * 0.55)); v.co = Vector((p.x * k, p.y * k, z))
    m.netz(bm, 'fels', '#a08fc4', 40); out['scholle'] = m.fertig(0.5, 0.5, False)
    seed(69); m = Modell(); W = '#eceae6'
    m.dreh([(0.38, 0.32), (0.56, 0.5), (0.62, 0.9), (0.62, 1.9), (0.52, 2.5), (0.34, 2.95), (0.12, 3.3), (0, 3.36)], (0, 0, 0), 'glatt', W, 28)
    for z, h, t in ((0.86, 0.1, '#c23a34'), (2.0, 0.16, '#c23a34')): m.dreh([(0.618, 0), (0.632, 0), (0.632 - (0.03 if z > 1.5 else 0), h), (0.6, h)], (0, 0, z), 'glatt', t, 28)
    m.dreh([(0.385, 2.88), (0.355, 2.95), (0.135, 3.3), (0, 3.38)], (0, 0, 0), 'glatt', '#c23a34', 24); m.rohr([(0, 0, 3.35), (0, 0, 3.7)], [0.02, 0.008], 'metall', '#8a9098', 6)
    for a in range(12): d = Vector((cos(a * PI / 6), sin(a * PI / 6), 0)); m.rohr([d * 0.622 + Vector((0, 0, 1.0)), d * 0.622 + Vector((0, 0, 1.95))], 0.006, 'metall', '#9aa0a8', 4, False)
    m.dreh([(0.16, 0), (0.24, 0), (0.24, 0.07), (0.17, 0.08)], (0, -0.57, 1.55), 'metall', '#b9a05a', 20, (PI / 2, 0, 0)); m.dreh([(0, 0.05), (0.12, 0.04), (0.17, 0)], (0, -0.58, 1.55), 'metall', '#5f86a8', 18, (PI / 2, 0, 0)); m.dreh([(0.2, 0.36), (0.24, 0.2), (0.36, 0.0), (0.33, 0.0), (0.2, 0.2)], (0, 0, 0.05), 'metall', '#6b6f78', 20)
    for i in range(3):
        a = i * 2 * PI / 3 + PI / 2; R = lambda x, y, z: Vector((cos(a) * x - sin(a) * y, sin(a) * x + cos(a) * y, z)); P = [(0.55, 1.15), (0.9, 0.62), (1.05, 0.0), (0.92, 0.0), (0.74, 0.34), (0.5, 0.45)]
        for sg in (-1, 1):
            Q = [R(x, sg * 0.045, z) for x, z in P]; c = R(0.75, sg * 0.05, 0.55)
            for u, v in zip(Q, Q[1:] + Q[:1]): m.flaeche([c, u, v] if sg < 0 else [c, v, u], 'glatt', '#c23a34', nor=R(0, sg, 0))
        for u, v in zip(P, P[1:] + P[:1]): m.flaeche([R(u[0], -0.045, u[1]), R(u[0], 0.045, u[1]), R(v[0], 0.045, v[1]), R(v[0], -0.045, v[1])], 'glatt', '#a82f2a')
    m.dreh([(0, 0), (1.5, 0), (1.55, -0.08), (1.4, -0.14), (0, -0.14)], (0, 0, 0.0), 'metall', '#767b88', 30)
    for x, y in kreis(10, 1.36): m.ball((x, y, 0.03), 0.05, 'leuchtet', '#ffd27a', 1)
    m.stein((0, 0, -0.85), (1.35, 1.35, 1.0), 'fels', '#a08fc4', 4); out['rakete'] = m.fertig(0.75, 0.8, False)
    seed(70); m = Modell(); m.box((0, 0, 0), (0.7, 1.0, 0.7), 'metall', '#d9b45a', b=0.05); m.box((0, 0.52, 0), (0.5, 0.1, 0.5), 'glatt', '#e8e6e0', b=0.02)
    for sg in (-1, 1):
        m.rohr([(sg * 0.35, 0, 0), (sg * 0.7, 0, 0)], 0.035, 'metall', '#9aa0a8', 7); m.box((sg * 1.7, 0, 0), (2.0, 0.8, 0.035), 'metall', '#2a3f78', b=0)
        for i in range(6): m.box((sg * (0.72 + i * 0.392), 0, 0), (0.025, 0.84, 0.05), 'metall', '#c4c8ce', b=0)
        for y in (-0.41, 0, 0.41): m.box((sg * 1.7, y, 0), (2.0, 0.025, 0.05), 'metall', '#c4c8ce', b=0)
    m.dreh([(0.0, 0.0), (0.2, 0.03), (0.38, 0.12), (0.5, 0.25), (0.48, 0.26), (0.36, 0.15), (0.18, 0.06), (0, 0.04)], (0, -0.6, 0), 'glatt', '#eceae6', 24, (PI / 2, 0, 0)); m.rohr([(0, -0.6, 0), (0, -0.95, 0)], 0.018, 'metall', '#9aa0a8', 5); m.ball((0, -0.97, 0), 0.045, 'metall', '#c23a34', 1); out['satellit'] = m.fertig(0.6, 0.5, False)
    return out


# ==================== Karls Jahrmarkt ====================
BUNT = ('#c9333a', '#e3a92f', '#2f62b5', '#2c8f63', '#c2477f', '#7b4bb0')


def schirm(m, r0, r1, z0, z1, t, hell='#f4ecda', n=24, tief=0.16, c=(0, 0)):
    """Gestreiftes Kegeldach mit Volant."""
    P = lambda r, z, i: Vector((c[0] + cos(i / n * 2 * PI) * r, c[1] + sin(i / n * 2 * PI) * r, z)); prof = [(r1, z1), (r1 + (r0 - r1) * 0.3, z1 + (z0 - z1) * 0.5), (r1 + (r0 - r1) * 0.65, z1 + (z0 - z1) * 0.82), (r0, z0)]
    for i in range(n):
        f = t if (i // 2) % 2 else hell
        for (ra, za), (rb, zb) in zip(prof, prof[1:]):
            q = [P(ra, za, i), P(rb, zb, i), P(rb, zb, i + 1), P(ra, za, i + 1)]; m.flaeche(q, 'glatt', f); m.flaeche(q[::-1], 'glatt', heller(f, 0.7))
        g = hell if (i // 2) % 2 else t; q = [P(r0, z0, i), P(r0 * 1.01, z0 - tief * 0.6, i), P(r0 * 1.01, z0 - tief, i + 0.5), P(r0 * 1.01, z0 - tief * 0.6, i + 1), P(r0, z0, i + 1)]; m.flaeche(q, 'glatt', g, [(0, 0)] * 5); m.flaeche(q[::-1], 'glatt', heller(g, 0.7), [(0, 0)] * 5)


def riesenrad():
    out = {}; seed(80); m = Modell(); W = '#e9e4da'
    for y in (-0.82, 0.82):
        for sg in (-1, 1):
            m.rohr([(sg * 2.3, y * 1.35, -0.1), (sg * 0.12, y, 5.5)], [0.13, 0.1], 'metall', W, 8); m.box((sg * 2.3, y * 1.35, 0.06), (0.5, 0.5, 0.3), 'fels', '#b9b2ac', b=0.03)
        for z in (1.5, 3.1): k = 2.3 * (1 - z / 5.5) + 0.1; m.rohr([(-k, y * (1.35 - 0.35 * z / 5.5), z), (k, y * (1.35 - 0.35 * z / 5.5), z)], 0.055, 'metall', W, 6)
        m.rohr([(-1.75, y * 1.28, 1.5), (1.05, y * 1.15, 3.1)], 0.035, 'metall', W, 5); m.rohr([(1.75, y * 1.28, 1.5), (-1.05, y * 1.15, 3.1)], 0.035, 'metall', W, 5)
    m.rohr([(0, -1.0, 5.5), (0, 1.0, 5.5)], 0.17, 'metall', '#8d8f98', 12); m.box((0, 0, 0.1), (3.4, 2.0, 0.3), 'dielen', '#c9a77c', b=0.03)
    for y in (-0.98, ): 
        for x in (-1.6, -0.8, 0.8, 1.6): m.rohr([(x, y, 0.2), (x, y, 0.75)], 0.025, 'metall', '#d9b45a', 6)
        for sg in (-1, 1): m.rohr([(sg * 1.6, y, 0.75), (sg * 0.8, y, 0.75)], 0.025, 'metall', '#d9b45a', 6)
    out['riesenrad_gestell'] = m.fertig(0.7, 1.2)
    m = Modell(); R = 4.1; n = 40
    for y in (-0.5, 0.5):
        for r, d in ((R, 0.06), (R - 0.55, 0.04)): m.rohr([(cos(i / n * 2 * PI) * r, y, sin(i / n * 2 * PI) * r) for i in range(n + 1)], d, 'metall', '#f0ebe0', 6, False)
        for i in range(10):
            a = i / 10 * 2 * PI; d = Vector((cos(a), 0, sin(a))); m.rohr([d * 0.25 + Vector((0, y * 0.9, 0)), d * R + Vector((0, y, 0))], 0.045, 'metall', '#c9333a' if i % 2 else '#f0ebe0', 6, False)
            e = Vector((cos(a + PI / 10), 0, sin(a + PI / 10))); m.rohr([d * (R - 0.55) + Vector((0, y, 0)), e * R + Vector((0, y, 0)), Vector((cos(a + PI / 5), 0, sin(a + PI / 5))) * (R - 0.55) + Vector((0, y, 0))], 0.022, 'metall', '#f0ebe0', 4, False)
        m.dreh([(0.0, 0.0), (0.42, 0.0), (0.5, 0.05), (0.3, 0.16), (0, 0.18)], (0, y, 0), 'metall', '#e3a92f', 20, (PI / 2 if y < 0 else -PI / 2, 0, 0))
    for i in range(20): a = i / 20 * 2 * PI; m.rohr([(cos(a) * R, -0.5, sin(a) * R), (cos(a) * R, 0.5, sin(a) * R)], 0.03, 'metall', '#f0ebe0', 5, False)
    for i in range(n): a = (i + 0.5) / n * 2 * PI; m.ball((cos(a) * R, -0.57, sin(a) * R), 0.055, 'leuchtet', '#ffe2a0', 1)
    out['riesenrad_rad'] = m.fertig(0.35, 0.4, False, 20)
    for name, t in (('gondel_rot', '#c9333a'), ('gondel_gelb', '#e3a92f'), ('gondel_blau', '#2f62b5')):
        m = Modell(); m.rohr([(0, -0.46, 0), (0, 0.46, 0)], 0.035, 'metall', '#8d8f98', 6); m.rohr([(0, 0, 0), (0, 0, -0.95)], 0.025, 'metall', '#8d8f98', 6)
        m.dreh([(0, -1.02), (0.3, -1.0), (0.42, -0.86), (0.44, -0.6), (0.41, -0.6), (0.38, -0.84), (0, -0.88)], (0, 0, 0), 'glatt', t, 18); m.dreh([(0.45, -0.63), (0.47, -0.6), (0.45, -0.57), (0.42, -0.6), (0.45, -0.63)], (0, 0, 0), 'metall', '#f0ebe0', 18)
        schirm(m, 0.48, 0.04, -0.22, -0.02, t, n=16, tief=0.07)
        for x, y in kreis(4, 0.41, PI / 4): m.rohr([(x, y, -0.6), (x, y, -0.22)], 0.014, 'metall', '#f0ebe0', 4, False)
        out[name] = m.fertig(0.55, 0.4, False, 20)
    return out


def pferd(m, x, y, a, z, t):
    """Karussellpferd an der Stange, läuft gegen den Uhrzeigersinn."""
    o = Modell(); G = '#e3b04a'
    o.ball((0, 0, 0.5), (0.13, 0.29, 0.14), 'glatt', t, 2); o.rohr([(0, -0.2, 0.55), (0, -0.33, 0.74), (0, -0.36, 0.86)], [0.095, 0.075, 0.06], 'glatt', t, 7); o.ball((0, -0.45, 0.84), (0.05, 0.13, 0.06), 'glatt', t, 2, r=(0.45, 0, 0))
    for sg in (-1, 1):
        o.rohr([(sg * 0.07, -0.2, 0.44), (sg * 0.08, -0.36, 0.33), (sg * 0.08, -0.3, 0.2)], [0.05, 0.035, 0.025], 'glatt', t, 5); o.rohr([(sg * 0.07, 0.2, 0.44), (sg * 0.08, 0.32, 0.34), (sg * 0.08, 0.42, 0.2)], [0.055, 0.035, 0.025], 'glatt', t, 5)
        o.blatt(Vector((sg * 0.03, -0.37, 0.9)), Vector((sg * 0.2, 0, 1)), Vector((0, -1, 0)), 0.08, 0.04, t, 'glatt'); o.ball((sg * 0.045, -0.47, 0.87), 0.012, 'glatt', '#1c1418', 1)
    o.rohr([(0, -0.18, 0.66), (0, -0.27, 0.8), (0, -0.33, 0.92)], [0.03, 0.045, 0.02], 'glatt', '#5a3524', 5); o.rohr([(0, 0.27, 0.55), (0, 0.38, 0.5), (0, 0.42, 0.34)], [0.03, 0.04, 0.012], 'glatt', '#5a3524', 5)
    o.ball((0, 0.02, 0.6), (0.14, 0.13, 0.07), 'glatt', '#b0282f', 2); o.dreh([(0.135, 0), (0.15, 0.02), (0.135, 0.04)], (0, 0.02, 0.46), 'metall', G, 12, s=(1, 1, 1)); o.rohr([(0, 0.02, 0.0 - z), (0, 0.02, 2.05 - z)], 0.018, 'metall', G, 6, False)
    m.dazu(o, (x, y, 0.28 + z), a)


def karussell():
    seed(82); m = Modell(); m.dreh([(0, 0), (1.95, 0), (2.02, 0.06), (2.02, 0.2), (1.95, 0.26), (0, 0.26)], (0, 0, 0), 'dielen', '#c08a58', 32)
    m.dreh([(2.03, 0.05), (2.05, 0.13), (2.03, 0.21)], (0, 0, 0), 'metall', '#e3b04a', 32)
    m.dreh([(0.5, 0.26), (0.56, 0.36), (0.5, 0.5), (0.5, 1.9), (0.62, 2.15), (0.62, 2.35)], (0, 0, 0), 'glatt', '#f0e6d2', 8, glatt=20)
    for x, y in kreis(8, 0.475, PI / 8): a = math.atan2(y, x); m.box((x, y, 1.2), (0.03, 0.27, 1.05), 'metall', '#9fc4d8', (0, 0, a), 0.0); m.box((x * 0.995, y * 0.995, 1.2), (0.025, 0.33, 1.2), 'metall', '#e3b04a', (0, 0, a), 0.0)
    schirm(m, 2.12, 0.08, 2.4, 3.45, '#c2404a', n=32, tief=0.26); m.dreh([(0.1, 3.4), (0.14, 3.5), (0.05, 3.6), (0.09, 3.72), (0, 3.9)], (0, 0, 0), 'metall', '#e3b04a', 12)
    m.dreh([(2.13, 2.36), (2.17, 2.42), (2.13, 2.48)], (0, 0, 0), 'metall', '#e3b04a', 32)
    for x, y in kreis(24, 2.17): m.ball((x, y, 2.42), 0.05, 'leuchtet', '#ffe2a0', 1)
    for i, (x, y) in enumerate(kreis(8, 1.5)): pferd(m, x, y, i / 8 * 2 * PI + PI, (0.0, 0.22, 0.1, 0.3)[i % 4], ('#f4efe6', '#3d2f2b', '#e8d3b0', '#8a5a3c')[i % 4])
    return m.fertig(0.7, 0.9, strahlen=22)


def bude(t, art):
    """Verkaufsbude: offen nach vorn, gestreifte Markise, Lichterkette, Auslage."""
    seed(83 + len(art)); m = Modell(); H = '#a87848'; hell = '#f4ecda'
    m.box((0, 0.1, 0.05), (2.0, 1.3, 0.1), 'dielen', '#b99a70', b=0.02)
    for sg in (-1, 1):
        m.box((sg * 0.96, 0.15, 1.0), (0.07, 1.1, 1.9), 'holz', heller(t, 0.95), b=0.015, faser=2); m.box((sg * 0.96, -0.6, 1.05), (0.08, 0.08, 2.0), 'holz', hell, b=0.015)
    m.box((0, 0.72, 1.05), (1.95, 0.07, 2.0), 'holz', heller(t, 0.8), b=0.01, faser=2); m.box((0, -0.42, 0.5), (1.9, 0.1, 0.85), 'holz', t, b=0.02, faser=2); m.box((0, -0.45, 0.95), (2.06, 0.36, 0.07), 'holz', '#e0bd8c', b=0.02)
    for i in range(6): m.box((-0.8 + i * 0.32, -0.48, 0.48), (0.05, 0.02, 0.7), 'holz', hell, b=0)
    n = 10; x0 = -1.12; w = 2.24 / n
    for i in range(n):
        f = t if i % 2 else hell; a, b = x0 + i * w, x0 + (i + 1) * w; P = [(0.85, 2.42), (0.1, 2.34), (-0.6, 2.14), (-0.98, 1.94)]
        for (ya, za), (yb, zb) in zip(P, P[1:]): q = [(a, ya, za), (a, yb, zb), (b, yb, zb), (b, ya, za)]; m.flaeche(q, 'glatt', f); m.flaeche(q[::-1], 'glatt', heller(f, 0.6))
        q = [(a, -0.98, 1.94), (a, -0.99, 1.82), ((a + b) / 2, -0.99, 1.74), (b, -0.99, 1.82), (b, -0.98, 1.94)]; m.flaeche(q, 'glatt', f, [(0, 0)] * 5); m.flaeche(q[::-1], 'glatt', heller(f, 0.6), [(0, 0)] * 5)
    for i in range(9): m.ball((-1.0 + i * 0.25, -1.01, 1.97), 0.042, 'leuchtet', '#ffe2a0', 1)
    m.box((0, 0.6, 1.95), (1.8, 0.05, 0.05), 'leuchtet', '#ffd9a0', b=0)
    for z in (1.15, 1.6): m.box((0, 0.6, z), (1.8, 0.26, 0.04), 'holz', H, b=0.01)
    if art == 'zucker':
        for i in range(6): x = -0.75 + i * 0.3; m.rohr([(x, -0.42, 0.98), (x, -0.42, 1.2)], 0.012, 'holz', hell, 4); m.ball((x, -0.42, 1.34), (0.13, 0.13, 0.16), 'schnee', ('#f3a6c8', '#f7d6e4', '#a8d8ee')[i % 3], 2, 0.18, 3)
        for i in range(7):
            for z in (1.17, 1.62): m.dreh([(0, 0), (0.07, 0), (0.08, 0.14), (0.06, 0.2), (0, 0.21)], (-0.72 + i * 0.24, 0.58, z), 'glatt', BUNT[(i + int(z * 3)) % 6], 9)
        m.rohr([(0.55, 0.3, 2.3), (0.55, 0.3, 2.75)], 0.035, 'holz', hell, 6); m.ball((0.55, 0.3, 3.08), (0.38, 0.38, 0.42), 'schnee', '#f3a6c8', 3, 0.16, 2.4)
    elif art == 'dosen':
        for r in range(3):
            for i in range(3 - r): m.dreh([(0, 0), (0.075, 0), (0.08, 0.01), (0.08, 0.2), (0.075, 0.21), (0, 0.21)], (-0.5 + (i + r / 2) * 0.17 + 0.32, 0.56, 1.17 + r * 0.212), 'metall', BUNT[(i + r) % 3], 10)
        for x in (-0.62, 0.66): m.ball((x, 0.55, 1.78), (0.15, 0.13, 0.16), 'glatt', '#a9713f', 2); m.ball((x, 0.5, 1.98), 0.11, 'glatt', '#a9713f', 2); m.ball((x - 0.08, 0.5, 2.06), 0.04, 'glatt', '#a9713f', 1); m.ball((x + 0.08, 0.5, 2.06), 0.04, 'glatt', '#a9713f', 1); m.ball((x, 0.4, 1.96), 0.05, 'glatt', '#e6c69a', 1)
        for i in range(4): m.ball((0.3 + i * 0.13, -0.45, 1.04), 0.055, 'glatt', ('#d8463f', '#f4ecda')[i % 2], 1)
    else:
        for i in range(8):
            for z in (1.17, 1.62): c = BUNT[(i * 2 + int(z * 2)) % 6]; m.box((-0.75 + i * 0.215, 0.58, z + 0.09), (0.16, 0.16, 0.16), 'glatt', c, (0, 0, uni(-0.3, 0.3)), 0.01); m.box((-0.75 + i * 0.215, 0.58, z + 0.09), (0.035, 0.168, 0.168), 'glatt', hell, b=0)
        m.dreh([(0, 0), (0.17, 0), (0.2, 0.26), (0.19, 0.27), (0.16, 0.05), (0, 0.04)], (-0.5, -0.45, 0.98), 'glatt', '#2f62b5', 14)
        for i in range(14): d = zufall(); m.box((-0.5 + d.x * 0.1, -0.45 + d.y * 0.1, 1.2 + abs(d.z) * 0.05), (0.09, 0.05, 0.012), 'glatt', BUNT[i % 6], (d.x, d.y, d.z * 3), 0)
    return m.fertig(0.8, 0.8, strahlen=26)


def rahmen_scooter():
    m = Modell(); X, Y = 5.28, 7.88
    for sg in (-1, 1):
        for L, pos, dr in ((2 * Y, (sg * X, 0), PI / 2), (2 * X, (0, sg * Y), 0)):
            n = round(L / 0.98)
            for i in range(n):
                q = -L / 2 + (i + 0.5) * L / n; c = (pos[0], q) if dr else (q, pos[1]); s = (0.3, L / n * 0.98) if dr else (L / n * 0.98, 0.3); m.box((*c, 0.24), (*s, 0.5), 'glatt', ('#c9333a', '#f4ecda')[i % 2], b=0.03)
            a, b = (((pos[0], -L / 2, 0.2), (pos[0], L / 2, 0.2)) if dr else ((-L / 2, pos[1], 0.2), (L / 2, pos[1], 0.2))); off = Vector((-sg * 0.2, 0, 0)) if dr else Vector((0, -sg * 0.2, 0)); m.rohr([Vector(a) + off, Vector(b) + off], 0.1, 'glatt', '#26242c', 8)
            a, b = [(v[0], v[1], 0.52) for v in (a, b)]; m.rohr([a, b], 0.05, 'metall', '#e3b04a', 6)
            for i in range(n): f = (i + 0.5) / n; m.ball((a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, 0.6), 0.075, 'leuchtet', '#ffe2a0', 1)
    for x in (-X, X):
        for y in (-Y, Y): m.zyl((x, y, 0), 0.24, 0.8, 'glatt', '#2f62b5', seg=14, b=0.03); m.ball((x, y, 0.95), 0.2, 'leuchtet', '#ffd27a', 2)
    m.box((0, 0, -0.3), (2 * X, 2 * Y, 0.5), 'dielen', '#8a6a4c', b=0.02, teil=2.5); return m.fertig(0.6, 0.6, False, 20)


def scooter():
    m = Modell(); n = 26; E = lambda i, a, b, z: (cos(i / n * 2 * PI) * a, sin(i / n * 2 * PI) * b, z)
    m.rohr([E(i, 0.5, 0.68, 0.2) for i in range(n + 1)], 0.115, 'glatt', '#26242c', 8, False); m.rohr([E(i, 0.605, 0.79, 0.2) for i in range(n + 1)], 0.022, 'metall', '#e6e2da', 5, False); m.dreh([(0, 0.06), (0.46, 0.08), (0, 0.1)], (0, 0, 0), 'glatt', '#26242c', 16, s=(1, 1.35, 1))
    m.rohr([(0, 0.52, 0.4), (0, 0.56, 1.3), (0, 0.6, 2.35)], [0.028, 0.02, 0.016], 'metall', '#c9ccd4', 6); m.box((0, 0.6, 2.36), (0.26, 0.05, 0.03), 'metall', '#e3b04a', b=0)
    for sg in (-1, 1): m.dreh([(0, 0.05), (0.06, 0.04), (0.085, 0), (0, 0)], (sg * 0.24, -0.6, 0.42), 'leuchtet', '#fff0c4', 10, (PI / 2 - 0.4, 0, 0)); m.ball((sg * 0.3, 0.6, 0.38), 0.045, 'leuchtet', '#ff5a4a', 1)
    m.rohr([(0.13 * cos(i / 12 * 2 * PI), -0.2 + 0.1 * sin(i / 12 * 2 * PI), 0.72 + 0.08 * sin(i / 12 * 2 * PI)) for i in range(13)], 0.018, 'glatt', '#26242c', 5, False)
    a = m.fertig(0.6, 0.5, True, 26); m = Modell()
    m.dreh([(0, 0.14), (0.94, 0.14), (1.0, 0.24), (0.98, 0.42), (0.86, 0.5), (0.72, 0.48), (0.66, 0.34), (0, 0.32)], (0, 0, 0), 'glatt', '#ffffff', 26, s=(0.48, 0.66, 1)); m.ball((0, -0.36, 0.42), (0.33, 0.3, 0.17), 'glatt', '#ffffff', 3); m.box((0, 0.42, 0.62), (0.56, 0.12, 0.4), 'glatt', '#ffffff', (-0.18, 0, 0), 0.05)
    return a, m.fertig(0.6, 0.5, True, 26)


def haus(s, wand, dach):
    """Einfaches Haus für die Stadt in der Ferne, mit erleuchteten Fenstern."""
    seed(s); m = Modell(); B, T, h = uni(1.6, 2.2), uni(1.3, 1.7), uni(1.4, 2.0); m.box((0, 0, h / 2), (B, T, h), 'glatt', wand, b=0)
    for sg in (-1, 1): m.flaeche([(-sg * B / 2 * 1.08, -sg * T / 2 * 1.12, h - 0.05), (sg * B / 2 * 1.08, -sg * T / 2 * 1.12, h - 0.05), (sg * B / 2 * 1.08, 0, h + T * 0.62), (-sg * B / 2 * 1.08, 0, h + T * 0.62)], 'ziegel', dach, [(0, 0), (2, 0), (2, 1), (0, 1)]); m.flaeche([(sg * B / 2, -sg * T / 2, h), (sg * B / 2, sg * T / 2, h), (sg * B / 2, 0, h + T * 0.58)], 'glatt', wand)
    for sg in (-1, 1):
        for x in (-0.3, 0.3):
            for z in (0.5, 1.15):
                if z + 0.2 < h: m.box((x * B, sg * T / 2, z), (0.24, 0.03, 0.34), 'leuchtet' if rnd.random() < 0.7 else 'glatt', '#ffc36b', b=0)
    for x in (-1, 1): m.box((x * B / 2, 0, 0.9), (0.03, 0.24, 0.34), 'leuchtet', '#ffc36b', b=0)
    m.box((B * 0.25, T * 0.15, h + T * 0.55), (0.18, 0.18, 0.6), 'mauer', '#a8806a', b=0); return m.fertig(0.5, 0.8, strahlen=16)


def jahrmarkt():
    out = {'baum1': baum(91, ('#4a7a34', '#9cbf5a'), 0, 1.05), 'busch': busch(92, ('#3f6f30', '#86b152')), 'gras': halme(93, 11, 0.34, ('#47702f', '#9dbb5c')), 'zelt': zelt('#b9303c')}
    out.update(riesenrad()); out['karussell'] = karussell()
    out['bude_zucker'] = bude('#c2477f', 'zucker'); out['bude_dosen'] = bude('#2f62b5', 'dosen'); out['bude_lose'] = bude('#c9333a', 'lose')
    # Glücksrad
    m = Modell()
    for sg in (-1, 1): m.rohr([(sg * 0.7, 0.35, 0), (0, 0.12, 1.75)], 0.05, 'holz', '#e0bd8c', 7); m.rohr([(sg * 0.7, -0.35, 0), (sg * 0.7, 0.35, 0)], 0.05, 'holz', '#e0bd8c', 7)
    m.rohr([(0, 0.12, 1.7), (0, -0.16, 1.7)], 0.05, 'metall', '#8d8f98', 8); m.flaeche([(-0.09, -0.12, 2.85), (0, -0.12, 2.55), (0.09, -0.12, 2.85)], 'glatt', '#c9333a'); m.rohr([(0, 0.12, 1.7), (0, 0.1, 2.86)], 0.035, 'holz', '#e0bd8c', 6); m.box((0, 0.05, 2.88), (0.3, 0.3, 0.06), 'metall', '#e3b04a', b=0.01); out['gluecksrad_fuss'] = m.fertig(0.6, 0.6)
    m = Modell(); n = 32; z = lambda r, i, y: Vector((cos(i / n * 2 * PI) * r, y, sin(i / n * 2 * PI) * r))
    for i in range(n): m.flaeche([z(0.0, i, -0.05), z(0.86, i + 1, -0.05), z(0.86, i, -0.05)][::-1], 'glatt', ('#f4ecda', '#c9333a', '#e3a92f', '#2f62b5')[(i // 4) % 4], nor=Vector((0, -1, 0)))
    m.rohr([z(0.9, i, 0) for i in range(n + 1)], 0.06, 'metall', '#e3b04a', 7, False); m.dreh([(0, 0.0), (0.88, 0.0), (0, 0.05)], (0, 0.05, 0), 'holz', '#a87848', 24, (-PI / 2, 0, 0)); m.dreh([(0, 0.12), (0.1, 0.09), (0.15, 0)], (0, -0.05, 0), 'metall', '#e3b04a', 14, (PI / 2, 0, 0))
    for i in range(16): m.ball(z(0.9, i * 2, -0.07), 0.035, 'leuchtet', '#ffe2a0', 1)
    out['gluecksrad'] = m.fertig(0.3, 0.3, False)
    # Laterne, Luftballons, Achterbahnwagen
    m = Modell(); m.dreh([(0, 0), (0.16, 0), (0.12, 0.12), (0.055, 0.2), (0.04, 1.2), (0.05, 1.25), (0.035, 1.3), (0.03, 2.25), (0, 2.25)], (0, 0, 0), 'metall', '#3c4654', 10)
    for sg in (-1, 1): m.rohr([(0, 0, 2.15), (sg * 0.2, 0, 2.3), (sg * 0.34, 0, 2.2)], 0.02, 'metall', '#3c4654', 5); m.ball((sg * 0.34, 0, 2.08), 0.13, 'leuchtet', '#ffd79a', 2); m.dreh([(0.13, 0), (0.06, 0.06), (0, 0.08)], (sg * 0.34, 0, 2.16), 'metall', '#3c4654', 10)
    out['laterne'] = m.fertig(0.5, 0.5)
    seed(95); m = Modell(); m.box((0, 0, 0.1), (0.3, 0.3, 0.2), 'holz', '#a87848', b=0.02)
    for i in range(11):
        a = i * 2.4; r = 0.12 + 0.055 * i ** 0.75; p = Vector((cos(a) * r * 1.5, sin(a) * r * 1.5, 1.95 - r * 0.9 + uni(-0.08, 0.1))); m.rohr([(0, 0, 0.2), p * 0.55 + Vector((0, 0, 0.12)), p], 0.005, 'glatt', '#e8e0d0', 3, False); m.dreh([(0, -0.2), (0.035, -0.19), (0.13, -0.08), (0.165, 0.05), (0.13, 0.17), (0.05, 0.225), (0, 0.23)], p + Vector((0, 0, 0.18)), 'glatt', BUNT[i % 6], 12)
    out['ballons'] = m.fertig(0.4, 0.4)
    m = Modell(); m.box((0, 0, 0.16), (0.56, 0.86, 0.16), 'glatt', '#c9333a', b=0.04)
    for sg in (-1, 1): m.box((sg * 0.26, 0.08, 0.36), (0.05, 0.68, 0.3), 'glatt', '#c9333a', b=0.02); m.box((sg * 0.29, 0.05, 0.34), (0.02, 0.6, 0.05), 'metall', '#e3b04a', b=0)
    m.box((0, 0.4, 0.42), (0.54, 0.07, 0.42), 'glatt', '#c9333a', b=0.03); m.ball((0, -0.36, 0.24), (0.27, 0.22, 0.2), 'glatt', '#e3a92f', 2); m.box((0, 0.24, 0.3), (0.44, 0.24, 0.12), 'glatt', '#2b2a33', b=0.03); m.rohr([(-0.25, -0.06, 0.5), (0.25, -0.06, 0.5)], 0.025, 'metall', '#d8dade', 6); out['wagen'] = m.fertig(0.6, 0.4, False)
    for s, w, d in ((96, '#d9cbb4', '#a4563f'), (97, '#c9b8a8', '#6d5a56')): out[f'haus{s - 95}'] = haus(s, w, d)
    out['rahmen_scooter'] = rahmen_scooter(); out['scooter'], out['scooter_lack'] = scooter()
    return out


# ==================== Geisterschloss ====================
KERZE = '#ffc46a'; SPUK = '#5f5a78'


def spitzdach(m, x, y, z, r, h, t, krumm=0.0, n=20):
    """Kegeldach aus Schindelreihen, die Spitze darf schief stehen."""
    k = 8; P = [(x + krumm * (i / k) ** 2.2 * r, y, z + h * i / k) for i in range(k + 1)]; R = [r * (1 - i / k) ** 1.15 for i in range(k + 1)]
    for i in range(k): m.dreh([(R[i] * 1.03 + 0.02, 0), (R[i + 1] + 0.05, P[i + 1][2] - P[i][2]), (R[i + 1], P[i + 1][2] - P[i][2])], ((P[i][0] + P[i + 1][0]) / 2, y, P[i][2]), 'ziegel', heller(t, uni(0.88, 1.08)), n, glatt=30, rep=5)
    e = P[-1]; m.rohr([(P[-2][0], y, P[-2][2]), e, (e[0], y, e[2] + 0.55)], [0.05, 0.035, 0.02], 'metall', '#4a4658', 6); m.ball((e[0], y, e[2] + 0.2), 0.07, 'metall', '#8d86a4', 1)


def bogenfenster(m, p, a, b, h, licht=True):
    """Spitzbogenfenster mit Steinrahmen, a ist die Blickrichtung um Z."""
    o = Modell(); P = [(-b / 2, 0), (b / 2, 0), (b / 2, h * 0.62), (b * 0.28, h * 0.85), (0, h), (-b * 0.28, h * 0.85), (-b / 2, h * 0.62)]
    o.flaeche([(x, -0.045, z) for x, z in P], 'leuchtet' if licht else 'glatt', KERZE if licht else '#1a1826', [(0.5, 0.5)] * 7)
    o.rohr([(x, -0.03, z) for x, z in P + P[:2]], 0.045, 'fels', '#8d879e', 5, False); o.box((0, -0.05, h * 0.46), (0.03, 0.03, h * 0.9), 'glatt', '#201c2c', b=0); o.box((0, -0.05, h * 0.5), (b, 0.03, 0.03), 'glatt', '#201c2c', b=0)
    m.dazu(o, p, a)


def schloss():
    seed(110); m = Modell(); W = '#8f89a3'; D = '#4d4668'
    m.stein((0, 0.3, -0.9), (6.2, 3.9, 2.3), 'fels', '#6d6880', 4)
    for x, y, r in ((-4.6, -1.3, 1.5), (4.5, -1.5, 1.4), (1.2, -2.6, 1.2), (-2.2, -2.5, 1.1)): m.stein((x, y, -0.9), (r, r * 0.85, r * 0.95), 'fels', '#6d6880', 3)
    m.box((0, 0.3, 2.6), (4.6, 2.6, 3.6), 'mauer', W, b=0, teil=0.9); ziegeldach(m, 4.6, 2.6, 2.1, 4.4, D, 0.16, 9, 16)
    for sg in (-1, 1):
        for k in range(7): w = 2.56 * (1 - (k + 0.5) / 7); m.box((sg * 2.25, 0.3, 4.4 + (k + 0.5) * 0.3), (0.12, w, 0.3), 'mauer', W, b=0)
    # Türme: x, y, Radius, Höhe, Dachhöhe, Schiefstand
    for i, (x, y, r, h, dh, kr) in enumerate(((-2.7, -0.7, 0.95, 5.6, 3.0, -0.35), (2.75, -0.6, 0.85, 4.7, 2.7, 0.3), (0.9, 0.9, 1.0, 7.8, 3.3, 0.45), (-4.3, 0.5, 0.65, 3.6, 2.2, -0.3), (4.25, 0.6, 0.7, 6.3, 2.5, 0.35))):
        m.dreh([(r * 1.16, -0.8), (r * 1.06, 0.5), (r, 1.2), (r * 0.97, h - 0.7)], (x, y, 0), 'mauer', heller(W, uni(0.9, 1.06)), 22, rep=4); m.dreh([(r * 0.97, -0.75), (r * 1.2, -0.42), (r * 1.22, 0), (r * 0.7, 0.02)], (x, y, h), 'mauer', heller(W, 0.86), 22, rep=5); spitzdach(m, x, y, h, r * 1.34, dh, heller(D, uni(0.9, 1.15)), kr)
        for j, z in enumerate((h - 1.5, h - 3.0, h - 4.6)):
            if z > 0.8:
                for a in ((0.0,) if j else (0.0, 0.9, -0.9)): a2 = a + (0.25 if x < 0 else -0.25); m_ = Vector((sin(a2) * r * 1.0, -cos(a2) * r * 1.0, 0)); bogenfenster(m, Vector((x, y, z)) + m_, a2, 0.34, 0.75, rnd.random() < 0.8)
    for x in (-1.35, 0, 1.35): bogenfenster(m, (x, -1.0, 2.7), 0, 0.5, 1.15, x != 0 or True)
    m.dreh([(0.62, 0), (0.62, 0.05), (0.5, 0.05), (0.5, 0), (0.62, 0)], (0, -1.02, 5.35), 'fels', '#8d879e', 20, (PI / 2, 0, 0)); m.flaeche([(x, -1.07, 5.35 + z) for x, z in kreis(20, 0.52)], 'leuchtet', '#ffd48a', [(0.5, 0.5)] * 20)
    for a in (0, PI / 3, 2 * PI / 3): m.box((0, -1.08, 5.35), (1.02, 0.03, 0.045), 'glatt', '#201c2c', (0, a, 0), b=0)
    # Portal mit Treppe
    m.box((0, -1.15, 1.35), (1.7, 0.5, 2.0), 'mauer', heller(W, 0.95), b=0.02); m.box((0, -1.42, 1.15), (1.0, 0.06, 1.5), 'holz', '#4a3226', b=0.01, faser=2)
    for z in (0.75, 1.55): m.box((0, -1.46, z), (1.0, 0.03, 0.09), 'metall', '#3b3848', b=0)
    for sg in (-1, 1): m.dreh([(0.13, 0), (0.1, 0.1), (0.1, 1.7), (0.16, 1.8)], (sg * 0.68, -1.5, 0.4), 'fels', '#a29cb2', 10); m.ball((sg * 0.68, -1.5, 2.32), 0.12, 'leuchtet', KERZE, 2)
    for i in range(5): m.box((0, -1.75 - i * 0.3, 0.3 - i * 0.2), (1.7 + i * 0.22, 0.34, 0.24), 'fels', '#9a94aa', b=0.02)
    m.box((0, 0.3, 6.9), (0.5, 0.5, 1.3), 'mauer', W, b=0.01)
    return m.fertig(0.85, 1.4)


def gespenst():
    seed(111); m = Modell(); bm = bmesh.new(); n = 28; rings = []; T = '#dfe8ff'
    for r, z in ((0.5, 0.0), (0.47, 0.16), (0.42, 0.42), (0.37, 0.72), (0.35, 0.95), (0.31, 1.12), (0.21, 1.25), (0.08, 1.31)):
        f = max(0, 1 - z / 0.75); rings.append([bm.verts.new((cos(i / n * 2 * PI) * r * (1 + 0.13 * f * cos(i / n * 2 * PI * 7)), sin(i / n * 2 * PI) * r * (1 + 0.13 * f * cos(i / n * 2 * PI * 7)), z + 0.09 * f * cos(i / n * 2 * PI * 7 + 1))) for i in range(n)])
    for a, b in zip(rings, rings[1:]):
        for i in range(n): bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    bm.faces.new(rings[-1]); bm.faces.new(rings[0][::-1]); m.netz(bm, 'glatt', T, 70)
    for sg in (-1, 1): m.rohr([(sg * 0.3, -0.08, 0.72), (sg * 0.48, -0.2, 0.74), (sg * 0.56, -0.34, 0.88)], [0.11, 0.085, 0.05], 'glatt', T, 8); m.ball((sg * 0.12, -0.335, 1.0), (0.055, 0.03, 0.085), 'glatt', '#141020', 2); m.ball((sg * 0.12 + 0.015, -0.365, 1.03), 0.016, 'glatt', '#ffffff', 1)
    m.ball((0, -0.36, 0.8), (0.075, 0.03, 0.1), 'glatt', '#141020', 2); return m.fertig(0.25, 0.4, False, 16)


def grab(s, art):
    seed(s); m = Modell(); t = heller('#d6d3e0', uni(0.9, 1.05)); q = uni(-0.09, 0.09); o = Modell()
    if art == 'kreuz':
        o.box((0, 0, 0.5), (0.17, 0.13, 1.1), 'fels', t, b=0.025); o.box((0, 0, 0.72), (0.62, 0.13, 0.17), 'fels', t, b=0.025); o.dreh([(0.24, -0.04), (0.29, -0.04), (0.29, 0.04), (0.24, 0.04), (0.24, -0.04)], (0, 0, 0.72), 'fels', t, 18, (PI / 2, 0, 0))
    else:
        b, h = (0.62, 0.72) if art == 'rund' else (0.55, 0.95); o.box((0, 0, h / 2 - 0.05), (b, 0.15, h), 'fels', t, b=0.02); r = b / 2
        if art == 'rund': o.dreh([(0, -0.075), (r - 0.015, -0.075), (r, -0.06), (r, 0.06), (r - 0.015, 0.075), (0, 0.075)], (0, 0, h - 0.07), 'fels', t, 24, (PI / 2, 0, 0))
        else: o.dreh([(b * 0.72, 0), (b * 0.6, 0.08), (0.06, 0.34), (0, 0.36)], (0, 0, h - 0.06), 'fels', t, 4, (0, 0, PI / 4), 20, s=(1, 0.32, 1))
        for i in range(3): o.box((0, -0.079, h * 0.72 - i * 0.11), (b * (0.55 - i * 0.1), 0.012, 0.035), 'glatt', '#4b4759', b=0)
    m.dazu(o, (0, 0, 0), q); m.box((0, 0, 0.03), (0.78, 0.32, 0.14), 'fels', heller(t, 0.85), b=0.03); m.ball((0, -0.62, -0.03), (0.33, 0.52, 0.12), 'weg', '#8f8a94', 2, 0.1)
    if s % 2: m.rohr([(0.22, -0.3, 0.02), (0.22, -0.3, 0.17)], 0.035, 'glatt', '#efe6d2', 7); m.dreh([(0, 0), (0.022, 0.03), (0.012, 0.07), (0, 0.1)], (0.22, -0.3, 0.17), 'leuchtet', '#ffb64d', 6)
    return m.fertig(0.8, 0.5)


def kahl(s, h=1.0):
    seed(s); m = Modell(); enden = []; T = '#7d7480'
    pts = [Vector((0, 0, -0.1))]
    for i in range(6): pts.append(pts[-1] + Vector((uni(-0.16, 0.16), uni(-0.1, 0.1), 0.27 * h)))
    m.rohr(pts, [0.23, 0.16, 0.14, 0.125, 0.11, 0.09, 0.07], 'rinde', T, 9)
    for x, y in kreis(5, 1, 0.3): m.rohr([(x * 0.05, y * 0.05, 0.28), (x * 0.2, y * 0.2, 0.06), (x * 0.5, y * 0.5, -0.07)], [0.1, 0.075, 0.02], 'rinde', T, 5)
    for i, (x, y) in enumerate(kreis(6, 1, uni(0, 6))): ast(m, pts[3 + i % 4], Vector((x, y * 0.8, uni(0.35, 0.9))), 0.8 * h, 0.07, 2 if i < 3 else 1, enden, 5)
    return m.fertig(0.6, 0.6, strahlen=18)


def gruft():
    seed(114); m = Modell(); W = '#a39eb0'
    m.box((0, 0, 0.1), (2.5, 2.7, 0.3), 'fels', '#8a8598', b=0.04); m.box((0, 0.25, 1.05), (1.9, 1.9, 1.7), 'mauer', W, b=0.01, teil=0.8)
    for x in (-0.85, -0.42, 0.42, 0.85): m.dreh([(0.13, 0), (0.13, 0.07), (0.09, 0.12), (0.08, 1.45), (0.13, 1.52), (0.13, 1.62)], (x, -0.98, 0.25), 'fels', '#b8b3c4', 12)
    m.box((0, -0.15, 1.98), (2.35, 2.5, 0.2), 'fels', '#b8b3c4', b=0.03); P = [(-1.2, 2.08), (1.2, 2.08), (0, 2.75)]
    for y, f in ((-1.38, 1), (1.08, -1)): m.flaeche([(x, y, z) for x, z in P][::f], 'fels', '#a9a4b6', [(0, 0), (1, 0), (0.5, 0.4)])
    for sg in (-1, 1): q = [(sg * 1.3, -1.46, 2.03), (0, -1.46, 2.8), (0, 1.14, 2.8), (sg * 1.3, 1.14, 2.03)]; m.flaeche(q[::sg], 'ziegel', SPUK, [(0, 0), (0, 0.8), (1.4, 0.8), (1.4, 0)]); m.flaeche(q[::-sg], 'ziegel', SPUK, [(0, 0), (0, 0.8), (1.4, 0.8), (1.4, 0)])
    m.box((0, -0.72, 0.95), (0.72, 0.06, 1.4), 'leuchtet', '#7df0c0', b=0)
    for x in (-0.27, -0.13, 0, 0.13, 0.27): m.rohr([(x, -0.79, 0.25), (x, -0.79, 1.68)], 0.018, 'metall', '#33303f', 5)
    for z in (0.6, 1.3): m.rohr([(-0.38, -0.79, z), (0.38, -0.79, z)], 0.018, 'metall', '#33303f', 5)
    m.ball((0, -1.4, 2.32), (0.16, 0.06, 0.18), 'fels', '#d8d4e0', 2); return m.fertig(0.85, 0.9)


def kuerbis(s):
    seed(s); m = Modell(); m.dreh([(0, 0.02), (0.18, 0), (0.33, 0.1), (0.38, 0.24), (0.33, 0.4), (0.18, 0.5), (0.05, 0.47), (0, 0.45)], (0, 0, 0), 'glatt', '#d9701e', 30, falten=0.07, nf=9); m.rohr([(0, 0, 0.44), (0.02, 0, 0.56), (0.08, -0.02, 0.62)], [0.05, 0.035, 0.03], 'rinde', '#6f7a3c', 6)
    F = lambda P: m.flaeche([(x, -math.sqrt(max(0.01, 0.395 ** 2 - x * x)) - 0.01 + abs(z - 0.25) * 0.16, z) for x, z in P], 'leuchtet', '#ffb13d', [(0.5, 0.5)] * len(P))
    F([(-0.2, 0.28), (-0.07, 0.27), (-0.13, 0.38)]); F([(0.07, 0.27), (0.2, 0.28), (0.13, 0.38)]); F([(-0.035, 0.2), (0.035, 0.2), (0, 0.26)])
    for x in (-0.16, -0.055, 0.055, 0.16): F([(x - 0.05, 0.15 + abs(x) * 0.3), (x, 0.08 + abs(x) * 0.3), (x + 0.05, 0.15 + abs(x) * 0.3)])
    return m.fertig(0.5, 0.4, strahlen=18)


def kerzen(m, P):
    for x, y, h in P: m.dreh([(0, 0), (0.055, 0), (0.052, h * 0.9), (0.058, h), (0.03, h - 0.01), (0, h - 0.015)], (x, y, 0), 'glatt', '#efe6d2', 9); m.dreh([(0, 0), (0.03, 0.04), (0.018, 0.1), (0, 0.15)], (x, y, h), 'leuchtet', '#ffb64d', 7)


def geister():
    out = {'schloss': schloss(), 'gespenst': gespenst(), 'gruft': gruft(), 'grab1': grab(121, 'rund'), 'grab2': grab(122, 'spitz'), 'grab3': grab(123, 'kreuz'), 'kahl1': kahl(124, 1.1), 'kahl2': kahl(125, 0.95), 'kuerbis': kuerbis(126),
        'busch': busch(127, ('#2f4a44', '#5f7d6c')), 'gras': halme(128, 10, 0.4, ('#3b5648', '#8fa58c')), 'steine': steine(129, '#a7a2b8')}
    m = Modell(); kerzen(m, ((0, 0, 0.36), (0.15, -0.08, 0.22), (-0.13, -0.1, 0.27), (0.04, -0.19, 0.13), (-0.06, 0.14, 0.18))); m.dreh([(0, 0), (0.3, 0), (0.27, 0.025), (0, 0.03)], (0, 0, 0), 'glatt', '#e2d6bd', 14); out['kerzen'] = m.fertig(0.4, 0.3)
    # Kandelaber
    m = Modell(); E = '#3d3a4a'; m.dreh([(0, 0), (0.2, 0), (0.17, 0.06), (0.05, 0.14), (0.035, 0.7), (0.06, 0.76), (0.03, 0.82), (0.028, 1.6), (0, 1.62)], (0, 0, 0), 'metall', E, 10); o = Modell(); kerzen(o, ((0, 0, 0.24),)); m.dazu(o, (0, 0, 1.62))
    for sg in (-1, 1): m.rohr([(0, 0, 1.3), (sg * 0.16, 0, 1.22), (sg * 0.28, 0, 1.3), (sg * 0.28, 0, 1.44)], 0.02, 'metall', E, 5); m.dreh([(0, 0), (0.07, 0.01), (0.075, 0.03)], (sg * 0.28, 0, 1.43), 'metall', E, 9); m.dazu(o, (sg * 0.28, 0, 1.45))
    out['kandelaber'] = m.fertig(0.4, 0.4)
    # Gusseiserner Zaun
    m = Modell()
    for i in range(7): x = -0.9 + i * 0.3; m.rohr([(x, 0, -0.05), (x, 0, 0.82)], 0.016, 'metall', E, 5); m.dreh([(0, 0), (0.035, 0.04), (0, 0.14)], (x, 0, 0.8), 'metall', E, 6)
    for z in (0.16, 0.66): m.rohr([(-1, 0, z), (1, 0, z)], 0.018, 'metall', E, 5)
    out['zaun'] = m.fertig(0.4, 0.4)
    # Geheimgang: Torbogen, Bücherregal als Tür
    m = Modell(); W = '#8f89a3'
    for sg in (-1, 1): m.box((sg * 0.98, 0, 0.95), (0.42, 0.56, 2.1), 'mauer', W, b=0.02); m.box((sg * 0.98, 0, 0.05), (0.54, 0.68, 0.24), 'fels', heller(W, 0.85), b=0.03); m.rohr([(sg * 0.98, -0.3, 1.45), (sg * 0.98, -0.44, 1.5)], 0.025, 'metall', E, 5); o = Modell(); kerzen(o, ((0, 0, 0.16),)); m.dazu(o, (sg * 0.98, -0.44, 1.52))
    n = 9
    for i in range(n): a = PI * (i + 0.5) / n; m.box((cos(a) * 0.98, 0, 2.0 + sin(a) * 0.72), (0.36, 0.56, 0.42), 'mauer', heller(W, uni(0.9, 1.08)), (0, PI / 2 - a, 0), 0.025)
    m.ball((0, -0.32, 2.75), (0.15, 0.09, 0.17), 'fels', '#d8d4e0', 2); out['tor'] = m.fertig(0.7, 0.7)
    seed(130); m = Modell(); m.box((0, 0.06, 1.1), (1.54, 0.12, 2.2), 'holz', '#4a3226', b=0.01, faser=2)
    for sg in (-1, 1): m.box((sg * 0.74, -0.06, 1.1), (0.07, 0.3, 2.2), 'holz', '#6a4632', b=0.01)
    for z in (0.04, 0.58, 1.12, 1.66, 2.17):
        m.box((0, -0.06, z), (1.5, 0.3, 0.06), 'holz', '#6a4632', b=0.01); x = -0.66
        while z < 2 and x < 0.62: b = uni(0.06, 0.12); h = uni(0.3, 0.42); m.box((x + b / 2, -0.07, z + 0.03 + h / 2), (b * 0.92, 0.2, h), 'glatt', rnd.choice(('#7d2f35', '#2f4a6b', '#3f6650', '#8a6a34', '#5b3f6e', '#b8a888')), (0, uni(-0.05, 0.05), 0), 0.006); x += b + (0.12 if rnd.random() < 0.12 else 0)
    out['regal'] = m.fertig(0.6, 0.4)
    # Fledermaus
    m = Modell(); m.ball((0, 0, 0), (0.07, 0.12, 0.07), 'glatt', '#2a2436', 2); m.ball((0, -0.12, 0.04), 0.06, 'glatt', '#2a2436', 1)
    for sg in (-1, 1):
        m.blatt(Vector((sg * 0.03, -0.12, 0.08)), Vector((sg * 0.3, 0, 1)), Vector((0, -1, 0)), 0.08, 0.05, '#2a2436', 'glatt')
        P = [(sg * 0.05, -0.06, 0.02), (sg * 0.3, -0.1, 0.16), (sg * 0.62, 0.02, 0.1), (sg * 0.44, 0.1, 0.08), (sg * 0.28, 0.09, 0.07), (sg * 0.06, 0.1, 0.0)]
        for q in (P, P[::-1]): m.flaeche(q, 'glatt', '#3a3048', [(0, 0)] * 6, nor=Vector((0, 0, 1)))
    out['fledermaus'] = m.fertig(0, 0.1, False)
    # Rahmen für den dunklen Saal
    m = Modell(); X, Y = 5.28, 7.88
    for sg in (-1, 1): m.box((sg * X, 0, 0.3), (0.42, 2 * Y + 0.4, 0.8), 'mauer', '#7f7994', b=0.02, teil=1.2); m.box((0, sg * Y, 0.3), (2 * X, 0.42, 0.8), 'mauer', '#7f7994', b=0.02, teil=1.2); m.box((sg * X, 0, 0.74), (0.5, 2 * Y + 0.5, 0.1), 'fels', '#9a94aa', b=0.02); m.box((0, sg * Y, 0.74), (2 * X, 0.5, 0.1), 'fels', '#9a94aa', b=0.02)
    for x in (-X, X):
        for y in (-Y, -Y / 3, Y / 3, Y): o = Modell(); kerzen(o, ((0, 0, 0.3), (0.13, 0.05, 0.18), (-0.1, 0.09, 0.2))); m.dazu(o, (x, y, 0.79))
    m.box((0, 0, -0.3), (2 * X, 2 * Y, 0.5), 'dielen', '#4a3a3c', b=0.02, teil=2.5); out['rahmen_saal'] = m.fertig(0.6, 0.6, False, 20)
    return out


WELTEN = dict(allgemein=allgemein, garten=garten, nordsee=nordsee, burg=burg, alpen=alpen, weltraum=weltraum, jahrmarkt=jahrmarkt, geister=geister)
if __name__ == '__main__':
    ziel = os.path.abspath(sys.argv[1])
    for name in sys.argv[2:] or WELTEN: schreibe(f'{ziel}/{name}.bin', WELTEN[name]())
