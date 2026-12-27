"""주인공 1판 — 보관본. 게임은 쓰지 않는다 (지금의 주인공은 hero.py, 2026-12-27에 바꿈)

완성된 모델은 archive/hero_v1/에 있다. 다시 구우면 dist/hero_v1.glb에 나오는데, dist에 두면 게임으로 함께 옮겨지니 치운다.
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from char import *
from garment import *
from wardrobe import *
from hair import Scalp, lock
from rig import Rig, setw, by_length, along_chain, mixw

FACE = {'eyes/eye-scale-incr': .35, 'nose/nose-scale-horiz-decr': .3, 'chin/chin-width-decr': .45, 'chin/chin-bones-decr': .25, 'head/head-invertedtriangular': .25, 'neck/neck-scale-horiz-decr': .45, 'cheek/cheek-bones-incr': .3, 'cheek/cheek-volume-decr': .15, 'ears/ear-scale-decr': .3, 'mouth/mouth-scale-horiz-incr': .12, 'head/head-age-decr': .2}
MORPH = {'blink': {'expression/units/caucasian/eye-left-closure': 1, 'expression/units/caucasian/eye-right-closure': 1}, 'mouth_open': {'expression/units/caucasian/mouth-open': .6}, 'smile': {'expression/units/caucasian/mouth-corner-puller': .7}}
NAVY, CRIM, LINING, IVORY, WHITE, TROU, BOOT, CUFFB, GLOVE, GOLD, SKIN, HAIR = '#232b3f', '#7f2429', '#6d2230', '#ddd0b0', '#e6e1d6', '#40372d', '#4c3326', '#6a4835', '#4e3427', '#ab8846', '#d9a27e', '#9b9a9e'
X = lambda m: np.abs(m.v[:, 0])

def body():
    h = BD.Human(gender=1, age=.40, muscle=.52, weight=.40, height=.5, proportions=.9, race='caucasian', targets=FACE)
    return h.pose(height=1.738, sole=.014, scale={'Head': (1.01, 1.00), 'hand': (.95, .97), 'clavicle': (.87, .96), 'upperarm': (1.10, .88), 'lowerarm': (1.07, .92), 'spine_03': (1.0, .96), 'thigh': (1.0, .95), 'calf': (1.0, .95), 'foot': (1.02, 1.02)}, shift={'Head': (0, .000, -.041)}, morphs=MORPH)

def build(look=False):
    b = body(); sk = skin(b); P = b.P; ch = Char('hero_v1', Rig(b), tex=2048); R = ch.rig; add = ch.add
    yN, yH, yP, yK, xH, xE, xS, yA = P['neck_01'][1], P['Head'][1], P['pelvis'][1], P['calf_l'][1], P['hand_l'][0], P['lowerarm_l'][0], P['upperarm_l'][0], P['upperarm_l'][1]
    ch.log('뼈 자리', dict(neck=yN, head=yH, pelvis=yP, knee=yK, hand=xH, elbow=xE, shoulder=(xS, yA)))
    W0 = 1.030                                     # 허리선
    # ── 바지 ──
    tr = wear(sk, lambda m: np.minimum(W0 + .02 - m.v[:, 1], m.v[:, 1] - .40), off=lambda m: .009 + .013 * smooth(.95, .75, m.v[:, 1]) + .004 * smooth(.62, .50, m.v[:, 1]), it=70)
    add('trousers', tr, dict(c=TROU, d=(0, -1, 0)), dens=.8, fix=False)
    # ── 조끼 ──
    def vest_cut(m):
        x, y, z = X(m), m.v[:, 1], m.v[:, 2]; hem = y - np.interp(x, [0, .006, .047, .142, .2], [1.030, 1.024, .984, 1.018, 1.034]); return np.minimum(np.minimum(hem, .175 - x), np.minimum(np.where(y > 1.278, x - np.interp(y, [1.278, 1.41, 1.46], [0, .052, .070]), 1.0), np.minimum(1.455 - y, z + .01)))
    vest = wear(sk, vest_cut, off=.0115, it=18); vest = thicken(vest, .004, .02); SV = Surface(vest)
    add('vest', vest, dict(c=IVORY, k=.06, seam=.006), fix=False)
    fv = smooth_fn(lambda x, y: SV.front(x, y))
    for s in (1, -1):
        lp = [(.004 * s, 1.279), (.030 * s, 1.292), (.066 * s, 1.340), (.080 * s, 1.392), (.060 * s, 1.402), (.032 * s, 1.345)]; m = panel(fv, outline(lp, .010), th=.003, off=.002, h=.014, flip=False); add('vlapel%+d' % s, dress(m, sk), dict(c=IVORY, k=.05, seam=.004))
    bt = []
    for y in (1.253, 1.206, 1.156, 1.105, 1.058): p = fv(A([0.001]), A([y]))[0]; bt.append(button(p + (0, 0, .001), (0, -.05, 1), .0072, .005, 10))
    # ── 셔츠 깃과 크라바트 ──
    sf = wear(sk, lambda m: np.minimum(np.minimum(m.v[:, 1] - 1.19, 1.47 - m.v[:, 1]), np.minimum(.095 - X(m), m.v[:, 2] - .02)), off=.0065, it=10); add('shirt', sf, dict(c=WHITE, lo='#9a9396', k=.06), dens=.5, fix=False)
    add('collar', collar(b, sk), dict(c=WHITE, lo='#a39c9c', k=.05), dens=.6); add('cravat', cravat(b, sk, SV), dict(c=WHITE, lo='#9a9396', k=.06), dens=.85)
    # ── 연미복 몸판과 소매 ──
    edge = lambda y: np.interp(y, [1.0, 1.033, 1.10, 1.206, 1.30, 1.411, 1.46, 1.52], [.066, .0635, .056, .050, .062, .078, .080, .070])
    def coat_cut(m):
        x, y, z = X(m), m.v[:, 1], m.v[:, 2]; arm = (x > .16) & (y > 1.2); hem = y - (W0 + .003 + .020 * smooth(.066, .142, x)); front = np.where(z > .0, x - edge(y), 1.0); neck = np.where(x < .13, 1.492 - y + .030 * smooth(.02, -.04, z), 1.0); return np.minimum(np.where(arm, 1.0, np.minimum(hem, front)), np.minimum(neck, xH - .018 - x))
    def coat_off(m):
        x, y = X(m), m.v[:, 1]; a = smooth(xS, xS + .07, x) * (y > 1.2); return .016 + a * (.001 + .005 * smooth(xE + .12, xE - .05, x) + .004 * smooth(xE, xH, x)) + .004 * smooth(1.22, 1.06, y) * (1 - a)
    coat = wear(sk, coat_cut, off=coat_off, it=20); smooth_w(coat, 2); epaulet(coat, P); coat = thicken(coat, .006, .022); SC_ = Surface(coat)
    full = wear(sk, lambda m: np.minimum(np.minimum(m.v[:, 1] - 1.0, 1.50 - m.v[:, 1]), .30 - X(m)), off=coat_off, it=20); SF_ = Surface(full)
    add('coat', coat, dict(c=NAVY, inner=LINING, k=.10, seam=.007), fix=False)
    # 소맷부리
    for s, sd in ((1, '_l'), (-1, '_r')):
        ax = lambda x: A([[s * a, P['lowerarm_l'][1] + (P['hand_l'][1] - P['lowerarm_l'][1]) * (a - xE) / (xH - xE), P['lowerarm_l'][2] + (P['hand_l'][2] - P['lowerarm_l'][2]) * (a - xE) / (xH - xE)] for a in x])
        x = np.linspace(xH + .022, xH - .074, 5); S1 = Surface(take(coat, np.nonzero((coat.v[coat.f][:, :, 0] * s > xE + .02).all(1) & (coat.attr['back'][coat.f].max(1) < .5))[0]))
        c1 = tube(S1, ax(x), [.021, .021, .019, .016, .012], n=26, r=.14, th=.005); c1 = orient(c1); add('cuff' + sd, setw(c1, **{'lowerarm' + sd: 1.0}), dict(c=NAVY, hi='#3d4a68', seam=.006, k=.09))
        S0 = Surface(take(sk, np.nonzero((sk.v[sk.f][:, :, 0] * s > xE).all(1) & (ws(sk, 'thumb*')[sk.f].max(1) < .2))[0])); x = np.linspace(xH + .032, xH - .010, 4); c2 = tube(S0, ax(x), [.0125, .012, .011, .010], n=22, r=.10, th=.0025); add('shirtcuff' + sd, dress(orient(c2), sk), dict(c=WHITE, lo='#9f999c', k=.05))
        q = Surface(c1); B = []
        for k in (xH - .003, xH - .035): o = ax([k])[0]; h_ = q.cast(o + (0, -.02, -.16), norm(A((0, .02, .16))), .3); B.append(button(h_ + (0, 0, -.001), norm(A((0, -.12, -1.0))), .0085, .005, 10))
    # 깃: 앞섶을 접어 젖힌 것
    fc = smooth_fn(lambda x, y: SF_.front(x, y), .008)
    for s in (1, -1):
        lp = [(.049, 1.196), (.078, 1.243), (.128, 1.318), (.1785, 1.394), (.150, 1.413), (.104, 1.417), (.076, 1.411), (.060, 1.30)]; m = panel(fc, outline([(x * s, y) for x, y in lp], .010), th=.005, off=.0045, h=.016); add('lapel%+d' % s, dress(m, sk), dict(c='#283149', k=.09, seam=.005, hi='#46536f'), dens=1.05); cl = [(.074, 1.413), (.106, 1.421), (.166, 1.427), (.136, 1.452), (.100, 1.462), (.074, 1.45)]; m = panel(fc, outline([(x * s, y) for x, y in cl], .010), th=.005, off=.0065, h=.016); add('coatcollar%+d' % s, dress(m, sk), dict(c='#191d2b', k=.07, seam=.005, hi='#343c52'), dens=1.0)
        B = [button(fc(A([x * s]), A([y]))[0] + (0, 0, .0005), (.1 * s, -.05, 1), .0105, .006, 12) for x, y in ((.127, 1.249), (.115, 1.190), (.108, 1.1325), (.1065, 1.077))]; pass
    # ── 꼬리 ──
    tails(ch, b, sk, SC_, W0, Surface(tr))
    # ── 허리띠 ──
    ST = Surface(tr); a = np.radians(np.linspace(-98, 98, 27)); q = ST.around(a, np.full(27, W0 - .040), (0, 0), .5); d = np.stack([np.sin(a), 0 * a, np.cos(a)], 1); bl = strap(ndi.gaussian_filter1d(q, 1.2, axis=0, mode='nearest'), d, .0235, .006, .002, n=10); add('belt', dress(bl, sk), dict(c='#6b472f', hi='#9a7049', seam=.004), dens=.9)
    p = ST.front(0.0, W0 - .040) + (0, 0, .010); bk = join([frame_loop(p, (1, 0, 0), (0, 1, 0), (0, 0, 1), .026, .024, .0032, n=20), sweep(A([p + (-.024, 0, .002), p + (.006, 0, .004)]), .0022, n=6)]); add('buckle', stiff(bk, sk), dict(c=GOLD, hi='#f4e2a8', lo='#5e4320'), dens=.9, lod=.4)
    # ── 장화 ──
    boots(ch, b, sk)
    # ── 장갑과 손가락 ──
    tipw = lambda m: ws(m, 'index_02*', 'middle_02*', 'ring_02*', 'pinky_02*', 'thumb_03*', 'index_03*', 'middle_03*', 'ring_03*', 'pinky_03*', 'index_04*', 'middle_04*', 'ring_04*', 'pinky_04*', 'thumb_04*')
    gl = wear(sk, lambda m: np.minimum(np.where(X(m) > xH - .010, 1.0, X(m) - (xH - .010)), .35 - tipw(m)), off=.0028, it=2, dmin=.0018); gl = dress(deci(gl, 2300), sk); edge_dist(gl); add('gloves', thicken(gl, .002, .003), dict(c=GLOVE, hi='#8a644a', k=.10, seam=.003), dens=1.05, fix=False)
    fg = wear(sk, lambda m: np.minimum(np.where(X(m) > xH, 1.0, -1), tipw(m) - .12), off=0.0, it=0); fg = dress(deci(take(fg, np.arange(len(fg.f))), 2300), sk); add('fingers', fg, dict(c=SKIN, lo='#a0604a', hi='#f6d0b0', k=.04), dens=1.15, fix=False)
    # ── 스카프 ──
    scarf(ch, b, sk, SC_, SV)
    # ── 머리 ──
    head(ch, b, sk)
    # ── 쥐는 자리 ──
    for s, sd in ((1, '_l'), (-1, '_r')):
        h_, k = P['hand' + sd], P['middle_01' + sd]; ix, pk = P['index_01' + sd], P['pinky_01' + sd]; d = norm(k - h_); side = norm((ix - pk) - d * ((ix - pk) @ d)); palm = norm(np.cross(d, side)) * s; palm = palm * (-1 if palm[1] > 0 else 1); c = lerp(h_, k, .80) + palm * .030; R.aim('x_grip' + sd, 'hand' + sd, c, side, -palm)
    n = ch.tri_count(); ch.log('면 수', sum(n.values()), sorted(n.items(), key=lambda q: -q[1])[:18]); return ch, b, sk

def ban(n, c, bk):
    """조각마다 받아들일 색: 스카프의 진홍은 스카프와 안감만, 머리카락은 살빛을 받지 않는다"""
    r, g, b = c[:, 0], c[:, 1], c[:, 2]; red = smooth(.66, .54, g / np.maximum(r, .02)) * smooth(1.05, 1.25, r / np.maximum(b, .02)) * smooth(.10, .18, r)
    if n.startswith(('scarf', 'tassel')): return np.maximum(smooth(1.35, 1.6, r / np.maximum(g, .02)), smooth(.13, .09, r))
    if n in ('hair', 'haircap'): return smooth(.34, .26, (r - b) / np.maximum(r, .02))
    if n.startswith('tail'): return np.where(bk > .5, 1.0, 1 - red)
    if n.startswith(('coat', 'lapel', 'cuff', 'flap', 'vest', 'vlapel', 'cravat', 'collar', 'shirt', 'trousers')): return 1 - red
    return np.ones(len(c))
def collar(b, sk):
    """세운 셔츠 깃: 앞이 열려 깃 끝이 턱 아래로 선다"""
    S = Surface(take(sk, np.nonzero((sk.v[sk.f][:, :, 1] > 1.40).all(1) & (np.abs(sk.v[sk.f][:, :, 0]) < .14).all(1))[0])); a = np.radians(np.linspace(26, 334, 26)); rows = []; f = smooth(.95, .45, np.minimum(a, TAU - a))
    for y, o, r_ in ((1.468, .004, .074), (1.502, .008, .076), (1.536, .012, .078)): d = np.stack([np.sin(a), 0 * a, np.cos(a)], 1); q = S.around(a, np.full(len(a), y), (0, -.004), .25) + d * o; rr = np.hypot(q[:, 0], q[:, 2] + .004); q[:, [0, 2]] = (q[:, [0, 2]] + (0, .004)) * np.minimum(1, r_ / rr)[:, None] - (0, .004); q[:, 1] += -.014 * np.cos(a) + (.016 * f if y > 1.53 else 0); rows.append(q)
    m = shell(np.stack(rows), .003); return dress(orient(m), sk)
def cravat(b, sk, SV):
    """목에 감은 흰 천과 앞가슴의 주름 장식"""
    c1 = cowl((0, 1.484, .002), .066, .070, .024, .012, n=22, m=7, tilt=.010, folds=2, seed=3); c2 = cowl((0, 1.514, -.004), .061, .063, .018, .010, n=22, m=7, tilt=.010, folds=2, seed=5); out = [c1, c2]; S = Surface(take(sk, np.nonzero((sk.v[sk.f][:, :, 1] > 1.10).all(1) & (np.abs(sk.v[sk.f][:, :, 0]) < .16).all(1))[0]))
    for k, (yt, yb, w, z, sd) in enumerate(((1.436, 1.292, .046, .012, 1), (1.428, 1.330, .040, .017, 2), (1.418, 1.356, .034, .021, 3))):
        n = 6; t = np.linspace(0, 1, n); y = lerp(yt, yb, t); p = S.front(0 * y, y); p[:, 2] = ndi.gaussian_filter1d(p[:, 2], 1.0) + z - .034 * smooth(.62, .12, t); G, N = ribbon(p, (1, 0, 0), [w * .6, w * .95, w * .8, w * .35], n=n, folds=2.6, amp=.0065, seed=sd, nu=11); G[:2, :, 2] = lerp(G[:2, :, 2], G[:2, :, 2].mean(1, keepdims=True), .85); G[..., 1] += .010 * np.cos(np.linspace(-1, 1, 11) * 4.2 + sd)[None] * t[:, None]; out.append(orient(shell(G[::-1], .003)))
    m = join(out); return dress(m, sk)

def tails(ch, b, sk, SC_, W0, ST0):
    """허리 뒤에서 갈라지는 긴 꼬리. 앞 가장자리는 옆구리에서 뒤로 비스듬히 물러난다. 안감은 진홍"""
    P = b.P; R = ch.rig; S = Surface(take(sk, np.nonzero((sk.v[sk.f][:, :, 1] > .25).all(1) & (np.abs(sk.v[sk.f][:, :, 0]) < .30).all(1))[0])); D = np.radians; nu, nv = 17, 17; u = np.linspace(0, 1, nu); t = np.linspace(0, 1, nv); a0 = D(78) + D(31) * smooth(0, 1.0, t) ** .9; a1 = D(179.6); th = a0[:, None] * (1 - u) + a1 * u
    thb = th[-1]; top = np.full(nu, W0 + .036); bot = .655 - .195 * clamp((np.sin(thb[0]) - np.sin(thb)) / np.sin(thb[0])) ** .90; bot[0] += .012; bot[-1] += .022; bot[-2] += .006
    G = drape(S, th, top, bot, nv=nv, off=.030, slope=np.interp(u, [0, .3, .7, 1], [.17, .19, .19, .17]), c=(0, -.004), fold=lambda u, t: .012 * t ** .8 * np.cos(u * TAU * 1.9 + .2) * smooth(0, .25, t) * smooth(1.05, .85, u)); tt = np.linspace(1, 0, nv); g_ = (u ** 4)[None] * (.17 * smooth(.36, 1, tt))[:, None]; c_, s_ = np.cos(-g_), np.sin(-g_); G = np.stack([G[..., 0] * c_ + (G[..., 2] + .004) * s_, G[..., 1], -G[..., 0] * s_ + (G[..., 2] + .004) * c_ - .004], -1)
    TH = th[::-1]; ring = lambda i: np.stack([np.sin(TH[i]), 0 * u, np.cos(TH[i])], 1); q = SC_.around(TH[-1], top, (0, -.004), .5); G[-1] = q + ring(-1) * .0015
    for i, k in ((-2, .72), (-3, .38), (-4, .12)): d = ring(i); Q = SC_.around(TH[i], top, (0, -.004), .5); G[i] = lerp(G[i], np.c_[(Q + d * .003)[:, 0], G[i][:, 1], (Q + d * .003)[:, 2]], k); f_ = ST0.around(TH[i], G[i][:, 1], (0, -.004), .5); rr = np.hypot(f_[:, 0], f_[:, 2] + .004) + .010; r1 = np.hypot(G[i][:, 0], G[i][:, 2] + .004); G[i][:, [0, 2]] = (G[i][:, [0, 2]] + (0, .004)) * np.maximum(1, rr / r1)[:, None] - (0, .004)
    m = orient(shell(G, .006)); m.n = None
    # 뼈: 꼬리 가운데를 따라 세 마디
    ys = [W0 - .01, .84, .68, .50]; mid = int(nu * .60); col = G[::-1, mid]; pts = A([[np.interp(-y, -col[:, 1], col[:, k]) if k != 1 else y for k in range(3)] for y in ys])
    for s, sd in ((1, '_l'), (-1, '_r')):
        q = m.copy() if s > 0 else mir(m); pt = pts * A((s, 1, 1)); ns = R.chain('x_coat', 'pelvis', pt, z=(0, 0, 1), side=sd, stiffness=.35, damping=.35, gravity=1.0, collide=['thigh' + sd, 'calf' + sd], radius=.085); y = q.v[:, 1]; w = by_length(ys[0] - y + .0, [0, ys[0] - ys[1], ys[0] - ys[2], ys[0] - ys[3]], ns, root='pelvis', blend=.55); setw(q, **w)
        # 허리선에서는 몸판과 같은 무게
        an = np.degrees(np.arctan2(np.abs(q.v[:, 0]), q.v[:, 2] + .004)); mixw(q, {'thigh' + sd: 1.0}, .55 * smooth(150, 92, an) * smooth(W0 - .04, W0 - .22, y)); k = smooth(W0 - .06, W0 + .01, y); body_ = dress(Mesh(q.v, q.f), sk).w; mixw(q, body_, k); ch.add('tail' + sd, q, dict(c=NAVY, inner=LINING, k=.11, seam=.008), glb='main', bdens=.8, dens=.95)
    for s in (1, -1):
        p = SC_.back(.0565 * s, W0 + .036) + (0, 0, -.004); pass
        ST = Surface(m if s > 0 else mir(m)); a = np.radians(np.linspace(76, 105, 9)) * s; rows = [ST.around(a, np.full(9, y), (0, -.004), .6) + np.stack([np.sin(a), 0 * a, np.cos(a)], 1) * o for y, o in ((W0 - .036, .010), (W0 - .008, .010), (W0 + .022, .007))]; f = orient(shell(np.stack(rows) if s > 0 else np.stack(rows)[:, ::-1], .004)); ch.add('flap%+d' % s, dress(f, sk), dict(c=NAVY, hi='#3d4a68', seam=.005))

def boots(ch, b, sk):
    P = b.P
    for s, sd in ((1, '_l'), (-1, '_r')):
        toe = lambda p, k: sd_ell(p, (P['ball_l'][0] * k + .004 * k, .034, P['ball_l'][2] + .040), (.036, .026, .050))
        f = shoe(sk, sd, top=.128, off=.0065, tris_=1100, extra=toe); ch.add('shoe' + sd, f, dict(c=BOOT, hi='#93694c', k=.10), dens=.85)
        so = sole(f, sk, sd, th=.015, y0=0.0, grow=.0015); hl = so.copy(); ch.add('sole' + sd, so, dict(c='#33241c', k=.08), dens=.5, lod=.6)
        sh = wear(sk, lambda m: np.minimum(np.where(m.v[:, 0] * s > 0, 1.0, -1.0), np.minimum(m.v[:, 1] - .098, .50 - m.v[:, 1])), off=lambda m: .015 - .006 * smooth(.17, .11, m.v[:, 1]) + .006 * smooth(.33, .42, m.v[:, 1]), it=18); S = Surface(sh); sh = edge_dist(clip(sh, .428 - sh.v[:, 1])); ch.add('shaft' + sd, thicken(sh, .004, .010), dict(c=BOOT, hi='#93694c', k=.10), dens=.85, fix=False)
        ca, an = P['calf' + sd], P['foot' + sd]; ax = lambda y: lerp(ca, an, (ca[1] - y) / (ca[1] - an[1])); ys = [.330, .347, .385, .425, .444]; c = tube(S, [ax(y) for y in ys], [.008, .010, .010, .009, .008], up=(0, 0, 1), n=26, r=.2, th=.006); ch.add('bootcuff' + sd, dress(orient(c), sk), dict(c=CUFFB, hi='#a97b5b', seam=.006, k=.10), dens=.9)
        SF = Surface(f); q, d = SF.ring(lerp(ax(.105), an, .2) + (0, -.004, .012), norm(A((0, 1.0, -.55))), (0, 0, 1), 30, .16); st = strap(ndi.gaussian_filter1d(q, 1.0, axis=0, mode='wrap'), d, .009, .005, .001, n=10, closed=True); ch.add('bootstrap' + sd, dress(orient(st), sk), dict(c='#4c3325', hi='#8a644a'), dens=.8, lod=.4)
        k = int(np.argmax(q[:, 0] * s + q[:, 2] * .25)); p, n_ = q[k], d[k]; T = norm(q[(k + 1) % 30] - q[k - 1]); bk = frame_loop(p + n_ * .006, T, np.cross(n_, T), n_, .012, .013, .0022, n=16); ch.add('bootbuckle' + sd, stiff(orient(bk), sk), dict(c=GOLD, hi='#f4e2a8', lo='#5e4320'), dens=.8, lod=.2)

def scarf(ch, b, sk, SC_, SV):
    P = b.P; R = ch.rig; yN = P['neck_01'][1]; sp = dict(c=CRIM, lo='#4e1420', hi='#c24a40', k=.13); S = Surface(join([Mesh(SC_.m.v, SC_.m.f), Mesh(SV.m.v, SV.m.f)]))
    def wn(m, k): return setw(m, **{'spine_03': k, 'neck_01': 1 - k})
    a = cowl((0, 1.464, -.006), .118, .116, .037, .025, n=44, m=16, tilt=.038, roll=.002, folds=3, amp=.20, seed=1, twist=2); ch.add('scarf1', wn(a, smooth(1.52, 1.42, a.v[:, 1]) * .5 + .5), {**sp, 'd': (1, 0, 0)}, dens=1.1)
    a = cowl((0, 1.499, -.008), .090, .092, .033, .024, n=40, m=16, tilt=.027, roll=.004, folds=3, amp=.20, seed=2, twist=-2); ch.add('scarf2', wn(a, .45 * np.ones(len(a.v))), {**sp, 'd': (1, 0, 0)}, dens=1.1)
    z = np.sin(np.linspace(0, math.pi, 24)) ** .45; a = cowl((.004, 1.452, .000), .124, .126, 0.034 * z + .002, .027 * z + .002, n=24, m=16, a0=-104, a1=88, tilt=.040, roll=.018, folds=3, amp=.20, seed=4, twist=1); ch.add('scarf3', wn(a, .85 * np.ones(len(a.v))), {**sp, 'd': (1, 0, 0)}, dens=1.1)
    # 앞자락: 왼쪽 가슴으로 늘어진다
    y = np.linspace(1.440, 1.214, 9); x = np.interp(y, [1.21, 1.32, 1.44], [.113, .112, .094]); p = S.front(x, y); p[:, 2] = np.maximum.accumulate(ndi.gaussian_filter1d(p[:, 2], 1.2)[::1]) * .35 + ndi.gaussian_filter1d(p[:, 2], 1.2) * .65 + np.interp(y, [1.21, 1.40, 1.44], [.018, .026, .010]); G, N = ribbon(p, (1, 0, -.45), [.036, .040, .043, .044], n=13, folds=2.4, amp=.0060, seed=7, nu=11); m = orient(shell(G[::-1], .006))
    pts = [p[1], lerp(p[4], p[5], .5), p[-1]]; ns = R.chain('x_scarff', 'spine_03', pts, z=(1, 0, 0), stiffness=.5, damping=.4, gravity=1.0, collide=['spine_03', 'spine_01'], radius=.13); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(A(pts), axis=0), axis=1))]; ch.add('scarffront', setw(m, **by_length(pts[0][1] - m.v[:, 1], L, ns, root='spine_03')), sp, dens=1.1, views=['front'])
    t = tassels(G[-1, 0], G[-1, -1], (0.03, -1, .02), 11, .060, .0040, 1, m=4); ch.add('tassel1', setw(t, **{ns[-1]: 1}), sp, dens=.8, lod=.5, views=['front'])
    # 뒷자락: 왼 어깨 뒤로 길게 흐른다
    path = A([(.070, 1.500, -.100), (.080, 1.460, -.116), (.094, 1.360, -.130), (.101, 1.220, -.160), (.104, 1.080, -.170), (.106, .960, -.205), (.108, .800, -.225)]); SB = Surface(join([Mesh(p.mesh.v, p.mesh.f) for p in ch.pieces if p.name in ('coat', 'tail_l')])); path = spline(path, 13); q = SB.back(path[2:, 0], path[2:, 1]); path[2:, 2] = ndi.gaussian_filter1d(np.r_[path[1, 2], q[:, 2] - np.linspace(.022, .036, 11)], 1.0, mode='nearest')[1:]; G, N = ribbon(path, (1, 0, .18), [.036, .041, .044, .046, .048], n=22, folds=2.6, amp=.0075, seed=9, nu=11); m = orient(shell(G[::-1], .006)); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(spline(path, 60), axis=0), axis=1))]; sp60 = spline(path, 60); J = [np.interp(np.linspace(.085, d[-1], 5), d, sp60[:, k]) for k in range(3)]; J = np.stack(J, 1)
    ns = R.chain('x_scarf', 'spine_03', J, z=(1, 0, 0), stiffness=.12, damping=.22, gravity=.55, wind=1.0, collide=['spine_03', 'spine_01', 'pelvis'], radius=.15); s = np.interp(-m.v[:, 1], -sp60[:, 1], d); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(J, axis=0), axis=1))]; w = by_length(s - .085, L, ns, root='spine_03'); ch.add('scarfback', setw(m, **w), sp, dens=1.05, views=['back', 'front'])
    t = tassels(G[-1, 0], G[-1, -1], norm(path[-1] - path[-2]), 12, .072, .0044, 2, m=4); ch.add('tassel2', setw(t, **{ns[-1]: 1}), sp, dens=.8, lod=.5, views=['back', 'front'])

def head(ch, b, sk):
    R = ch.rig; hd = take(sk, np.nonzero((sk.v[sk.f][:, :, 1] > 1.435).all(1) & (np.abs(sk.v[sk.f][:, :, 0]) < .125).all(1))[0]); edge_dist(hd)
    hl = hairline(b); hd = take(hd, np.nonzero((hd.v[hd.f][:, :, 1].min(1) < hl(hd)[hd.f].max(1) + .030))[0])
    ch.add('head', uv_size(hd), dict(c=SKIN, lo='#a5644c', hi='#f8d3b4', k=.035, cvk=.6), dens=2.0, group='face', fix=False)
    ey = join([skin(b, 'helper-l-eye'), skin(b, 'helper-r-eye')]); ch.add('eyes', uv_size(ey), eyes, dens=2.4, group='face', fix=False, cover=0)
    mo = join([skin(b, 'helper-upper-teeth'), skin(b, 'helper-lower-teeth')]); ch.add('teeth', uv_size(mo), dict(c='#d9cdbd', lo='#7a4a40'), dens=1.0, group='face', fix=False, cover=0, lod=.2); ch.add('tongue', uv_size(skin(b, 'helper-tongue')), dict(c='#8e4540', lo='#4a1e1e'), dens=1.0, group='face', fix=False, cover=0, lod=.2)
    hair(ch, b, sk)

def eyes(T):
    """눈알: 흰자, 회청색 홍채, 동공, 윗눈꺼풀의 그늘, 빛점"""
    P = T.P; out = np.zeros((len(P), 3), F4)
    for s in (1, -1):
        k = P[:, 0] * s > 0; q = P[k]; m = T.p.mesh.v; m = m[m[:, 0] * s > 0]; c = (m.min(0) + m.max(0)) / 2; r = (m.max(0) - m.min(0))[1] / 2; f = m[np.argmax(m[:, 2])]; dx, dy = (q[:, 0] - c[0]) / r, (q[:, 1] - c[1]) / r; d = np.hypot(dx, dy); an = np.arctan2(dy, dx); ri = .52
        w = mixc(np.broadcast_to(hexc('#d3ccc5'), (len(q), 3)), hexc('#9c837d'), smooth(.45, 1.0, d) * .6); g = n2(an * 9, d * 3 + 7, 3); iris = mixc(np.broadcast_to(hexc('#5f7484'), (len(q), 3)), hexc('#9fb3bd'), clamp(smooth(.1, -.7, dy / ri) * .75 + (g - .5) * .5)); iris = mixc(iris, hexc('#26323f'), smooth(.80, 1.0, d / ri)); iris = mixc(iris, hexc('#12141b'), smooth(.44, .36, d / ri))
        c_ = w * (1 - smooth(ri + .04, ri - .03, d))[:, None] + iris * smooth(ri + .04, ri - .03, d)[:, None]; c_ = mixc(c_, hexc('#1b1720'), smooth(.05, .62, dy) * .62); h = np.hypot(dx + .17, dy - .20); c_ = mixc(c_, hexc('#ffffff'), smooth(.13, .09, h) * .95); h = np.hypot(dx - .18, dy + .22); c_ = mixc(c_, hexc('#dfe9f0'), smooth(.09, .05, h) * .5); out[k] = c_
    return out

def center(b): e = b.V[np.unique(b.F['helper-l-eye'][0])]; yE = e[:, 1].mean(); return yE, A((0, yE + .028, e[:, 2].max() - .129))
def hairline(b):
    """머리가 나기 시작하는 높이 (정면에서 돌아간 각마다)"""
    yE, C = center(b); return lambda m: np.interp(np.degrees(np.arctan2(np.abs(m.v[:, 0]), m.v[:, 2] - C[2])), [0, 25, 45, 58, 72, 86, 108, 125, 150, 180], [yE + .076, yE + .074, yE + .060, yE + .030, yE - .008, yE - .006, yE - .020, yE - .070, yE - .105, yE - .112])
def hair(ch, b, sk):
    """바람에 뒤로, 왼쪽으로 쓸린 은회색 머리. θ: 정면 0, 왼쪽 +, 뒤 180"""
    R = ch.rig; hv = take(sk, np.nonzero((sk.v[sk.f][:, :, 1] > 1.50).all(1) & (np.abs(sk.v[sk.f][:, :, 0]) < .125).all(1))[0]); yE, C = center(b); S = Surface(hv); H = Scalp(S, C); line_ = hairline(b)
    cap = wear(sk, lambda m: np.minimum(m.v[:, 1] - line_(m), .11 - X(m)), off=lambda m: .0015 + .016 * smooth(line_(m) - .004, line_(m) + .075, m.v[:, 1]) ** .8 - .006 * smooth(.07, .09, X(m)) + .010 * smooth(yE + .115, yE + .15, m.v[:, 1]) * smooth(.06, -.02, m.v[:, 2]), it=6, dmin=.001); cap = deci(cap, 900); cap.n = None; setw(cap, Head=1.0); cap.attr['hv'] = smooth(yE + .13, yE - .1, cap.v[:, 1]); ch.add('haircap', cap, hairp, dens=.6, group='hair', fix=False)
    # 머리선의 높이각
    def hl(th):
        ph = np.arange(-60, 60, 2.0); P = A([H.at(th, p) for p in ph]); m = Mesh(P, np.zeros((1, 4), int)); d = P[:, 1] - line_(m); return float(np.interp(0, d, ph))
    L = []
    def one(pts, w, th=None, bone=None, n=9, **o):
        t_ = np.linspace(0, 1, len(pts)); pts = [(a, q, o if o < .012 else .010 + (o - .010) * (.50 + .36 * k ** 3)) for (a, q, o), k in zip(pts, t_)]; m = lock(H.path(pts), w * .96, th * .92, C, n=n, **{'m': 6, **o}); t = m.attr['hv']
        if bone: q = smooth(.25, .75, t); setw(m, Head=1 - q, **{bone: q})
        else: setw(m, Head=1.0)
        L.append(m); return m
    def hb(name, a, z): return R.chain('x_hair_' + name, 'Head', [H.path([a])[0], H.path([z])[0]], z=(0, 1, .2), stiffness=.78, damping=.45, gravity=.2, wind=.35)[0]
    F, LL, RR, BB, TT = hb('f', (30, 34, .03), (66, -6, .03)), hb('l', (84, 26, .03), (106, -22, .05)), hb('r', (-84, 26, .03), (-106, -18, .05)), hb('b', (180, 0, .03), (180, -50, .04)), hb('t', (70, 62, .045), (108, 36, .075))
    k = lambda th, *q: [(th + a, hl(th) + p, o) for a, p, o in q]
    # 뒤와 아래부터 겹쳐 올라온다. 목덜미
    for i, (t0, t1, p1, w) in enumerate(((118, 128, -46, .022), (140, 146, -58, .024), (160, 163, -64, .024), (180, 178, -62, .025), (200, 197, -64, .024), (220, 214, -58, .024), (242, 232, -46, .022))): one([(t0, 14, .016), (t0, -10, .024), ((t0 + t1) / 2, -34, .018), (t1, -54, .016), (t1 + (5 if i % 2 else -4), p1 - 17, .036)], w, .010, BB if 130 < t0 < 230 else None)
    # 귀 위와 옆
    for s, bn in ((1, LL), (-1, RR)):
        one([(70 * s, 26, .010), (86 * s, 12, .022), (98 * s, -4, .026), (108 * s, -22, .026), (114 * s, -40, .046)], .024, .011, bn); one([(84 * s, 32, .014), (102 * s, 16, .026), (116 * s, -2, .030), (126 * s, -24, .030), (131 * s, -46, .050)], .028, .012, bn)
        one([(58 * s, 14, .001), (66 * s, 4, .009), (73 * s, -10, .012), (77 * s, -26, .012), (79 * s, -40, .016)], .013, .007, bn, root=.8)
    # 뒤통수: 정수리에서 목덜미로. 끝이 밖으로 뻗친다
    for t0, t1, p1, w, up in ((108, 122, -16, .034, .038), (130, 138, -34, .036, .038), (154, 158, -46, .037, .036), (180, 180, -50, .038, .037), (206, 202, -46, .037, .036), (230, 222, -34, .036, .038), (252, 238, -16, .034, .038)): one([(t0 + 14, 82, .030), (t0 + 4, 54, up + .004), (t0, 24, up + .004), ((t0 + t1) / 2, 0, up - .002), (t1, p1 * .6, up - .008), (t1 + 3, p1 - 8, up + .012)], w, .016, BB if 150 < t0 < 215 else None)
    # 오른쪽: 가르마(θ -18)에서 오른쪽 뒤로 쓸린다. 아래 다발이 머리선을 덮는다
    o = dict(root=.35, peak=.45, sharp=1.0); g = hl(-18)
    one([(-17, g - 1, -.003), (-28, g + 6, .010), (-42, g + 3, .015), (-56, g - 8, .015), (-69, g - 23, .014), (-81, g - 38, .018), (-90, g - 52, .034)], .023, .010, RR, **o); one([(-17, g + 1, -.003), (-31, g + 15, .020), (-52, g + 13, .028), (-74, g - 1, .030), (-92, g - 19, .032), (-106, g - 38, .056)], .031, .014, RR, **o)
    one([(-18, g + 7, .000), (-31, g + 28, .031), (-60, g + 29, .040), (-92, g + 15, .042), (-116, g - 4, .044), (-134, g - 22, .074)], .037, .017, **o); one([(-20, g + 24, .006), (-26, g + 46, .034), (-70, g + 53, .044), (-120, g + 38, .047), (-146, g + 18, .047), (-158, g, .074)], .038, .018, **o)
    # 왼쪽: 가르마에서 솟아 이마를 돌아 왼쪽 뒤로 크게 쓸린다
    one([(-13, g - 1, -.003), (2, g + 9, .013), (24, g + 9, .020), (44, g + 1, .020), (60, g - 12, .019), (74, g - 29, .020), (87, g - 46, .038)], .025, .012, LL, **o); one([(-14, g + 0, -.003), (0, g + 17, .024), (28, g + 21, .034), (56, g + 12, .035), (79, g - 5, .035), (97, g - 24, .058)], .034, .016, LL, **o)
    one([(-15, g + 2, -.002), (-4, g + 25, .032), (26, g + 33, .046), (62, g + 26, .047), (90, g + 8, .048), (110, g - 12, .076)], .038, .018, TT, **o); one([(-16, g + 11, .002), (-8, g + 36, .038), (28, g + 46, .054), (74, g + 38, .056), (106, g + 18, .060), (126, g, .092)], .038, .018, TT, **o); one([(-18, g + 22, .006), (-10, g + 46, .036), (30, g + 56, .053), (82, g + 47, .057), (120, g + 26, .060), (143, g + 8, .090)], .037, .018, **o)
    # 앞에서 정수리를 넘어 뒤로 이어지는 덩어리
    for q in ([(-20, 58, .010), (-10, 80, .040), (170, 78, .046), (172, 58, .046), (174, 36, .044), (176, 14, .060)], [(-18, 58, .010), (10, 80, .044), (118, 74, .052), (128, 54, .052), (136, 32, .050), (142, 10, .066)], [(-22, 56, .008), (-60, 78, .040), (-150, 72, .046), (-154, 52, .046), (-158, 30, .044), (-161, 10, .060)]): one(q, .040, .018, None, n=10, root=.5)
    # 이마로 흘러내린 가닥, 바람에 뜬 잔머리
    one([(0, g + 5, -.004), (17, g + 13, .030), (34, g + 9, .035), (46, g - 6, .030), (53, g - 25, .024), (55, g - 44, .020)], .012, .008, F, n=10, root=.6); one([(-20, g + 2, -.004), (-34, g + 8, .022), (-46, g + 0, .025), (-54, g - 17, .021), (-57, g - 36, .017)], .010, .006, F, root=.6)
    for a in ([(-22, 50, .010), (-10, 68, .050), (40, 78, .068), (90, 62, .076), (112, 50, .102)], [(150, 74, .03), (156, 52, .054), (150, 28, .062), (143, 14, .086)], [(204, 74, .03), (208, 50, .052), (216, 26, .060), (225, 12, .084)], [(96, 58, .03), (112, 40, .060), (124, 22, .068), (132, 8, .094)], [(-92, 52, .03), (-112, 36, .056), (-128, 18, .062), (-138, 4, .086)]): one(a, .013, .007, None, root=.5)
    m = join(L); m.src_locks = len(L); ch.add('hair', m, hairp, dens=1.0, group='hair', fix=True)

def hairp(T):
    b = hexc(HAIR); v, u, k = T.a('hv'), T.a('hu'), T.a('id'); c = np.broadcast_to(b, (len(T), 3)) * (1 + (n2(k * 311, v * 0, 6) - .5) * .16)[:, None]; g = n2(u * 6 + k * 91, v * 1.4 + k * 37, 1) * .6 + n2(u * 13 + k * 53, v * 2.2 + k * 11, 2) * .4; c = mixc(c, hexc('#4c4d58'), clamp(smooth(.95, .3, T.AO) * .75 + smooth(.46, .22, g) * .45)); c = mixc(c, hexc('#dfe0e4'), clamp(smooth(.56, .76, g) * .6 * smooth(-.2, .7, T.N[:, 1] + .3))); return c

U = 775
VIEWS = [dict(name='left', yaw=90, cx=185, by=1470, u=U), dict(name='front', yaw=0, cx=880, by=1470, u=U), dict(name='right', yaw=-90, cx=1580, by=1470, u=U), dict(name='back', yaw=180, cx=2210, by=1470, u=U)]
POSE = RG.stand(63.5, fore=8, leg=1.8, curl=(24, 36, 24))
FIT = [dict(name=n, yaw=y, cx=x) for n, y, x in (('left', 90, 330), ('front', 0, 1005), ('right', -90, 1680), ('back', 180, 2340))]
for w in FIT: w['k'] = .3 if abs(w['yaw']) == 90 else 1.0
EYE0 = (1.648, .151)   # 얼굴 덧칠(hero_h1)을 그릴 때의 눈 자리
SC_SIDE = [(441, 345), (443, 480), (447, 600), (468, 730), (486, 850), (486, 912), (600, 912), (575, 760), (530, 680), (490, 560), (470, 420), (456, 345)]
ERASE = [SC_SIDE, [(2032 - x, y) for x, y in SC_SIDE]]   # 옆모습에서 바람에 날린 스카프 자락
BIG = ['tail_l', 'tail_r', 'scarfback', 'tassel2', 'belt', 'buckle']
HV = [dict(name=n, yaw=y, pitch=p, cx=x, by=830, u=1850, y0=0, hide=BIG, box=(x - 325, 0, x + 325, 1490)) for n, y, p, x in (('left', 90, 6, 345), ('front', 0, 0, 1020), ('right', -90, 6, 1695), ('back', 180, 24, 2370))]
for w in HV: c_ = A((0, 1.600, .010)) @ vrot(w); w['x0'], w['y0'] = float(c_[0]), float(c_[1])
if __name__ == '__main__':
    mode = (sys.argv[sys.argv.index('--') + 1:] or ['look'])[0]; reset(); ch, b, sk = build(); fast = mode in ('fit', 'pose', 'look')
    if mode == 'shape':
        for p in ch.pieces: to_obj(p.name, p.mesh, p.mat['c'] if isinstance(p.mat, dict) else '#a3a2a6')
        shot(WORK + 'shots/hero_s1.png', [0, 40, 90, 180, 220], at=(0, .9, 0), size=1.95, w=560, h=860); shot(WORK + 'shots/hero_s2.png', [0, 45, 90, 180], at=(0, 1.50, 0), size=.72, w=700, h=760, cavity=False)
    else:
        ch.cull(); ch.atlas(ao=not fast); ch.base()
        if mode == 'fit': ch.place('hero_paint', FIT, POSE, name='hero_fit', fixu=762)
        elif mode == 'guide': ch.guide('hero_g1', VIEWS, pose=POSE)
        elif mode == 'guideh': ch.guide('hero_h1', HV, pose=POSE)
        elif mode in ('paint', 'export'):
            e = b.V[np.unique(b.F['helper-l-eye'][0])]; mv = (0, e[:, 1].mean() - EYE0[0], e[:, 2].max() - EYE0[1])
            ch.project('hero_headpaint', 'hero_h1', only=['head'], weight=3.0, pose=POSE, moved=mv)
            ch.sheet('hero_body', FIT, POSE, fixu=762, skip=['head'], name='hero_v1', erase=ERASE, guard=('cuff', 'gloves', 'fingers', 'shirtcuff'), ban=ban)
            ch.finish()
            if mode == 'export': ch.nape = dict(z1=.014, top=(.008, .026)); ch.export(tris=44000, lod=.25, height=1.78, note='지휘자 견습생')
            elif mode == 'paint': ch.look('hero_l1', (0, 40, 90, 180, 220), pose=POSE, w=520, h=860, ss=1); ch.look('hero_l2', (0, 45, 90, 180), at=(0, 1.52, -.02), size=.62, w=560, h=640, pose=POSE, ss=1)
        elif mode == 'pose': ch.look('hero_p1', [(0, 0, 'idle'), (90, 0, 'idle'), (180, 0, 'idle'), (210, 10, 'jog1'), (150, 5, 'sprint1')], w=520, h=860, ss=1); ch.look('hero_p2', [(20, 0, 'sword2'), (200, 5, 'sword3'), (90, 0, 'crouch'), (210, 10, 'jump'), (60, 0, 'roll1')], w=520, h=860, ss=1)
        else: ch.look('hero_l1', (0, 40, 90, 180, 220), pose=POSE, w=520, h=860, ss=1); ch.look('hero_l2', (0, 45, 90, 180), at=(0, 1.52, 0), size=.62, w=640, h=700, pose=POSE, ss=1)
