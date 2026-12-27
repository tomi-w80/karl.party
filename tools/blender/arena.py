"""Figuren und Gegenstände für die Minispiele auf der Spielfläche."""
from organisch import *  # noqa: F403
from modelle import krone, bretterwand


def karotte(gold=False):
    seed(301); m = Modell(); T = '#ffc62e' if gold else '#ee7a1f'; ringe = [(0, -0.62), (0.02, -0.58), (0.07, -0.42), (0.115, -0.22), (0.15, -0.04), (0.155, 0.04), (0.11, 0.1), (0, 0.11)]
    m.dreh([(r * (1 + (0.05 if i % 2 else -0.03)), z) for i, (r, z) in enumerate(ringe)], (0, 0, 0), 'metall' if gold else 'glatt', T, 14)
    for i in range(7): z = -0.45 + i * 0.075; r = 0.06 + 0.012 * i; a = uni(0, 6); m.rohr([(cos(a + k * 0.4) * (r + 0.012), sin(a + k * 0.4) * (r + 0.012), z) for k in range(4)], 0.006, 'glatt', heller(T, 0.75), 3, False)
    for i in range(9): a = i * 2.4; wedel(m, (cos(a) * 0.03, sin(a) * 0.03, 0.08), (cos(a), sin(a)), uni(0.3, 0.42), 0.09, ('#3f8a2c', '#9fd45a'), 1.5, 7, 0.9)
    return m.fertig(0.3, 0.3, False)


def huegel():
    seed(302); m = Modell(); m.ball((0, 0, 0), (0.36, 0.36, 0.13), 'weg', '#8a6242', 3, 0.16, 3); [m.stein((uni(-0.3, 0.3), uni(-0.3, 0.3), 0.05), (0.06, 0.05, 0.05), 'fels', '#a08a74', 1) for _ in range(4)]; return m.fertig(0.4, 0.3)


def hase(gold=False):
    seed(303); m = Modell(); k = [(0, 0.12, 0.26, 0.2, 0.27, 0.21), (0, -0.1, 0.27, 0.15, 0.17, 0.17), (0, -0.27, 0.45, 0.135, 0.15, 0.13), (0, -0.38, 0.42, 0.085, 0.08, 0.075)] + spiegel([(0.13, 0.2, 0.16, 0.1, 0.16, 0.13), (0.12, 0.1, 0.05, 0.055, 0.15, 0.045), (0.09, -0.26, 0.08, 0.045, 0.09, 0.05)] + kette((0.05, -0.23, 0.56, 0.05), (0.075, -0.17, 0.72, 0.06), (0.09, -0.12, 0.9, 0.035)) + kette((0.08, -0.18, 0.2, 0.06), (0.09, -0.22, 0.08, 0.045)))
    guss(m, k, fell('#e8b53a' if gold else '#a98663', '#fff0b8' if gold else '#efe4d2', freq=5), 0.026, 3, 1700, 'metall' if gold else 'glatt'); m.ball((0, 0.4, 0.3), 0.085, 'rinde', '#ffffff', 2, 0.2, 3)
    for sg in (-1, 1): m.ball((sg * 0.1, -0.36, 0.49), (0.022, 0.024, 0.03), 'glatt', '#1c120c', 1); m.ball((sg * 0.112, -0.378, 0.5), 0.007, 'glatt', '#ffffff', 1); m.flaeche([(sg * 0.05, -0.29, 0.6), (sg * 0.1, -0.24, 0.72), (sg * 0.095, -0.17, 0.88), (sg * 0.06, -0.24, 0.72)][::sg], 'glatt', '#e8a8a0')
    m.ball((0, -0.455, 0.44), (0.022, 0.015, 0.016), 'glatt', '#d8757a', 1); return m.fertig(0.6, 0.4)


def obst():
    A = Modell(); A.dreh(rund([(0, -0.22), (0.12, -0.24), (0.23, -0.1), (0.25, 0.06), (0.17, 0.19), (0.06, 0.19), (0, 0.14)]), (0, 0, 0.24), 'glatt', '#d22a26', 18); A.rohr([(0, 0, 0.4), (0.03, 0, 0.53)], 0.014, 'rinde', '#6b4a2c', 5); A.blatt(Vector((0.02, 0, 0.47)), Vector((1, 0.2, 0.5)), Vector((0, 0, 1)), 0.2, 0.11, '#5f9c34')
    B = Modell(); B.dreh(rund([(0, -0.27), (0.12, -0.26), (0.21, -0.14), (0.2, 0.0), (0.12, 0.15), (0.08, 0.27), (0, 0.31)]), (0, 0, 0.27), 'glatt', '#cfd23c', 16); B.rohr([(0, 0, 0.56), (0.04, 0, 0.7)], 0.014, 'rinde', '#6b4a2c', 5); B.blatt(Vector((0.02, 0, 0.63)), Vector((1, 0, 0.4)), Vector((0, 0, 1)), 0.18, 0.1, '#5f9c34')
    C = Modell(); [C.ball((x, y, 0.14), 0.14, 'glatt', '#a5142e', 3) for x, y in ((-0.14, 0), (0.15, -0.04))]; [C.rohr([(x, y, 0.26), (x * 0.6, 0, 0.45), (0.05, 0.02, 0.62)], 0.011, 'rinde', '#6f8a3a', 4) for x, y in ((-0.14, 0), (0.15, -0.04))]; C.blatt(Vector((0.05, 0, 0.6)), Vector((1, 0, 0.1)), Vector((0, 0, 1)), 0.24, 0.13, '#5f9c34')
    D = Modell(); D.ball((0, 0, 0.23), (0.21, 0.21, 0.24), 'glatt', '#5a3a9c', 3, 0.03); D.rohr([(0, 0, 0.45), (0.02, 0, 0.55)], 0.013, 'rinde', '#6b4a2c', 5); D.blatt(Vector((0.01, 0, 0.5)), Vector((-1, 0.2, 0.4)), Vector((0, 0, 1)), 0.18, 0.1, '#5f9c34')
    return {f'obst{i}': q.fertig(0.4, 0.3) for i, q in enumerate((A, B, C, D))}


def korb():
    m = Modell(); m.dreh([(0, 0.02), (0.42, 0.02), (0.56, 0.42), (0.5, 0.42), (0.39, 0.08), (0, 0.07)], (0, 0, 0), 'geflecht', '#c79a5c', 24); m.rohr([(cos(a / 24 * 2 * PI) * 0.54, sin(a / 24 * 2 * PI) * 0.54, 0.43) for a in range(25)], 0.045, 'geflecht', '#a87a42', 7, False); return m.fertig(0.6, 0.5)


def rasenmaeher():
    m = Modell(); R = '#ffffff'; m.box((0, -0.1, 0.24), (0.9, 1.1, 0.18), 'glatt', R, b=0.06); m.box((0, -0.62, 0.42), (0.62, 0.42, 0.28), 'glatt', R, b=0.08); m.box((0, -0.84, 0.43), (0.42, 0.03, 0.12), 'metall', '#3a3d46', b=0.01)
    body = m.fertig(0.6, 0.5); m = Modell()
    for sg in (-1, 1):
        m.zyl((sg * 0.44 + 0.07, 0.45, 0.25), 0.25, 0.15, 'glatt', '#26242c', seg=16, r=(0, -PI / 2, 0), b=0.03); m.zyl((sg * 0.42 + 0.06, -0.55, 0.17), 0.17, 0.13, 'glatt', '#26242c', seg=14, r=(0, -PI / 2, 0), b=0.03); m.zyl((sg * 0.52 + (0.012 if sg > 0 else 0), 0.45, 0.25), 0.11, 0.03, 'metall', '#f0c23a', seg=12, r=(0, -PI / 2, 0)); m.ball((sg * 0.2, -0.83, 0.5), 0.05, 'leuchtet', '#fff0c0', 1)
    m.box((0, 0.42, 0.42), (0.5, 0.36, 0.1), 'glatt', '#2b2a33', b=0.04); m.box((0, 0.6, 0.62), (0.48, 0.09, 0.4), 'glatt', '#2b2a33', (-0.15, 0, 0), 0.04); m.rohr([(0, -0.35, 0.5), (0, -0.14, 0.78)], 0.025, 'metall', '#8a8f99', 6)
    m.rohr([(0.15 * cos(i / 12 * 2 * PI), -0.12 + 0.12 * sin(i / 12 * 2 * PI), 0.79 + 0.08 * sin(i / 12 * 2 * PI)) for i in range(13)], 0.02, 'glatt', '#26242c', 5, False); m.box((0.52, 0.0, 0.17), (0.28, 0.5, 0.1), 'metall', '#8a8f99', b=0.02); return body, m.fertig(0.6, 0.5)


def ritter(gross=False):
    seed(306); m = Modell(); S = '#aab2c0' if not gross else '#4b4f5e'; W = '#b3262e' if not gross else '#5b2a86'
    m.dreh([(0, 0.5), (0.24, 0.5), (0.27, 0.62), (0.25, 0.85), (0.28, 1.08), (0.2, 1.2), (0, 1.22)], (0, 0, 0), 'metall', S, 18, s=(1, 0.8, 1)); m.dreh([(0.27, 0.62), (0.34, 0.36), (0.32, 0.36), (0.24, 0.6)], (0, 0, 0), 'glatt', W, 18, falten=0.05, nf=8, s=(1, 0.85, 1))
    for i in range(4): x0 = -0.14 + i * 0.07; m.flaeche([(x0, -0.235, 0.62), (x0 + 0.07, -0.235, 0.62), (x0 + 0.07, -0.245, 1.05), (x0, -0.245, 1.05)], 'glatt', W if i in (0, 3) else '#f2e6c8')
    for sg in (-1, 1):
        m.rohr([(sg * 0.13, 0, 0.5), (sg * 0.14, -0.03, 0.28), (sg * 0.14, 0, 0.08)], [0.1, 0.085, 0.07], 'metall', S, 10); m.ball((sg * 0.14, -0.08, 0.05), (0.085, 0.15, 0.06), 'metall', S, 2); m.ball((sg * 0.14, -0.05, 0.29), 0.085, 'metall', heller(S, 1.15), 2)
        m.ball((sg * 0.31, 0, 1.08), (0.13, 0.13, 0.11), 'metall', heller(S, 1.1), 2); m.rohr([(sg * 0.32, 0, 1.03), (sg * 0.4, -0.04, 0.84), (sg * 0.37, -0.24, 0.74)], [0.075, 0.07, 0.06], 'metall', S, 9); m.ball((sg * 0.37, -0.27, 0.73), 0.075, 'glatt', '#3a2a22', 1)
    m.dreh([(0, 0), (0.16, 0.0), (0.185, 0.08), (0.18, 0.24), (0.12, 0.35), (0, 0.38)], (0, 0, 1.2), 'metall', heller(S, 1.08), 18); m.box((0, -0.17, 1.38), (0.25, 0.06, 0.035), 'glatt', '#0d0c12', b=0); m.box((0, -0.185, 1.33), (0.025, 0.03, 0.2), 'metall', '#d8b04a', b=0.005)
    for i in range(6): m.box((-0.075 + (i % 3) * 0.075, -0.176, 1.29 - (i // 3) * 0.035), (0.018, 0.03, 0.014), 'glatt', '#0d0c12', b=0)
    for i in range(16): f = i / 15; m.blatt(Vector((0, 0.06 - 0.02 * f, 1.56 + 0.02 * f)), Vector((uni(-0.25, 0.25), 0.2 + f, 1.1 - f)), Vector((1, 0, 0)), uni(0.26, 0.36), 0.09, heller(W, uni(0.9, 1.2)))
    m.rohr([(0.37, -0.27, 0.6), (0.37, -0.29, 0.86)], 0.025, 'holz', '#5b3a22', 6); m.box((0.37, -0.292, 0.88), (0.2, 0.035, 0.035), 'metall', '#d8b04a', b=0.006); P = [(0.335, 0.9), (0.405, 0.9), (0.4, 1.4), (0.37, 1.5), (0.34, 1.4)]
    for f in (1, -1): m.flaeche([(x, -0.3 - 0.008 * f, z) for x, z in P][::f], 'metall', '#e4e8f0', [(0, 0)] * 5)
    s = [(0, 0.24), (0.19, 0.22), (0.2, 0.0), (0.12, -0.2), (0, -0.3), (-0.12, -0.2), (-0.2, 0.0), (-0.19, 0.22)]; m.flaeche([(-0.4 + x, -0.36, 0.78 + z) for x, z in s][::-1], 'glatt', W, [(0, 0)] * 8); m.flaeche([(-0.4 + x, -0.33, 0.78 + z) for x, z in s], 'holz', '#6b4a2c', [(0, 0)] * 8); m.rohr([(-0.4 + x, -0.35, 0.78 + z) for x, z in s + [s[0]]], 0.018, 'metall', '#d8b04a', 5, False); m.ball((-0.4, -0.365, 0.8), 0.05, 'metall', '#d8b04a', 1)
    return m.fertig(0.6, 0.5)


def alien():
    seed(307); m = Modell(); k = [(0, 0, 0.36, 0.22, 0.19, 0.28), (0, -0.01, 0.82, 0.31, 0.25, 0.24), (0, 0, 0.6, 0.13)] + spiegel(kette((0.1, 0, 0.18, 0.08), (0.13, -0.02, 0.05, 0.07), (0.14, -0.1, 0.04, 0.06)) + kette((0.18, 0, 0.5, 0.055), (0.33, -0.05, 0.42, 0.04), (0.4, -0.12, 0.54, 0.05)) + kette((0.12, 0, 1.0, 0.03), (0.18, 0, 1.18, 0.022), (0.2, -0.02, 1.27, 0.05)))
    guss(m, k, lambda p, n: misch('#ffffff', '#d8d8d8', 0.5 + 0.5 * noise.noise(p * 8)), 0.03, 4, 1900)
    a = m.fertig(0.5, 0.4); m = Modell()
    for x, z, r in ((-0.13, 0.86, 0.085), (0.13, 0.86, 0.085), (0, 0.98, 0.07)): m.ball((x, -0.2, z), (r, r * 0.7, r), 'glatt', '#ffffff', 2); m.ball((x, -0.2 - r * 0.55, z), (r * 0.5, r * 0.3, r * 0.55), 'glatt', '#17121f', 1); m.ball((x + 0.015, -0.2 - r * 0.8, z + r * 0.25), r * 0.14, 'glatt', '#ffffff', 1)
    m.rohr([(-0.1, -0.23, 0.71), (0, -0.255, 0.68), (0.1, -0.23, 0.71)], [0.008, 0.02, 0.008], 'glatt', '#3a1a2a', 6); return a, m.fertig(0, 0.4, False)


def wache():
    seed(308); m = mensch('#dba381', '#7a2430', None, '#2e2320', None, kragen=None); m.dreh([(0.0, 0.22), (0.12, 0.2), (0.2, 0.1), (0.21, 0.0), (0.29, -0.03), (0.28, -0.05), (0.18, -0.01)], (0, 0.01, 1.61), 'metall', '#b9c0cc', 24)
    m.dreh([(0.262, 0.0), (0.275, 0.2), (0.265, 0.42), (0.2, 0.52), (0.19, 0.5), (0.25, 0.0)], (0, 0, 0.56), 'metall', '#b9c0cc', 18); m.dreh([(0.27, 0), (0.28, 0.0), (0.28, 0.07), (0.27, 0.07)], (0, 0, 0.48), 'glatt', '#3a2417', 18)
    m.rohr([(0.33, -0.33, 0.0), (0.33, -0.33, 1.95)], 0.022, 'holz', '#8a6238', 6); m.dreh([(0, 0), (0.05, 0.05), (0, 0.32)], (0.33, -0.33, 1.95), 'metall', '#e4e8f0', 4, s=(1, 0.3, 1)); P = [(0.33, 1.72), (0.52, 1.66), (0.57, 1.8), (0.52, 1.94), (0.33, 1.88)]
    for f in (1, -1): m.flaeche([(x, -0.33 - 0.01 * f, z) for x, z in P][::f], 'metall', '#cfd5df', [(0, 0)] * 5)
    return m.fertig(0.6, 0.5)


def truhe():
    m = Modell(); H = '#8a5a30'
    for i in range(3): m.box((0, 0, 0.16 + i * 0.2), (1.5, 0.95, 0.19), 'holz', H, b=0.015, wander=0.08)
    for x in (-0.68, -0.23, 0.23, 0.68): m.box((x, 0, 0.36), (0.09, 0.99, 0.64), 'metall', '#d8a83c', b=0.01)
    m.box((0, 0, 0.64), (1.3, 0.78, 0.05), 'leuchtet', '#ffc94a', b=0)
    for i in range(26): m.dreh([(0, 0), (0.09, 0), (0.09, 0.025), (0, 0.025)], (uni(-0.56, 0.56), uni(-0.3, 0.3), 0.66 + uni(0, 0.1)), 'metall', '#ffcc3c', 9, (uni(-0.7, 0.7), uni(-0.7, 0.7), 0))
    a = m.fertig(0.6, 0.6); m = Modell(); n = 8  # Deckel, Drehpunkt hinten unten
    for i in range(n): w = PI * (i + 0.5) / n; m.box((0, -0.475 + cos(w) * 0.44, sin(w) * 0.33), (1.5, 0.21, 0.05), 'holz', H, (w - PI / 2, 0, 0), 0.01, wander=0.08)
    for sg in (-1, 1): m.flaeche([(sg * 0.73, -0.475 + cos(PI * i / 10) * 0.44, sin(PI * i / 10) * 0.33) for i in range(11)][::sg], 'holz', H, [(0, 0)] * 11); m.flaeche([(sg * 0.72, -0.475 + cos(PI * i / 10) * 0.44, sin(PI * i / 10) * 0.33) for i in range(11)][::-sg], 'holz', H, [(0, 0)] * 11)
    for x in (-0.68, -0.23, 0.23, 0.68): m.rohr([(x, -0.475 + cos(PI * i / 10) * 0.475, sin(PI * i / 10) * 0.36) for i in range(11)], 0.045, 'metall', '#d8a83c', 4)
    m.box((0, -0.96, -0.02), (0.28, 0.06, 0.3), 'metall', '#f0c04a', b=0.015); m.ball((0, -0.99, -0.02), (0.035, 0.02, 0.05), 'glatt', '#241a12', 1); return a, m.fertig(0.4, 0.4, False)


def kiste():
    m = Modell(); m.box((0, 0, 0.31), (0.56, 0.56, 0.56), 'holz', '#b98a50', b=0.01)
    for sg in (-1, 1):
        for z in (0.08, 0.54): m.box((0, sg * 0.29, z), (0.64, 0.05, 0.1), 'holz', '#d8a866', b=0.01); m.box((sg * 0.29, 0, z), (0.05, 0.64, 0.1), 'holz', '#d8a866', b=0.01)
        for s2 in (-1, 1): m.box((sg * 0.285, s2 * 0.285, 0.31), (0.09, 0.09, 0.56), 'holz', '#c8965a', b=0.01)
    return m.fertig(0.6, 0.4)


def hecke():
    seed(311); m = Modell()
    for x, y, z, r in [(0, 0, 0.5, 0.6), (0.3, 0.2, 0.4, 0.5), (-0.3, 0.15, 0.4, 0.5), (0.1, -0.3, 0.38, 0.5), (-0.1, 0.35, 0.4, 0.45)]: krone(m, (x, y, z), (r, r, r * 0.95), 110, ('#33602a', '#86b04a'), 0.19, (0, 0, 0.2))
    return m.fertig(0.7, 0.6, strahlen=16)


def saeule():
    m = Modell(); G = '#e4dccb'; m.box((0, 0, 0.09), (1.2, 1.2, 0.18), 'fels', G, b=0.03); m.dreh([(0.52, 0.18), (0.54, 0.26), (0.47, 0.34), (0.42, 0.4), (0.39, 1.5), (0.44, 1.56), (0.53, 1.68)], (0, 0, 0), 'fels', G, 40, falten=0.0); m.box((0, 0, 1.75), (1.16, 1.16, 0.14), 'fels', G, b=0.03)
    for x, y in kreis(12, 0.41): m.rohr([(x, y, 0.4), (x * 0.95, y * 0.95, 1.5)], 0.05, 'fels', G, 5, False)
    return m.fertig(0.7, 0.6)


def meteor():
    seed(313); m = Modell(); m.stein((0, 0, 0), (0.5, 0.48, 0.46), 'fels', '#7d655c', 3); m.ball((0, 0, 0), 0.4, 'leuchtet', '#9a1800', 2); return m.fertig(0.3, 0.4, False)


def beutel():
    m = Modell(); m.dreh([(0, 0), (0.2, 0.0), (0.27, 0.12), (0.24, 0.28), (0.1, 0.4), (0.15, 0.5), (0.1, 0.48), (0, 0.44)], (0, 0, 0), 'geflecht', '#c09058', 18, falten=0.05, nf=7); m.dreh([(0.1, 0), (0.125, 0.0), (0.125, 0.04), (0.1, 0.04)], (0, 0, 0.38), 'metall', '#e8b23a', 12); m.dreh([(0, 0), (0.09, 0), (0.09, 0.025), (0, 0.025)], (0, -0.265, 0.17), 'metall', '#ffcc3c', 14, (PI / 2 + 0.1, 0, 0)); return m.fertig(0.5, 0.3)


def kristall():
    seed(315); m = Modell()
    for i, (x, y, h, r) in enumerate(((0, 0, 0.62, 0.14), (0.17, 0.04, 0.4, 0.1), (-0.16, -0.03, 0.46, 0.1), (0.03, -0.16, 0.34, 0.09))): m.dreh([(0, 0), (r, 0.02), (r * 1.05, h * 0.65), (0, h)], (x, y, 0), 'metall', ('#59d8ff', '#a08cff', '#6af0d0', '#ff8ad8')[i], 6, (y * -1.4, x * 1.4, 0), 10)
    return m.fertig(0.2, 0.3, False)


def tor():
    """Falltor für die Burg und den Parcours, Breite 1."""
    m = Modell()
    for i in range(5): m.rohr([(-0.42 + i * 0.21, 0, 0.02), (-0.42 + i * 0.21, 0, 1.12)], 0.035, 'metall', '#5b6070', 6); m.dreh([(0, 0), (0.05, 0.02), (0, 0.14)], (-0.42 + i * 0.21, 0, 1.1), 'metall', '#d8b04a', 6)
    for z in (0.25, 0.6, 0.95): m.box((0, 0, z), (1.0, 0.06, 0.08), 'metall', '#6d7386', b=0.01)
    return m.fertig(0.4, 0.4)


def arena():
    a, b = rasenmaeher(); c, d = truhe(); e, f = alien(); out = {'karotte': karotte(), 'goldkarotte': karotte(True), 'huegel': huegel(), 'hase': hase(), 'goldhase': hase(True), 'korb': korb(), 'maeher': a, 'maeher_teile': b, 'ritter': ritter(), 'ritter2': ritter(True), 'alien': e, 'alien_gesicht': f, 'wache': wache(), 'truhe': c, 'deckel': d, 'kiste': kiste(), 'hecke': hecke(), 'saeule': saeule(), 'meteor': meteor(), 'beutel': beutel(), 'kristall': kristall(), 'tor': tor()}
    from dino import nest; from modelle import steine
    out.update(obst()); out.update(ei=nest(True), nest=nest(eier=False), fels=steine(331, '#9b9488')); return out
