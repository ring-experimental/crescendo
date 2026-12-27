"""주인공(hero.py)의 머리: 얼굴, 눈, 머리카락

얼굴은 기본 몸(MakeHuman)의 머리를 얼굴 설정화(hero_head)의 눈·코·입·턱 자리에 맞춰 매끄럽게 옮긴 것이다.
맞춤점은 두 눈의 가운데(정면 그림 378, 675 화소, 1m = 2345화소)를 0으로 한 mm 값이다.
"""
import re
from char import *
from garment import *
from hair import Scalp, lock
from turn import *
from rig import setw, by_length, mixw
SKIN = '#d9a27e'
MMT = .001
ART_U, ART_FX, ART_Y = 2345.0, 378.0, 675.0        # 얼굴 설정화의 눈금: 1m의 화소, 정면의 가운데, 눈높이

class Warp:
    """맞춤점 A를 B로 보내는 매끄러운 변형 (다중이차 함수)"""
    def __init__(s, P, Q, c=.009, lam=2e-5):
        P, Q = A(P, float), A(Q, float); n, d = P.shape; s.d = d; K = -np.sqrt(((P[:, None] - P[None]) ** 2).sum(-1) + c * c); E = np.c_[np.ones(n), P]; M = np.block([[K + lam * np.eye(n), E], [E.T, np.zeros((d + 1, d + 1))]]); s.P, s.c, s.w = P, c, np.linalg.solve(M, np.r_[Q - P, np.zeros((d + 1, d))]); s.err = np.linalg.norm(s(P) - Q, axis=1)
    def __call__(s, X):
        X = A(X, float); o = np.empty_like(X)
        for i in range(0, len(X), 4096): x = X[i:i + 4096]; o[i:i + 4096] = x + (-np.sqrt(((x[:, None] - s.P[None]) ** 2).sum(-1) + s.c ** 2)) @ s.w[:-s.d - 1] + np.c_[np.ones(len(x)), x] @ s.w[-s.d - 1:]
        return o

# 앞에서 본 짝: (기본 얼굴 x, y) → (그림 x, y), 앞으로 내밀기. 좌우 같은 값
FRONT = [(50.5, -2.5, 52.4, -1.9, 1.0), (44.5, 2.8, 45.3, 3.7, .5), (36, 4.6, 36, 5.6, .3), (26.5, 3.0, 26.5, 4.1, .5), (36, -8.6, 36, -7.7, .3), (45.3, -7.0, 46, -5.4, .6), (26.5, -7.7, 26.3, -6.6, .5), (15.6, -4.1, 15.4, -4.8, 1.5),
         (36, 17, 36, 17.5, 4), (16, 14, 16, 14.5, 5), (55, 13, 54, 13, 2.5), (30, 45, 30, 45, 5), (9, -24, 9.5, -25, 4), (16.8, -42.5, 18.6, -46.3, 2), (13.5, -48.2, 15.2, -53.0, 2),
         (24.8, -78, 28.2, -76.4, .5), (6, -66.8, 6.5, -70.3, 2), (15, -69.8, 16.2, -72.6, 1.5), (12, -72.8, 13, -74.6, 2), (12, -77.5, 13, -78.3, 2), (9, -87.2, 9, -86.8, 2.5), (17, -84, 18, -83.6, 1.5), (35, -50, 35, -51, 1.0), (30, -100, 28, -100, 1.0)]
# 옆모습의 가운데 줄: 기본 y → 그림 y, 앞으로 내밀기
MID = [(70, 70, 6), (50, 50, 5.5), (30, 30, 5), (15, 15, 5.5), (1, 3, 8), (-18, -19, 5.5), (-39.5, -42.5, 4), (-47.5, -51.5, 3.5), (-54, -57.5, 2.5), (-60, -64, 2), (-67, -71.6, 2.2), (-73, -75.8, 2.4), (-77.5, -78.4, 2.6), (-81, -81.5, 3), (-87.5, -87, 2.5), (-91, -91, 2), (-103, -103, 2.5), (-115, -113.5, 1.8)]
# 옆에서 본 짝: (z, y) → 옮길 거리 (바깥 x, y, z)
SIDE = [(-42, -14, -4.5, 0, 0), (-42, -40, -4.5, 0, 0), (-50, -62, -2.5, 0, 0), (-75, -72, -3, 1, 0), (-42, -95, -4, 1.5, 0), (-22, -109, -4, 2.0, 0), (-45, 30, -4, 0, 1), (-52, 62, -4, 0, 2), (-104, 1, -4, 4, 1), (-96, -4, -3.5, 4, 1), (-112, -4, -4, 4, 1), (-103, -46, -4, -1, 1), (-116, -20, -4, 2, 1), (-92, -18, -3.5, 2, 1), (-130, 60, -4, -2, 4), (-160, 20, -4, 0, 10), (-150, -40, -3, 0, 6)]

# 둘째 단계의 짝. PROFILE: 앞에서 본 (x, y) → 옮길 거리, UNDER: 아래에서 본 (x, z) → 올릴 거리, JAW: 옆에서 본 (z, y) → 바깥으로
PROFILE = [(0, 52, (0, 0, 1.0)), (0, 32, (0, 0, 2.0)), (0, 16, (0, 0, 3.6)), (0, 4, (0, 0, 3.2)), (0, -10, (0, 0, 2.8)), (0, -24, (0, 0, 2.8)), (0, -40, (0, 0, 3.4)), (0, -50, (0, 0, 2.0)), (0, -58, (0, 0, .8)), (0, -72, (0, 0, .6)), (0, -80, (0, 0, .5)), (0, -91, (0, 0, .4)), (0, -104, (0, 0, .8)), (0, -114, (0, .8, .4)),
           (15, 15, (0, 0, 3.0)), (30, 18, (0, 0, 2.8)), (45, 17, (0, 0, 2.2)), (56, 12, (0, 0, 1.0)), (28, 36, (0, 0, 1.2)), (36, 6, (0, 0, .4)), (26.5, 4.5, (0, 0, .4)), (46, 4, (0, 0, .3)), (52, -2, (0, 0, 0)), (36, -8, (0, 0, 0)), (26, -7, (0, 0, 0)), (46, -6, (0, 0, 0)), (15.5, -4.5, (0, 0, .6)), (9.5, -25, (0, 0, 1.6)), (18.5, -46, (0, 0, .8)), (15, -53, (0, 0, .6)), (30, -28, (0, 0, 0)), (45, -34, (0, 0, 0)), (28, -76, (0, 0, 0)), (16, -72.5, (0, 0, .2)), (16, -84, (0, 0, 0)), (22, -104, (0, 0, 0)), (40, -80, (0, 0, 0)), (62, 30, (0, 0, 0)), (40, 60, (0, 0, 0))]
UNDER = [(0, 2, .6), (0, -8, 1.8), (0, -18, 4.0), (0, -28, 6.6), (0, -36, 7.4), (14, -8, 1.0), (14, -20, 3.4), (14, -32, 5.8), (28, -16, .4), (28, -28, 2.6), (28, -38, 4.2), (42, -30, 0), (42, -40, 1.0)]
JAW = [(-30, -78, 0), (-45, -84, .8), (-60, -72, 1.2), (-74, -60, 1.0), (-60, -40, 0), (-88, -30, 0), (-60, -98, -3.5), (-74, -88, -3.0), (-46, -108, -2.5)]

def fit_face(b, sk):
    """얼굴을 그림에 맞춘다. 돌려주는 것: 변형, 눈의 자리 (y, 눈 앞면의 z)"""
    e = b.V[np.unique(b.F['helper-l-eye'][0])]; yE, zE = float((e[:, 1].min() + e[:, 1].max()) / 2), float(e[:, 2].max()); k = np.nonzero((sk.v[sk.f][:, :, 1] > 1.42).all(1) & (np.abs(sk.v[sk.f][:, :, 0]) < .125).all(1))[0]; S = Surface(take(sk, k)); m = MMT; P, Q = [], []
    def put(p, d): P.append(A(p, float)); Q.append(p + A(d, float) * m)
    for x, y, tx, ty, dz in FRONT:
        for s in (1, -1): p = S.front(A([s * x * m]), A([yE + y * m]))[0]; put(p, (s * (tx - x), ty - y, dz))
    for y, ty, dz in MID: p = S.front(A([0.0]), A([yE + y * m]))[0]; put(p, (0, ty - y, dz))
    for z, y, dx, dy, dz in SIDE:
        for s in (1, -1): p = S.cast(A([[s * .3, yE + y * m, zE + z * m]]), A([-s * 1.0, 0, 0]), .4)[0]; put(p, (s * dx, dy, dz))
    top = S.cast(A([[0, 2.0, zE - .085]]), A([0, -1.0, 0]), .5)[0]; put(top, (0, -8, 0)); q = S.cast(A([[0, 2.0, zE - .030]]), A([0, -1.0, 0]), .5)[0]; put(q, (0, -6, 4)); q = S.cast(A([[0, 2.0, zE - .150]]), A([0, -1.0, 0]), .5)[0]; put(q, (0, -7, 7))
    for y, dz in ((60, 15), (25, 17), (-10, 13), (-45, 6)): p = S.back(A([0.0]), A([yE + y * m]))[0]; put(p, (0, 0, dz))
    for y in (1.505, 1.47):
        for t in np.radians(np.arange(0, 360, 45)): d = A([math.sin(t), 0, math.cos(t)]); p = S.cast((A([0, y, .012]) + d * .3)[None], -d, .3)[0]; put(p, (0, 0, 0))
    W = Warp(P, Q); f1 = lambda X: lerp(X, W(X), smooth(1.455, 1.50, X[:, 1])[:, None]); print('  얼굴 맞춤: 점 %d, 남은 차이 가장 큰 %.2f mm' % (len(P), W.err.max() * 1000))
    # 둘째 단계: 옆모습에서 모자란 눈두덩·콧대를 내밀고, 턱 밑을 올려 턱선을 세운다. 눈꺼풀과 입술은 붙들어 둔다
    m1 = take(sk, k); m1.v = f1(m1.v); m1.n = None; S = Surface(m1); P, Q = [], []
    for x, y, d in PROFILE:
        for s in ((1, -1) if x else (1,)): put(S.front(A([s * x * m]), A([yE + y * m]))[0], d)
    for x, z, dy in UNDER:
        for s in ((1, -1) if x else (1,)):
            q = S.cast(A([[s * x * m, yE - .30, zE + z * m]]), A([0, 1.0, 0]), .29)[0]
            if S.hit[0]: put(q, (0, dy, 0))
    for z, y, dx in JAW:
        for s in (1, -1): put(S.cast(A([[s * .3, yE + y * m, zE + z * m]]), A([-s * 1.0, 0, 0]), .4)[0], (s * dx, 0, 0))
    for y in (1.52, 1.49, 1.46):
        for t in np.radians(np.arange(0, 360, 45)): d = A([math.sin(t), 0, math.cos(t)]); put(S.cast((A([0, y, .012]) + d * .3)[None], -d, .3)[0], (0, 0, 0))
    W2 = Warp(P, Q, c=.007); g_ = lambda X: X + (W2(X) - X) * (smooth(1.47, 1.51, X[:, 1]) * smooth(-.115, -.070, X[:, 2] - zE))[:, None]; f = lambda X: g_(f1(X)); return f, (yE, zE)

def shape(m, f):
    """조각과 그 표정을 같은 변형으로 옮긴다"""
    m.morph = {n: f(x) for n, x in m.morph.items()}; m.v = f(m.v); m.n = None; return m

EAR = (-104, -16, 26, 42)     # 귀의 자리와 크기: z, y, 반지름 둘 (mm)
def near_ear(v, P):
    """귀의 가운데에서 얼마나 먼지 (1이면 귀의 둘레)"""
    q = (A(P, float) - A([0, *v.eye])) / MMT; return np.hypot((q[..., 2] - EAR[0]) / EAR[2], (q[..., 1] - EAR[1]) / EAR[3])

def raise_floor(v, sk, f, hd):
    """턱 밑 살갗을 올린 만큼 입속 바닥도 올린다: 안쪽 면이 턱 밑으로 비치지 않게"""
    yE, zE = v.eye; c = A([0, yE, zE]); F_ = sk.v[sk.f]; m0 = take(sk, np.nonzero((F_[:, :, 1] > 1.435).all(1) & (np.abs(F_[:, :, 0]) < .125).all(1))[0]); S = Surface(m0); q = (m0.v - c) / MMT; k = np.nonzero((np.abs(q[:, 0]) < 42) & (q[:, 1] > -140) & (q[:, 1] < -55) & (q[:, 2] > -80) & (q[:, 2] < 22))[0]; P = m0.v[k]; lo = S.cast(np.c_[P[:, 0], P[:, 1] * 0 + yE - .30, P[:, 2]], A([0, 1.0, 0]), .4)[:, 1]; fr = S.front(P[:, 0], P[:, 1])[:, 2]
    inn = np.zeros(len(m0.v), bool); inn[k] = (P[:, 1] - lo > .0015) & (fr - P[:, 2] > .0015); out = take(Mesh(f(m0.v), m0.f), np.nonzero(~inn[m0.f].any(1))[0]); v.under = Surface(out); d, i = cKDTree(f(m0.v)).query(hd.v); lift(v, hd, inn[i])

def lift(v, m, only=None, gap=.004):
    """턱 밑 살갗보다 낮은 정점을 그 위로 올린다. 표정도 같이"""
    k = np.nonzero(np.ones(len(m.v), bool) if only is None else only)[0]; P = m.v[k]; h = v.under.cast(np.c_[P[:, 0], P[:, 1] * 0 + v.eye[0] - .30, P[:, 2]], A([0, 1.0, 0]), .4)[:, 1]; d = np.where(v.under.hit, np.maximum(h + gap - P[:, 1], 0), 0); d = np.where(d < .03, d, 0); m.v[k, 1] += d
    for q in m.morph.values(): q[k, 1] += d
    m.n = None; return m

def seal(v, m):
    """다문 입술 사이의 틈을 재어 위아래에서 맞닿게 당긴다"""
    yE, zE = v.eye; S = Surface(m); xs, ys = np.arange(0, 28.01, 1.0), np.arange(-83, -70, .1); X, Y = np.meshgrid(xs, ys, indexing='ij'); z = S.front(X.ravel() * MMT, yE + Y.ravel() * MMT)[:, 2].reshape(X.shape) / MMT; ref = ndi.maximum_filter1d(z, 45, axis=1); g = z < ref - 1.6; c, w = np.full(len(xs), np.nan), np.zeros(len(xs))
    for i in range(len(xs)):
        k = np.nonzero(g[i])[0]
        if len(k): q = k[np.argmax((ref - z)[i, k])]; a = b = q; a = next((j for j in range(q, -1, -1) if not g[i, j]), 0); b = next((j for j in range(q, len(ys)) if not g[i, j]), len(ys) - 1); c[i], w[i] = (ys[a] + ys[b]) / 2, ys[b] - ys[a]
    ok = ~np.isnan(c); print('  입술 틈(mm)', np.round(w[::4], 2), '높이', np.round(c[::4], 1))
    if ok.sum() < 5: return m
    c = np.interp(xs, xs[ok], c[ok]); w = np.where(ok, w, 0); q = (m.v - A([0, yE, zE])) / MMT; ax = np.abs(q[:, 0]); d = q[:, 1] - np.interp(ax, xs, c); h = np.interp(ax, xs, np.minimum(w, 2.4)) * .56; k = smooth(29, 26, ax) * (q[:, 2] > -30) * smooth(6.0, 1.0, np.abs(d)); dy = -np.sign(d) * np.minimum(h, np.abs(d) * .92) * k * MMT; m.v[:, 1] += dy
    for x in m.morph.values(): x[:, 1] += dy
    m.n = None; return m

def eyes(T):
    """눈알: 흰자, 회청색 홍채, 동공, 윗눈꺼풀의 그늘, 빛점"""
    P = T.P; out = np.zeros((len(P), 3), F4)
    for s in (1, -1):
        k = P[:, 0] * s > 0; q = P[k]; m = T.p.mesh.v; m = m[m[:, 0] * s > 0]; c = (m.min(0) + m.max(0)) / 2; r = (m.max(0) - m.min(0))[1] / 2; f = m[np.argmax(m[:, 2])]; dx, dy = (q[:, 0] - c[0]) / r, (q[:, 1] - c[1]) / r; d = np.hypot(dx, dy); an = np.arctan2(dy, dx); ri = .52
        w = mixc(np.broadcast_to(hexc('#d3ccc5'), (len(q), 3)), hexc('#9c837d'), smooth(.45, 1.0, d) * .6); g = n2(an * 9, d * 3 + 7, 3); iris = mixc(np.broadcast_to(hexc('#5f7484'), (len(q), 3)), hexc('#9fb3bd'), clamp(smooth(.1, -.7, dy / ri) * .75 + (g - .5) * .5)); iris = mixc(iris, hexc('#26323f'), smooth(.80, 1.0, d / ri)); iris = mixc(iris, hexc('#12141b'), smooth(.44, .36, d / ri))
        c_ = w * (1 - smooth(ri + .04, ri - .03, d))[:, None] + iris * smooth(ri + .04, ri - .03, d)[:, None]; c_ = mixc(c_, hexc('#1b1720'), smooth(.05, .62, dy) * .62); h = np.hypot(dx + .17, dy - .20); c_ = mixc(c_, hexc('#ffffff'), smooth(.13, .09, h) * .95); h = np.hypot(dx - .18, dy + .22); c_ = mixc(c_, hexc('#dfe9f0'), smooth(.09, .05, h) * .5); out[k] = c_
    return out
def head(v):
    """얼굴, 눈, 이와 혀"""
    b, sk, ch = v.b, v.sk, v.ch; f, (yE, zE) = fit_face(b, sk); v.eye, v.ff = (yE, zE), f; F_ = sk.v[sk.f]; hd = shape(take(sk, np.nonzero((F_[:, :, 1] > 1.435).all(1) & (np.abs(F_[:, :, 0]) < .125).all(1))[0]), f); v.skull = Surface(hd); q_ = hd.v[hd.f]; hd = take(hd, np.nonzero((q_[:, :, 1].min(1) > 1.478) & (np.hypot(q_[:, :, 0], q_[:, :, 2]).max(1) < np.where(q_[:, :, 1].min(1) < 1.508, .088, 1)))[0]); raise_floor(v, sk, f, hd); seal(v, hd); e = near_ear(v, hd.v); hd = take(hd, np.nonzero(hd.v[hd.f][:, :, 1].min(1) < np.where(e < 1.25, 9, hairline(v, hd.v) + .024)[hd.f].max(1))[0]); edge_dist(hd)
    ch.add('head', uv_size(hd), dict(c=SKIN, lo='#a5644c', hi='#f8d3b4', k=.035, cvk=.6), dens=2.2, group='face', fix=False)
    ey = shape(join([skin(b, 'helper-l-eye'), skin(b, 'helper-r-eye')]), f); ch.add('eyes', uv_size(ey), eyes, dens=2.4, group='face', fix=False, cover=0)
    mo = shape(join([skin(b, 'helper-upper-teeth'), skin(b, 'helper-lower-teeth')]), f); ch.add('teeth', uv_size(mo), dict(c='#d9cdbd', lo='#7a4a40'), dens=1.0, group='face', fix=False, cover=0, lod=.2); tg = shape(skin(b, 'helper-tongue'), f); lift(v, tg); ch.add('tongue', uv_size(tg), dict(c='#8e4540', lo='#4a1e1e'), dens=1.0, group='face', fix=False, cover=0, lod=.2)

HL = A([(0, 72), (12, 74), (25, 72), (38, 62), (50, 46), (60, 30), (70, 12), (80, 4), (86, 2), (92, -10), (97, -38), (104, -60), (113, -72), (121, -80), (132, -90), (150, -102), (180, -108)], float)   # 머리선: 정면에서 돌아간 각 → 높이(mm)
def hairline(v, P):
    """머리가 나기 시작하는 높이 (m)"""
    yE, zE = v.eye; P = A(P, float); return yE + np.interp(np.degrees(np.arctan2(np.abs(P[..., 0]), P[..., 2] - (zE - .100))), HL[:, 0], HL[:, 1]) * MMT

def rim(v, P):
    """겉면(haircap)이 끝나는 높이. 목덜미에서는 머리선보다 조금 위"""
    P = A(P, float); return hairline(v, P) + .015 * smooth(98, 120, np.degrees(np.arctan2(np.abs(P[..., 0]), P[..., 2] - (v.eye[1] - .100))))

# 이마 앞으로 부푼 앞머리의 옆모습 (영상의 옆·비스듬한 화면에서 잰 값): 눈에서 잰 높이 → 앞으로 나온 자리 (mm)
QUIFF = [(5, -40), (30, 12), (45, 19), (60, 25), (74, 30), (86, 33), (97, 32), (107, 27), (115, 18), (122, 7), (130, -8), (140, -34), (200, -300)]
def quiff(v, C, d, r0, x0=-4.0, w=62.0, drop=30.0):
    """그 겉면까지의 거리. 앞쪽이 아니면 0. 정면에서 본 윤곽은 원래의 겉면(r0)을 넘지 않는다"""
    yE, zE = v.eye; Q = ((C + d * r0[..., None] - A([0, yE, zE])) / MMT).reshape(-1, 3); hs = np.arange(20, 150, 6.0); lim = [np.array([(lambda q: (q * s).max() if len(q) else 0.0)(Q[np.abs(Q[:, 1] - h) < 9, 0]) for h in hs]) for s in (1, -1)]; r = np.linspace(.07, .17, 201); P = (C + d[..., None, :] * r[:, None] - A([0, yE, zE])) / MMT; a = A(QUIFF, float); e = np.maximum(P[..., 0] / np.maximum(np.interp(P[..., 1], hs, lim[0]), 1), -P[..., 0] / np.maximum(np.interp(P[..., 1], hs, lim[1]), 1)); k = (P[..., 2] < np.interp(P[..., 1], a[:, 0], a[:, 1]) - drop * (np.abs(P[..., 0] - x0) / w) ** 2.4 - 60 * np.maximum(e - .62, 0) ** 1.5) & (e < .97) & (d[..., 2:3] > .15); return np.where(k.any(-1), r[len(r) - 1 - np.argmax(k[..., ::-1], -1)], 0.0)
class Volume:
    """복원본에서 읽은 머리카락의 부피. 머리의 기준 자세에서, 가운데 C에서 본 방향마다의 거리"""
    def __init__(s, v, na=56, nb=25):
        yE, zE = v.eye; s.C = C = A([0, yE + .030, zE - .100]); D, q = v.W['Head']; P0 = v.R.P['Head']; T = v.T; to = lambda p: (p - P0) @ D.T + q; s.th = np.arange(na) * TAU / na; s.ph = np.radians(np.linspace(-68, 90, nb)); t, p = np.meshgrid(s.th, s.ph); d = np.stack([np.sin(t) * np.cos(p), np.sin(p), np.cos(t) * np.cos(p)], -1); Dd = d @ D.T; o = to(C); H = T.cast(o + Dd * .32, -Dd, .32); r = np.linalg.norm(H - o, axis=-1); L = T.label(H); w = L['hair'] * (1 - L['red']); sk = v.skull.cast(C + d * .35, -d, .35); rs = np.linalg.norm(sk - C, axis=-1)
        up = smooth(-.002, .010, (C + d * r[..., None])[..., 1] - hairline(v, C + d * r[..., None])); w = w * up + .004; bl = lambda x, k: ndi.gaussian_filter(x, k, mode=('nearest', 'wrap')); g = np.maximum(r - rs, .004); g = np.minimum(g, .046); g = bl(g * w, (1.0, 1.1)) / bl(w, (1.0, 1.1)); g = g + .0035 * smooth(math.radians(40), math.radians(70), p); g = bl(np.maximum(g, quiff(v, C, d, rs + g) - rs), (.35, .45)); s.d, s.rs, s.g, s.up = d, rs, g, up; s.r = rs + g; s.r[-1] = s.r[-1].mean(); s.mesh = s.surface(0.0); s.S = Surface(s.mesh)
    def surface(s, off, up=None):
        """off만큼 부풀린 겉면 (격자)"""
        r = s.rs + np.maximum(s.g + off, .0015); r[-1] = r[-1].mean(); m = orient(weld(grid(s.C + s.d * r[..., None], closed_u=True), 1e-6)); m.n = None; return m

# ───────────────────────── 머리카락 다발 ─────────────────────────
# 한 줄이 한 다발: 이름, 흔들림 뼈, 반너비, 두께(mm), 끝의 뾰족함, 지나는 자리들.
# 자리는 보는 쪽 글자와 그 그림에서 잰 값: F(x,y) 앞, L(z,y) 왼쪽, R(z,y) 오른쪽, B(x,y) 뒤, T(x,z) 위 — 부피의 겉에 얹고, 셋째 값은 띄움. P(x,y,z)는 그 자리 그대로.
LOCKS = """
k1    b 22 9 1  B-31,112,-7 B-22,88,-2 B-11,58,0 B-5,24,0 B-1,-10,0 B0,-45,0 B-1,-78,1 P-7,-117,-201
k2    b 22 9 1  B-26,116,-7 B4,100,-2 B18,72,0 B20,42,0 B13,10,0 B11,-25,0 B14,-60,0 B17,-86,1 P13,-113,-197
k6    b 22 9 1  B-36,114,-7 B-50,90,-2 B-53,60,0 B-44,27,0 B-29,-6,0 B-21,-40,0 B-22,-74,1 P-25,-114,-196
k3    b 23 9 1  B-20,122,-7 B28,108,-1 B46,78,0 B49,44,0 B38,7,0 B31,-30,0 B32,-66,1 P35,-112,-188
k7    b 23 9 1  B-41,118,-7 B-70,94,-1 B-77,60,0 B-69,24,0 B-52,-10,0 B-42,-46,0 B-43,-78,1 P-46,-110,-182
k4    b 23 10 1 B-10,128,-7 B45,115,-1 B71,86,0 B76,48,0 B64,10,0 B53,-30,0 B51,-68,1 P55,-108,-174
k5    b 22 10 1 B10,131,-7 B62,112,-1 B87,78,0 B92,42,0 B84,4,0 B73,-32,0 B70,-64,1 P89,-90,-158
k8    b 21 10 1 B-46,121,-7 B-85,88,-1 B-95,52,0 B-88,16,0 B-70,-16,0 B-61,-48,0 B-61,-78,1 P-67,-104,-166
d3    b 16 8 1  L-160,14,-3 L-167,-14,0 L-168,-44,0 L-160,-72,0 L-152,-90,2 P69,-111,-146
e3    b 16 8 1  R-160,14,-3 R-167,-14,0 R-168,-44,0 R-163,-72,0 R-157,-90,2 P-66,-109,-150
d2    b 14 8 1  L-142,14,-3 L-153,-8,0 L-155,-34,0 L-149,-60,0 L-138,-78,2 P83,-99,-128
e2    b 14 8 1  R-142,14,-3 R-153,-8,0 R-155,-34,0 R-150,-60,0 R-141,-78,2 P-81,-98,-132
d1    l 12 7 1  L-126,12,-3 L-141,-8,0 L-144,-32,0 L-137,-54,1 P88,-66,-121 P101,-71,-103
e1    r 12 7 1  R-124,12,-3 R-137,-10,0 R-139,-34,0 R-132,-52,1 P-88,-66,-121 P-99,-74,-103
c1    l 14 8 1  L-30,52,-7 L-48,34,-1 L-72,22,0 L-98,18,1 L-122,17,1 L-144,6,2 P107,-20,-156
c2    r 14 8 1  R-30,50,-7 R-48,35,-1 R-72,23,0 R-98,19,1 R-122,19,1 R-144,9,2 P-103,-26,-150
a8    - 22 10 1 T-34,-98,-7 T-12,-118,0 B24,112,0 B36,84,0 B38,54,-1 B32,20,-7
a7    - 24 10 1 T-34,-74,-7 T-4,-92,0 T28,-122,0 B52,102,0 B66,70,0 B66,40,-1 B56,8,-7
a6    - 24 10 1 T-35,-50,-7 T-4,-66,0 T34,-94,0 T62,-124,0 L-160,88,0 L-176,58,-1 L-186,28,-7
b6    - 22 10 1 T-36,-84,-7 T-56,-108,0 R-136,110,0 R-160,86,0 B-62,58,-1 B-54,20,-7
b5    - 23 10 1 T-37,-56,-7 T-56,-74,0 R-104,116,0 R-134,102,0 R-160,82,0 R-180,60,-1 B-50,34,-7
a9    - 23 10 1 T-35,-38,-7 T0,-54,-1 T34,-82,-1 L-106,112,-1 L-136,92,0 L-158,68,-1 L-176,40,-7
b4    - 23 10 1 T-38,-26,-7 T-58,-36,0 R-54,112,0 R-84,101,0 R-114,85,0 R-142,69,0 R-166,53,-1 R-188,34,-7
b3    r 21 10 1 F-39,100,-7 F-56,111,-1 R-26,104,0 R-56,90,0 R-86,72,0 R-113,55,0 R-138,43,0 R-162,32,-1 R-184,18,-7
a5    t 14 9 1 T-36,-28,-7 T-8,-42,0 T26,-68,0 T50,-98,0 P72,103,-138 P86,96,-156 P98,96,-173
a4    t 23 11 1 F-37,104,-7 F-36,122,-1 F-14,136,0 F18,137,0 F48,122,0 L-36,103,0 L-68,88,0 L-100,72,0 L-130,59,-1 L-156,46,-7
a3    l 18 11 1 F-35,92,-7 F-40,109,-1 F-24,126,0 F8,130,1 F38,118,1 F60,97,1 L-36,80,1 L-66,62,1 L-96,51,1 P103,44,-122 P116,43,-138 P127,49,-153
b2    r 18 10 1 F-37,88,-7 F-52,99,-1 F-72,97,0 R-35,80,1 R-65,61,1 R-95,46,1 R-122,39,1 R-146,33,-1 R-168,26,-7
b1    r 14 9 1  F-35,76,-7 F-48,85,-1 F-66,84,1 R-30,64,1 R-55,48,1 R-82,37,1 R-108,29,1 P-103,20,-132 P-114,16,-148 P-125,21,-161
a2    l 15 10 1 F-31,82,-7 F-38,102,-1 F-24,119,1 F4,124,1 F32,112,1 F52,90,1 L-24,69,1 L-46,51,1 L-78,37,1 L-106,28,1 P101,20,-136 P113,19,-154 P124,27,-169
fore  f 7 7 1  F-24,78,-8 F-31,91,-2 F-20,106,1 F2,111,1 F22,103,2 P37,86,25 P45,61,23 P51,33,11
fo2   f 9 7 1  F-31,88,-8 F-42,99,-1 F-55,93,1 P-66,75,8 P-72,54,1 P-73,31,-9
n1    b 9 6 1  B8,96,-5 B14,70,0 P18,43,-208 P21,18,-227
n3    - 8 6 1  B-34,104,-5 B-30,90,-1 P-27,82,-200 P-24,85,-217
u1    b 11 7 1  L-128,-28,-9 L-126,-52,-7 L-121,-76,-6 L-114,-96,-4
u2    b 14 7 1  L-140,-24,-10 L-143,-50,-9 L-140,-78,-7 L-132,-103,-5
u3    b 11 7 1  R-128,-28,-9 R-126,-52,-7 R-121,-76,-6 R-114,-96,-4
u4    b 14 7 1  R-140,-24,-10 R-143,-50,-9 R-140,-78,-7 R-132,-103,-5
m1    b 12 6 1  B-32,-14,-4 B-32,-44,0 P-33,-64,-194 P-37,-75,-211
m2    b 12 6 1  B32,-20,-4 B31,-52,0 P32,-73,-190 P38,-83,-206
"""

def place(v, V, tok):
    """자리 표기 하나 → 기준 자세의 점과 띄움 (P는 None)"""
    yE, zE = v.eye; k = tok[0]; q = [float(x) * MMT for x in tok[1:].split(',')]; C = V.C
    if k == 'P': return A([q[0], yE + q[1], zE + q[2]]), None
    a, b, up = q[0], q[1], q[2] if len(q) > 2 else 0.0; z_ = zE + a - C[2]; o, d = {'F': lambda s: ((a * s, yE + b * s, .7), (0, 0, -1.0)), 'B': lambda s: ((a * s, yE + b * s, -.7), (0, 0, 1.0)), 'L': lambda s: ((.7, yE + b * s, C[2] + z_ * s), (-1.0, 0, 0)), 'R': lambda s: ((-.7, yE + b * s, C[2] + z_ * s), (1.0, 0, 0)), 'T': lambda s: ((a * s, 2.4, C[2] + (zE + b - C[2]) * s), (0, -1.0, 0))}[k], None
    for s in np.arange(1.0, .4, -.02):
        q0, d = o(s); p = V.S.cast(A([q0], float), A(d, float), 1.2)[0]
        if np.all(V.S.hit): break
    return p + (A(o(1.0)[0]) - A(q0)), up

def ribbon(v, V, toks, w, th, tip, n, m=6, side=0.0, start=0.0, grow=0.0, taper=.076):
    """자리들을 잇는 납작한 다발. 부피 위의 구간은 겉면에 붙인다. side, start, grow: 곁가닥을 옆으로 비키고, 늦게 시작하고, 끝을 늘이는 정도"""
    q = [place(v, V, t) for t in toks]; C = V.C; P = A([p for p, _ in q]); k = A([0.0 if u is None else 1.0 for _, u in q]); up = A([0.0 if u is None else u for _, u in q]); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; X = spline(P, 97); l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(X, axis=0), axis=1))]; at_ = np.interp(np.linspace(0, 1, 97), np.linspace(0, 1, len(P)), s); t = np.linspace(0, 1, 49); f = lambda z: np.interp(t * l[-1], l, z); X = np.stack([f(X[:, i]) for i in range(3)], 1); at_ = f(at_); kt, ut = np.interp(at_, s, k), np.interp(at_, s, up); kt = smooth(.25, .9, kt)
    d = norm(X - C); R_ = np.linalg.norm(V.S.cast(C + d * .4, -d, .4) - C, axis=1); r = np.linalg.norm(X - C, axis=1); r = lerp(r, R_ + ut - th * .72, kt); r = ndi.gaussian_filter1d(r, 1.6, mode='nearest'); d = norm(ndi.gaussian_filter1d(d, 1.2, axis=0, mode='nearest')); X = C + d * r[:, None]; X = ndi.gaussian_filter1d(X, 1.0, axis=0, mode='nearest')
    if side:
        T_ = norm(np.gradient(X, axis=0)); S_ = norm(np.cross(d, T_)); X = X + S_ * (side * w * smooth(.0, 1.0, t))[:, None] * (1 + .9 * smooth(.7, 1, t))[:, None] + d * (.0022 * smooth(.95, .6, t))[:, None]; X[-1] += T_[-1] * grow; i = int(start * 48); X = X[i:]
    L_ = np.linalg.norm(np.diff(X, axis=0), axis=1).sum(); tp = min(taper if tip else .085, .66 * L_) / L_
    g = lock(X[np.linspace(0, len(X) - 1, 14).round().astype(int)], w, th, C, n=n, m=m, peak=1 - tp, root=.55, sharp=1.05, cone=1.45, ridge=.10, belly=-.25); g.w0 = w; return g

NAPE = r'[kdeum]\d'          # 목덜미로 내려오는 다발들
FREE = r'fore|fo2|a2|a3|a5|b1|c[12]|[de][123]|k\d|u\d|m\d|n\d'      # 끝자락이 겉면을 벗어나는 다발들
THIN = .72                    # 다발의 두께를 줄이는 정도
class Shell:
    """머리카락의 겉면: 부피 위에 다발의 도드라짐을 새긴 한 겹. 높이는 방향(θ, φ)의 격자로 갖는다"""
    def __init__(s, v, V, J, q=2):
        na, nb = 128 * q, 59 * q + 1; s.q = q; yE, zE = v.eye; s.C = C = V.C; s.na, s.nb = na, nb; s.th = np.arange(na) * TAU / na; s.p0, s.p1 = math.radians(-66), math.pi / 2; s.ph = np.linspace(s.p0, s.p1, nb); t, p = np.meshgrid(s.th, s.ph); s.d = d = np.stack([np.sin(t) * np.cos(p), np.sin(p), np.cos(t) * np.cos(p)], -1); gc = ((p - V.ph[0]) / (V.ph[1] - V.ph[0]), t / (TAU / len(V.th))); wrap = lambda x: np.concatenate([x[:, -4:], x, x[:, :4]], 1); up_ = lambda x: ndi.map_coordinates(wrap(x), [gc[0], gc[1] + 4], order=3, mode='nearest')
        rs = np.linalg.norm(v.skull.cast(C + d * .35, -d, .35) - C, axis=-1); full = rs; e = near_ear(v, C + d * rs[..., None]); bl = lambda x, k: ndi.gaussian_filter(x, np.multiply(k, q), mode=('nearest', 'wrap')); m = (e > 1.05).astype(float); f = np.zeros_like(rs); w = 0
        for k, c in ((1.5, 1), (3, .05), (6, .002), (12, 1e-4)): f = f + bl(rs * m, k) * c; w = w + bl(m, k) * c
        rs = np.where(m > 0, rs, np.minimum(f / w - .0015, rs)); rs = lerp(rs, bl(rs, .8), .6); s.bare = rs      # 귀를 뺀 두피
        s.vol = V_ = bl(up_(V.rs), .5) + up_(V.g); up = C[1] + d[..., 1] * rs - rim(v, C + d * rs[..., None]); P_ = C + d * rs[..., None]; an = np.degrees(np.arctan2(np.abs(P_[..., 0]), P_[..., 2] - (zE - .100))); W_ = np.interp(an, [0, 35, 60, 95, 125], [.012, .013, .017, .018, .016]); edge = clamp(up / W_); edge = edge * edge * (3 - 2 * edge) * smooth(.80, 1.40, e); base = rs + .0016 + np.maximum(V_ - .0032 - rs, .0015) * edge
        S = Surface(J); h = np.linalg.norm(S.cast(C + d * .4, -d, .4) - C, axis=-1) - V_; ok = S.hit & (h < .0055); rel = np.where(ok, np.clip(h, -.0032, .0030), -.0032); r = base + (rel + .0032) * smooth(.004, .026, up) * smooth(.95, 1.5, e); r = bl(r, (.45, .5)); r = np.where(e < 1.05, np.minimum(r, ndi.minimum_filter(full, 2 * q + 1, mode=('nearest', 'wrap')) - .0025), r); r[-1] = r[-1].mean(); s.r = r; s.V = V
        m = orient(weld(grid(C + d * r[..., None], closed_u=True), 1e-6)); m = clip(m, m.v[:, 1] - rim(v, m.v)); m.n = None; s.mesh = s.hem(v, m)
    def hem(s, v, m, deep=.0055):
        """아랫단: 가파른 벽을 격자로 자른 계단과 들쭉날쭉한 가장자리를 고르고, 단을 두피 속으로 말아 넣어 떠 있는 틈으로 속이 비치지 않게 한다"""
        C = s.C; u, c, _, _ = GM.edges(m.f); deg = np.maximum(np.bincount(u.ravel(), minlength=len(m.v)), 1)[:, None]; e = GM.rim(m); nx, pv = (np.full(len(m.v), -1) for _ in '12'); nx[e[:, 0]] = e[:, 1]; pv[e[:, 1]] = e[:, 0]; b = nx >= 0; k_ = np.nonzero(b & (pv >= 0))[0]; up = m.v[:, 1] - rim(v, m.v); near_ = near_ear(v, m.v)
        for i in range(18 * s.q ** 2):
            m.n = None; st = 1 - np.abs((m.normals() * norm(m.v - C)).sum(1)); k = smooth(.12, .42, st) * smooth(.085, .055, up) * smooth(1.10, 1.55, near_) * ~b; t = np.zeros_like(m.v); np.add.at(t, u[:, 0], m.v[u[:, 1]]); np.add.at(t, u[:, 1], m.v[u[:, 0]]); m.v = m.v + (t / deg - m.v) * (.55 * k)[:, None]
            if i < 8 * s.q ** 2: m.v[k_] = m.v[k_] * .4 + .3 * (m.v[nx[k_]] + m.v[pv[k_]])
        d = norm(m.v - C); r = np.linalg.norm(m.v - C, axis=1); lo = s.at(m.v, s.bare); r = np.where(near_ > 1.05, np.maximum(r, lo + .0013), r); m.v = C + d * r[:, None]; i = np.nonzero(b)[0]; to = np.full(len(m.v), -1); to[i] = len(m.v) + np.arange(len(i)); lip = C + d[i] * np.minimum(lo[i] - deep, r[i] - .002)[:, None]; m = Mesh(np.concatenate([m.v, lip]), np.concatenate([m.f, np.stack([e[:, 1], e[:, 0], to[e[:, 0]], to[e[:, 1]]], 1)])); return m
    def unfold(s, m):
        """그림 조각의 이음매를 정한다: 정수리, 앞 옆 둘, 뒤 둘. 골짜기마다 잘게 쪼개지지 않게 방향으로만 가른다 (늘어짐은 reflat이 편다)"""
        K = norm(A([(0, 1, .05), (.80, .05, .60), (-.80, .05, .60), (.62, -.10, -.78), (-.62, -.10, -.78)], float)); d = norm(m.v - s.C); f = m.f; g = (norm(d[f[:, :3]].mean(1)) @ K.T); e = [np.sort(f[:, [a, b]], 1) for a, b in ((0, 1), (1, 2), (2, 0))]; key = np.concatenate([x[:, 0] * len(d) + x[:, 1] for x in e]); o = np.argsort(key, kind='stable'); q = np.nonzero(key[o][1:] == key[o][:-1])[0]; a, b = o[q] % len(f), o[q + 1] % len(f)
        for i in range(12): t = g.copy(); np.add.at(t, a, g[b]); np.add.at(t, b, g[a]); g = t / (1 + np.bincount(np.r_[a, b], minlength=len(f)))[:, None]      # 경계를 곧게
        l = g.argmax(1); x = norm(np.cross([0, 0, 1.], K) + [1e-6, 0, 0]); y = np.cross(K, x); m.uv = np.stack([(d[f] * x[l][:, None]).sum(2) * .1 + l[:, None], (d[f] * y[l][:, None]).sum(2) * .1], -1); print('  머리 겉면의 그림 조각', int(AT.islands(m).max()) + 1); return m
    def at(s, P, x):
        """점 P의 방향에서 격자 값 x"""
        q = A(P, float) - s.C; t = np.arctan2(q[:, 0], q[:, 2]) % TAU; p = np.arctan2(q[:, 1], np.hypot(q[:, 0], q[:, 2])); return ndi.map_coordinates(np.concatenate([x[:, -2:], x, x[:, :2]], 1), [(p - s.p0) / (s.p1 - s.p0) * (s.nb - 1), t / TAU * s.na + 2], order=1, mode='nearest')

KEEP = dict(fore=.080, fo2=.074, a5=.080, a2=.092, a3=.090, b1=.090, c1=.066, c2=.066, n1=.056, n3=.050)     # 끝에서 남기는 길이 (m)
SLIM = dict(fo2=.80, a5=.80, a2=1.0, a3=.95, b1=1.05, c1=1.1, c2=1.1, n1=1.0, n3=1.0)     # 겉면을 벗어나는 끝자락을 다발보다 가늘게
def hang(X, h, h1=.032):
    """목덜미의 끝자락: 겉면이 오므라들기 시작하는 높이 h1부터는 겉면을 따르지 않고, 내려오던 방향 그대로 끝점까지 부드럽게 잇는다"""
    k = np.nonzero(h < h1)[0]
    if not len(k) or k[0] < 3 or len(k) < 6: return X
    i = k[0]; p, e = X[i], X[-1]; L = np.linalg.norm(e - p); t0 = norm(X[i] - X[i - 3]) * L * 1.1; t1 = norm(X[-1] - X[-5]) * L * .8; t = np.linspace(0, 1, len(k))[:, None]; Y = X.copy(); Y[i:] = p * (2 * t ** 3 - 3 * t ** 2 + 1) + t0 * (t ** 3 - 2 * t ** 2 + t) + e * (3 * t ** 2 - 2 * t ** 3) + t1 * (t ** 3 - t ** 2); return Y

def blade(v, H, m, i):
    """다발의 끝자락 하나: 겉면 속에서 천천히 돋아나 그 위를 덮고, 가장자리를 지나 뻗는 붓끝"""
    nape = re.fullmatch(NAPE, m.lock)
    if not nape and m.lock not in KEEP: return None
    C = H.C; l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(m.path, axis=0), axis=1))]; z = np.arange(0, l[-1], .002); X = np.stack([np.interp(z, l, m.path[:, k]) for k in range(3)], 1); h = X[:, 1] - hairline(v, X); f = (i * .618) % 1; hi = np.linalg.norm(X - C, axis=1) - H.at(X, H.r)
    a = max(np.nonzero(h > .034 + .034 * f)[0], default=0) if nape else min(int(np.searchsorted(z, z[-1] - KEEP[m.lock])), max(np.nonzero(hi < .002)[0], default=0)); X, h, hi = X[a:], h[a:], hi[a:]; n = len(X)
    if n < 9: return None
    w, th = m.w0 * (.92 if nape else .84) * SLIM.get(m.lock, 1.0), .0046 if nape else .0042; d = norm(X - C); r0 = np.linalg.norm(X - C, axis=1); g = np.arange(n) * .002; rs = H.at(X, H.r) - .92 * th + np.interp(g, [0, .010, .034], [-.0022, .0, .0020]); on = smooth(.0, .004, h) if nape else smooth(.007, .001, hi) * smooth(-.002, .006, h); on = np.maximum(on, smooth(.014, .004, g)); r = ndi.gaussian_filter1d(lerp(r0, rs, on), 2.5, mode='nearest'); X = C + ndi.gaussian_filter1d(d, 1.5, axis=0, mode='nearest') * r[:, None]; X = hang(X, h) if nape else X; L_ = np.linalg.norm(np.diff(X, axis=0), axis=1).sum(); ns = int(np.clip(round(L_ / .0085) + 1, 7, 12)); tp = min((.034 + .012 * f) if nape else .046, .62 * L_)
    t = lock(X[np.linspace(0, n - 1, 11).round().astype(int)], w, th, C, n=ns, m=6, peak=1 - tp / L_, root=.28 if nape else .60, sharp=1.0, cone=1.30, ridge=.12, belly=-.22); q = smooth(.30, 1.0, t.attr['hv']) * (.7 if m.lock.startswith('fo') else 1) if m.bone else 0 * t.attr['hv']; setw(t, Head=1 - q, **({m.bone: q} if m.bone else {})); t.attr['id'] = np.full(len(t.v), m.attr['id'][0]); t.attr['own'] = np.full(len(t.v), 1.0 if m.lock.startswith('fo') else .45); t.w0 = w; return orient(t)

def hair(v):
    """은회색 머리: 오른쪽 가르마에서 왼쪽 뒤로 크게 쓸린다. 다발을 새긴 겉면 한 겹(haircap)과, 겉면을 벗어나 뻗치는 끝자락들(hair)"""
    ch, R = v.ch, v.ch.rig; v.V = V = Volume(v); C = V.C
    hb = lambda n, a, z: R.chain('x_hair_' + n, 'Head', [place(v, V, a)[0], place(v, V, z)[0]], z=(0, 1, .2), stiffness=1.3, damping=.45, gravity=.2, wind=.35)[0]
    B = dict(f=hb('f', 'F22,105', 'P50,27,0'), l=hb('l', 'L-70,60', 'P118,34,-150'), r=hb('r', 'R-70,55', 'P-118,30,-148'), b=hb('b', 'B0,-10', 'P0,-112,-196'), t=hb('t', 'T20,-70', 'P100,117,-162')); L = []
    rnd = np.random.default_rng(4)
    for i, ln in enumerate(LOCKS.strip().splitlines()):
        n, bn, w, th, tip, *tk = ln.split(); w, th = float(w) * MMT, float(th) * MMT * THIN; pts = A([place(v, V, t)[0] for t in tk]); Ln = np.linalg.norm(np.diff(pts, axis=0), axis=1).sum(); ns = int(np.clip(round(Ln / .013) + 1, 8, 20)); tp = .050 if re.fullmatch(NAPE, n) else .076; G = [ribbon(v, V, tk, w, th, float(tip), ns, 6, taper=tp)]
        # 곁가닥: 끝이 갈라져 보이게 가는 다발을 옆에 하나 더 얹는다
        if n[0] == 'k' or n in ('a4', 'a6', 'a7', 'a9', 'b3', 'b4', 'b5'): sd = 1 if i % 2 else -1; G.append(ribbon(v, V, tk, w * .46, th * .8, 1, 10, 4, side=sd * rnd.uniform(.50, .72) / .46, start=rnd.uniform(.22, .40), grow=rnd.uniform(-.010, .004), taper=tp))
        for j, m in enumerate(G): t = m.attr['hv']; q = smooth(.45, 1.0, t) if bn in B else 0 * t; setw(m, Head=1 - q, **({B[bn]: q} if bn in B else {})); m.attr['id'] = np.full(len(m.v), (i * .377 + j * .19) % 1); m.attr['lk'] = np.full(len(m.v), float(len(L))); m.lock, m.bone = n, B.get(bn); L.append(m)
    v.locks, v.flow = L, Flow(L, C); v.shell = H = Shell(v, V, join(L)); v.comb = Strands(v); cap = H.mesh; setw(cap, Head=1.0); comb(v, V, cap); H.mesh = H.unfold(thin(cap, 12000)); ch.add('haircap', H.mesh, dict(c='#978f85', lo='#4b433c', k=.05), dens=1.0, group='hair', fix=False)
    K = [t for t in (blade(v, H, m, i) for i, m in enumerate(L)) if t is not None]
    m = join(K); soften(V, m, .45); k = cKDTree(cap.v).query(m.v)[1]; m.n = norm(lerp(cap.n[k], m.n, (m.attr['own'] * smooth(.12, .62, m.attr['hv']))[:, None])); ch.add('hair', m, Strand(), dens=1.0, group='hair', fix=False)      # 겉면의 법선을 이어받는다: 끝자락이 가시처럼 따로 빛나지 않고, 윤곽에서만 보인다

def soften(V, m, k):
    """다발의 법선을 머리 전체의 둥근 겉면 쪽으로 눕힌다: 다발마다 따로 놀지 않고 한 덩어리의 머리로 빛을 받는다"""
    n = m.normals(); q = V.S.near(m.v) if hasattr(V.S, 'near') else None; d, i = V.S.kd.query(m.v); s = V.S.n[i]; w = k * smooth(-.1, .45, (n * s).sum(1)) * (1 - .8 * smooth(.006, .016, d)); m.n = norm(lerp(n, s, w[:, None])); return m

def flowmap(v, M):
    """머리를 편 지도에 그린 결의 방향: 1mm에 몇 칸을 가는지"""
    C, H, fl, n = v.V.C, v.shell, v.flow, M.n; c0 = 138; d = M.dirs(c0); P = C + d * H.at(C + d.reshape(-1, 3), H.r).reshape(c0, c0, 1); D, I = fl.kd.query(P.reshape(-1, 3), k=40); w = np.exp(-(D / .008) ** 2) + 1e-4 * np.exp(-(D / .03) ** 2) + 1e-12; t = (fl.T[I] * w[..., None]).sum(1); e = d.reshape(-1, 3); t = norm(t - e * (t * e).sum(1, keepdims=True)); U = ((M(P.reshape(-1, 3) + t * .001) - M(P.reshape(-1, 3)))).reshape(c0, c0, 2).astype(F4); return cv2.resize(cv2.GaussianBlur(U, (0, 0), .6), (n, n), interpolation=cv2.INTER_LINEAR)

def thin(m, goal, w=.35):
    """법선의 결을 지키며 면을 줄인다 (thin.mjs): 삼각형이 가닥을 따라 길쭉해져서 명암의 경계가 톱니로 깨지지 않는다"""
    f = m.f; t = np.concatenate([f[:, :3], f[f[:, 2] != f[:, 3]][:, [0, 2, 3]]]); p = WORK + 'out/thin.bin'; open(p, 'wb').write(np.array([len(m.v), len(t)], np.uint32).tobytes() + m.v.astype(F4).tobytes() + m.n.astype(F4).tobytes() + t.astype(np.uint32).tobytes()); r = subprocess.run(['node', BD.ROOT + '/tools/forge/thin.mjs', p, str(goal), str(w)], capture_output=True, text=True, encoding='utf8')
    if r.returncode: raise RuntimeError(r.stderr[-800:])
    print('  면 줄이기', r.stdout.strip()); t = np.fromfile(p + '.out', np.uint32).reshape(-1, 3).astype(int); u, i = np.unique(t, return_inverse=True); i = i.reshape(-1, 3); o = Mesh(m.v[u], np.c_[i, i[:, 2]], n=m.n[u]); o.w = {k: x[u] for k, x in m.w.items()}; o.attr = {k: x[u] for k, x in m.attr.items()}; return o

class Strands:
    """빗질 자국: 결을 따라 길게 이어지는 가닥들의 높낮이 (흔들림 1). 겉면의 법선과 칠이 같은 무늬를 쓴다"""
    def __init__(s, v, wide=21.0, n=420):
        s.M = Chart(v.V.C, n); U = flowmap(v, s.M); k = float(np.median(np.linalg.norm(U, axis=2))) * wide / 6; r = np.random.default_rng(7).standard_normal((n, n)).astype(F4); r = cv2.GaussianBlur(r, (0, 0), k) - cv2.GaussianBlur(r, (0, 0), k * 1.8); r = stream(np.dstack([r, r]), U, 60, 1.2, lambda z: math.exp(-.5 * (z / 34) ** 2))[..., 0]; r = r - cv2.GaussianBlur(r, (0, 0), k * 4); q = cv2.GaussianBlur(r * r, (0, 0), k * 5); s.h = r / np.sqrt(np.maximum(q, 1e-9))
    def __call__(s, P): q = s.M(P).astype(F4); return sample(s.h, q[:, 0], q[:, 1])

def comb(v, V, m, tilt=.40, top=.72, la=.020, lb=.0032):
    """겉면을 빗는다. 격자에 새긴 굴곡의 계단을 결 방향으로 길게 고르고, 법선에는 가닥의 높낮이를 더한다:
    게임의 빛은 법선이 24도만 돌아도 갈리므로, 가닥마다 명암이 갈려야 멀리서도 머리카락으로 읽힌다"""
    fl = v.flow; P = m.v; i = V.S.kd.query(P)[1]; s = V.S.n[i]; h = ((P - V.S.m.v[i]) * s).sum(1); n = m.normals(); a0 = np.linalg.norm(n - s * (n * s).sum(1, keepdims=True), axis=1); t = fl.T[fl.kd.query(P)[1]]; t = norm(t - s * (t * s).sum(1, keepdims=True)); tr = cKDTree(P); h1 = np.empty(len(P)); a1 = smooth(.75, .5, a0)
    for z in np.array_split(np.arange(len(P)), max(len(P) // 3000, 1)):
        I = tr.query(P[z], k=72 * v.shell.q ** 2)[1]; q = P[I] - P[z][:, None]; a = (q * t[z][:, None]).sum(2); b2 = np.maximum((q * q).sum(2) - a * a, 0); w = np.exp(-a * a / (2 * la * la) - b2 / (2 * lb * lb)) * ((s[I] * s[z][:, None]).sum(2) > .5) * a1[I]; w[:, 0] = 1; h1[z] = (h[I] * w).sum(1) / w.sum(1)
    k = smooth(.75, .45, a0) * smooth(1.05, 1.5, near_ear(v, P)); m.v = P + s * ((h1 - h) * k)[:, None]; m.n = None; soften(V, m, .30)
    x = norm(np.cross(s, t)); g = (v.comb(P + x * .0025) - v.comb(P - x * .0025)) / 5.0; g = g / float(np.sqrt(np.mean(g[k > .5] ** 2))) * tilt; e = -x * (top * np.tanh(g / top))[:, None]; n = m.n; m.n = norm(n + e * k[:, None]); ang = lambda z: np.quantile(np.degrees(np.arccos(np.clip((z * s).sum(1), -1, 1))), [.25, .5, .75, .9]).round(1); print('  결 굴곡(도) 빗기 전', ang(n), '빗은 뒤', ang(m.n)); return m

class Flow:
    """머리의 결: 어느 점이든 가장 가까운 다발의 번호·가로·세로 자리를 돌려준다"""
    def __init__(s, L, C):
        c, T, X, w, t, k, d, l = [], [], [], [], [], [], [], []
        for j, m in enumerate(L):
            P = m.path; q = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; z = np.linspace(0, q[-1], 90); P = np.stack([np.interp(z, q, P[:, i]) for i in range(3)], 1); t_ = norm(np.gradient(P, axis=0)); y = norm(P - C); y = norm(y - t_ * (y * t_).sum(1, keepdims=True)); c.append(P); T.append(t_); X.append(np.cross(y, t_)); w.append(np.full(90, m.w0)); t.append(z / q[-1]); k.append(np.full(90, m.attr['id'][0])); d.append(np.full(90, j)); l.append(np.full(90, q[-1]))
        s.c, s.T, s.X, s.w, s.t, s.k, s.d, s.l = (np.concatenate(q) for q in (c, T, X, w, t, k, d, l)); s.kd = cKDTree(s.c)
    def __call__(s, P):
        i = s.kd.query(P)[1]; q = P - s.c[i]; return s.d[i], np.clip((q * s.X[i]).sum(1) / s.w[i], -1.2, 1.2), np.clip(s.t[i] + (q * s.T[i]).sum(1) / s.l[i], 0, 1), s.k[i]

HC = [hexc(q) for q in ('#4b433c', '#6f675f', '#978f85', '#cbc6ba')]     # 그림에서 잰 머리의 어두운 골, 그늘, 바탕, 빛
class Strand:
    """머리카락의 바탕 칠: 다발의 결을 따라 흐르는 가는 줄. flow를 주면 가장 가까운 다발의 결을 따른다"""
    def __init__(s, flow=None): s.flow = flow
    def __call__(s, T):
        if s.flow is not None: _, u, v, k = s.flow(T.P)
        else: u, v, k = T.a('hu'), T.a('hv'), T.a('id')
        g = (n2(u * 2.6 + k * 91, v * 1.0 + k * 37, 1) - .5) * .75 + (n2(u * 8 + k * 53, v * 1.7 + k * 11, 2) - .5) * .75 + (n2(u * 21 + k * 17, v * 2.6 + k * 71, 3) - .5) * .5; L = clamp(.56 + g + .10 * T.N[:, 1] - .22 * smooth(.62, 1.05, np.abs(u)) - .20 * smooth(.16, .0, v) - (.34 if s.flow is not None else .14) * smooth(.95, .35, T.AO)); c = mixc(np.broadcast_to(HC[0], (len(T), 3)), HC[1], smooth(.0, .34, L)); c = mixc(c, HC[2], smooth(.30, .62, L)); return mixc(c, HC[3], smooth(.66, 1.0, L))

# ───────────────────────── 얼굴과 머리의 그림 ─────────────────────────
BODY_R = (1767.8, 204.2, 762.0)      # 전신 그림의 오른쪽 옆모습: 눈 앞면의 자리와 눈금 (화소)
def head_art():
    """얼굴 그림을 한 장으로 잇는다: 앞·왼쪽 / 오른쪽 살갗(왼쪽을 뒤집음) / 뒤(앞모습의 가르마와 맞게 뒤집음) / 오른쪽 머리카락(전신 그림의 옆모습을 같은 눈금으로 키움)"""
    big = lambda n: (lambda I: I if I.shape[1] == 2720 else cv2.resize(I, (2720, 1530)))(cv2.imread(ART + n + '.png')); I, B = big('hero_head'), big('hero_body'); ex, ey, u = BODY_R; k = u / ART_U; r = cv2.warpAffine(B, np.float32([[k, 0, ex - 600 * k], [0, k, ey - 678 * k]]), (760, 1530), flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_CONSTANT, borderValue=tuple(float(q) for q in np.median(I[:12].reshape(-1, 3), 0)))
    J = np.concatenate([I[:, :1380], I[:, 640:1380][:, ::-1], I[:, 1385:2000][:, ::-1], r], 1); os.makedirs(WORK + 'art', exist_ok=True); p = WORK + 'art/hero_head.png'; cv2.imwrite(p, J); return p, J.shape[1]
# 옆모습의 짝: 모델의 (x, y)를 앞에서 쏘아 얻은 자리 → 그림의 (z, y), mm. 눈 앞면이 0
SIDE_LINE = [(0, -42.5, 38.5, -38), (0, 3, 19.5, 4), (0, 16, 26, 17), (0, 50, 19.5, 50), (0, 70, 12, 70), (0, -57.5, 21, -52), (0, -73, 22, -67), (0, -81.5, 17, -78), (0, -91, 10.5, -90), (0, -103, 11.5, -100), (28.2, -76.4, -6, -71.5), (52.4, -1.9, -22, 1), (36, 5.6, 3, 5.5), (36, -7.7, -1, -6), (62, 11, -29, 15), (48, 21, -8, 24), (18.6, -46.3, 7, -41)]
SIDE_ART = [(2, -121, -3, -117), (-103, 5, -109, 14), (-101, -47, -95, -46), (-92, -14, -91, -14), (-116, -18, -124, -4), (-78, -72, -80, -75), (-42, -94, -42, -101), (-60, 40, -60, 40), (-60, 0, -60, 0), (-60, -40, -60, -40), (-140, 60, -140, 60), (-150, -40, -150, -42), (-100, 100, -100, 100), (-130, -90, -130, -92)]
def side_warp(v):
    """옆모습에서 모델의 자리가 그림의 어디인지"""
    yE, zE = v.eye; S = v.skull; q = A(SIDE_LINE, float); z = (S.front(q[:, 0] * MMT, yE + q[:, 1] * MMT)[:, 2] - zE) / MMT; Q = np.vstack([np.c_[z, q[:, 1:]], A(SIDE_ART, float)]); W = Warp(Q[:, :2], Q[:, 2:], c=12.0, lam=.5); return lambda zy: W(zy) - zy

def fill2(I, M):
    """M이 0인 화소를 둘레의 색으로 매끄럽게 메운다 (피라미드로 모으고 다시 편다)"""
    L = [(I * M[..., None], M)]; rs = lambda x, h, w, f: cv2.resize(x, (w, h), interpolation=f)
    while min(L[-1][1].shape) > 3: a, b = L[-1]; h, w = b.shape; L.append((rs(a, (h + 1) // 2, (w + 1) // 2, cv2.INTER_AREA), rs(b, (h + 1) // 2, (w + 1) // 2, cv2.INTER_AREA)))
    c = L[-1][0] / np.maximum(L[-1][1], 1e-6)[..., None]
    for a, b in L[-2::-1]: k = clamp(b)[..., None]; u = rs(c, *b.shape, cv2.INTER_LINEAR); c = a / np.maximum(b, 1e-6)[..., None] * k + u * (1 - k)
    return c.astype(F4)

STRAND_F = [(42, 108), (45, 70), (49, 42), (55, 29), (84, 29), (92, 108)]      # 앞 그림: 왼쪽 관자놀이로 흘러내린 가닥 (x, y)
STRAND_S = [(14, 108), (4, 84), (-6, 56), (-17, 36), (-30, 22), (-46, 15), (-46, 30), (-38, 46), (-30, 70), (-28, 108)]     # 옆 그림의 같은 가닥 (z, y)
SIDEBURN = [(-100, 24), (-40, 46), (-46, 30), (-58, 12), (-66, -8), (-70, -34), (-84, -34), (-92, -10), (-97, 8)]     # 그림의 구레나룻 자리 (z, y)
sat_ = lambda c: (c.max(-1) - c.min(-1)) / np.maximum(c.max(-1), .02)
gray_ = lambda c: smooth(.27, .17, sat_(c)) * smooth(.14, .22, c @ A((.3, .59, .11), F4))
def tone(I, M, cut, r=230):
    """메울 자리 둘레의 깨끗한 살빛에 맞춘 완만한 색 (가로세로로 고르게 변하는 면)"""
    y, x = np.nonzero(cut); a, b, c, d = max(y.min() - r, 0), y.max() + r, max(x.min() - r, 0), x.max() + r; yy, xx = np.nonzero(M[a:b, c:d] > .9); yy, xx = yy[::7] + a, xx[::7] + c; q = I[yy, xx]; l = q @ A((.3, .59, .11), F4); k = (l > np.quantile(l, .30)) & (l < np.quantile(l, .92)); cy, cx = y.mean(), x.mean(); E = lambda y_, x_: np.stack([np.ones(len(y_)), np.clip((x_ - cx) / r, -1, 1), np.clip((y_ - cy) / r, -1, 1)], 1); w = np.linalg.lstsq(E(yy[k], xx[k]), q[k], rcond=None)[0]; o = E(y, x) @ w; m = np.median(q[k], 0); return y, x, np.clip(o, m * .86, m * 1.08).astype(F4)

def skin_art(I, Ma, views):
    """살갗이 받을 그림: 얼굴을 가린 머리카락과 윤곽선, 바탕을 둘레의 살빛으로 메운다. 눈, 눈썹, 구레나룻은 남긴다"""
    H, W = Ma.shape; el = lambda r: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1,) * 2); L = I @ A((.3, .59, .11), F4); g = gray_(I) > .35; near = cv2.dilate(g.astype(np.uint8), el(13)) > 0; g = cv2.dilate((g | (near & (L < .42))).astype(np.uint8), el(7)) > 0; keep, cut, cuts = np.zeros((H, W), np.uint8), np.zeros((H, W), np.uint8), []
    for w in views:
        P = lambda q, s=1: np.int32(np.stack([w['cx'] + s * A(q, float)[:, 0] * MMT * ART_U, w['by'] - A(q, float)[:, 1] * MMT * ART_U], 1))
        if w['yaw'] == 0: [cv2.fillPoly(keep, [P(q, s)], 1) for s in (1, -1) for q in ([(4, 4), (8, 18), (24, 26), (50, 28), (68, 18), (69, 8), (40, 9), (16, 4)], [(12, -12), (12, 8), (56, 8), (58, -8), (40, -14)])]; cuts.append(P(STRAND_F))
        elif abs(w['yaw']) == 90: [cv2.fillPoly(keep, [P(q, -1 if w['yaw'] == 90 else 1)], 1) for q in (SIDEBURN, [(34, 4), (30, 26), (-14, 27), (-27, 21), (-28, 10), (-24, 6), (-26, -12), (8, -14)])]; cuts.append(P(STRAND_S, -1 if w['yaw'] == 90 else 1))
    [cv2.fillPoly(cut, [q], 1) for q in cuts]; M = (cv2.erode(Ma.astype(np.uint8), el(4)) > 0) & (~g | (keep > 0)) & ((cut == 0) | (keep > 0)); M = cv2.GaussianBlur(cv2.erode(M.astype(np.uint8), el(1)).astype(F4), (0, 0), .8); R = fill2(I, M); clean = M * (cv2.dilate(g.astype(np.uint8), el(13)) == 0) * (cv2.erode(Ma.astype(np.uint8), el(12)) > 0) * (keep == 0) * (L > .42); k = cv2.GaussianBlur(((cut > 0) & (keep == 0)).astype(F4), (0, 0), 7)[..., None]; T_ = R.copy()
    for q in cuts: c1 = np.zeros((H, W), np.uint8); cv2.fillPoly(c1, [q], 1); y_, x_, t = tone(I, clean.astype(F4), cv2.dilate(c1, el(24)) > 0); T_[y_, x_] = t
    R = R * (1 - k) + T_ * k
    ok = ((cv2.dilate(keep, el(5)) == 0) & Ma).astype(F4); l = R @ A((.3, .59, .11), F4); b = cv2.GaussianBlur(l * ok, (0, 0), 24) / np.maximum(cv2.GaussianBlur(ok, (0, 0), 24), 1e-3); gain = np.clip((.64 / np.maximum(b, .2)) ** .38, .82, 1.22); m = cv2.GaussianBlur(ok, (0, 0), 6); return clamp(R * (1 + (gain - 1) * m)[..., None]).astype(F4)

class Chart:
    """머리를 한 장에 편 지도: 정수리 뒤쪽을 가운데로 한, 넓이를 지키는 방위 도법"""
    def __init__(s, C, n=1100, R=1.86):
        a = math.radians(52); s.C, s.n, s.R = C, n, R; s.c, s.u = A([0, math.sin(a), -math.cos(a)]), A([1.0, 0, 0]); s.w = np.cross(s.c, s.u)
    def __call__(s, P): d = norm(A(P, float) - s.C); k = np.sqrt(2 / np.maximum(1 + d @ s.c, .02)) / s.R * .5; return np.stack([(d @ s.u) * k + .5, (d @ s.w) * k + .5], -1) * s.n
    def dirs(s, n):
        q = ((np.arange(n) + .5) / n - .5) * 2 * s.R; X, Y = np.meshgrid(q, q); r = np.minimum(np.hypot(X, Y), 1.99); b = 2 * np.arcsin(r / 2); z = np.sin(b) / np.maximum(r, 1e-6); return s.c * np.cos(b)[..., None] + (s.u * X[..., None] + s.w * Y[..., None]) * z[..., None]

def stream(F, U, n, h, ker):
    """그림 F를 흐름 U(1mm에 몇 화소)를 따라 앞뒤로 n걸음씩 더해 간다. 결이 있는 무늬가 된다"""
    Y, X = np.mgrid[:F.shape[0], :F.shape[1]].astype(F4); o = F * float(ker(0.0))
    for g in (h, -h):
        x, y = X.copy(), Y.copy()
        for i in range(n): u = cv2.remap(U, x, y, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE); x += u[..., 0] * g; y += u[..., 1] * g; o += cv2.remap(F, x, y, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE) * float(ker((i + 1) * h))
    return o

def weave(v):
    """머리카락의 색: 그림이 닿은 곳의 색을 결을 따라 흘려 정수리와 끝자락까지 잇고, 결 따라 난 가는 줄을 얹는다"""
    ch, C, H, fl = v.ch, v.V.C, v.shell, v.flow; M = Chart(C); n = M.n; U = flowmap(v, M); cb = clamp(cv2.resize(v.comb.h, (n, n), interpolation=cv2.INTER_CUBIC) / 1.7 * .5 + .5) * 2 - 1
    ix = {p.name: i for i, p in enumerate(ch.pieces)}; tx = lambda nm: (lambda sel: (sel, ch.at.iy[sel], ch.at.ix[sel], M(ch.at.vert(sel, ch.at.V)).astype(F4)))(ch.at.sel(ix[nm])); sel, y, x, q = tx('haircap'); W0 = ch.Wt[y, x]; c = ch.C[y, x] / np.maximum(W0, 1e-6)[:, None]; k = np.minimum(W0, .3); o = np.clip(q[:, 1], 0, n - 1).astype(int) * n + np.clip(q[:, 0], 0, n - 1).astype(int); F = np.stack([np.bincount(o, k * (c[:, j] if j < 3 else 1), n * n) for j in range(4)], -1).reshape(n, n, 4).astype(F4); Fa = cv2.GaussianBlur(F, (0, 0), 1.4); Fa = Fa[..., :3] / np.maximum(Fa[..., 3:], 1e-9); cv_ = np.bincount(o, W0 > .035, n * n).reshape(n, n).astype(F4); al = np.bincount(o, minlength=n * n).reshape(n, n).astype(F4); cv_ = smooth(.45, .85, cv2.GaussianBlur(cv_, (0, 0), 3) / np.maximum(cv2.GaussianBlur(al, (0, 0), 3), 1e-6)); cv_ = cv2.GaussianBlur(cv_, (0, 0), 2.5); F = cv2.GaussianBlur(F, (0, 0), 1.5)
    G = stream(F, U, 70, 1.6, lambda z: math.exp(-.5 * (z / 9) ** 2) + .06 * math.exp(-.5 * (z / 45) ** 2)); g = G[..., 3]; Q = fill2(G[..., :3] / np.maximum(g, 1e-9)[..., None], np.clip(g / .02, 0, 1).astype(F4))
    rnd = np.random.default_rng(11); S = 0
    for z, a, L in ((1.5, .42, 26), (2.8, .60, 34), (6.5, .55, 44)): r = cv2.GaussianBlur(rnd.standard_normal((n, n)).astype(F4), (0, 0), z); r = stream(r[..., None] if r.ndim == 2 and 0 else np.dstack([r, r]), U, 34, 1.3, lambda s_, L=L: math.exp(-.5 * (s_ / L) ** 2))[..., 0]; r = r - cv2.GaussianBlur(r, (0, 0), 30); S = S + a * r / float(r.std())
    # 텍셀보다 가는 결은 톱니와 점선으로 깨진다: 지도를 텍셀 크기에 맞춰 미리 고른다
    px = float(np.median(np.linalg.norm(U, axis=2))) * 1000 / ch.at.scale; sg = math.sqrt(max((.60 * px) ** 2 - .5, .01)); print('  결 지도: 텍셀 하나에 %.2f칸, 고르는 너비 %.2f칸' % (px, sg)); S, Q, Fa = (cv2.GaussianBlur(z, (0, 0), sg) for z in (S * 1.30, Q, Fa)); S = clamp(S * .5 + .5) * 2 - 1; at = lambda a_, q_: sample(a_, q_[:, 0], q_[:, 1])
    soft = lambda c_: c_ * (1 - .16 * smooth(.60, .84, c_ @ A((.3, .59, .11), F4)))[:, None]      # 그림에 칠해진 빛을 누그러뜨린다: 빛은 게임이 준다
    even = lambda s_: np.interp(ch.at.vert(s_, ch.at.V)[:, 1] - v.eye[0], [-.10, .09], [1.16, 1.02]).astype(F4)[:, None]      # 아래로 갈수록 짙게 칠해진 그늘을 덜어 원화의 밝기에 맞춘다
    T_ = ch.at.T; e = ch.at.V[T_]; e = np.cross(e[:, 1] - e[:, 0], e[:, 2] - e[:, 0]); gn = np.zeros_like(ch.at.V); [np.add.at(gn, T_[:, i], e) for i in range(3)]; gn = norm(gn); inn = lambda s_: 1 - (lerp(lerp(.52, .12, smooth(.040, .060, np.abs(ch.at.vert(s_, ch.at.V)[:, 0]))), .10, smooth(-.055, -.015, ch.at.vert(s_, ch.at.V)[:, 1] - v.eye[0])) * smooth(.25, -.35, (norm(ch.at.vert(s_, gn)) * norm((ch.at.vert(s_, ch.at.V) - C) * [1, .3, 1])).sum(1))).astype(F4)[:, None]      # 목 뒤에 숨은 안쪽은 그늘지게. 앞에서 보이는 옆자락은 영상처럼 밝게 둔다
    def put(y_, x_, c_, w_): ch.C[y_, x_] = (clamp(c_) * w_[:, None]).astype(F4); ch.Wt[y_, x_] = w_.astype(F4)
    col = lambda q_: (lambda f, z: lerp(f * (1.02 + np.where(z > 0, .15, .25) * z) * (lambda y_: 1.03 + np.where(y_ > 0, .13, .34) * y_)(at(cb, q_)[:, None]), lerp(at(Fa, q_), f * (1 + .15 * z), .22), at(cv_, q_)[:, None]))(at(Q, q_), at(S, q_)[:, None]); put(y, x, soft(col(q)) * even(sel) * inn(sel), np.maximum(W0, .3))
    sel, y, x, q = tx('hair'); a = lambda s_: ch.at.attr(ix['hair'], sel, s_); f = at(Q, q); b = ch.base_rgb[y, x]; fine = clamp(lum(b) / float(np.median(lum(b))), .66, 1.18)[:, None]; W0 = ch.Wt[y, x]; c = ch.C[y, x] / np.maximum(W0, 1e-6)[:, None]; t = a('hv'); put(y, x, inn(sel) * even(sel) * soft(lerp(col(q), lerp(f * fine * 1.05, c, (.25 * smooth(.02, .2, W0))[:, None]) * lerp(1.0, .84, smooth(.76, 1.0, t))[:, None], smooth(.30, .72, t)[:, None])), np.full(len(y), .5))

JAWL = A([(-95, -40), (-88, -46), (-82, -69), (-65, -84), (-44, -97), (-27, -108), (-6, -114.5), (8, -114)], float)     # 옆에서 본 턱선 (z, y)
def paint(v):
    """얼굴과 머리카락에 그림을 옮긴다. ch.sheet보다 먼저 부른다"""
    ch = v.ch; yE, zE = v.eye; p, W = head_art(); H = 1530; I = load_art(p, W, H); Ma = fig_mask(I, hole=300); V, N = ch.posed(None); u = ART_U; hide = tuple(q.name for q in ch.pieces if q.group not in ('face', 'hair')); wy = side_warp(v); cl = 856 - .006 * u
    front, left, right, back, body = (dict(name='front', yaw=0, cx=378., by=675., x0=0., box=(0, 0, 640, H)), dict(name='left', yaw=90, cx=cl, by=678., x0=-zE, box=(655, 0, 1380, H)), dict(name='right', yaw=-90, cx=1380 + 1379 - cl, by=678., x0=zE, box=(1380, 0, 2105, H)), dict(name='back', yaw=180, cx=2120 + 1999 - 1691., by=675., x0=0., box=(2120, 0, 2735, H)), dict(name='body', yaw=-90, cx=2735 + 600., by=678., x0=zE, box=(2735, 0, W, H)))
    for w in (front, left, right, back, body): w.update(y0=yE, u=u)
    er = lambda r: cv2.GaussianBlur(cv2.erode(Ma.astype(np.uint8), np.ones((r, r), np.uint8)).astype(F4), (0, 0), 1.2); z2 = np.zeros((H, W, 2), F4)
    def bend(n, w, x, y):
        """옆모습의 얼굴은 그림의 눈·귀·턱 자리에 맞춰 당긴다"""
        o = np.zeros((len(x), 2), F4)
        if abs(w['yaw']) != 90: return o
        s = 1 if w['yaw'] == 90 else -1; z = -s * (x - w['cx']) / u / MMT; q = wy(np.c_[z, -(y - w['by']) / u / MMT]); o[:, 0] = -s * q[:, 0] * MMT * u; o[:, 1] = -q[:, 1] * MMT * u; return o
    memo, view0 = {}, ch.view
    def view(V_, w, W_, H_, ss=1, hide=(), only=None, full=False):
        k = (w['yaw'], w['cx'], w['by'], w['x0'], w['y0'], w['u'], W_, H_, ss, tuple(hide), only and tuple(only), full)
        if k not in memo: memo[k] = view0(V_, w, W_, H_, ss, hide, only, full)
        return memo[k]
    ch.view = view
    # 살갗
    i = next(i for i, q in enumerate(ch.pieces) if q.name == 'head'); sel = ch.at.sel(i); y_, x_ = ch.at.iy[sel], ch.at.ix[sel]; P, n = ch.at.vert(sel, V), norm(ch.at.vert(sel, N)); q = (P - A([0, yE, zE])) / MMT; hl = (hairline(v, P) - yE) / MMT; Is = skin_art(I, Ma, [front, left, right]); cv2.imwrite(WORK + 'art/hero_skin.png', (Is[..., ::-1] * 255).astype(np.uint8))
    for w in (front, left, right): ch._put(V, N, [w], Is, z2, W, H, .10, .50, 3.0, 1.0, ['head'], (), hide, .010, 1, None, side=(.80, .45), bend=bend)
    w = ch.Wt[y_, x_]; c = ch.C[y_, x_] / np.maximum(w, 1e-6)[:, None]; an = np.degrees(np.arctan2(np.abs(P[:, 0]), P[:, 2] - (zE - .100))); e = near_ear(v, P)
    # 그림이 닿지 않은 살(턱 밑, 목덜미, 귀 뒤)은 옆 목의 색에 맞춘 바탕에서 시작한다
    b = ch.base_rgb[y_, x_]; k = (w > .2) & (q[:, 1] < hl - 12) & (q[:, 1] > -150) & (q[:, 1] < -70) & (an > 55); b = clamp(b * (np.median(c[k], 0) / np.median(b, 0))) if k.sum() > 50 else b
    # 눈꺼풀 안쪽, 콧구멍 둘레, 입술 사이, 귓바퀴의 좁은 틈은 바로 곁의 그림 색을 잇는다
    g = w > .14; d, j = cKDTree(P[g]).query(P, k=10, workers=-1); f = np.exp(-(d / np.maximum(1.5 * d[:, :1], 9e-4)) ** 2) + 1e-9; near = (c[g][j] * f[..., None]).sum(1) / f.sum(1)[:, None]; b = lerp(near, b, smooth(.005, .014, d[:, 0])[:, None]); c = lerp(b, c, smooth(.01, .14, w)[:, None]).astype(F4); w = np.maximum(w, .05 + .25 * smooth(92, 105, an) * (q[:, 1] < hl)); k = smooth(7, 0, hl - q[:, 1]) * smooth(46, 54, an) * smooth(93, 87, an); c = lerp(c, lerp(HC[0], HC[1], .55), (.85 * k)[:, None]); c = c * lerp(1.0, .80, smooth(7, 0, hl - q[:, 1]) * smooth(60, 50, an))[:, None]; bk = smooth(96, 112, an); c = c * lerp(1.0, .62, smooth(16, 0, hl - q[:, 1]) * bk)[:, None]; st = fbm(np.c_[P[:, 0], P[:, 1] * .10, P[:, 2]], 420, 2, 6) - .5; k = smooth(lerp(2, -7, bk), lerp(7, 6, bk), q[:, 1] - hl + 16 * st * bk) * smooth(.99, 1.10, np.hypot((q[:, 2] + 102) / 16.5, (q[:, 1] + 20) / 31)); c = lerp(c, HC[0] * 1.05, k[:, None]); w = np.maximum(w, k * .5)
    # 감은 눈: 눈을 뜨고 있을 때 속눈썹 그늘에 접혀 있던 눈꺼풀에 살색을 되돌린다. 맨 끝의 속눈썹 줄은 그대로 둔다
    h_ = ch.pieces[i].mesh; o = sum(len(r.mesh.v) for r in ch.pieces[:i]); D = np.zeros((len(V), 3)); D[o:o + len(h_.v)] = h_.morph['blink'] - h_.v; mv = np.linalg.norm(ch.at.vert(sel, D), axis=1) / MMT; gx = np.arange(-60, 61.0); top = A([max(mv[np.abs(q[:, 0] - g_) < 1.6].max(initial=0), 1.0) for g_ in gx]); k = smooth(1.0, 3.2, mv) * smooth(1.0, .80, mv / np.interp(q[:, 0], gx, top)); c = lerp(c, hexc('#a06f56'), (.62 * k)[:, None])
    # 턱 밑의 그늘: 턱선 바로 아래가 가장 짙고 목으로 내려가며 옅어진다
    d = np.interp(q[:, 2], JAWL[:, 0], JAWL[:, 1]) - q[:, 1]; k = smooth(-2.5, 3.0, d + 3.0 * smooth(.0, -.5, n[:, 1])) * smooth(52, 6, d) * smooth(-135, -112, q[:, 2]); k = k * lerp(.60, .90, smooth(.15, -.75, n[:, 1])); c = lerp(c, hexc('#8c543d') * lerp(1.0, .86, smooth(.2, -1.1, n[:, 1]))[:, None], k[:, None]); w = np.maximum(w, k * .5); ch.C[y_, x_] = (c * w[:, None]).astype(F4); ch.Wt[y_, x_] = w.astype(F4)
    k = (np.abs(q[:, 0]) < 31) & (q[:, 1] > -81) & (q[:, 1] < -43); y_, x_, P, q, n = y_[k], x_[k], P[k], q[k], n[k]; dp = (v.skull.front(P[:, 0], P[:, 1])[:, 2] - P[:, 2]) / MMT; k = smooth(4.5, 2.8, np.abs(q[:, 1] + 76.0)) * smooth(31, 27, np.abs(q[:, 0])) * np.maximum(smooth(.45, .15, n[:, 2]), smooth(.5, 1.3, dp)) * (dp < 40); k = np.maximum(k, smooth(3, 5, np.abs(q[:, 0])) * smooth(14, 12, np.abs(q[:, 0])) * smooth(-57, -55, q[:, 1]) * smooth(-43, -45, q[:, 1]) * smooth(.8, 2.2, dp) * (dp < 40)); y2, x2 = y_, x_; c = ch.C[y2, x2] / np.maximum(ch.Wt[y2, x2], 1e-6)[:, None]; w = np.maximum(ch.Wt[y2, x2], k * .5); c = lerp(c, hexc('#4d221d'), k[:, None]); ch.C[y2, x2] = (c * w[:, None]).astype(F4); ch.Wt[y2, x2] = w.astype(F4)
    # 머리카락: 뚜렷하게 마주 보는 그림 하나가 이기도록 해서 두 그림이 겹쳐 흐려지지 않게 한다
    ch._put(V, N, [front, left, body, back], I, z2, W, H, .08, .40, 6.0, 1.0, ['hair', 'haircap'], (), hide, .012, 1, er(9), ban=lambda n_, c, bk: smooth(.34, .24, (c[:, 0] - c[:, 2]) / np.maximum(c[:, 0], .02))); weave(v); del ch.view
    # 눈알: 눈꺼풀 사이로 보이는 자리만 그림에서 읽는다
    i = next(i for i, q in enumerate(ch.pieces) if q.name == 'eyes'); sel = ch.at.sel(i); P = ch.at.vert(sel, V); x, y = np.abs(P[:, 0]) / MMT, (P[:, 1] - yE) / MMT; sg = np.sign(P[:, 0]); xa = np.clip(x, 21.8, 47.5); up = np.interp(xa, [21.5, 25, 30, 35, 40, 44, 48], [-1.5, 1.2, 3.1, 3.5, 2.9, 1.5, -1.0]); lo = np.interp(xa, [21.5, 26, 30, 35, 40, 44, 48], [-3.2, -4.4, -5.2, -5.6, -4.9, -3.6, -2.0]); ya = np.clip(y, lo, up); Ib = cv2.GaussianBlur(I, (0, 0), .8); c = sample(Ib, (378 + sg * xa * MMT * u).astype(F4), (675 - ya * MMT * u).astype(F4)); ch.base_rgb[ch.at.iy[sel], ch.at.ix[sel]] = clamp(c); ch.log('얼굴과 머리 옮기기')
