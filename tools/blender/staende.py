"""Verkaufsstände mit Händlern, für jede Welt einer. Der Stand steht vorn offen zu -Y, Breite etwa 1.8."""
from organisch import *  # noqa: F403
from modelle import BUNT, bretterwand, krone, kerzen, zinnen


def hut(m, art, t, z=1.6):
    if art == 'stroh': m.dreh([(0, 0.17), (0.12, 0.16), (0.17, 0.08), (0.18, 0.0), (0.36, -0.05), (0.37, -0.03), (0.17, 0.02)][::-1], (0, 0.01, z - 0.04), 'geflecht', t, 22); m.dreh([(0.18, 0), (0.192, 0), (0.185, 0.05), (0.175, 0.05)], (0, 0.01, z - 0.03), 'glatt', '#b3262e', 20)
    if art == 'suedwester': m.dreh([(0, 0.18), (0.13, 0.15), (0.19, 0.04), (0.2, -0.02), (0.31, -0.1), (0.3, -0.11), (0.18, -0.03)][::-1], (0, 0.03, z - 0.02), 'glatt', t, 20, (-0.12, 0, 0))
    if art == 'kapuze': guss(m, [(0, 0.05, z - 0.12, 0.215, 0.19, 0.23), (0, 0.14, z - 0.02, 0.12, 0.16, 0.14)] + spiegel(kette((0.2, -0.02, z - 0.18, 0.06), (0.16, 0.0, z - 0.42, 0.1))) + [(0, 0.05, z - 0.45, 0.25, 0.19, 0.1)], lambda p, n: heller(t, 1 + 0.12 * noise.noise(p * 9)), 0.03, 3, 900)
    if art == 'filz': m.dreh([(0, 0.2), (0.08, 0.21), (0.13, 0.17), (0.18, 0.0), (0.29, -0.02), (0.29, 0.0), (0.17, 0.025)][::-1], (0, 0.01, z - 0.03), 'glatt', t, 20); m.dreh([(0.175, 0), (0.19, 0), (0.183, 0.035), (0.17, 0.035)], (0, 0.01, z - 0.015), 'metall', '#d8b04a', 18); m.blatt(Vector((0.17, 0.05, z)), Vector((0.3, 0.3, 1)), Vector((1, 0, 0)), 0.3, 0.08, '#d8463f', 'glatt')
    if art == 'zylinder': m.dreh([(0, 0.34), (0.19, 0.34), (0.17, 0.0), (0.28, -0.01), (0.28, 0.02), (0.18, 0.02)][::-1], (0, 0.01, z - 0.03), 'glatt', t, 22, (-0.06, 0.08, 0)); m.dreh([(0.175, 0), (0.185, 0), (0.188, 0.07), (0.176, 0.07)], (0, 0.01, z), 'glatt', '#e9b63c', 22, (-0.06, 0.08, 0))
    if art == 'hexe': m.dreh([(0.17, 0.0), (0.38, -0.03), (0.38, -0.01), (0.18, 0.02)], (0, 0.01, z - 0.04), 'glatt', t, 22); m.rohr([(0, 0.01, z - 0.05), (0, 0.03, z + 0.14), (0.02, 0.07, z + 0.33), (0.09, 0.12, z + 0.45), (0.2, 0.13, z + 0.47)], [0.185, 0.14, 0.085, 0.045, 0.01], 'glatt', t, 16); m.dreh([(0.17, 0), (0.185, 0), (0.17, 0.06), (0.155, 0.06)], (0, 0.012, z - 0.02), 'glatt', '#7a4ab8', 18); m.box((0, -0.175, z + 0.01), (0.08, 0.02, 0.07), 'metall', '#e8b23a', b=0.01)
    if art == 'tropen': m.dreh([(0, 0.17), (0.1, 0.16), (0.18, 0.08), (0.2, 0.0), (0.31, -0.06), (0.31, -0.045), (0.19, 0.01)][::-1], (0, 0.01, z - 0.03), 'glatt', t, 22, s=(1, 1.12, 1)); m.dreh([(0.196, 0), (0.21, 0), (0.205, 0.035), (0.19, 0.035)], (0, 0.01, z - 0.03), 'glatt', '#6b4a2c', 20, s=(1, 1.12, 1)); m.ball((0, 0.01, z + 0.15), 0.025, 'metall', '#d8b04a', 1)


def weltraumwesen():
    seed(331); m = Modell(); k = kette((0, 0, 0.1, 0.24), (0, 0, 0.55, 0.23), (0, 0, 0.9, 0.2), (0, 0, 1.08, 0.09), (0, 0, 1.2, 0.08)) + [(0, 0.03, 1.5, 0.24, 0.23, 0.23), (0, -0.04, 1.33, 0.13, 0.13, 0.13)] + spiegel(kette((0.17, 0, 0.98, 0.08), (0.34, -0.06, 0.8, 0.055), (0.32, -0.3, 0.68, 0.05)))
    guss(m, k, lambda p, n: heller(misch('#54c48a', '#2f8a6a', min(1, max(0, 0.5 + noise.noise(p * 6)))), 1) if p.z > 1.05 or p.y < -0.26 else misch('#e8ecf6', '#c4ccdf', 0.5 + noise.noise(p * 5)), 0.03, 4, 2300)
    for sg in (-1, 1): m.ball((sg * 0.095, -0.165, 1.47), (0.075, 0.04, 0.095), 'glatt', '#0e0a18', 2, r=(0, sg * 0.35, 0)); m.ball((sg * 0.1 + 0.02, -0.2, 1.51), 0.016, 'glatt', '#ffffff', 1); m.rohr([(sg * 0.08, 0.02, 1.7), (sg * 0.13, 0.02, 1.86)], 0.012, 'glatt', '#2f8a6a', 5); m.ball((sg * 0.135, 0.02, 1.89), 0.035, 'leuchtet', '#ffe27a', 1)
    m.rohr([(-0.045, -0.155, 1.31), (0, -0.17, 1.298), (0.045, -0.155, 1.31)], 0.008, 'glatt', '#1c4a3a', 5); m.dreh([(0.24, 0), (0.26, 0), (0.26, 0.06), (0.24, 0.06)], (0, 0, 0.55), 'metall', '#5b6cff', 20); m.ball((0, -0.215, 0.85), 0.045, 'leuchtet', '#6be0ff', 1); return m


def markise(m, t, hell='#f4ecda', x=0.95):
    n = 8; w = 2 * x / n; P = [(0.55, 2.2), (0.0, 2.12), (-0.5, 1.96), (-0.82, 1.8)]
    for i in range(n):
        f = t if i % 2 else hell; a, b = -x + i * w, -x + (i + 1) * w
        for (ya, za), (yb, zb) in zip(P, P[1:]): q = [(a, ya, za), (a, yb, zb), (b, yb, zb), (b, ya, za)]; m.flaeche(q, 'glatt', f); m.flaeche(q[::-1], 'glatt', heller(f, 0.6))
        q = [(a, -0.82, 1.8), (a, -0.83, 1.7), ((a + b) / 2, -0.83, 1.62), (b, -0.83, 1.7), (b, -0.82, 1.8)]; m.flaeche(q, 'glatt', f, [(0, 0)] * 5); m.flaeche(q[::-1], 'glatt', heller(f, 0.6), [(0, 0)] * 5)


def gestell(m, holz, theke, platte='#e0bd8c'):
    for sg in (-1, 1):
        for y, h in ((-0.5, 1.92), (0.5, 2.17)): m.box((sg * 0.88, y, h / 2), (0.08, 0.08, h), 'holz', holz, b=0.012)
        m.box((sg * 0.88, 0, 1.85), (0.05, 1.0, 0.06), 'holz', holz, (-0.24, 0, 0), 0.01)
    bretterwand(m, -0.86, 0.86, 0.05, 0.72, -0.47, 0.17, farbe(theke)); m.box((0, -0.47, 0.76), (1.9, 0.42, 0.07), 'holz', platte, b=0.015)


def steige(m, x, y, z, f, n=7, r=0.06):
    m.box((x, y, z + 0.05), (0.42, 0.3, 0.1), 'holz', '#c79a60', b=0.01); [m.ball((x + uni(-0.15, 0.15), y + uni(-0.09, 0.09), z + 0.11 + uni(0, 0.03)), r, 'glatt', heller(f, uni(0.85, 1.12)), 1) for _ in range(n)]


def stand_garten():
    seed(321); m = Modell(); gestell(m, '#b08050', '#4f8a4a'); markise(m, '#3f8a3c')
    for i, f in enumerate(('#d22a26', '#ee8a1f', '#7fb03a', '#e8c43a')): steige(m, -0.68 + i * 0.45, -0.47, 0.79, f)
    for x in (-0.6, 0.6): m.dreh([(0, 0), (0.13, 0), (0.17, 0.22), (0.15, 0.22), (0, 0.18)], (x, -0.86, 0), 'glatt', '#b5623a', 14); krone(m, (x, -0.86, 0.36), (0.19, 0.19, 0.17), 60, ('#3f7a32', '#9ac24a'), 0.12); [m.ball((x + uni(-0.16, 0.16), -0.88 + uni(-0.14, 0.05), 0.42 + uni(-0.05, 0.12)), 0.04, 'glatt', '#e8488a', 1) for _ in range(6)]
    h = mensch('#e2ab85', '#d8c08a', '#3f7a3c', '#c9c2b8', '#d8d2c8'); hut(h, 'stroh', '#e6c67a'); return m, h


def stand_nordsee():
    seed(322); m = Modell(); gestell(m, '#dfe6ea', '#2f6aa8', '#f0f4f6'); markise(m, '#2f6aa8', '#ffffff'); m.box((0, -0.47, 0.81), (1.7, 0.34, 0.06), 'schnee', '#eef6fb', b=0.01)
    for i in range(6): x = -0.65 + i * 0.26; m.ball((x, -0.47, 0.88), (0.05, 0.14, 0.035), 'metall', ('#8fa6b8', '#c98a7a', '#a8b8c0')[i % 3], 2); m.flaeche([(x, -0.34, 0.88), (x - 0.05, -0.27, 0.89), (x + 0.05, -0.27, 0.89)], 'metall', '#8fa6b8')
    for x in (-0.7, 0.72): m.dreh([(0.17, -0.055), (0.25, -0.055), (0.27, 0), (0.25, 0.055), (0.17, 0.055), (0.15, 0), (0.17, -0.055)], (x, -0.55, 0.4), 'glatt', '#d8463f', 20, (PI / 2, 0, 0)); [m.box((x + cos(a) * 0.21, -0.55, 0.4 + sin(a) * 0.21), (0.11, 0.135, 0.07), 'glatt', '#ffffff', (0, PI / 2 - a, 0), 0.01) for a in (0.8, 2.36, 3.93, 5.5)]
    h = mensch('#dfa07c', '#e8b82a', None, '#d8d2c8', '#eae4da', kragen=None); hut(h, 'suedwester', '#efc22e'); return m, h


def stand_burg():
    seed(323); m = Modell(); gestell(m, '#6b4a30', '#7a5638', '#a87c50'); markise(m, '#8f1f2c', '#d9b45a')
    for x, r in ((-0.72, 0), (-0.45, 1)): m.dreh([(0, 0), (0.15, 0), (0.19, 0.22), (0.15, 0.44), (0, 0.44)], (x, -0.88 + r * 0.05, 0), 'holz', '#8a6038', 14); [m.dreh([(0.17, 0), (0.192, 0), (0.192, 0.03), (0.17, 0.03)], (x, -0.88 + r * 0.05, z), 'metall', '#5a5f6a', 14) for z in (0.1, 0.32)]
    for i in range(5): x = -0.7 + i * 0.2; c = ('#d8463f', '#3f9ad8', '#5fc06a', '#b06ae0', '#f0b83a')[i]; m.dreh([(0, 0), (0.06, 0), (0.075, 0.06), (0.03, 0.14), (0.03, 0.19), (0, 0.19)], (x, -0.5, 0.795), 'metall', c, 10); m.zyl((x, -0.5, 0.98), 0.022, 0.035, 'rinde', '#a87c50', seg=6)
    for i in range(3): m.rohr([(0.32, -0.6 + i * 0.12, 0.84 + 0.0), (0.72, -0.6 + i * 0.12, 0.84)], 0.055, 'glatt', ('#7a2a8a', '#2a5a9a', '#c23a3a')[i], 10)
    kerzen(m, ((0.8, -0.42, 0.14),)) if False else None
    P = [(0.62, -0.53), (0.88, -0.53), (0.88, -0.53)]; h = mensch('#d99c78', '#5a3a6b', None, '#5a3a22', '#6b4426', kragen=None); hut(h, 'kapuze', '#4b2f5e'); h.dreh([(0.262, 0), (0.28, 0.0), (0.28, 0.06), (0.262, 0.06)], (0, 0, 0.6), 'glatt', '#3a2417', 18); h.rohr([(-0.1, -0.215, 1.02), (0, -0.265, 0.9), (0.1, -0.215, 1.02)], 0.014, 'metall', '#e8b23a', 5); h.ball((0, -0.275, 0.87), 0.04, 'metall', '#e8b23a', 1); return m, h


def stand_alpen():
    seed(324); m = Modell(); gestell(m, '#8f5d38', '#a87146'); n = 7
    for i in range(n): f = i / n; m.box((0, 0.62 - (i + 0.5) * 0.21, 2.26 - f * 0.5), (2.1, 0.25, 0.04), 'holz', heller('#7a5238', uni(0.85, 1.1)), (0.3, 0, 0), 0.01); m.box((0, 0.62 - (i + 0.5) * 0.21, 2.31 - f * 0.5), (2.05, 0.23, 0.05), 'schnee', '#ffffff', (0.3, 0, 0), 0.015)
    for i, (x, r) in enumerate(((-0.65, 0.17), (-0.25, 0.14), (0.1, 0.12))): m.zyl((x, -0.47, 0.795), r, 0.12, 'glatt', ('#e8b84a', '#f0cf78', '#d8963a')[i], seg=20, b=0.02); (m.zyl((x + 0.02, -0.47, 0.915), r * 0.8, 0.1, 'glatt', '#efd488', seg=20, b=0.02) if i == 0 else None)
    for i in range(3): m.dreh([(0, 0), (0.06, 0), (0.06, 0.17), (0.05, 0.17), (0, 0.13)], (0.42 + i * 0.18, -0.5, 0.795), 'holz', '#c79a60', 10); m.ball((0.42 + i * 0.18, -0.5, 0.965), (0.055, 0.055, 0.03), 'schnee', '#ffffff', 1)
    for i in range(4): m.dreh([(0.05, 0), (0.045, 0.06), (0.02, 0.09), (0, 0.095)], (-0.6 + i * 0.4, -0.72, 1.5), 'metall', '#e4b43e', 10)
    h = mensch('#eab795', '#f4ecda', '#a8322c', '#c98a3a', None, True); hut(h, 'filz', '#3f5a3c'); return m, h


def stand_weltraum():
    seed(325); m = Modell(); W = '#e6eaf4'; m.dreh([(0, 0), (1.15, 0.0), (1.2, 0.05), (1.15, 0.1), (0, 0.1)], (0, 0, 0), 'metall', '#9aa4c0', 32, s=(1, 0.8, 1)); n = 14
    for i in range(n): a = PI * (0.04 + 0.92 * i / n); b = PI * (0.04 + 0.92 * (i + 1) / n); Q = lambda w, z, r: (cos(w) * r, 0.02 + sin(w) * r * 0.62, z); [(m.flaeche([Q(a, z0, r), Q(b, z0, r), Q(b, z1, r), Q(a, z1, r)][::f], 'metall', W if z0 < 0.9 or z0 > 1.5 else '#7fb8e8')) for z0, z1 in ((0.1, 0.9), (0.9, 1.5), (1.5, 1.75)) for r, f in ((1.0, 1), (0.96, -1))]
    m.dreh([(0, 0.45), (0.45, 0.38), (0.85, 0.18), (1.08, 0.0), (1.1, -0.06), (0.98, -0.05), (0, 0.3)], (0, -0.02, 1.78), 'metall', W, 32, s=(1, 0.8, 1)); m.rohr([(0, 0, 2.2), (0, 0, 2.5)], 0.02, 'metall', '#9aa4c0', 6); m.ball((0, 0, 2.53), 0.06, 'leuchtet', '#ff6ad0', 1)
    for x in (-0.94, 0.94): m.rohr([(x, -0.35, 0.1), (x, -0.35, 1.76)], 0.035, 'leuchtet', '#6be0ff', 8)
    n = 12
    for i in range(n):  # gebogene Theke
        a, b = [(-0.88 + 1.76 * k / n) for k in (i, i + 1)]; y = lambda x: -0.62 + 0.28 * x * x
        for z0, z1, mat, t in ((0.1, 0.34, 'metall', W), (0.34, 0.42, 'leuchtet', '#b06aff'), (0.42, 0.74, 'metall', W)): m.flaeche([(a, y(a), z0), (b, y(b), z0), (b, y(b), z1), (a, y(a), z1)], mat, t)
        m.flaeche([(a, y(a) - 0.07, 0.76), (b, y(b) - 0.07, 0.76), (b, y(b) + 0.33, 0.76), (a, y(a) + 0.33, 0.76)], 'metall', '#c4cce0'); m.flaeche([(a, y(a) - 0.07, 0.7), (b, y(b) - 0.07, 0.7), (b, y(b) - 0.07, 0.76), (a, y(a) - 0.07, 0.76)], 'metall', '#9aa4c0')
    for i, x in enumerate((-0.62, -0.22, 0.2, 0.6)): c = ('#ff6ad0', '#6be0ff', '#ffd24a', '#7df08a')[i]; m.zyl((x, -0.45, 0.76), 0.1, 0.03, 'metall', '#5b6280', seg=14); m.ball((x, -0.45, 0.92), 0.075, 'leuchtet', c, 2) if i % 2 else m.box((x, -0.45, 0.92), (0.13, 0.13, 0.13), 'leuchtet', c, (0.6, 0.6, 0), 0)
    return m, weltraumwesen()


def stand_jahrmarkt():
    seed(326); m = Modell(); gestell(m, '#f4ecda', '#c9333a'); markise(m, '#c9333a')
    for i in range(8): m.ball((-0.88 + i * 0.25, -0.84, 1.83), 0.04, 'leuchtet', '#ffe2a0', 1)
    for i in range(5): x = -0.72 + i * 0.24; m.rohr([(x, -0.5, 0.8), (x, -0.5, 0.98)], 0.01, 'holz', '#f4ecda', 4); m.dreh([(0, -0.02), (0.09, -0.02), (0.09, 0.02), (0, 0.02)], (x, -0.5, 1.05), 'glatt', BUNT[i % 6], 16, (PI / 2, 0, 0)); m.dreh([(0.03, -0.025), (0.055, -0.025), (0.055, 0.025), (0.03, 0.025)], (x, -0.5, 1.05), 'glatt', '#ffffff', 14, (PI / 2, 0, 0))
    m.dreh([(0, 0), (0.12, 0), (0.16, 0.2), (0.14, 0.2), (0, 0.15)], (0.62, -0.48, 0.79), 'glatt', '#2f62b5', 14); [m.ball((0.62 + uni(-0.1, 0.1), -0.48 + uni(-0.1, 0.1), 0.98 + uni(0, 0.06)), 0.035, 'glatt', '#fff3cf', 1, 0.3) for _ in range(16)]
    h = mensch('#c98a62', '#c9333a', None, '#2a1c16', None); [h.rohr([(0, -0.19, 1.335), (sg * 0.06, -0.185, 1.33), (sg * 0.12, -0.15, 1.36)], [0.014, 0.014, 0.004], 'rinde', '#2a1c16', 6) for sg in (-1, 1)]; hut(h, 'zylinder', '#26242c')
    for sg in (-1, 1): h.ball((sg * 0.05, -0.215, 1.09), (0.05, 0.025, 0.035), 'glatt', '#e9b63c', 1)
    return m, h


def stand_geister():
    seed(327); m = Modell(); gestell(m, '#4a3a44', '#5a4650', '#7d6670'); markise(m, '#3c2a5a', '#6b5a86')
    m.dreh([(0, 0.0), (0.2, 0.02), (0.31, 0.16), (0.3, 0.32), (0.25, 0.4), (0.3, 0.44), (0.24, 0.42), (0.24, 0.36), (0, 0.36)], (-0.55, -0.92, 0.12), 'metall', '#2f2c38', 20); m.zyl((-0.55, -0.92, 0.46), 0.24, 0.03, 'leuchtet', '#7df0a0', seg=18); [m.ball((-0.55 + uni(-0.16, 0.16), -0.92 + uni(-0.15, 0.15), 0.5), uni(0.03, 0.06), 'leuchtet', '#b8ffcc', 1) for _ in range(6)]; [m.rohr([(-0.55 + x * 0.28, -0.92 + y * 0.28, 0.05), (-0.55, -0.92, 0.1)], 0.045, 'rinde', '#6b4a34', 6) for x, y in kreis(5)]
    for i in range(4): x = -0.1 + i * 0.22; m.dreh([(0, 0), (0.07, 0), (0.08, 0.05), (0.03, 0.13), (0.03, 0.18), (0, 0.18)], (x, -0.5, 0.795), 'leuchtet', ('#b06aff', '#7df0a0', '#ff8a4a', '#6bc8ff')[i], 10)
    kerzen(m, ((-0.72, -0.5, 0.95), (-0.6, -0.42, 0.9))) if False else None; o = Modell(); kerzen(o, ((0, 0, 0.16), (0.12, 0.05, 0.1))); m.dazu(o, (-0.7, -0.48, 0.795))
    h = mensch('#b8c89a', '#3c2a5a', None, '#5a5866', None, True, None); hut(h, 'hexe', '#2f2440'); h.rohr([(0, -0.18, 1.41), (0, -0.25, 1.37), (0, -0.29, 1.33)], [0.03, 0.024, 0.01], 'glatt', '#a8b888', 7); return m, h


def stand_dino():
    seed(328); m = Modell()
    for sg in (-1, 1):
        for y, h in ((-0.5, 1.95), (0.5, 2.2)): m.rohr([(sg * 0.88, y, 0), (sg * 0.88 + uni(-0.03, 0.03), y, h)], 0.05, 'holz', '#c9a860', 8); [m.dreh([(0.05, 0), (0.06, 0.015), (0.05, 0.03)], (sg * 0.88, y, z), 'holz', '#a88740', 8) for z in (0.4, 0.8, 1.2, 1.6)]
    for i in range(12): m.rohr([(-0.84 + i * 0.153, -0.47, 0.03), (-0.84 + i * 0.153, -0.47, 0.72)], 0.07, 'holz', heller('#c9a860', uni(0.85, 1.1)), 7)
    m.box((0, -0.47, 0.76), (1.9, 0.42, 0.07), 'holz', '#a87c50', b=0.015); m.box((0, 0, 2.0), (1.95, 1.3, 0.04), 'geflecht', '#8a7038', (0.23, 0, 0), 0)
    for r in range(4):
        for i in range(15): x = -0.98 + i * 0.14 + uni(-0.03, 0.03); y = 0.55 - r * 0.32; m.blatt(Vector((x, y, 2.17 - r * 0.075)), Vector((uni(-0.15, 0.15), -1, -0.2)), Vector((0, 0, 1)), 0.52, 0.2, heller(misch('#5f8a34', '#a9b84a', uni(0, 1)), uni(0.85, 1.1)))
    for x, s in ((-0.65, 1), (-0.4, 0.8)): m.dreh([(0, 0), (0.08 * s, 0.01), (0.12 * s, 0.09 * s), (0.09 * s, 0.22 * s), (0, 0.29 * s)], (x, -0.48, 0.79), 'glatt', '#f0e3c4', 14)
    m.ball((0.08, -0.48, 0.89), (0.12, 0.16, 0.1), 'glatt', '#eee4cc', 2, 0.08); [m.ball((0.08 + sg * 0.055, -0.62, 0.91), 0.03, 'glatt', '#2c231c', 1) for sg in (-1, 1)]; steige(m, 0.6, -0.47, 0.79, '#e8a03a', 8, 0.065)
    h = mensch('#b97a52', '#c9b07a', None, '#2e1f18', None, True, '#b83a2a'); hut(h, 'tropen', '#e4d2a0'); return m, h


def paar(f):
    def bau(): m, h = f(); return {'stand': m.fertig(0.75, 0.7, strahlen=22), 'haendler': h.fertig(0.6, 0.5, False, 22)}
    return bau


STAENDE = {f'stand_{k}': paar(v) for k, v in dict(garten=stand_garten, nordsee=stand_nordsee, burg=stand_burg, alpen=stand_alpen, weltraum=stand_weltraum, jahrmarkt=stand_jahrmarkt, geister=stand_geister, dino=stand_dino).items()}
