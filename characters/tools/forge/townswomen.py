"""마을 여인 넷: npc_folk_a의 몸과 옷에 저마다의 얼굴·머리색·피부색을 준다

  bash tools/bl.sh tools/forge/townswomen.py npc_mina [npc_liesl npc_greta npc_elsa]      (보통은 npm run build -- npc_mina)
바탕은 dist/npc_folk_a.glb다. 바탕을 다시 구웠으면 이 넷도 다시 굽는다.
얼굴은 MakeHuman(CC0)의 타깃을 약하게 섞어 옮기고, 그림은 정점 자리로 되짚은 3D 좌표에서 다시 칠한다. 중간 파일은 work/townswomen/.
좌표: E는 두 눈 가운데에서 잰 mm (x 왼쪽+, y 위, z 앞), up은 이마선 위로 잰 mm.
"""
import sys, os, json, subprocess
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from people import *
from scipy.spatial import cKDTree
# 이마선: npc_folk_a.py의 head()에 적힌 LN과 같아야 한다
HAIRLINE = ([0, 14, 30, 48, 64, 80, 96, 118, 145, 180], [1.589, 1.586, 1.569, 1.541, 1.517, 1.507, 1.514, 1.470, 1.437, 1.428]); O = A([0, 1.506, .104]); N = 1024; TMP = WORK + 'townswomen/%s/' % ('-'.join(a for a in sys.argv if a.startswith('npc_')) or 'all')   # 나란히 구워도 중간 파일이 섞이지 않게

# 모양: 타깃의 무게. teeth 이와 혀의 자리(mm), blink 눈 감기의 배율 (눈이 커진 만큼)
SHAPE = dict(
    npc_mina={'head/head-round': 0.093, 'head/head-oval': 0.067, 'head/head-diamond': 0.051, 'head/head-fat-incr': 0.107, 'head/head-age-decr': 0.207, 'head/head-angle-out': 0.239, 'head/head-scale-vert-decr': 0.156, 'eyebrows/eyebrows-trans-down': 0.143, 'eyebrows/eyebrows-angle-up': 0.034, 'eyebrows/eyebrows-angle-down': 0.122, 'eyes/eye-scale-incr': 0.057, 'eyes/eye-corner2-down': 0.135, 'eyes/eye-corner1-up': 0.073, 'eyes/eye-height2-incr': 0.259, 'eyes/eye-trans-out': 0.128, 'nose/nose-scale-vert-incr': 0.215, 'nose/nose-scale-horiz-incr': 0.179, 'nose/nose-scale-depth-decr': 0.106, 'nose/nose-hump-incr': 0.096, 'nose/nose-curve-concave': 0.203, 'nose/nose-point-up': 0.352, 'nose/nose-volume-incr': 0.041, 'nose/nose-volume-decr': 0.124, 'mouth/mouth-scale-horiz-decr': 0.05, 'mouth/mouth-upperlip-height-incr': 0.033, 'mouth/mouth-lowerlip-height-incr': 0.178, 'mouth/mouth-lowerlip-volume-incr': 0.041, 'mouth/mouth-trans-up': 0.12, 'mouth/mouth-laugh-lines-out': 0.054, 'cheek/cheek-volume-incr': 0.19, 'cheek/cheek-inner-incr': 0.061, 'chin/chin-width-decr': 0.222, 'chin/chin-height-decr': 0.089},
    npc_liesl={'head/head-round': 0.076, 'head/head-oval': 0.107, 'head/head-diamond': 0.147, 'head/head-fat-decr': 0.437, 'head/head-age-decr': 0.183, 'head/head-scale-horiz-decr': 0.251, 'head/head-scale-vert-incr': 0.14, 'eyebrows/eyebrows-trans-up': 0.181, 'eyebrows/eyebrows-angle-down': 0.035, 'eyes/eye-scale-decr': 0.031, 'eyes/eye-corner2-down': 0.55, 'eyes/eye-corner1-up': 0.45, 'eyes/eye-trans-out': 0.23, 'nose/nose-scale-vert-incr': 0.047, 'nose/nose-scale-horiz-decr': 0.13, 'nose/nose-hump-incr': 0.043, 'nose/nose-curve-concave': 0.079, 'nose/nose-point-up': 0.083, 'nose/nose-volume-decr': 0.059, 'mouth/mouth-scale-horiz-incr': 0.139, 'mouth/mouth-trans-up': 0.071, 'cheek/cheek-bones-decr': 0.118, 'cheek/cheek-inner-decr': 0.166, 'chin/chin-width-decr': 0.161, 'chin/chin-height-decr': 0.046},
    npc_greta={'head/head-square': 0.079, 'head/head-rectangular': 0.05, 'head/head-triangular': 0.099, 'head/head-fat-incr': 0.126, 'head/head-age-incr': 0.484, 'head/head-scale-horiz-incr': 0.165, 'eyebrows/eyebrows-trans-down': 0.069, 'eyes/eye-scale-decr': 0.05, 'eyes/eye-corner2-up': 0.412, 'eyes/eye-corner1-down': 0.299, 'eyes/eye-height2-decr': 0.214, 'eyes/eye-trans-in': 0.194, 'nose/nose-scale-vert-decr': 0.076, 'nose/nose-scale-horiz-incr': 0.421, 'nose/nose-scale-depth-decr': 0.058, 'nose/nose-curve-convex': 0.138, 'nose/nose-point-down': 0.042, 'mouth/mouth-scale-horiz-incr': 0.129, 'mouth/mouth-scale-vert-decr': 0.075, 'mouth/mouth-upperlip-height-decr': 0.062, 'mouth/mouth-trans-down': 0.167, 'mouth/mouth-laugh-lines-out': 0.044, 'cheek/cheek-volume-incr': 0.159, 'cheek/cheek-inner-incr': 0.059, 'chin/chin-width-incr': 0.106, 'chin/chin-height-incr': 0.05, 'neck/neck-double-incr': 0.25},
    npc_elsa={'head/head-square': 0.157, 'head/head-rectangular': 0.099, 'head/head-triangular': 0.208, 'head/head-fat-decr': 0.51, 'head/head-age-incr': 0.165, 'head/head-angle-in': 0.251, 'head/head-scale-vert-incr': 0.14, 'eyebrows/eyebrows-trans-up': 0.057, 'eyes/eye-scale-decr': 0.064, 'eyes/eye-corner2-up': 0.171, 'eyes/eye-corner1-down': 0.088, 'eyes/eye-height2-decr': 0.302, 'eyes/eye-trans-in': 0.305, 'nose/nose-scale-vert-decr': 0.044, 'nose/nose-scale-horiz-decr': 0.042, 'nose/nose-scale-depth-incr': 0.141, 'nose/nose-scale-depth-decr': 0.052, 'nose/nose-curve-convex': 0.23, 'nose/nose-point-down': 0.069, 'mouth/mouth-scale-horiz-incr': 0.225, 'mouth/mouth-scale-vert-decr': 0.125, 'mouth/mouth-upperlip-height-decr': 0.091, 'mouth/mouth-lowerlip-height-decr': 0.038, 'mouth/mouth-trans-down': 0.193, 'cheek/cheek-bones-decr': 0.175, 'cheek/cheek-inner-decr': 0.231, 'chin/chin-width-incr': 0.125, 'chin/chin-height-incr': 0.153, 'chin/chin-triangle': 0.063})
EXTRA = dict(npc_mina=dict(teeth=(3.84, -0.12), blink=1.15), npc_liesl=dict(teeth=(-0.72, -0.06), blink=1.12), npc_greta=dict(teeth=(-0.18, -1.44), blink=1), npc_elsa=dict(teeth=(-2.11, -2.14), blink=1))
# 색: 어두움·중간·밝음. skin은 바탕에서 옮기는 Lab. brow (색, 안쪽 끝 y, 산 y, 바깥 끝 y, 굵기 mm, 진하기)
PAINT = dict(
    npc_mina=dict(hair=('#664527', '#b48852', '#ecd2a0'), brow=('#8a5f36', 18.0, 23.0, 17.5, 3.0, .80), skin=(2., 1., 1.5), blush=1.0, iris=('#30465a', '#87a3b8'), lip=(1, 3, 0)),
    npc_liesl=dict(hair=('#100e0d', '#2b2623', '#62564e'), brow=('#3f322c', 17.0, 22.5, 17.5, 2.8, .80), skin=(3., -2.5, -4.5), blush=.62, iris=('#2a1810', '#7a5233'), lip=(-5, 5, -1)),
    npc_greta=dict(hair=('#41372d', '#857866', '#c2b49d'), brow=('#6b5a4d', 17.0, 21.0, 16.0, 2.9, .74), skin=(-4.5, 0., 1.), blush=.40, iris=('#3b464d', '#8d9ca3'), lip=(-1, -5, 0), grey=('#33241a', '#6b5341', '#a08468'), lines=True),
    npc_elsa=dict(hair=('#2c150f', '#643424', '#a06448'), brow=('#74442e', 16.5, 21.5, 16.5, 2.9, .80), skin=(0., -2., -.5), blush=.45, iris=('#353d27', '#7f8c60'), lip=(-1, -1, 0)))

sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def quads(b, *g): q = np.concatenate([b.F[k][0] for k in g]); return np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]])
def fnormal(V, F): return np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
def weld(V): return np.unique(np.round(V * 2e4).astype(int), axis=0, return_inverse=True)[1].ravel()
def closest(P, V, F, k=24):
    """메시에서 가장 가까운 자리: 거리, 세모의 정점, 무게중심 좌표"""
    _, I = cKDTree(V[F].mean(1)).query(P, k=k); a, b, c = (V[F[I]][:, :, q] for q in range(3)); p = P[:, None]; dot = lambda x, y: (x * y).sum(-1)
    ab, ac, ap = b - a, c - a, p - a; d00, d01, d11, d20, d21 = dot(ab, ab), dot(ab, ac), dot(ac, ac), dot(ap, ab), dot(ap, ac); den = d00 * d11 - d01 * d01 + 1e-18; v = (d11 * d20 - d01 * d21) / den; w = (d00 * d21 - d01 * d20) / den
    best = np.stack([1 - v - w, v, w], -1); ins = (best >= 0).all(-1); z = np.zeros_like(v); ed = lambda p0, p1: np.clip(dot(p - p0, p1 - p0) / (dot(p1 - p0, p1 - p0) + 1e-18), 0, 1); s, t, r = ed(a, b), ed(b, c), ed(a, c)
    cand = np.stack([best, np.stack([1 - s, s, z], -1), np.stack([z, 1 - t, t], -1), np.stack([1 - r, z, r], -1)], 2); X = sum(cand[..., j:j + 1] * q[:, :, None] for j, q in enumerate((a, b, c))); D = np.linalg.norm(X - P[:, None, None], axis=-1); D[:, :, 0][~ins] = 9
    D = D.reshape(len(P), -1); q = D.argmin(1); i = np.arange(len(P)); return D[i, q], F[I[i, q // 4]], cand[i, q // 4, q % 4]

class Base:
    """바탕 GLB와 그것을 낳은 MakeHuman 몸을 맞댄 것"""
    def __init__(s):
        subprocess.run(['node', BD.ROOT + '/tools/variant.mjs', 'dump', 'npc_folk_a', TMP], check=True); o = json.load(open(TMP + 'base.json')); s.o = o['mesh']; v3 = lambda q: A(q, float).reshape(-1, 3); f, g = s.o['face'], s.o['body']
        s.P, s.Nf, s.F, s.mf = v3(f['pos']), v3(f['nrm']), A(f['idx']).reshape(-1, 3), {k: v3(v) for k, v in f['morph'].items()}; s.Pb, s.Nb, s.Fb = v3(g['pos']), v3(g['nrm']), A(g['idx']).reshape(-1, 3); s.T = cv2.imread(TMP + 'base.png')
        names = sorted({n for w in SHAPE.values() for n in w}); w = WHO['npc_folk_a']; s.names = names
        b = s.b = BD.Human(race='caucasian', targets=w['face'], **w['human']).pose(height=w['h'] - .02, sole=w.get('sole', .014), scale=w['scale'], shift=w['shift'], morphs={**MORPH, **{n: {n: 1.} for n in names}, 'ear': {'ears/%s-ear-%s' % (q, k): 1. for q in 'lr' for k in ('shape-pointed', 'flap-incr', 'lobe-incr')}})
        s.H = (b.V - O) * 1e3; s.Ft = quads(b, 'body'); nn = np.zeros_like(s.H); fn = fnormal(s.H, s.Ft); [np.add.at(nn, s.Ft[:, i], fn) for i in range(3)]; nn /= np.linalg.norm(nn, axis=1)[:, None] + 1e-12; s.hv = np.unique(s.Ft); H = s.H[s.hv]; s.Nh = nn[s.hv]
        # 얼굴 정점 → 살갗·눈알·입속 가운데 어느 것인지, 그리고 살갗의 어느 자리인지
        gs = dict(skin=['body'], le=['helper-l-eye'], re=['helper-r-eye'], mouth=['helper-upper-teeth', 'helper-lower-teeth', 'helper-tongue']); R = {k: closest(s.P, b.V, quads(b, *g)) for k, g in gs.items()}; s.lab = A(list(gs))[np.argmin(np.stack([r[0] for r in R.values()]), 0)]
        T, w = R['skin'][1].copy(), R['skin'][2].copy(); mis = sum(np.linalg.norm((b.morph[n][T] * w[..., None]).sum(1) - s.mf[n], axis=1) for n in MORPH) * 1e3; near = s.hv[cKDTree(b.V[s.hv]).query(s.P, k=8)[1]]
        for i in np.nonzero((s.lab == 'skin') & (mis > 1))[0]: T[i] = min((sum(np.linalg.norm(b.morph[n][j] - s.mf[n][i]) for n in MORPH) + np.linalg.norm(b.V[j] - s.P[i]) * 3, j) for j in near[i])[1]; w[i] = 1, 0, 0   # 맞닿은 두 입술은 표정이 같은 쪽을 고른다
        s.at, s.bw = T, w; s.ear = np.linalg.norm((b.morph['ear'][T] * w[..., None]).sum(1), axis=1) * 1e3 * (s.lab == 'skin')
        wH = (A(g['w']).reshape(-1, 4) * (A(g['j']).reshape(-1, 4) == o['joints'].index('Head'))).sum(1); s.hair = (wH > .98) & (s.Pb[:, 1] > 1.39)
        up = np.nonzero(H[:, 1] > -60)[0]; d, i = cKDTree(H[up]).query((s.Pb[s.hair] - O) * 1e3, k=60); q = np.exp(-((d - d[:, :1]) / 14) ** 2); s.hi, s.hw = up[i], q / q.sum(1, keepdims=True)   # 머리카락은 가까운 살갗을 따라간다
        s.lid = {}
        for k, e in (('le', 'l'), ('re', 'r')): d = cKDTree(s.H[np.unique(quads(b, 'helper-%s-eye' % e))]).query(H)[0]; s.lid[k] = np.nonzero((d < 3.5) & (H[:, 2] > -22) & (s.Nh[:, 2] > -.3))[0]
        y, z = H[:, 1], H[:, 2]; lo = np.interp(z, [-120, -60, -40, -20], [-78, -92, -108, -126]); s.fade = sm(lo - 32, lo, y); s.front = (z > -60) & (y > -112) & (y < 70) & (s.Nh[:, 2] > 0)   # 목에서는 0: 몸과 옷은 그대로다
        s.strand()
    def strand(s):
        """쪽 아래에 떠 있던 가닥의 뿌리를 쪽 속으로 옮긴다"""
        k = weld(s.Pb); f = k[s.Fb]; n = k.max() + 1; c = connected_components(coo_matrix((np.ones(f.size), (f.ravel(), f[:, [1, 2, 0]].ravel())), (n, n)), directed=False)[1][k]; s.slide = np.zeros_like(s.Pb)
        for i in np.unique(c[s.hair]):
            m = c == i; q = s.Pb[m]
            if len(q) < 60 and q[:, 1].max() < 1.449 and q[:, 1].min() > 1.39 and q[:, 2].max() < -.06 and abs(q[:, 0].mean()) < .05: root = q[q[:, 1] > q[:, 1].max() - .004].mean(0); a = s.Pb[s.hair & ~m & (s.Pb[:, 2] < -.05) & (s.Pb[:, 1] < 1.50)]; s.slide[m] = a[np.linalg.norm(a - root, axis=1).argmin()] + (0, .010, .004) - root

def turned(V0, V1, N0, F):
    """모양이 바뀐 만큼 법선을 돌린다"""
    q = weld(V0); n = q.max() + 1
    def vn(V): f = fnormal(V, F); a = np.zeros((n, 3)); [np.add.at(a, q[F[:, i]], f) for i in range(3)]; return (a / (np.linalg.norm(a, axis=1)[:, None] + 1e-15))[q]
    a, c = vn(V0), vn(V1); v = np.cross(a, c); d = (a * c).sum(1)[:, None]; r = N0 * d + np.cross(v, N0) + v * ((v * N0).sum(1)[:, None] / (1 + d + 1e-6)); return r / (np.linalg.norm(r, axis=1)[:, None] + 1e-9)

def shape(B, id):
    D = sum(w * B.b.morph[n] for n, w in SHAPE[id].items())[B.hv] * 1e3; D = (D - D[B.front].mean(0)) * B.fade[:, None]; fu = np.zeros_like(B.H); fu[B.hv] = D; d = (fu[B.at] * B.bw[..., None]).sum(1); H = B.H[B.hv]; Pm = (B.P - O) * 1e3; ex = EXTRA[id]
    for k in ('le', 're'): X = H[B.lid[k]]; Y = X + D[B.lid[k]]; a, c = X.mean(0), Y.mean(0); z = ((X - a) * (Y - c)).sum() / ((X - a) ** 2).sum(); m = B.lab == k; d[m] = (Pm[m] - a) * z + c - Pm[m]   # 눈알은 눈꺼풀을 따라 옮기고 키운다
    d[B.lab == 'mouth'] = 0, *ex['teeth']; sk = B.lab == 'skin'; f = B.F[sk[B.F].all(1)]; k = weld(B.P); n = k.max() + 1; e = k[np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]])]; G = coo_matrix((np.ones(2 * len(e)), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (n, n)).tocsr(); G.data[:] = 1; deg = np.maximum(A(G.sum(1)).ravel(), 1)
    un = lambda V: (lambda x: x / (np.linalg.norm(x, axis=1)[:, None] + 1e-15))(fnormal(V, f)); st = [0, *B.mf.values()]; n0 = [un(B.P + v) for v in st]
    for _ in range(60):   # 어느 표정에서든 뒤집히는 면이 있으면 그 둘레를 고르게 편다
        bad = np.any([(un(B.P + d / 1e3 + v) * q).sum(1) < .02 for v, q in zip(st, n0)], 0)
        if not bad.any(): break
        a = np.zeros((n, 3)); a[k[sk]] = d[sk]; i = np.unique(k[f[bad]]); i = np.unique(np.r_[i, G[i].indices]); a[i] = .5 * a[i] + .5 * ((G @ a) / deg[:, None])[i]; d[sk] = a[k[sk]]
    else: raise SystemExit(id + ': 뒤집힌 면이 남았다')
    P1 = B.P + d / 1e3; Pb = B.Pb + B.slide; Pb[B.hair] += (D[B.hi] * B.hw[..., None]).sum(1) / 1e3; fl = lambda a: a.ravel().tolist(); print('%s 얼굴이 움직인 거리 평균 %.2f 최대 %.2f mm' % (id, *(lambda q: (q.mean(), q.max()))(np.linalg.norm(d[sk & (Pm[:, 2] > -60) & (Pm[:, 1] > -112)], axis=1))))
    return dict(face=dict(pos=fl(P1), nrm=fl(turned(B.P, P1, B.Nf, B.F)), morph={q: fl(v * (ex['blink'] if q == 'blink' else 1)) for q, v in B.mf.items()}), body=dict(pos=fl(Pb), nrm=fl(np.where(B.hair[:, None], turned(B.Pb, Pb, B.Nb, B.Fb), B.Nb))))

# ───────────────────────── 그림 ─────────────────────────
lab_ = lambda bgr: cv2.cvtColor(bgr.astype(np.float32) / 255, cv2.COLOR_BGR2Lab)
hx = lambda h: lab_(A([[[int(h[i:i + 2], 16) for i in (5, 3, 1)]]]))[0, 0]
def ramp(t, cs): c = A([hx(q) for q in cs]); x = np.linspace(0, 1, len(cs)); return np.stack([np.interp(t, x, c[:, j]) for j in range(3)], -1)
def wave(x, step, seed): r = np.random.default_rng(seed).random(4096); q = x / step + 2048; i = np.floor(q).astype(int); t = q - i; t = t * t * (3 - 2 * t); return r[i % 4096] * (1 - t) + r[(i + 1) % 4096] * t   # 0..1의 부드러운 결
SKIN, EYE, MOUTH, HAIR, HAND = 1, 2, 3, 4, 5

class Map:
    """그림의 점마다: 3D 자리, 법선, 임자. 그리고 사람마다 똑같이 쓰는 밑그림(머리카락·눈썹을 지운 살갗)"""
    def __init__(s, B):
        s.P = np.zeros((N, N, 3)); s.Nr = np.zeros((N, N, 3)); s.G = np.zeros((N, N), int); s.ear, s.shut = np.zeros((N, N)), np.zeros((N, N)); f, g = B.o['face'], B.o['body']; lab = B.lab[B.F[:, 0]]
        k = weld(B.Pb); fb = k[B.Fb]; cc = connected_components(coo_matrix((np.ones(fb.size), (fb.ravel(), fb[:, [1, 2, 0]].ravel())), (k.max() + 1,) * 2), directed=False)[1][fb[:, 0]]; far = np.zeros(cc.max() + 1); np.maximum.at(far, cc, np.abs(B.Pb[B.Fb][..., 0]).max(1))
        s.ras(B.P, B.Nf, f['uv'], B.F, np.select([lab == 'skin', np.isin(lab, ['le', 're'])], [SKIN, EYE], MOUTH), dict(ear=B.ear, shut=np.linalg.norm(B.mf['blink'], axis=1) * 1e3)); s.ras(B.Pb, B.Nb, g['uv'], B.Fb, np.where(B.hair[B.Fb].all(1), HAIR, np.where(far[cc] > .70, HAND, 9)))
        s.T = B.T; s.L = lab_(B.T); s.eyes = [(lambda p: ((p.min(0) + p.max(0)) / 2, np.ptp(p[:, 1]) / 2))(B.P[B.lab == k]) for k in ('le', 're')]; s.under()
    def ras(s, V, Nr, uv, F, own, more={}):
        U = A(uv, float).reshape(-1, 2) * N
        for f, o in zip(F, own):
            a = U[f]; u0 = np.maximum(np.floor(a.min(0) - 1).astype(int), 0); u1 = np.minimum(np.ceil(a.max(0) + 1).astype(int), N); X, Y = np.meshgrid(np.arange(u0[0], u1[0]) + .5, np.arange(u0[1], u1[1]) + .5); ar = (a[1, 0] - a[0, 0]) * (a[2, 1] - a[0, 1]) - (a[2, 0] - a[0, 0]) * (a[1, 1] - a[0, 1])
            if abs(ar) < 1e-9: continue
            w1 = ((X - a[0, 0]) * (a[2, 1] - a[0, 1]) - (a[2, 0] - a[0, 0]) * (Y - a[0, 1])) / ar; w2 = ((a[1, 0] - a[0, 0]) * (Y - a[0, 1]) - (X - a[0, 0]) * (a[1, 1] - a[0, 1])) / ar; w = np.stack([1 - w1 - w2, w1, w2], -1); q = (slice(u0[1], u1[1]), slice(u0[0], u1[0]))
            ins = (w >= -1e-6).all(-1); m = ins | ((w >= -.9 / np.sqrt(abs(ar) + 1e-9)).all(-1) & (s.G[q] == 0)); w = np.clip(w, 0, 1); w /= w.sum(-1, keepdims=True); s.P[q][m] = (w @ V[f])[m]; s.Nr[q][m] = (w @ Nr[f])[m]; s.G[q][m] = o
            for k, v in more.items(): getattr(s, k)[q][m] = (w @ v[f])[m]
    def under(s):
        E = s.E = (s.P - O) * 1e3; X, Y, Z = s.X, s.Y, s.Z = np.abs(E[..., 0]), E[..., 1], E[..., 2]; L = s.L; T = s.T.astype(float); skin = s.skin = s.G == SKIN; s.hair = s.G == HAIR; s.hand = s.G == HAND
        s.deg = np.degrees(np.arctan2(np.abs(s.P[..., 0]), s.P[..., 2] + .038)); s.up = (s.P[..., 1] - np.interp(s.deg, *HAIRLINE)) * 1e3; ear = s.earw = skin * sm(1.2, 3., s.ear); s.cloth = (skin & (s.P[..., 1] < 1.37)) * (1 - sm(.24, .32, (T[..., 2] - T[..., 0]) / np.maximum(T[..., 2], 1)))
        eye = (X < 53) & (Y > -16) & (Y < 13) & (Z > -50); i = np.nonzero(skin); p, c = E[i], L[i]; s.med = med = np.median(c[(X[i] < 60) & (Y[i] > 30) & (s.up[i] < -15)], 0)
        ok = (s.up[i] < -3) & (c[:, 0] > med[0] - 19) & (c[:, 1] > 6) & (s.cloth[i] < .1) & (ear[i] < .1) & ~((X[i] < 58) & (Y[i] > -14) & (Y[i] < 30) & (Z[i] > -45)) & ~((X[i] < 32) & (Y[i] < -30) & (Y[i] > -84) & (Z[i] > -10))
        d, j = cKDTree(p[ok]).query(p, k=160, workers=2); w = np.exp(-(d / 11.) ** 2) + 1e-9; S = s.S = L.copy(); S[i] = (c[ok][j] * w[..., None]).sum(1) / w.sum(1)[:, None]; rel = S[..., 0] - L[..., 0]   # S: 둘레의 깨끗한 살빛
        head = skin & (s.P[..., 1] > 1.395) & (ear < .5) & ~eye
        k = np.maximum.reduce([sm(42, 56, X) * sm(-100, -85, Y) * (Z > -95) * .9, (X > 34) * (Z > -60) * (Y < -20) * (Y > -85) * sm(2.5, 6, np.abs(rel)), (Y > 30) * .8, sm(-60, -45, s.up) * sm(1, 6, rel) * (X > 40), (s.up > -34) * sm(1, 5, rel) * (Y > 20), (s.deg > 60) * (s.up > -14) * 1.0]) * head
        brow = head * sm(63, 55, X) * sm(8, 14, Y) * (Y < 38) * (Z > -52); k = np.maximum(k, brow * np.where(X < 9, .65, .97)); R = L * (1 - k[..., None]) + S * k[..., None]
        g = lambda q: ndi.gaussian_filter(q, 9); nk = skin & (s.P[..., 1] > 1.30) & (s.P[..., 1] < 1.408) & (s.cloth < .3) & (s.P[..., 2] > -.06); bl = np.stack([g(L[..., j] * nk) / np.maximum(g(nk * 1.0), 1e-3) for j in range(3)], -1); kn = (ndi.gaussian_filter(nk * .85 * sm(.06, .02, np.abs(s.P[..., 1] - 1.355)), 3) * nk)[..., None]; R = R * (1 - kn) + bl * kn   # 목 옆의 딱딱한 그늘
        t = sm(-14, 0, Y); fl, cq = 24 - 13 * t, .4 - .22 * t; Q = R.copy(); Q[..., 0] = np.maximum(R[..., 0], med[0] - fl + (R[..., 0] - med[0] + fl) * cq); Q[..., 1] = med[1] + 3 + .35 * (R[..., 1] - med[1]); Q[..., 2] = med[2] + .35 * (R[..., 2] - med[2]); e = ((ear > .02) | ((X > 74) & (Y > -62) & (Y < 13) & (Z < -58) & skin))[..., None]; s.R = np.where(e, Q, R)   # 귀에 묻은 옛 머리색
        w = (skin * sm(1.5, 4.5, s.shut) * (Y > -12) * (X < 56))[..., None]; s.R = s.R * (1 - w * .8) + (S + A([-9., 2.5, 1.])) * w * .8   # 감았을 때 드러나는 눈꺼풀: 바탕에서는 거의 검다
        s.lip = (skin & (X < 32) & (Y < -54) & (Y > -86) & (Z > -14)) * sm(4, 14, L[..., 1] - S[..., 1]); s.wisps()
    def wisps(s):
        """이마선·관자놀이·귀 앞의 잔머리: 가닥마다 길이가 다르고 끝이 옅어진다"""
        sg = np.sign(s.E[..., 0]); a = s.deg * sg * 1.6; lean = np.interp(s.deg, [0, 12, 35, 60, 110], [.15, .5, 1.0, .8, .3]); q = a + lean * sg * s.up   # 뒤로 빗어 넘긴 결
        ln = np.interp(s.deg, [0, 20, 34, 44, 52, 62, 72, 100, 125, 180], [7, 15, 42, 56, 64, 66, 52, 54, 44, 36]); n = .6 * wave(q, 13., 31) + .28 * wave(q, 6., 32) + .12 * wave(q, 2.6, 33); ln = ln * (.60 + .75 * n); t = np.clip((s.up + ln) / ln, 0, 1)
        fine = .6 * wave(q, 4.2, 14) + .4 * wave(q, 2.7, 15); w = sm(0, .85, t) * (.62 + .70 * fine * (1 - t) + .38 * t); s.wisp = np.clip(w, 0, 1) * np.interp(s.deg, [0, 20, 45, 180], [.95, .93, .90, .95]) * s.skin * sm(1.395, 1.425, s.P[..., 1]) * (s.cloth < .5) * (1 - s.earw) ; s.fine = fine
    def line(s, pts, w):
        """얼굴 앞면의 꺾은선에서 떨어진 거리(mm)로 그은 옅은 선, 양쪽에"""
        q = A(pts, float); d = np.full((N, N), 1e9)
        for a, b in zip(q[:-1], q[1:]): e = b - a; t = np.clip(((s.X - a[0]) * e[0] + (s.Y - a[1]) * e[1]) / (e @ e), 0, 1); d = np.minimum(d, np.hypot(s.X - a[0] - t * e[0], s.Y - a[1] - t * e[1]))
        return np.exp(-(d / w) ** 2) * (s.skin & (s.Z > -60) & (s.Nr[..., 2] > .05))

def paint(M, id):
    c = PAINT[id]; X, Y, Z, med, L, up = M.X, M.Y, M.Z, M.med, M.L, M.up; R = M.R.copy(); body = (M.skin | M.hand) * (1 - M.cloth); add = lambda k, v: R.__iadd__(k[..., None] * A(v, float))
    ck = M.skin * sm(24, 40, X) * sm(-78, -60, Y) * sm(2, -14, Y) * (Z > -75); a = R[..., 1] - med[1]; R[..., 1] = med[1] + a * np.where((ck > 0) & (a > 0), 1 - (1 - c['blush']) * ck, 1.); R[..., 0] -= np.minimum(np.where(ck > 0, R[..., 0] - med[0], 0), 0) * (1 - c['blush']) * ck * .6   # 볼의 붉은 기
    if c.get('lines'):   # 마흔 끝자락의 옅은 주름
        ln = M.line; k = ln([(17.5, -41), (24, -49), (30.5, -60), (32, -67)], 1.7) * 7 + ln([(28, -70), (28, -78)], 1.5) * 4 + ln([(18, -11.5), (28, -14.5), (39, -12.5)], 1.5) * 4.5 + ln([(49, 1), (57, 4)], 1.) * 4.5 + ln([(49.5, -2.5), (58, -3.5)], 1.) * 4.5 + ln([(48.5, -6), (56, -10)], 1.) * 4 + sum(ln([(0, y), (20, y + 1.5), (36, y - 1)], 1.2) * 3 for y in (45, 56)); add(k, (-1, .18, -.05))
    add(body, c['skin']); add(M.lip, c['lip']); lo, hi = np.percentile(L[..., 0][M.hair], [4, 97]); t = np.clip((L[..., 0] - lo) / (hi - lo), 0, 1); H = ramp(t, c['hair']); W = ramp(.30 + .34 * M.fine + .16 * sm(-2, 5, up), c['hair'])
    if c.get('grey'): s = ndi.gaussian_filter(np.random.default_rng(3).standard_normal((N, N)), (5, 2)); q = sm(.2, 1.4, s / s.std())[..., None] * .7; H = H * (1 - q) + ramp(t, c['grey']) * q   # 덜 센 가닥
    w = M.wisp[..., None]; R = R * (1 - w) + W * w; R[M.hair] = H[M.hair]
    col, y0, y1, y2, th, al = c['brow']; x = np.clip((X - 11) / 41, 0, 1); mid = np.interp(x, [0, .28, .6, .82, 1], [y0, y0 + (y1 - y0) * .62, y1, y1 - (y1 - y2) * .42, y2]); half = th * np.interp(x, [0, .15, .5, .8, 1], [.80, 1., .95, .62, .30]); hr = wave(X * 1.0 + (Y - mid) * -.9, 1.7, 21)
    d = np.abs(Y - mid) / half; k = np.exp(-d ** 2.4 * .9) * sm(8.5, 15, X) * sm(54, 47, X) * (M.skin & (Z > -52)) * al * (.78 + .34 * hr); k = np.clip(k, 0, 1)[..., None]; R = R * (1 - k) + hx(col) * k
    for s, (ce, r) in zip((1, -1), M.eyes): d = np.hypot(M.P[..., 0] - ce[0], M.P[..., 1] - ce[1]) / r; w = ((M.G == EYE) & (M.P[..., 0] * s > 0)) * sm(.55, .50, d) * sm(.19, .24, d) * sm(88, 76, L[..., 0]); R = R * (1 - w[..., None]) + ramp(np.clip((L[..., 0] - 18) / 50, 0, 1), c['iris']) * w[..., None]
    out = cv2.cvtColor(R.astype(np.float32), cv2.COLOR_Lab2BGR).clip(0, 1) * 255; own = np.isin(M.G, [SKIN, EYE, HAIR, HAND]); K = M.T.astype(float); K[own] = out[own]; _, (i, j) = ndi.distance_transform_edt(M.G == 0, return_indices=True); m = own[i, j] & (M.G == 0); K[m] = K[i, j][m]; return K.round().astype(np.uint8)

if __name__ == '__main__':
    ids = [a for a in (sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]) if a in PAINT] or list(PAINT); os.makedirs(TMP, exist_ok=True); B = Base(); M = Map(B)
    for id in ids: json.dump(shape(B, id), open(TMP + id + '.json', 'w')); cv2.imwrite(TMP + id + '.png', paint(M, id)); subprocess.run(['node', BD.ROOT + '/tools/variant.mjs', 'put', 'npc_folk_a', TMP, id], check=True)
