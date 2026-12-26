"""무음병 — 얼굴 자리에 온쉼표 구멍이 뚫린, 찢어진 연미복의 병사. 주인공 치수(1.78m)로 짓고 마지막에 1.85m로 키운다"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from char import *
from char import flip_view
from garment import *
from wardrobe import *
from rig import Rig, setw, by_length, mixw

K = 1.85 / 1.78
INK, COAT, LIN, VEST, SHIRT, GOLD, TROU, SHOE = '#4d4a69', '#3b3853', '#221f2f', '#3a3441', '#a9a290', '#a3854f', '#35324a', '#26242f'
X = lambda m: np.abs(m.v[:, 0])

def body():
    h = BD.Human(gender=1, age=.5, muscle=.50, weight=.36, height=.5, proportions=.9, race='caucasian', targets={'neck/neck-scale-horiz-decr': .4})
    return h.pose(height=1.738, sole=.014, scale={'hand': (.98, .98), 'clavicle': (.87, .96), 'upperarm': (1.06, .88), 'lowerarm': (1.05, .90), 'spine_03': (1.0, .96), 'thigh': (1.0, .92), 'calf': (1.0, .84), 'foot': (1.04, 1.04)}, shift={'spine_03': (0, 0, -.022), 'Head': (0, .000, -.019), 'upperarm': (0, 0, -.012)})

# 머리: (높이, 반너비, 앞 z, 뒤 z)
ZS = .012   # 옆모습 cx의 z
HEAD = [(1.7800, .012, .040, -.012), (1.7755, .034, .064, -.034), (1.760, .0595, .085, -.056), (1.740, .076, .108, -.074), (1.720, .0835, .120, -.084), (1.700, .087, .126, -.089), (1.680, .087, .1275, -.0885), (1.660, .0855, .1265, -.083), (1.640, .0835, .1245, -.074), (1.620, .079, .1215, -.061), (1.600, .0725, .119, -.052), (1.580, .064, .1145, -.044), (1.560, .0535, .1095, -.022), (1.545, .042, .105, .010), (1.535, .027, .097, .042)]
SLOT = [(-.0600, 1.6645), (.0600, 1.6645), (.0600, 1.6440), (.0315, 1.6430), (.0275, 1.6170), (-.0275, 1.6170), (-.0315, 1.6430), (-.0600, 1.6440)]

def head(ch, b, sk):
    L = Loft([(y, w, zf, zb, 2.15) for y, w, zf, zb in HEAD], zc=None); nu = 40; a = np.linspace(0, TAU, nu, endpoint=False); y = np.r_[1.7795, 1.7755, 1.767, 1.752, 1.734, 1.716, 1.700, 1.683, 1.6645, 1.644, 1.630, 1.617, 1.604, 1.590, 1.572, 1.556, 1.544, 1.536]
    G = np.stack([L(a, np.full(nu, v)) for v in y]); m = grid(G, closed_u=True); m = m.flip() if ((m.v - G.mean((0, 1))) * m.normals()).sum() < 0 else m; top, bot = cap_to(G[0], (0, 1.7805, .014), (0, 1, 0)), cap_to(G[-1], (0, 1.532, .072), (0, -1, 0)); m = weld(join([Mesh(x.v, x.f) for x in (m, top, bot)]), 1e-6); m = orient(m)
    for _ in range(1): m = subdiv(m)
    m.uv = None; S = Surface(m); P = A(SLOT, float); q = m.v; d = seg_dist(q[:, :2], P); d = np.where(inside(q[:, :2], P), -d, d); d = np.where(q[:, 2] > .05, d, 1.0); h = clip(m, d, snap=.2); edge_dist(h); h.uv = None; ch.add('head', setw(deci(h, 1300), Head=1.0), dict(c=INK, lo='#24223a', hi='#8f8ba8', k=.10, top=.35), dens=1.25, fix=False)
    # 구멍 속: 안으로 좁아지는 벽과 깊은 어둠
    Q = outline(P, .012); f = S.front(Q[:, 0], Q[:, 1]); c = P.mean(0); rows = [f + (0, 0, .0005), f - (0, 0, .020)]; k = f.copy(); k[:, :2] = c + (f[:, :2] - c) * .82; k[:, 2] = .066; rows.append(k); w = grid(np.stack(rows)[::-1], closed_u=True); w = Mesh(w.v, w.f); cp = tess(k); cp = Mesh(cp.v, cp.f); cp = cp.flip() if cp.normals()[:, 2].mean() < 0 else cp
    o = w.normals(); i = ((c - w.v[:, :2]) * o[:, :2]).sum(); w = w.flip() if i < 0 else w; v = join([w, cp]); ch.add('hole', setw(v, Head=1.0), dict(c='#0b0912', lo='#050409', hi='#1a1524', k=.05), dens=.5, fix=False, cover=0)
    # 금빛 테
    e = S.front(Q[:, 0] * 1.0, Q[:, 1]); r = sweep(e + (0, 0, .0006), .0032, .0030, sec=ellipse(6, 3.0), closed=True, up=(0, 0, 1)); ch.add('rim', setw(r, Head=1.0), dict(c=GOLD, lo='#4b3a22', hi='#e0c78a', k=.2, ao=.4), dens=1.1, lod=.6)
    # 목
    nk = wear(sk, lambda m: np.minimum(np.minimum(np.minimum(1.560 - .40 * m.v[:, 2] - m.v[:, 1], .092 - m.v[:, 2] + 2.0 * np.maximum(1.47 - m.v[:, 1], 0)), .118 - X(m)), m.v[:, 1] - np.where(m.v[:, 2] > .0, 1.33, 1.44) - .0), off=.001, it=3); q = nk.v; q[:, 2] = np.where(q[:, 2] < -.02, lerp(q[:, 2], np.maximum(q[:, 2], -.046), smooth(1.50, 1.545, q[:, 1])), q[:, 2]); nk = deci(nk, 620); ch.add('neck', dress(nk, sk), dict(c=INK, lo='#201e33', hi='#7b7795', k=.10), dens=.9, fix=False)

def build():
    b = body(); sk = skin(b); P = b.P; ch = Char('husk', Rig(b), tex=1024); R = ch.rig; add = ch.add
    xH, xE, xS, yA = P['hand_l'][0], P['lowerarm_l'][0], P['upperarm_l'][0], P['upperarm_l'][1]; W0 = 1.036; ch.log('치수', b.marks())
    # ── 바지: 곧고 헐렁한 통, 해진 끝단 ──
    def leg_off(m): y = m.v[:, 1]; return .009 + .008 * smooth(.95, .75, y) + .005 * smooth(.62, .50, y) + .014 * smooth(.32, .14, y)
    tr = wear(sk, lambda m: np.minimum(W0 + .01 - m.v[:, 1], m.v[:, 1] - .104 - rag(np.arctan2(m.v[:, 0] - np.sign(m.v[:, 0]) * .11, m.v[:, 2] + .03) * .05 + np.sign(m.v[:, 0]), 3, .022, .02)), off=leg_off, it=60); tr = thicken(deci_w(tr, 2700, sk), .004, .03); add('trousers', tr, dict(c=TROU, inner=LIN, d=(0, -1, 0), k=.12), dens=.62, fix=False); ST = Surface(tr)
    # ── 조끼 ──
    def vest_cut(m):
        x, y, z = X(m), m.v[:, 1], m.v[:, 2]; hem = y - np.interp(x, [0, .004, .042, .14, .2], [1.022, 1.018, .968, 1.012, 1.03]); return np.minimum(np.minimum(hem, .175 - x), np.minimum(np.where(y > 1.280, x - np.interp(y, [1.280, 1.41, 1.46], [0, .050, .066]), 1.0), np.minimum(1.455 - y, z + .01)))
    vest = wear(sk, vest_cut, off=.0115, it=18); vest = thicken(deci_w(vest, 700, sk), .004, .02); SV = Surface(vest); add('vest', vest, dict(c=VEST, inner=LIN, k=.12, seam=.006), fix=False, dens=.95)
    # ── 셔츠: 풀어 헤친 깃 ──
    sf = wear(sk, lambda m: np.minimum(np.minimum(m.v[:, 1] - 1.20, 1.475 - m.v[:, 1]), np.minimum(np.minimum(.095 - X(m), m.v[:, 2] - .02), np.where(m.v[:, 1] > 1.415, X(m) - np.interp(m.v[:, 1], [1.415, 1.475], [0, .050]), 1.0))), off=.0065, it=8); add('shirt', thicken(deci_w(sf, 260, sk), .003, .012), dict(c=SHIRT, lo='#5d5866', k=.10), dens=.8, fix=False)
    SK_ = Surface(take(sk, np.nonzero((sk.v[sk.f][:, :, 1] > 1.38).all(1) & (np.abs(sk.v[sk.f][:, :, 0]) < .16).all(1) & ((sk.v[sk.f][:, :, 1] < 1.52) | (sk.v[sk.f][:, :, 2] < .06)).all(1))[0]))
    add('collar', fold_collar(sk, [(lambda q: 1.476 + .030 * q, .004), (lambda q: 1.516 + .036 * q, .008), (lambda q: 1.522 + .036 * q, .013), (lambda q: 1.468 + .058 * q, lambda q: .020 + .010 * (1 - q))], a0=34, n=20, th=.0025, S=SK_), dict(c=SHIRT, lo='#5d5866', hi='#d6cfb9', k=.08), dens=.9)
    # ── 풀린 나비넥타이 ──
    SH = Surface(join([Mesh(q.v, q.f) for q in (sf, vest)])); out = []
    for s in (1, -1):
        y = np.linspace(1.474, 1.326, 9); x = s * np.interp(y, [1.326, 1.365, 1.42, 1.474], [.026, .031, .040, .056]); p = SH.front(x, y); p[:, 2] = ndi.gaussian_filter1d(p[:, 2], 1.5, mode='nearest') + .007; p[0, 2] -= .004; G, N = ribbon(p, (1, 0, -.12 * s), [.009, .013, .0195, .0205, .011, .010, .0215], n=11, folds=1.0, amp=.002, seed=3 + s, nu=5); out.append(orient(shell(G[::-1], .003)))
    add('bow', dress(join(out), sk), dict(c='#302d43', lo='#181624', hi='#5a5675', k=.12), dens=.9)
    # ── 연미복 ──
    edge = lambda y: np.interp(y, [1.0, 1.020, 1.126, 1.237, 1.35, 1.46, 1.52], [.075, .073, .059, .056, .060, .066, .066])
    def coat_cut(m):
        x, y, z = X(m), m.v[:, 1], m.v[:, 2]; arm = (x > .16) & (y > 1.2); hem = y - (1.020 + (W0 + .024 - 1.020) * smooth(.073, .140, x) + rag(x + m.v[:, 0], 5, .012, .018)); front = np.where(z > .0, x - edge(y), 1.0); neck = np.where(x < .13, 1.500 - y + .030 * smooth(.02, -.04, z), 1.0); end = xH - .016 - x - rag(np.arctan2(y - P['hand_l'][1], z - P['hand_l'][2]) * .045 + np.sign(m.v[:, 0]) * 3, 7, .020, .022); return np.minimum(np.where(arm, 1.0, np.minimum(hem, front)), np.minimum(neck, end))
    def coat_off(m):
        x, y = X(m), m.v[:, 1]; a = smooth(xS, xS + .07, x) * (y > 1.2); return .016 + a * (.002 + .005 * smooth(xE + .12, xE - .05, x) + .010 * smooth(xE, xH, x)) + .003 * smooth(1.22, 1.06, y) * (1 - a) + .027 * smooth(.055, .10, x) * smooth(.225, .155, x) * smooth(1.40, 1.44, y) + .013 * smooth(-.02, -.07, m.v[:, 2]) * smooth(1.05, 1.20, y) * smooth(1.50, 1.42, y) * (1 - a)
    coat = wear(sk, coat_cut, off=coat_off, it=20); coat = deci_w(coat, 3300, sk); smooth_w(coat, 2); epaulet(coat, P, x1=.245); coat = thicken(coat, .005, .022); SC_ = Surface(coat); full = wear(sk, lambda m: np.minimum(np.minimum(m.v[:, 1] - 1.0, 1.52 - m.v[:, 1]), .30 - X(m)), off=coat_off, it=20); SF_ = Surface(full); add('coat', coat, dict(c=COAT, inner=LIN, k=.13, seam=.007), fix=False, dens=1.12)
    fc = smooth_fn(lambda x, y: SF_.front(x, y), .008)
    for s in (1, -1):
        lp = [(.057, 1.120), (.068, 1.165), (.095, 1.243), (.121, 1.311), (.138, 1.368), (.158, 1.4255), (.108, 1.4245), (.070, 1.440), (.0615, 1.352), (.0575, 1.237)]; m = panel(fc, outline([(x * s, y) for x, y in lp], .020), th=.004, off=.0045, h=.03); add('lapel%+d' % s, dress(m, sk), dict(c='#413e5b', k=.12, seam=.005, hi='#6a6788'), dens=1.0)
    add('coatcollar', fold_collar(sk, [(lambda q: 1.480 + .025 * q, .017), (lambda q: 1.482 + .060 * q, .020), (lambda q: 1.488 + .060 * q, .025), (lambda q: np.interp(q, [.19, .32, .5, 1], [1.438, 1.476, 1.494, 1.499]), .0075)], rmax=(lambda q: np.interp(q, [.19, .30, .42, .6, 1], [.170, .150, .130, .124, .2])), a0=52, n=20, th=.004, S=Surface(take(full, np.nonzero((np.abs(full.v[full.f][:, :, 0]) < .17).all(1))[0]), SK_.m)), dict(c='#413e5b', inner=LIN, k=.12, seam=.005, hi='#6a6788'), dens=1.0)
    # ── 꼬리 ──
    tails(ch, b, sk, SC_, W0, ST)
    # ── 셔츠 소매 끝과 손 ──
    for s, sd in ((1, '_l'), (-1, '_r')):
        ax = lambda x: A([[s * a, *lerp(P['lowerarm_l'][1:], P['hand_l'][1:], (a - xE) / (xH - xE))] for a in x]); S0 = Surface(take(sk, np.nonzero((sk.v[sk.f][:, :, 0] * s > xE).all(1) & (ws(sk, 'thumb*')[sk.f].max(1) < .2))[0])); c2 = tube(S0, ax(np.linspace(xH + .022, xH - .030, 3)), [.012, .012, .010], n=14, r=.10, th=.003); add('shirtcuff' + sd, dress(orient(c2), sk), dict(c=SHIRT, lo='#5d5866', k=.08), dens=.8, lod=.6)
    hands(ch, sk, b, dict(c=INK, lo='#24223a', hi='#8b87a6', k=.10), n=760, x0=-.004, dens=1.05); grips(ch, b)
    # ── 왼팔에 감긴 끊어진 현 ──
    s0 = Surface(take(coat, np.nonzero((coat.v[coat.f][:, :, 0] > xE + .02).all(1))[0])); ax = lambda a: A((a, *lerp(P['lowerarm_l'][1:], P['hand_l'][1:], (a - xE) / (xH - xE)))); L = []
    q = ax(xH - .085) + (0, -.05, .03); L.append(sweep(spline([q + (0, .02, .008), q + (.03, -.02, .022), q + (.09, -.045, .020), q + (.16, -.052, .012), q + (.225, -.038, .024)], 10), np.linspace(.0026, .0014, 10), n=4)); add('string', setw(join(L), lowerarm_l=1.0), dict(c='#8f866f', lo='#4a4438', hi='#cfc5a8'), dens=.6, lod=.3)
    # ── 가슴 주머니의 접힌 악보 ──
    f = lambda x, y: fc(x, y); m = join([panel(f, outline(q, .03), th=.002, off=o, h=.05) for q, o in (([(.126, 1.304), (.143, 1.341), (.156, 1.318), (.153, 1.304)], .006), ([(.140, 1.304), (.151, 1.334), (.175, 1.334), (.170, 1.306)], .009))]); add('score', dress(m, sk), dict(c='#b8b09a', lo='#6d6660', k=.06), dens=1.0, lod=.3, views=['front', 'left'])
    # ── 구두 ──
    for s, sd in ((1, '_l'), (-1, '_r')):
        f = shoe(sk, sd, top=.115, off=.006, tris_=520, extra=lambda p, k: sd_ell(p, (P['ball_l'][0] * k + .004 * k, .032, P['ball_l'][2] + .040), (.034, .024, .050))); add('shoe' + sd, f, dict(c=SHOE, hi='#8d8794', lo='#0e0d13', k=.10), dens=.85); add('sole' + sd, sole(f, sk, sd, th=.017, grow=.003, n=22), dict(c='#17151d', hi='#4a4652', k=.08), dens=.5, lod=.6)
    head(ch, b, sk); n = ch.tri_count(); ch.log('면 수', sum(n.values()), sorted(n.items(), key=lambda q: -q[1])[:20]); ch.scale(K); return ch, b, sk

def ban(n, c, bk):
    """검은 구멍은 머리에, 흰 천과 바탕색은 짙은 옷에 묻지 않게"""
    L = lum(c); g = smooth(.05, .11, c[:, 0] - c[:, 2])
    if n in ('head', 'neck'): return smooth(.09, .16, L) * (1 - g)
    if n.startswith('hand'): return (1 - smooth(.52, .62, L)) * (1 - g)
    if n in ('coat', 'coatcollar') or n.startswith(('tail', 'lapel')): return 1 - smooth(.50, .60, L)
    if n in ('trousers', 'vest', 'bow') or n.startswith(('shoe', 'sole')): return 1 - smooth(.42, .52, L)
    if n.startswith(('shirt', 'collar', 'score')): return smooth(.22, .34, L)
    return np.ones(len(c))
def deci_w(m, n, sk):
    """면을 줄이고 무게와 가장자리 거리를 다시 입힌다"""
    q = deci(m, n); dress(q, sk); return edge_dist(q)
def tails(ch, b, sk, SC_, W0, ST0):
    R = ch.rig; S = Surface(take(sk, np.nonzero((sk.v[sk.f][:, :, 1] > .25).all(1) & (np.abs(sk.v[sk.f][:, :, 0]) < .30).all(1))[0])); D = np.radians; nu, nv = 25, 11; u = np.linspace(0, 1, nu); t = np.linspace(0, 1, nv); a0 = D(78) + D(29) * smooth(0, 1.0, t) ** .9; a1 = D(179.6); th = a0[:, None] * (1 - u) + a1 * u; top = np.full(nu, W0 + .034)
    # 왼쪽과 오른쪽의 해진 끝이 다르다 (뒷모습의 x → 높이)
    xs = A([0, .025, .055, .084, .0935, .105, .123, .150, .187, .188, .196, .215]); BL = np.interp(np.linspace(1, 0, nu) ** 1.0 * .215, xs, [.478, .470, .492, .507, .545, .543, .540, .568, .620, .668, .652, .700]); xr = A([0, .025, .067, .068, .080, .098, .118, .150, .172, .186, .200, .215]); BR = np.interp(np.linspace(1, 0, nu) * .215, xr, [.478, .468, .506, .520, .628, .585, .544, .592, .632, .690, .655, .700])
    ys = [W0 - .01, .84, .68, .50]
    for s, sd, bot in ((1, '_l', BL), (-1, '_r', BR)):
        G = drape(S, th, top, bot, nv=nv, off=.030, slope=np.interp(u, [0, .3, .7, 1], [.17, .19, .19, .17]), c=(0, -.004), fold=lambda u, t: .010 * t ** .8 * np.cos(u * TAU * 1.9 + .2) * smooth(0, .25, t) * smooth(1.05, .85, u)); tt = np.linspace(1, 0, nv); g_ = (u ** 4)[None] * (.13 * smooth(.40, 1, tt))[:, None]; c_, s_ = np.cos(-g_), np.sin(-g_); G = np.stack([G[..., 0] * c_ + (G[..., 2] + .004) * s_, G[..., 1], -G[..., 0] * s_ + (G[..., 2] + .004) * c_ - .004], -1); TH = th[::-1]; ring = lambda i: np.stack([np.sin(TH[i]), 0 * u, np.cos(TH[i])], 1); q = SC_.around(TH[-1], top, (0, -.004), .5); G[-1] = q + ring(-1) * .0015
        for i, k in ((-2, .60), (-3, .18)): d = ring(i); Q = SC_.around(TH[i], top, (0, -.004), .5); G[i] = lerp(G[i], np.c_[(Q + d * .003)[:, 0], G[i][:, 1], (Q + d * .003)[:, 2]], k); f_ = ST0.around(TH[i], G[i][:, 1], (0, -.004), .5); rr = np.hypot(f_[:, 0], f_[:, 2] + .004) + .010; r1 = np.hypot(G[i][:, 0], G[i][:, 2] + .004); G[i][:, [0, 2]] = (G[i][:, [0, 2]] + (0, .004)) * np.maximum(1, rr / r1)[:, None] - (0, .004)
        m = orient(shell(G, .006)); m.n = None; mid = int(nu * .60); col = G[::-1, mid]; pts = A([[np.interp(-y, -col[:, 1], col[:, k]) if k != 1 else y for k in range(3)] for y in ys]); q = m if s > 0 else mir(setw(m, pelvis=1.0)); pt = pts * A((s, 1, 1)); ns = R.chain('x_coat', 'pelvis', pt, z=(0, 0, 1), side=sd, stiffness=.30, damping=.32, gravity=1.0, collide=['thigh' + sd, 'calf' + sd], radius=.085); y = q.v[:, 1]; setw(q, **by_length(ys[0] - y, [0, ys[0] - ys[1], ys[0] - ys[2], ys[0] - ys[3]], ns, root='pelvis', blend=.55))
        an = np.degrees(np.arctan2(np.abs(q.v[:, 0]), q.v[:, 2] + .004)); mixw(q, {'thigh' + sd: 1.0}, .55 * smooth(150, 92, an) * smooth(W0 - .04, W0 - .22, y)); k = smooth(W0 - .06, W0 + .01, y); mixw(q, dress(Mesh(q.v, q.f), sk).w, k); ch.add('tail' + sd, q, dict(c=COAT, inner=LIN, k=.13, seam=.006), bdens=.5, dens=.95)

POSE = RG.stand(74, fore=3, leg=1.4, curl=(22, 38, 28), toe=28)
for q in ('_l', '_r'): POSE['upperarm' + q] = rot('x', math.radians(9)) @ POSE['upperarm' + q]; POSE['lowerarm' + q] = rot('x', math.radians(-15)) @ POSE['lowerarm' + q]
U = 762 / K
FIT = [dict(name=n, yaw=y, cx=x, k=k) for n, y, x, k in (('front', 0, 417, 1.0), ('left', 90, 1045, .3), ('back', 180, 1684, 1.0))]
HAND = [(1030, 655), (1100, 640), (1135, 700), (1135, 870), (1090, 870), (1060, 920), (960, 920), (960, 790), (995, 745)]   # 옆모습의 손과 소매 끝
SLIT = [(930, 176), (1008, 176), (1008, 214), (985, 238), (930, 240)]   # 옆모습의 쉼표 구멍
GOLDS = [[(1000, 340), (1140, 330), (1175, 420), (1060, 480), (1050, 560), (1100, 700), (1040, 760), (990, 720), (960, 470)], [(1010, 650), (1140, 640), (1140, 880), (1080, 880), (1010, 720)]]
if __name__ == '__main__':
    mode = (sys.argv[sys.argv.index('--') + 1:] or ['fit'])[0]; reset(); ch, b, sk = build()
    if mode == 'shape':
        for p in ch.pieces: to_obj(p.name, p.mesh, p.mat['c'] if isinstance(p.mat, dict) else '#a3a2a6')
        shot(WORK + 'shots/husk_s1.png', [0, 40, 90, 180, 220], at=(0, .94, 0), size=2.05, w=560, h=860); shot(WORK + 'shots/husk_s2.png', [0, 45, 90, 180], at=(0, 1.56, 0), size=.74, w=700, h=760)
    else:
        ch.cull(); ch.atlas(ao=mode in ('paint', 'export')); ch.base()
        if mode == 'fit': ch.place('husk_turn', FIT, POSE, name='husk_fit', fixu=U)
        else:
            p, W, cx = flip_view('husk_turn', 860, 1230, 'husk_wide', GOLDS); V = FIT + [dict(name='right', yaw=-90, cx=cx(1045), k=.3)]
            ch.sheet(p, V, POSE, W=W, fixu=U, name='husk', guard=('hand', 'shirtcuff', 'string'), ban=ban, own=[(HAND, ('hand', 'shirtcuff', 'string', 'coat')), ([(W - (x - 860), y) for x, y in HAND], ('hand', 'shirtcuff', 'coat')), (SLIT, ('rim',)), ([(W - (x - 860), y) for x, y in SLIT], ('rim',))], side=(.62, .35)); ch.finish()
            if mode == 'export': ch.export(tris=14600, lod=.25, height=1.85, note='무음병')
            ch.look('husk_l1', (0, 40, 90, 180, 220), at=(0, .94, 0), size=2.05, pose=POSE, w=520, h=860, ss=1); ch.look('husk_l2', (0, 45, 90, 180), at=(0, 1.56, 0), size=.74, w=640, h=700, pose=POSE, ss=1)
