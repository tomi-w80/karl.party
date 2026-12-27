"""Organische Körper: Kugelketten werden zu einer glatten Haut verschmolzen. Dazu Wedel, Gesichter und Menschen."""
import math

import bmesh
import bpy
from mathutils import Matrix, Vector, noise

from bau import Modell, farbe, heller, rnd, seed, uni  # noqa: F401
from modelle import kreis, misch, zufall  # noqa: F401

PI = math.pi
sin, cos = math.sin, math.cos


def kette(*P):
    """Kugeln dicht entlang einer Kette aus (x, y, z, r)."""
    out = []
    for a, b in zip(P, P[1:]):
        n = max(1, math.ceil(math.dist(a[:3], b[:3]) / (0.3 * max(0.03, min(a[3], b[3])))))
        for i in range(n): f = i / n; out.append(tuple(x + (y - x) * f for x, y in zip(a, b)))
    return out + [tuple(P[-1])]


def rund(prof, k=4):
    """Glättet ein Profil für Drehkörper (Catmull-Rom)."""
    out = []
    for i in range(len(prof) - 1):
        a, b, c, d = (Vector(prof[max(0, min(len(prof) - 1, j))]).to_2d() for j in (i - 1, i, i + 1, i + 2))
        for n in range(k): t = n / k; q = 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3); out.append((max(0, q.x), q.y))
    return out + [tuple(prof[-1])]


def ei(m, c, s=1.0, farbe1='#f0e3c4', punkt='#7d9a58', sub=3):
    o = Vector((c[0] * 7 + 3, c[1] * 5, 2)); i = len(m.p); f0, f1 = farbe(farbe1), farbe(punkt)
    m.ball((0, 0, 0), (0.215, 0.215, 0.27), 'glatt', '#fff', sub, facecol=lambda v, f: misch(f0, f1, min(1, max(0, (noise.noise(v.co * 2.6 + o) - 0.22) * 9))))
    for j in range(i, len(m.p)): m.p[j] = [((x * (1 - 0.75 * z)) * s + c[0], (y * (1 - 0.75 * z)) * s + c[1], (z + 0.26) * s + c[2]) for x, y, z in m.p[j]]


def spiegel(k): return k + [(-q[0], *q[1:]) for q in k]


def guss(m, kugeln, ton, voxel=0.04, glatt=5, ziel=2600, mat='glatt'):
    """Verschmilzt Kugeln (x, y, z, r) oder (x, y, z, rx, ry, rz) zu einer Haut. ton(p, n) gibt die Farbe."""
    bm = bmesh.new()
    for q in kugeln:
        r = q[3:] if len(q) == 6 else (q[3],) * 3
        bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1, matrix=Matrix.Translation(q[:3]) @ Matrix.Diagonal((*r, 1)))
    me = bpy.data.meshes.new('guss'); bm.to_mesh(me); bm.free(); ob = bpy.data.objects.new('guss', me); bpy.context.scene.collection.objects.link(ob)
    a = ob.modifiers.new('r', 'REMESH'); a.mode = 'VOXEL'; a.voxel_size = voxel
    b = ob.modifiers.new('s', 'SMOOTH'); b.iterations = glatt; b.factor = 0.5
    bpy.context.view_layer.update(); n = len(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh().polygons) * 2
    if n > ziel: c = ob.modifiers.new('d', 'DECIMATE'); c.ratio = ziel / n
    bpy.context.view_layer.update(); ev = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()); bm = bmesh.new(); bm.from_mesh(ev.to_mesh()); bm.normal_update()
    if callable(ton): N = {}; [N.setdefault(v.index, ton(v.co.copy(), v.normal.copy())) for v in bm.verts]; m.netz(bm, mat, '#ffffff', 80, facecol=lambda v, f: N[v.index])
    else: m.netz(bm, mat, ton, 80)
    bpy.data.objects.remove(ob); bpy.data.meshes.remove(me)


def fell(oben, unten, fleck=None, freq=2.5, streif=0.0, grenze=0.12):
    """Rücken dunkel, Bauch hell, dazu Flecken oder Querstreifen."""
    o, u, fl = farbe(oben), farbe(unten), farbe(fleck or oben)
    def ton(p, n):
        f = min(1, max(0, (n.z + 0.45) * 1.3)); c = misch(u, o, f * f * (3 - 2 * f)); w = noise.fractal(p * freq + Vector((3, 8, 1)), 0.9, 2.1, 3)
        if streif: w = sin(p.y * streif + w * 1.8) * 0.5
        if f > 0.35 and w > grenze: c = misch(c, fl, min(1, (w - grenze) * 5) * min(1, (f - 0.35) * 3) * 0.8)
        return heller(c, 1 + 0.16 * noise.noise(p * 14))
    return ton


def auge(m, x, y, z, r, iris='#d9a21c', schlitz=False):
    sg = 1 if x > 0 else -1; m.ball((x, y, z), r, 'glatt', '#15100c' if not iris else iris, 2); m.ball((x + sg * r * 0.45, y - r * 0.62, z + r * 0.05), (r * (0.3 if schlitz else 0.55), r * 0.5, r * 0.6), 'glatt', '#0c0806', 1); m.ball((x + sg * r * 0.55, y - r * 1.0, z + r * 0.4), r * 0.2, 'glatt', '#ffffff', 1)


def wedel(m, a, richt, l, breit, farben, hoch=0.45, n=11, fall=0.9, mat='blatt'):
    """Palmen- oder Farnwedel: gebogene Rippe mit Fiederblättern."""
    d = Vector((richt[0], richt[1], 0)).normalized(); q = Vector((-d.y, d.x, 0)); P = []
    for i in range(n + 1): f = i / n; P.append(Vector(a) + d * l * (f - 0.12 * f * f) + Vector((0, 0, l * (hoch * f * 1.6 - fall * f * f))))
    m.rohr(P[::2] + ([P[-1]] if n % 2 else []), [0.022 * l * (1 - 0.8 * i / (n // 2 + 1)) + 0.004 for i in range(len(P[::2] + ([P[-1]] if n % 2 else [])))], mat, farben[0], 4, False)
    for i in range(1, n + 1):
        f = i / n; t = (P[i] - P[i - 1]).normalized(); up = q.cross(t).normalized(); up = up if up.z > 0 else -up; b = breit * sin(PI * min(1, f * 0.86 + 0.12)) ** 0.7
        for sg in (-1, 1): m.blatt(P[i], q * sg + t * 0.55 - Vector((0, 0, 0.22)), up, b * uni(0.9, 1.1), max(0.03, l / n * 0.95), heller(misch(farben[0], farben[1], min(1, f * 0.7 + uni(0, 0.3))), uni(0.88, 1.1)), mat, bent=(up + d * 0.2).normalized())


def mensch(haut='#e0aa84', hemd='#c8443a', schuerze='#3f6b3a', haar='#6b3f22', bart=None, zopf=False, kragen='#f4ecda', hut=True):
    """Halbe bis ganze Figur mit Gesicht, blickt nach vorn (-Y). Höhe etwa 1.75, Kopfmitte bei 1.42."""
    m = Modell(); H = farbe(haut); S = farbe(hemd)
    k = kette((0, 0, 0.1, 0.24), (0, 0, 0.55, 0.25), (0, 0, 0.88, 0.25), (0, 0, 1.03, 0.19)) + spiegel(kette((0.2, 0, 1.0, 0.115), (0.35, -0.06, 0.78, 0.09), (0.33, -0.27, 0.67, 0.075)))
    guss(m, k, lambda p, n: heller(S, 1 + 0.1 * noise.noise(p * 9)), 0.035, 4, 1500)
    if schuerze:
        for i in range(5):
            for z0, z1, b in ((0.05, 0.66, 0.30), (0.66, 0.92, 0.18)):
                x0, x1 = -b + i * b * 0.4, -b + (i + 1) * b * 0.4; y = lambda x: -math.sqrt(max(0, 0.31 ** 2 - x * x)) + 0.03
                m.flaeche([(x0, y(x0), z0), (x1, y(x1), z0), (x1, y(x1), z1), (x0, y(x0), z1)], 'glatt', heller(schuerze, 1 - 0.06 * (i % 2)))
    if kragen:
        for sg in (-1, 1): m.box((sg * 0.07, -0.17, 1.12), (0.14, 0.03, 0.08), 'glatt', kragen, (0.5, 0, sg * -0.4), 0.01)
    kopf = kette((0, 0.01, 1.08, 0.085), (0, 0.0, 1.2, 0.085)) + [(0, 0.0, 1.45, 0.175, 0.18, 0.19), (0, -0.045, 1.34, 0.12, 0.12, 0.115), (0, -0.09, 1.27, 0.06, 0.06, 0.05)] + spiegel([(0.09, -0.1, 1.36, 0.055), (0.175, 0.01, 1.41, 0.025, 0.035, 0.05)]) + kette((0, -0.17, 1.44, 0.022), (0, -0.2, 1.385, 0.036))
    def ton(p, n): w = max(0, 1 - ((abs(p.x) - 0.1) ** 2 + (p.z - 1.36) ** 2) / 0.004) if p.y < -0.06 else 0; return misch(heller(H, 1 + 0.05 * noise.noise(p * 12)), '#d9705a', 0.32 * w)
    guss(m, kopf, ton, 0.02, 4, 1500)
    for sg in (-1, 1):
        m.ball((sg * 0.063, -0.153, 1.455), (0.031, 0.022, 0.024), 'glatt', '#ffffff', 2); m.ball((sg * 0.062, -0.171, 1.455), (0.015, 0.008, 0.016), 'glatt', '#3c2a1c', 1); m.rohr([(sg * 0.028, -0.18, 1.5), (sg * 0.065, -0.178, 1.512), (sg * 0.105, -0.152, 1.497)], [0.007, 0.012, 0.005], 'rinde', haar, 5)
        m.ball((sg * 0.33, -0.33, 0.655), (0.05, 0.06, 0.04), 'glatt', haut, 2)
        for i in range(3): m.ball((sg * 0.33 + (i - 1) * 0.027, -0.385, 0.65), (0.015, 0.035, 0.017), 'glatt', haut, 1)
    m.rohr([(-0.05, -0.147, 1.3), (0, -0.162, 1.288), (0.05, -0.147, 1.3)], [0.006, 0.011, 0.006], 'glatt', '#a5433c', 5)
    F = misch(haar, '#ffffff', 0.12)
    guss(m, [(0, 0.05, 1.49, 0.18, 0.165, 0.15)] + spiegel([(0.12, 0.06, 1.42, 0.075, 0.1, 0.11)] + ([] if hut else [(0.07, -0.08, 1.585, 0.1, 0.07, 0.04)])) + (kette((0, 0.16, 1.4, 0.1), (0, 0.2, 1.1, 0.07), (0, 0.19, 0.9, 0.04)) if zopf else []), lambda p, n: heller(misch(haar, F, 0.5 + 0.5 * sin(p.x * 90 + p.z * 20)), 1), 0.024, 2, 700, 'rinde')
    if bart:
        for _ in range(130):
            a = uni(-1.5, 1.5); z = uni(1.24, 1.37); p = Vector((sin(a) * 0.135, -0.03 - cos(a) * 0.115, z)); m.blatt(p, Vector((sin(a) * 0.3, -0.25, -1)), Vector((sin(a), -cos(a), 0.1)), uni(0.07, 0.12), 0.028, heller(bart, uni(0.85, 1.15)), 'blatt', bent=Vector((sin(a), -cos(a), 0.3)).normalized())
        for sg in (-1, 1): m.rohr([(0, -0.195, 1.335), (sg * 0.05, -0.18, 1.325), (sg * 0.105, -0.13, 1.31)], [0.018, 0.022, 0.006], 'rinde', bart, 6)
    return m
