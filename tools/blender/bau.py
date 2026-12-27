"""Baukasten für die Modelle: Grundformen mit bmesh, Material je Fläche, eingerechnete Umgebungsverdeckung, Export.

Gebaut wird wie in Blender üblich mit Z nach oben. Beim Export wird daraus Y nach oben, vorne (-Y) zeigt dann zur Kamera.
"""
import json
import math
import random
import struct

import bmesh
import numpy as np
from mathutils import Euler, Matrix, Vector, noise
from mathutils.bvhtree import BVHTree

LAGEN = ['glatt', 'rasen', 'sand', 'fels', 'schnee', 'weg', 'mauer', 'holz', 'ziegel', 'rinde', 'geflecht', 'blatt', 'acker', 'dielen', 'wasser', 'leuchtet', 'metall']
# Kantenlänge einer Texturkachel in Spieleinheiten
KACHEL = dict(glatt=1.5, rasen=1.6, sand=2.4, fels=1.7, schnee=2.5, weg=1.6, mauer=1.5, holz=0.7, ziegel=0.95, rinde=0.7, geflecht=0.55, blatt=1, acker=3, dielen=1.6, wasser=4, leuchtet=1, metall=1)
rnd = random.Random(1)


def seed(n): rnd.seed(n)
def farbe(h):
    if isinstance(h, str) and len(h) == 4: h = '#' + ''.join(c * 2 for c in h[1:])
    return [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)] if isinstance(h, str) else list(h)
def heller(c, f): return [min(1, max(0, v * f)) for v in (farbe(c) if isinstance(c, str) else c)]
def uni(a, b): return rnd.uniform(a, b)


class Modell:
    """Sammelt Dreiecke aller Teile."""
    def __init__(self): self.p, self.n, self.uv, self.c, self.l = [], [], [], [], []

    def tri(self, p, n, uv, c, lage):
        self.p.append([tuple(v) for v in p]); self.n.append([tuple(v) for v in n]); self.uv.append(uv); self.c.append(c); self.l.append(LAGEN.index(lage))

    def netz(self, bm, m, t, glatt=30, uv=None, faser=None, wander=0.0, mat=None, facecol=None, facemat=None):
        """Übernimmt ein bmesh. uv(vert, normal) → (u, v) oder None für Würfelprojektion. faser: Achse, in der die Maserung läuft."""
        col = farbe(t) if isinstance(t, str) else t
        if wander: col = heller(col, 1 + uni(-wander, wander))
        off = (rnd.random() * 4, rnd.random() * 4) if m in ('holz', 'glatt', 'fels', 'rinde', 'sand', 'schnee') else (0, 0)
        bmesh.ops.triangulate(bm, faces=bm.faces[:]); bm.normal_update()
        cosg = math.cos(math.radians(glatt)); fn = {f: f.normal.copy() for f in bm.faces}; fa = {f: f.calc_area() for f in bm.faces}
        R = mat.to_3x3().inverted_safe().transposed() if mat else None
        for f in bm.faces:
            if fa[f] < 1e-9: continue
            P, NN, UV, C = [], [], [], []; nf = fn[f]; ax = max(range(3), key=lambda i: abs(nf[i])); mm = facemat(f) if facemat else m; k = 1 / KACHEL[mm]
            for v in f.verts:
                s = Vector()
                for g in v.link_faces:
                    if fn[g].dot(nf) > cosg: s += fn[g] * fa[g]
                s = s.normalized() if s.length > 1e-9 else nf
                q = v.co
                if uv: a = uv(v, f)
                else:
                    i, j = [(1, 2), (0, 2), (0, 1)][ax]
                    if faser is not None and i == faser: i, j = j, i
                    a = (q[i] * k + off[0], q[j] * k + off[1])
                UV.append(a); P.append(mat @ q if mat else q.copy()); NN.append((R @ s).normalized() if R else s); C.append(facecol(v, f) if facecol else col)
            self.tri(P, NN, UV, C, mm)
        bm.free()

    # ---------- Grundformen ----------
    def box(self, c, s, m='holz', t='#ffffff', r=(0, 0, 0), b=0.02, teil=None, wander=0.0, faser='lang', glatt=30, taper=1.0):
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
        for v in bm.verts:
            k = taper if v.co.z > 0 else 1; v.co = Vector((v.co.x * s[0] * k, v.co.y * s[1] * k, v.co.z * s[2]))
        if teil:
            for _ in range(6):
                e = [x for x in bm.edges if x.calc_length() > teil]
                if not e: break
                bmesh.ops.subdivide_edges(bm, edges=e, cuts=1, use_grid_fill=True)
        elif b and min(s) > b * 2.5: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=b, segments=1, affect='EDGES')
        fx = max(range(3), key=lambda i: s[i]) if faser == 'lang' and m in ('holz', 'rinde') else faser if isinstance(faser, int) else None
        self.netz(bm, m, t, glatt, None, fx, wander, Matrix.Translation(c) @ Euler(r).to_matrix().to_4x4())

    def dreh(self, prof, c=(0, 0, 0), m='glatt', t='#ffffff', seg=20, r=(0, 0, 0), glatt=35, falten=0.0, nf=0, wander=0.0, rep=None, s=(1, 1, 1)):
        """Drehkörper aus (Radius, Höhe)-Paaren."""
        # Geschlossene Profile immer so umlaufen, dass die Außenseite außen liegt
        if prof[0][0] < 1e-6 and prof[-1][0] < 1e-6 and sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(prof, prof[1:])) < 0: prof = prof[::-1]
        bm = bmesh.new(); rings = []; rm = max(p[0] for p in prof); rep = rep or max(1, round(2 * math.pi * rm / KACHEL[m])); L = [0]
        for a, b in zip(prof, prof[1:]): L.append(L[-1] + math.dist(a, b))
        info = {}
        for (rad, z), l in zip(prof, L):
            ring = []
            for i in range(seg + 1):
                a = i / seg * 2 * math.pi; q = rad * (1 + falten * math.sin(a * nf) * min(1, max(0, 1 - z / max(1e-6, prof[-1][1]))))
                v = bm.verts.new((math.cos(a) * q, math.sin(a) * q, z)); info[v] = (i / seg * rep, l / KACHEL[m]); ring.append(v)
            rings.append(ring)
        for a, b in zip(rings, rings[1:]):
            for i in range(seg):
                q = [a[i], a[i + 1], b[i + 1], b[i]]; q = [v for k, v in enumerate(q) if all((v.co - w.co).length > 1e-6 for w in q[:k])]
                if len(q) > 2: bm.faces.new(q)
        # Naht: Normalen angleichen, indem gegenüberliegende Randpunkte gemeinsam geglättet werden
        uvs = {f: [info[v] for v in f.verts] for f in bm.faces}
        self._dreh(bm, info, m, t, glatt, wander, Matrix.Translation(c) @ Euler(r).to_matrix().to_4x4() @ Matrix.Diagonal((*s, 1)))

    def _dreh(self, bm, info, m, t, glatt, wander, mat):
        col = farbe(t) if isinstance(t, str) else t
        if wander: col = heller(col, 1 + uni(-wander, wander))
        bm.normal_update(); nb = {}; key = lambda v: tuple(round(x, 5) for x in v.co)
        for f in bm.faces:
            for v in f.verts: nb.setdefault(key(v), []).append((f.normal.copy(), f.calc_area()))
        cosg = math.cos(math.radians(glatt)); R = mat.to_3x3().inverted_safe().transposed()
        for f in bm.faces:
            vs = list(f.verts); N = []
            for v in vs:
                s = Vector()
                for n, a in nb[key(v)]:
                    if n.dot(f.normal) > cosg: s += n * a
                N.append((R @ (s if s.length > 1e-9 else f.normal)).normalized())
            for i in range(1, len(vs) - 1):
                I = (0, i, i + 1); self.tri([mat @ vs[k].co for k in I], [N[k] for k in I], [info[vs[k]] for k in I], [col] * 3, m)
        bm.free()

    def zyl(self, c, r1, h, m='glatt', t='#ffffff', r2=None, seg=16, r=(0, 0, 0), b=0.0, wander=0.0):
        """Zylinder mit Boden und Deckel, c ist die Mitte der Grundfläche."""
        r2 = r1 if r2 is None else r2
        p = [(0, 0), (r1, 0), (r2, h), (0, h)] if not b else [(0, 0), (r1 - b, 0), (r1, b), (r2, h - b), (r2 - b, h), (0, h)]
        self.dreh(p, c, m, t, seg, r, 35, wander=wander)

    def rohr(self, pts, rad, m='rinde', t='#ffffff', seg=7, kappe=True, wander=0.0):
        """Schlauch entlang von Punkten mit veränderlichem Radius."""
        pts = [Vector(p) for p in pts]; rad = rad if hasattr(rad, '__len__') else [rad] * len(pts); bm = bmesh.new(); info = {}; prev = None; L = 0
        up = Vector((0.13, 0.31, 0.94)); rep = max(1, round(2 * math.pi * max(rad) / KACHEL[m]))
        for i, p in enumerate(pts):
            d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized(); a = d.cross(up if abs(d.dot(up)) < 0.95 else Vector((1, 0, 0))).normalized(); b = d.cross(a)
            if i: L += (p - pts[i - 1]).length
            ring = []
            for k in range(seg + 1):
                w = k / seg * 2 * math.pi; v = bm.verts.new(p + (a * math.cos(w) + b * math.sin(w)) * rad[i]); info[v] = (k / seg * rep, L / KACHEL[m]); ring.append(v)
            if prev:
                for k in range(seg): bm.faces.new((prev[k], prev[k + 1], ring[k + 1], ring[k]))
            prev = ring
        if kappe and rad[-1] > 0.012:
            v = bm.verts.new(pts[-1] + d * rad[-1] * 0.4); info[v] = (0.5, L / KACHEL[m])
            for k in range(seg): bm.faces.new((prev[k], prev[k + 1], v))
        self._dreh(bm, info, m, t, 80, wander, Matrix())

    def ball(self, c, s, m='glatt', t='#ffffff', sub=2, beule=0.0, freq=1.6, r=(0, 0, 0), glatt=80, wander=0.0, facecol=None, facemat=None, flach=None):
        s = s if hasattr(s, '__len__') else (s, s, s); bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1); o = Vector((rnd.random() * 50, rnd.random() * 50, rnd.random() * 50))
        for v in bm.verts:
            q = v.co.copy()
            if beule: q *= 1 + beule * noise.fractal(q * freq + o, 0.9, 2.1, 4)
            if flach is not None and q.z < flach: q.z = flach + (q.z - flach) * 0.15
            v.co = Vector((q.x * s[0], q.y * s[1], q.z * s[2]))
        self.netz(bm, m, t, glatt, None, None, wander, Matrix.Translation(c) @ Euler(r).to_matrix().to_4x4(), facecol, facemat)

    def stein(self, c, s, m='fels', t='#ffffff', sub=2, r=None):
        """Kantiger Fels: Kugel, von zufälligen Ebenen beschnitten, dann aufgeraut."""
        bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1); o = Vector((rnd.random() * 50,) * 3)
        E = [(Vector((uni(-1, 1), uni(-1, 1), uni(-0.6, 1))).normalized(), uni(0.55, 0.85)) for _ in range(9)]
        for v in bm.verts:
            for n, d in E:
                k = v.co.dot(n)
                if k > d: v.co -= n * (k - d)
            v.co *= 1 + 0.12 * noise.fractal(v.co * 2.2 + o, 1, 2, 3); v.co = Vector((v.co.x * s[0], v.co.y * s[1], v.co.z * s[2]))
        self.netz(bm, m, t, 38, None, None, 0.08, Matrix.Translation(c) @ Euler(r or (0, 0, uni(0, 6))).to_matrix().to_4x4())

    def blatt(self, p, richt, norm, l, b, t, m='blatt', knick=0.16, bent=None):
        """Einzelnes Blatt aus zwei Dreiecken, längs leicht geknickt. bent: Normale für weiches Licht."""
        d = richt.normalized(); q = d.cross(norm).normalized() * b / 2; n = q.cross(d).normalized(); sp = p + d * l; mi = p + d * l * 0.42; up = n * b * knick; nn = bent or n; c = farbe(t) if isinstance(t, str) else t
        self.tri([p, mi + q + up, sp], [nn] * 3, [(0.5, 0.02), (0.95, 0.45), (0.5, 0.98)], [c] * 3, m)
        self.tri([p, sp, mi - q + up], [nn] * 3, [(0.5, 0.02), (0.5, 0.98), (0.05, 0.45)], [c] * 3, m)

    def flaeche(self, P, m='glatt', t='#ffffff', uv=None, nor=None):
        """Ebene Fläche aus 3 oder 4 Punkten."""
        P = [Vector(p) for p in P]; n = nor or (P[1] - P[0]).cross(P[2] - P[0]).normalized(); c = farbe(t) if isinstance(t, str) else t; uv = uv or [(0, 0), (1, 0), (1, 1), (0, 1)]
        for i in range(1, len(P) - 1): self.tri([P[0], P[i], P[i + 1]], [n] * 3, [uv[0], uv[i], uv[i + 1]], [c] * 3, m)

    def dazu(self, o, pos=(0, 0, 0), dreh=0.0, s=1.0):
        """Fügt ein anderes Modell versetzt ein."""
        M = Matrix.Translation(pos) @ Matrix.Rotation(dreh, 4, 'Z') @ Matrix.Scale(s, 4); R = Matrix.Rotation(dreh, 3, 'Z')
        for p, n, uv, c, l in zip(o.p, o.n, o.uv, o.c, o.l): self.tri([M @ Vector(v) for v in p], [R @ Vector(v) for v in n], uv, c, LAGEN[l])

    # ---------- Umgebungsverdeckung und Export ----------
    def fertig(self, ao=0.85, weite=1.2, boden=True, strahlen=40):
        P = np.array(self.p, float).reshape(-1, 3); n = len(P); V = [Vector(p) for p in P]; T = [(i, i + 1, i + 2) for i in range(0, n, 3)]
        if boden:
            k = len(V); V += [Vector((-60, -60, 0)), Vector((60, -60, 0)), Vector((60, 60, 0)), Vector((-60, 60, 0))]; T += [(k, k + 1, k + 2), (k, k + 2, k + 3)]
        N = np.array(self.n, float).reshape(-1, 3); UV = np.array(self.uv, float).reshape(-1, 2); C = np.array(self.c, float).reshape(-1, 3); L = np.repeat(self.l, 3); A = np.ones(n)
        if ao:
            tree = BVHTree.FromPolygons(V, T); r2 = random.Random(3); S = []
            for i in range(strahlen):
                a = i * 2.399963; q = (i + 0.5) / strahlen; S.append((math.cos(a) * math.sqrt(q), math.sin(a) * math.sqrt(q), math.sqrt(1 - q)))
            memo = {}
            for i in range(n):
                if L[i] == 15: continue
                nn = Vector(N[i]); key = (*np.round(P[i], 3), *np.round(N[i], 1))
                if key not in memo:
                    t = nn.cross(Vector((0, 0, 1)) if abs(nn.z) < 0.9 else Vector((1, 0, 0))).normalized(); b = nn.cross(t); o = Vector(P[i]) + nn * 0.012; h = 0
                    for x, y, z in S:
                        hit = tree.ray_cast(o, t * x + b * y + nn * z, weite)[3]
                        if hit is not None: h += 1 - 0.6 * hit / weite
                    memo[key] = 1 - ao * min(1, h / strahlen)
                A[i] = memo[key]
        G = np.stack([P[:, 0], P[:, 2], -P[:, 1]], 1); M = np.stack([N[:, 0], N[:, 2], -N[:, 1]], 1)
        lo, hi = G.min(0), G.max(0); sk = float(max(1e-6, (hi - lo).max()))
        q = np.concatenate([np.round((G - lo) / sk * 65535), L[:, None]], 1).astype('<u2'); nq = np.round(np.clip(M, -1, 1) * 127).astype('i1'); cq = np.round(np.clip(np.concatenate([C, A[:, None]], 1), 0, 1) * 255).astype('u1'); uq = np.round(np.clip(UV, -31.9, 31.9) * 1024).astype('<i2')
        rec = np.zeros(n, dtype=[('p', '<u2', 4), ('c', 'u1', 4), ('u', '<i2', 2), ('n', 'i1', 4)]); rec['p'], rec['c'], rec['u'] = q, cq, uq; rec['n'][:, :3] = nq
        u, inv = np.unique(rec, return_inverse=True); first = np.full(len(u), n); np.minimum.at(first, inv, np.arange(n)); order = np.argsort(first); back = np.empty_like(order); back[order] = np.arange(len(order))
        return dict(rec=u[order], idx=back[inv].astype('<u2' if len(u) < 65536 else '<u4'), lo=[round(float(v), 5) for v in lo], sk=round(sk, 6))


def schreibe(pfad, modelle):
    """Eine Datei je Welt: Länge des Kopfs, JSON-Kopf, dann die Eckpunkt- und Indexdaten."""
    head, body = {}, b''
    for name, m in modelle.items():
        e = dict(v=len(m['rec']), i=len(m['idx']), lo=m['lo'], sk=m['sk'], w=m['idx'].dtype.itemsize, at=len(body)); r = m['rec']
        for a in (r['p'], r['c'], r['u'], r['n'], m['idx']): body += a.tobytes()
        body += b'\0' * (-len(body) % 4); head[name] = e
    j = json.dumps(head, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
    with open(pfad, 'wb') as f: f.write(struct.pack('<I', len(j)) + j + body)
    print(pfad.split('/')[-1], f'{(len(body)) // 1024} KB', {k: v['i'] // 3 for k, v in head.items()})
