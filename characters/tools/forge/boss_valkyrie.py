"""빙하 발키리 — 날개 투구와 서리 낀 판금, 반쯤 접은 백조 날개, 얼음 창. 1.824m 틀로 짓고 2.6m로 키운다"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bosses import *
from char import flip_view
from wardrobe import *
from armor import *
import feather as FE, folkwear as FW
from hair import lock
from rig import Rig, setw, by_length, along_chain, mixw
K = 2.6 / 1.824; U0 = 699.0; BY = 1462.0; CF, CS, CB = 419.0, 1050.0, 1775.0
STEEL = dict(c='#6c6c84', lo='#2a2743', hi='#b6b6cc', k=.12, top=.22); DARK = dict(c='#393745', lo='#16141e', hi='#6c6a7a', k=.12); LEATH = dict(c='#5a4236', lo='#241a1a', hi='#94765f', k=.14); CLOTH = dict(c='#2f2a4c', lo='#141128', hi='#58527d', inner='#1c192f', k=.14); FUR = dict(c='#8a837d', lo='#453e3b', hi='#cbc3bb', k=.34); FACE = dict(c='#b2b0bf', lo='#6c697e', hi='#dedde6', k=.05, ao=.6); ICE = dict(c='#b5d9e6', lo='#6c9cb4', hi='#f2fcff', k=.05, ao=.4); PALE = dict(c='#c3bbc2', lo='#6b6272', hi='#f1ecec', k=.30)
X = lambda m: np.abs(m.v[:, 0])
WARM = ('mail', 'braid', 'tie', 'fur', 'nape', 'face', 'hand', 'belt', 'buckle', 'tag', 'armstrap', 'forestrap', 'sole'); WING = ('prim', 'sec', 'cov', 'arm_', 'edge', 'hwing')
def ban(n, c, bk):
    """조각마다 제 것이 아닌 색을 걷어낸다: 날개에 묻은 갑옷, 쇠에 묻은 털과 종이, 치마에 묻은 다리"""
    L = c.mean(-1); w = c[:, 0] - c[:, 2]
    if n.startswith(WING): return smooth(.40, .50, L)
    if n.startswith('skirt'): return 1 - smooth(.33, .40, L)
    if n.startswith('fur'): return smooth(-.01, .03, w)
    if n.startswith(WARM): return np.ones(len(c))
    return 1 - smooth(-.02, .02, w) * smooth(.17, .12, w) * smooth(.30, .42, L)
def deci_w(m, n, sk): q = deci(m, n); dress(q, sk); return edge_dist(q)
POSE = RG.stand(77, clav=3, fore=-6, leg=3.4, curl=(16, 24, 18), toe=20, thumb=10)
for k_, q_ in ((1, '_l'), (-1, '_r')): POSE['upperarm' + q_] = rot('y', math.radians(7 * k_)) @ POSE['upperarm' + q_]; POSE['lowerarm' + q_] = rot('y', math.radians(-22 * k_)) @ POSE['lowerarm' + q_]
TORSO = Loft([(1.120, .152, .150, -.100, 2.3), (1.165, .148, .158, -.098, 2.3), (1.20, .143, .165, -.097, 2.3), (1.26, .145, .176, -.102, 2.3), (1.32, .154, .188, -.110, 2.3), (1.37, .163, .191, -.116, 2.3), (1.42, .167, .182, -.118, 2.3), (1.47, .167, .158, -.116, 2.3), (1.52, .160, .122, -.106, 2.3), (1.57, .150, .085, -.088, 2.3)])
HELM = Loft([(1.580, .100, .146, -.068, 2.1), (1.62, .1045, .152, -.075, 2.1), (1.66, .1065, .156, -.078, 2.1), (1.71, .107, .157, -.080, 2.1), (1.75, .1035, .152, -.079, 2.1), (1.785, .092, .139, -.073, 2.1), (1.815, .073, .116, -.060, 2.1), (1.838, .047, .084, -.041, 2.1), (1.850, .018, .048, -.016, 2.1)])
CONE = [(1.142, .152, .161, -.100), (1.10, .180, .166, -.124), (1.04, .208, .170, -.142), (.96, .230, .177, -.155), (.88, .245, .182, -.163), (.80, .256, .186, -.168), (.74, .262, .188, -.170)]
def cone(d, y, off=0.0):
    """골반 둘레로 벌어지는 원뿔 위의 점. d: 도(0 앞, 90 왼쪽)"""
    a = np.radians(d); y = np.broadcast_to(A(y, float), np.shape(a)); g = lambda i: np.interp(-y, [-q[0] for q in CONE], [q[i] for q in CONE]); return np.stack([np.sin(a) * (g(1) + off), y, np.cos(a) * (np.where(np.cos(a) > 0, g(2), -g(3)) + off)], -1)

def build():
    b = human('boss_valkyrie'); sk = skin(b); P = b.P; ch = Char('boss_valkyrie', Rig(b), tex=2048, dist=.07); W = ch.rig.world(POSE); ch.log('뼈', sk.v[:, 1].max(), {k: np.round(P[k], 3) for k in ('Head', 'neck_01', 'spine_03', 'upperarm_l', 'lowerarm_l', 'hand_l', 'thigh_l', 'calf_l', 'foot_l', 'ball_l')}); ch.plume = FE.plume(ch, '#c0b9c4', '#6f6779', '#f3eeee', ink='#4a4252', kk=K, edge=.55, shaft=.6)
    torso(ch, sk, P); hips(ch, sk, P); legs(ch, sk, P); arms(ch, b, sk, P, W); skirt(ch, sk, P); wings(ch, b); helmet(ch, sk, P); braids(ch, P); fur(ch, sk); ice(ch, W)
    n = ch.tri_count(); ch.log('면 수', sum(n.values()), sorted(n.items(), key=lambda q: -q[1])[:26]); ch.scale(K); return ch, b, sk
def torso(ch, sk, P):
    add = ch.add; xH = P['hand_l'][0]
    un = wear(sk, lambda m: np.minimum(np.minimum(np.where(m.v[:, 1] > 1.50, .078 - np.hypot(m.v[:, 0], m.v[:, 2] - .006) + .6 * np.maximum(X(m) - .12, 0) * 9, 1.0), 1.586 - np.where(X(m) < .11, m.v[:, 1], 0)), np.minimum(np.maximum(np.maximum(X(m) - .135, 1.13 - m.v[:, 1]), m.v[:, 1] - 1.50), np.minimum(xH - .015 - X(m), m.v[:, 1] - .50))), off=.0075, it=10); un = deci_w(un, 3000, sk); add('mail', un, mail, fix=False, dens=.85, lod=.8)
    def plate(y0, y1, val, off, nu=64, nv=20, n=None, th=.006):
        a = np.linspace(0, TAU, nu, endpoint=False); G = np.stack([TORSO(a, np.full(nu, y), off + .006 * np.exp(-(np.minimum(a, TAU - a) / .13) ** 1.4)) for y in np.linspace(y0, y1, nv)]); m = grid(G, closed_u=True); m = Mesh(m.v, m.f); m = m.flip() if (m.normals() * m.v * A((1, 0, 1))).sum() < 0 else m; m = clip(m, val(m)); m = weld(m, 1e-6); m = deci(m, n) if n else m; edge_dist(m); m = thicken(m, th, .012); dress(m, sk, 8); smooth_w(m, 5); return m
    hole = lambda m: np.interp(m.v[:, 1], [1.24, 1.33, 1.385, 1.44, 1.51, 1.57], [.30, .180, .154, .139, .137, .134]) - X(m); br = plate(1.146, 1.570, lambda m: np.minimum(hole(m), np.where(m.v[:, 2] > 0, np.interp(X(m), [0, .05, .09, .14], [1.515, 1.522, 1.548, 1.562]), 1.560) - m.v[:, 1]), 0.0, n=1150); add('breast', br, STEEL, fix=False, dens=1.15); SB = ch.SB = Surface(br)
    add('placard', plate(1.146, 1.33, lambda m: np.minimum(hole(m), np.where(m.v[:, 2] > 0, 1.318 - .52 * X(m), 1.325 - .52 * X(m)) - m.v[:, 1]), .0068, nv=9, n=460, th=.005), STEEL, fix=False, dens=1.1)
    d = np.linspace(-104, 104, 25); a = np.radians(d); lo = np.interp(np.abs(d), [0, 30, 60, 104], [1.446, 1.482, 1.498, 1.520]); rows = [SB.around(a, lo + (1.532 - lo) * t, (0, 0), .4) + np.stack([np.sin(a), 0 * a, np.cos(a)], 1) * o for t, o in ((0, .007), (.35, .0075), (.7, .010))]; rows.append(np.stack([np.sin(a) * .078, 1.540 + 0 * a, .006 + np.cos(a) * .078], 1)); add('gorget', dress(shell_out(np.stack(rows), .005, c=(0, 1.45, 0), lip=.02), sk), STEEL, dens=1.05)
    a = np.linspace(0, TAU, 28, endpoint=False); G = np.stack([np.stack([np.sin(a) * r, y + 0 * a, .006 + np.cos(a) * r], 1) for y, r in ((1.526, .082), (1.540, .074), (1.556, .0725))]); add('collar', dress(shell_out(G, .005, c=(0, 1.54, 0), closed_u=True, lip=.02), sk), STEEL, dens=1.0)
    th = np.linspace(0, TAU, 40, endpoint=False); q = TORSO(th, np.full(40, 1.157), .013); add('belt', setw(strap(q, np.stack([np.sin(th), 0 * th, np.cos(th)], 1), .0170, .007, n=8, closed=True), pelvis=.5, spine_01=.5), LEATH, dens=1.0); c = TORSO.front(-.030, 1.157, .021); add('buckle', setw(join([frame_loop(c, A((1, 0, 0)), A((0, 1, 0)), A((0, 0, 1)), .025, .021, .0042, n=16), strap(A([c + (.022, 0, .002), c + (.055, 0, .002), c + (.085, 0, -.002)]), (0, 0, 1), .0135, .006, n=8)]), pelvis=.5, spine_01=.5), dict(LEATH, c='#7a6248', hi='#c0a372'), dens=1.2, lod=.4)
def mail(T):
    """사슬 갑옷: 엇갈린 고리 무늬"""
    P = T.P / K; ax = np.abs(T.N); arm = (np.abs(P[:, 0]) > .16) & (P[:, 1] > 1.2); u = np.where(arm, P[:, 0], np.where(ax[:, 0] > ax[:, 2], P[:, 2], P[:, 0])) * 78; v = np.where(arm & (ax[:, 1] > ax[:, 2]), P[:, 2], P[:, 1]) * 92; row = np.floor(v); fu = (u + .5 * (row % 2)) % 1 - .5; fv = v - row - .5; d = np.hypot(fu, fv * .85); r = np.broadcast_to(hexc('#2b2935'), (len(T), 3)) * (1 + .35 * (fbm(T.P, 6, 3, 2) - .5))[:, None]; r = mixc(r, hexc('#8a8899'), smooth(.15, .04, np.abs(d - .33)) * (.55 + .35 * (fv > 0))); return mixc(r, hexc('#121019'), clamp(smooth(.9, .3, T.AO) * .75))
def hips(ch, sk, P):
    add = ch.add; full = np.arange(48) * 7.5; dd = np.abs((full + 180) % 360 - 180); v = np.maximum(1 - dd / 34, 0) * .046 + np.maximum(1 - (180 - dd) / 34, 0) * .040; G = np.stack([cone(full, 1.144, .004), cone(full, 1.122, .010), cone(full, 1.096 - v, .016)]); add('fauld', setw(shell_out(G, .006, c=(0, 1.12, 0), closed_u=True, lip=.02), pelvis=.8, spine_01=.2), STEEL, dens=1.05)
    for i, (y0, y1, a0, a1) in enumerate(((1.122, 1.030, 30, 150), (1.058, .960, 30, 150), (.984, .880, 31, 149), (.904, .792, 32, 148))):
        d = np.linspace(a0, a1, 17); e = np.abs(d - 90) / 60; low = y1 + .016 * np.maximum(e - .75, 0) / .25 - .006 * np.cos(np.radians((d - 90) * 3)); G = np.stack([cone(d, y0 + (low - y0) * t, .010 + .010 * t + .002 * (3 - i)) for t in (0, .5, 1)]); m = shell_out(G, .006, c=(.10, (y0 + y1) / 2, 0)); q = .12 + .46 * smooth(1.10, .80, m.v[:, 1]); setw(m, pelvis=1 - q, thigh_l=q); add('tasset%d_l' % i, m, STEEL, dens=1.0); add('tasset%d_r' % i, mir(m), STEEL, dens=1.0)
    for nm, z, ys in (('x_tasf', 1, (1.060, .950, .860, .765)), ('x_tasb', -1, (1.060, .950, .860, .765))):
        zz = [cone(0 if z > 0 else 180, y, .012)[2] for y in ys]; ns = ch.rig.chain(nm, 'pelvis', [(0, y, q) for y, q in zip(ys, zz)], z=(0, 0, z), stiffness=.45, damping=.4, gravity=.6, wind=.15, collide=['thigh_l', 'thigh_r'], radius=.10)
        for i, (yt, yb) in enumerate(((1.080, .954), (1.008, .886), (.936, .812), (.880, .764))):
            u = np.linspace(-1, 1, 9); hw = .080 - .004 * i; dg = np.degrees(np.arcsin(clamp(u * hw / .24, -1, 1))); dg = dg if z > 0 else 180 - dg; ab = np.abs(u); G = np.stack([cone(dg, yt - .040 * (1 - ab), .010 + .002 * (3 - i)), cone(dg, (yt + yb) / 2 - .010 + .040 * ab, .017), cone(dg, yb + .058 * ab, .023 + .002 * (3 - i))]); G[..., 2] += z * .008 * (1 - ab); m = shell_out(G, .006, d=(0, 0, z)); add('%s%d' % (nm[2:], i), setw(m, **({'pelvis': .6, ns[0]: .4} if i == 0 else {ns[i - 1]: 1.0})), STEEL, dens=1.05)
    for s, sd in ((1, '_l'), (-1, '_r')):
        for z_, n in ((1, 'f'), (-1, 'b')): d = 28 * s if z_ > 0 else 180 - 28 * s; q = np.stack([cone(d, y, o) for y, o in ((1.128, .016), (1.090, .030), (1.052, .034))]); add('tag%s%s' % (n, sd), setw(strap(spline(q, 5), norm(A((math.sin(math.radians(d)), 0, math.cos(math.radians(d))))), .0135, .006, n=6), pelvis=.9, **{'thigh' + sd: .1}), LEATH, dens=.9, lod=.25)
def legs(ch, sk, P):
    add = ch.add; HP, KN, AN = P['thigh_l'], P['calf_l'], P['foot_l']; ky = KN[1]; pair = lambda n, m, p=STEEL, **k: (add(n + '_l', m, p, **k), add(n + '_r', mir(m), p, **k)); cu = wear(sk, lambda m: np.minimum(np.minimum(.80 - m.v[:, 1] + .02 * np.cos(np.arctan2(m.v[:, 0] - .1, m.v[:, 2]) * 2), m.v[:, 1] - (ky + .012)), m.v[:, 0]), off=.013, it=30); cu = thicken(deci_w(cu, 520, sk), .006, .010); pair('cuisse', cu, fix=False, dens=.85)
    SL = Surface(take(sk, np.nonzero((sk.v[sk.f][:, :, 0] > 0).all(1) & (sk.v[sk.f][:, :, 1] < .95).all(1))[0])); ax = lambda y: lerp(HP, KN, (HP[1] - y) / (HP[1] - KN[1])) if y > ky else lerp(KN, AN, (ky - y) / (ky - AN[1]))
    def plate(ys, off, a0, a1, dy, nu=13, th_=.006, lip=.012):
        an = np.radians(np.linspace(a0, a1, nu)); rows = []
        for i, (y, o) in enumerate(zip(ys, off)): c = ax(y); q = SL.around(an, y, (c[0], c[2]), .3); r = np.hypot(q[:, 0] - c[0], q[:, 2] - c[2]); r = ndi.gaussian_filter1d(r, 1.5, mode='nearest') + (o(np.degrees(an)) if callable(o) else o); rows.append(np.stack([c[0] + np.sin(an) * r, y + dy(np.degrees(an), i / (len(ys) - 1)), c[2] + np.cos(an) * r], 1))
        return shell_out(np.stack(rows), th_, c=ax(float(np.mean(ys))), lip=lip)
    v_ = lambda k: (lambda d, t: -k * np.exp(-(d / 34) ** 2)); beak = lambda k: (lambda d: .012 + k * np.exp(-np.abs(d) / 30)); f_ = lambda *k: dict(zip(('thigh_l', 'calf_l'), k))
    for n, m, w in (('knee0', plate([ky + .105, ky + .066], [.021, .027], -105, 105, lambda d, t: .024 * np.exp(-(d / 30) ** 2)), (.8, .2)), ('knee1', plate([ky + .078, ky + .034, ky - .012, ky - .060], [beak(.012), beak(.034), beak(.032), beak(.010)], -112, 112, lambda d, t: lerp(.020, -.024, t) * np.exp(-(d / 30) ** 2), nu=17), (.5, .5)), ('knee2', plate([ky - .040, ky - .086], [.021, .027], -100, 100, v_(.028)), (.2, .8)), ('knee3', plate([ky - .072, ky - .124], [.017, .023], -96, 96, v_(.034)), (.05, .95))): pair(n, setw(m, **f_(*w)), dens=.95)
    yy = [ky - .090, ky - .14, ky - .195, ky - .255, .225, .180, .148, .122]; rows = []; an = np.linspace(0, TAU, 22, endpoint=False)
    for i, y in enumerate(yy): c = ax(max(y, AN[1])); q = SL.around(an, max(y, .15), (c[0], c[2]), .3); r = np.hypot(q[:, 0] - c[0], q[:, 2] - c[2]); r = ndi.gaussian_filter1d(r, 1.2, mode='wrap') + [.013, .011, .010, .010, .012, .015, .021, .029][i]; r += .007 * np.exp(-(np.minimum(an, TAU - an) / .28)); e = -.020 * np.exp(-((an - math.pi) / .8) ** 2) * (i == len(yy) - 1) + .014 * np.exp(-(np.minimum(an, TAU - an) / .5) ** 2) * (i == len(yy) - 1); rows.append(np.stack([c[0] + np.sin(an) * r, y + e, c[2] + np.cos(an) * r], 1))
    pair('greave', setw(shell_out(np.stack(rows), .006, closed_u=True, lip=.015), calf_l=1.0), dens=.95); B = P['ball_l']; tip = lambda p, k: np.minimum(sd_cap(p, A((B[0] * k, .044, B[2] - .02)), A((B[0] * k + .006 * k, .030, B[2] + .066)), .040, .024), sd_cap(p, A((AN[0] * k, .042, AN[2] - .034)), A((B[0] * k, .042, B[2])), .033, .036)); f = shoe(sk, '_l', top=.155, off=.009, tris_=760, extra=tip); pair('shoe', f, dens=1.0); pair('sole', sole(f, sk, '_l', th=.018, y0=-.001, grow=-.006), dict(LEATH, c='#3b2d2a'), dens=.4, lod=.5)
def arms(ch, b, sk, P, W):
    add = ch.add; U_, E_, H_ = P['upperarm_l'], P['lowerarm_l'], P['hand_l']; xS, xE, xH = U_[0], E_[0], H_[0]; F = lambda x: A((x, *(lerp(U_[1:], E_[1:], (x - xS) / (xE - xS)) if x < xE else lerp(E_[1:], H_[1:], (x - xE) / (xH - xE))))); both = lambda n, m, p=STEEL, **k: (add(n + '_l', m, p, **k), add(n + '_r', mir(m), p, **k)); SA = Surface(take(sk, np.nonzero((sk.v[sk.f][:, :, 0] > xS - .02).all(1) & (ws(sk, 'thumb*')[sk.f].max(1) < .3))[0]))
    def rr(x, o): q, _ = SA.ring(F(x), (1, 0, 0), (0, 1, 0), th=np.radians(np.arange(0, 360, 30)), r=.14); d = q - F(x); return (max(np.percentile(np.abs(d[:, 1]), 80), .022) + o, max(np.percentile(np.abs(d[:, 2]), 80), .022) + o)
    for i in range(3): x0 = xS + .066 + .035 * i; m = arm_plate(F, [x0 - .014, x0 + .038], [rr(x0 - .014, .020 - .002 * i), rr(x0 + .038, .030 - .003 * i)], -104, 104, 13, dx=lambda d: .010 * np.cos(np.radians(d) * 2)); both('lame%d' % i, setw(orient(m), upperarm_l=1.0), dens=.95, lod=.8)
    x = xS + .176; both('armstrap', setw(arm_tube(F, [x - .011, x + .011], [rr(x, .015)] * 2, 16, th=.004), upperarm_l=1.0), LEATH, dens=.7, lod=.2); xs = [xE - .056, xE - .030, xE, xE + .030, xE + .050]; cop = arm_tube(F, xs, [rr(q, o) for q, o in zip(xs, (.017, .024, .032, .026, .018))], 20, bump=lambda d, i: .014 * np.exp(-(((d + 180) % 360 - 180 + 90) / 40) ** 2) * (1 if 0 < i < 4 else .3)); both('cop', setw(orient(cop), upperarm_l=.5, lowerarm_l=.5), dens=1.0); xs = [xE - .062, xE - .012, xE + .040]; fin = arm_plate(F, xs, [rr(q, o) for q, o in zip(xs, (.044, .034, .046))], -70, 70, 11, dx=lambda d: -.024 * np.exp(-(d / 30) ** 2)); both('copfin', setw(orient(fin), upperarm_l=.5, lowerarm_l=.5), dens=.95, lod=.8)
    xs = [xE + .036, xE + .09, xE + .15, xH - .030]; both('fore', setw(orient(arm_tube(F, xs, [rr(q, .010) for q in xs], 16)), lowerarm_l=1.0), dict(STEEL, c='#55546a'), dens=.8); xs = [xE + .030, xE + .080, xE + .145, xH - .045, xH + .002]; vb = arm_plate(F, xs, [rr(q, o) for q, o in zip(xs, (.032, .023, .018, .019, .028))], -100, 100, 15, dx=lambda d, i: -.026 * np.exp(-(d / 36) ** 2) * (i == 0) + .008 * np.exp(-(d / 40) ** 2) * (i == 4)); both('vambrace', setw(orient(vb), lowerarm_l=1.0), dens=1.1)
    both('forestrap', setw(orient(join([arm_tube(F, [x - .009, x + .009], [rr(x, .026)] * 2, 14, th=.004) for x in (xE + .088, xH - .062)])), lowerarm_l=1.0), LEATH, dens=.7, lod=.2); hands(ch, sk, b, dict(LEATH, c='#4c3a32'), n=960, x0=-.012, off=.0045, dens=1.0); grips(ch, b, palm=.034)
    for n, xs, o in (('back0', (xH - .012, xH + .022, xH + .050), (.022, .012, .012)), ('back1', (xH + .040, xH + .070, xH + .092), (.013, .013, .010))): m = arm_plate(F, xs, [(.020 + q, .036 + q * .8) for q in o], -66, 66, 9, dx=lambda d, i: .006 * np.cos(np.radians(d) * 2)); both(n, dress(orient(m), sk), dens=.95, lod=.7)
    L = []
    for f, w in (('index', .0115), ('middle', .0120), ('ring', .0115), ('pinky', .0100)):
        for i in (1, 2): p, q = P['%s_%02d_l' % (f, i)], P['%s_%02d_l' % (f, i + 1)]; e = norm(q - p); up = norm(A((0, 1, 0)) - e * e[1]); s = np.cross(up, e); r = w * (1.06 - .10 * i); G = np.stack([np.stack([lerp(p, q, t) + s * math.sin(u) * r + up * (math.cos(u) * r * 1.02 + .0015 + o_) for u in np.radians(np.linspace(-88, 88, 5))]) for t, o_ in ((.02, .002), (.92, .001))]); L.append(shell_out(G, .003, c=(p + q) / 2, lip=.001))
    both('finger', stiff(join(L), sk, 6), dens=.95, lod=.4)
    # 어깨: 설정화의 자세에서 지어 기준 자세로 되돌린다
    c = W['upperarm_l'][1] + A((.004, .002, -.014)); w = dict(upperarm_l=.55, clavicle_l=.45); nu, nv = 25, 9; an = np.linspace(-124, 124, nu); low = np.interp(np.abs(an), [0, 30, 60, 90, 124], [-.040, -.048, -.062, -.046, .020]); rad = np.interp(np.abs(an), [0, 45, 90, 124], [.106, .110, .108, .094]); G = np.zeros((nv, nu, 3))
    for j, a in enumerate(np.radians(an)): d = A((math.cos(a), 0, math.sin(a))); top = c + (-.052, .128, 0) + A((.03, 0, .05)) * d; e = c + d * (rad[j] + .010, 1, rad[j] + .004) + (0, low[j], 0); G[:, j] = spline(np.stack([top, c + d * (rad[j] * .74, 1, rad[j] * .78) + (-.012, .110, 0), c + d * (rad[j] * .99, 1, rad[j] * .98) + (0, .040, 0), e + d * .006]), nv)
    m = shell_out(G, .007, c=c - (.02, .06, 0), lip=.035); m.uv = None; sp = unpose(setw(m, **w), W, ch.rig); both('pauldron', sp, dens=1.15, fix=False); n = 13; s = np.linspace(0, 1, n); q = spline([c + (-.090, .040, .098), c + (-.080, .082, .080), c + (-.058, .122, .024), c + (-.058, .122, -.034), c + (-.080, .082, -.092), c + (-.090, .040, -.108)], n); hg = np.interp(s, [0, .22, .45, .55, .78, 1], [.008, .038, .060, .060, .038, .008]); out = norm(A((-.16, .98, 0))); G = np.stack([q - A((.002, .036, 0)), q + out * hg[:, None] * .5, q + out * hg[:, None] + (-.010, 0, 0)]); f = shell_out(G, .007, d=(-1, .2, 0)); both('haute', unpose(setw(f, **w), W, ch.rig), dens=1.0, cover=.55)
SK_A = (-122, -62, 62, 122, 180); SK_Y = (1.02, .77, .52, .27)
def skirt_pt(d, y):
    """겉치마의 점: 각 d(도)와 높이. 허리의 원뿔에서 끝단의 넓은 타원으로"""
    t = clamp((1.06 - y) / .79); a = np.radians(d); rx, zf, zb = (np.interp(t, [0, .22, .45, 1], q) for q in ((.170, .212, .250, .318), (.150, .158, .165, .150), (.112, .148, .180, .238))); f = np.cos(a * 11 + .7) * .6 + np.cos(a * 17 + 2) * .4; k = .004 + .015 * t; return np.stack([np.sin(a) * (rx + f * k), y + 0 * a, np.cos(a) * (np.where(np.cos(a) > 0, zf, zb) + f * k)], -1)
def skirt(ch, sk, P):
    R = ch.rig; kw = dict(stiffness=.10, damping=.28, gravity=1.0, wind=.6, collide=['thigh_l', 'thigh_r', 'calf_l', 'calf_r'], radius=.095); ch_ = {d: R.chain('x_skirt%s' % n, 'pelvis', [skirt_pt(A([d]), A([y]))[0] for y in SK_Y], z=(math.sin(math.radians(d)), 0, math.cos(math.radians(d))), **kw) for d, n in zip(SK_A, ('_br', '_r', '_l', '_bl', '_b'))}
    d = np.linspace(38, 322, 64); t = np.linspace(0, 1, 11); hem = .236 + rag(d * .004, 7, .030, .022); G = np.stack([skirt_pt(d, 1.075 + (hem - 1.075) * u) for u in t]); m = shell_out(G, .005, c=(0, .7, 0)); a = (np.degrees(np.arctan2(m.v[:, 0], m.v[:, 2])) + 360) % 360; ks = A([62, 122, 180, 238, 298.]); nm = [62, 122, 180, -122, -62]; w = {}
    for i, n in enumerate(nm):
        u = np.interp(a, ks, np.eye(5)[i]); q = by_length(1.02 - m.v[:, 1], 1.02 - A(SK_Y), ch_[n], root='pelvis', blend=.5)
        for k, v in q.items(): w[k] = w.get(k, 0) + v * u
    m.w = w; ch.add('skirt', m, CLOTH, dens=.95)
    zz = [.146, .168, .182, .190]; ns = R.chain('x_skirtf', 'pelvis', [(0, y, z) for y, z in zip(SK_Y, zz)], z=(0, 0, 1), **kw); u = np.linspace(-1, 1, 15); t = np.linspace(0, 1, 12); wd = np.interp(t, [0, .3, 1], [.078, .088, .108]); hem = .236 + rag(u * .12, 9, .026, .02); rows = []
    for i, q in enumerate(t): y = 1.06 + (hem - 1.06) * q; z = np.interp(-y, [-e for e in SK_Y], zz); rows.append(np.stack([u * wd[i], y, z + .009 * np.cos(u * 8.5 + .4) * (.3 + q) - .016 * u ** 2], 1))
    m = shell_out(np.stack(rows), .005, d=(0, 0, 1)); m.w = by_length(1.02 - m.v[:, 1], 1.02 - A(SK_Y), ns, root='pelvis', blend=.5); ch.add('skirtf', m, CLOTH, dens=1.0)
def wings(ch, b):
    """어깨뼈에서 솟아 종아리까지 늘어진 흰 날개. 자리는 뒷모습 그림의 화소에서 읽었다"""
    zf = lambda x, y: -.125 - .38 * (x - .05) - .74 * (x - .05) ** 2 - .085 * (y - 1.4)
    for sd, k in (('_l', 1), ('_r', -1)):
        m = lambda p: np.stack([A([q[0] * k for q in p]), A([q[1] for q in p]), A([zf(*q) for q in p])], 1); pt = m([(.060, 1.440), (.180, 1.560), (.272, 1.722), (.395, 1.480), (.448, 1.150)]); bn = FE.wing_bones(ch.rig, 'x_wing', sd, 'spine_03', pt, stiffness=.72, damping=.42, gravity=.25, wind=.15); nn = norm(A((-.60 * k, .07, -.79))); N = lambda u: nn; o = dict(roll=.14 * k, n=10, th=.0045, cover=.45); pr = lambda name, *a, **q: FE.row(ch, name + sd, *a, bn, pt, 'spine_03', ch.plume, **{**o, **q})
        pr('prim', m([(.250, 1.690), (.325, 1.610), (.392, 1.440), (.432, 1.260)]), m([(.236, .930), (.285, .800), (.330, .690), (.378, .565), (.436, .496), (.454, .700), (.462, .900)]), 11, (.046, .050, .040), N, bend=(.012, .03), um=lambda u: .52 + .42 * u, miss=(3,))
        pr('sec', m([(.064, 1.430), (.150, 1.520), (.240, 1.690)]), m([(.056, 1.285), (.104, 1.180), (.160, 1.140), (.210, 1.100), (.238, .990)]), 9, (.030, .040, .044), N, bend=(.016, 0), um=lambda u: .03 + .42 * u, lift=.005)
        for f, sg in (('a', 1), ('b', -1)):
            N2 = lambda u, sg=sg: nn * sg; q = dict(roll=.14 * k * sg)
            pr('cov1' + f, m([(.064, 1.440), (.165, 1.545), (.262, 1.715), (.360, 1.575), (.425, 1.330)]), m([(.056, 1.350), (.120, 1.290), (.205, 1.270), (.300, 1.235), (.380, 1.180), (.456, 1.165)]), 12, (.030, .044, .036), N2, bend=(.05, 0), um=lambda u: .03 + .9 * u, lift=.014, **q)
            pr('cov2' + f, m([(.060, 1.445), (.165, 1.555), (.266, 1.735), (.368, 1.585), (.428, 1.390)]), m([(.058, 1.405), (.125, 1.405), (.205, 1.455), (.295, 1.460), (.384, 1.385), (.452, 1.320)]), 13, (.024, .034, .028), N2, bend=(.08, 0), um=lambda u: .03 + .9 * u, lift=.028, n=8, **q)
        q = spline(m([(.050, 1.400), (.120, 1.475), (.186, 1.560), (.226, 1.655), (.250, 1.712), (.276, 1.728), (.322, 1.680), (.372, 1.560), (.412, 1.420), (.446, 1.210)]), 24); t = np.linspace(0, 1, 24); a = sweep(q, np.interp(t, [0, .3, .5, .8, 1], [.042, .040, .036, .024, .007]), np.interp(t, [0, .3, .5, .8, 1], [.036, .036, .032, .021, .006]), n=9, up=tuple(nn)); a.w = along_chain(a.v, pt, bn, 'spine_03', .4)
        R0 = q[::2]; tp = FE.polyat(m([(.056, 1.32), (.110, 1.24), (.190, 1.20), (.290, 1.17), (.380, 1.14), (.440, 1.10)]), np.linspace(0, 1, len(R0))); wb = orient(shell(np.stack([R0 + (tp - R0) * u for u in (0, .35, .75)]), .003)); wb.w = along_chain(wb.v, pt, bn, 'spine_03', .4); ch.add('web' + sd, wb, dict(PALE, c='#8f8695', lo='#5b5264'), dens=.45, lod=.8, cover=0); ch.add('arm' + sd, orient(a), dict(PALE), dens=.95, cover=.8); L = []; r = hash01('edge', sd); C = spline(q, 60); T = norm(np.gradient(C, axis=0))
        for i in range(22):
            t = (i + .5) / 22 * .74; c, d = C[int(t * 59)], T[int(t * 59)]; out = norm(np.cross(d, nn) * k); out = out if out[1] + out[0] * k * .6 > 0 else -out; g = norm(out * .30 + nn * (.9 if i % 2 else -.9)); w = np.interp(t, [0, .5, 1], [.038, .033, .012]); L.append(FE.feather(c + g * w * .75, c + g * (w * 1.1) + norm(d * .5 + A((0, -.6, 0)) - out * .1) * (.064 + .020 * r.rand()), g, .0185, (.10, 0), n=6, seed=('edge', sd, i), th=.003))
        e = join(L); e.w = along_chain(e.v, pt, bn, 'spine_03', .4); ch.add('edge' + sd, e, ch.plume, dens=.95, lod=.6, cover=.45)
OPEN = [(-.013, 1.674), (.013, 1.674), (.0135, 1.712), (.022, 1.737), (.050, 1.741), (.078, 1.729), (.081, 1.702), (.068, 1.680), (.054, 1.655), (.049, 1.62), (.049, 1.50), (-.049, 1.50), (-.049, 1.62), (-.054, 1.655), (-.068, 1.680), (-.081, 1.702), (-.078, 1.729), (-.050, 1.741), (-.022, 1.737), (-.0135, 1.712)]
def helmet(ch, sk, P):
    """얼굴이 열린 날개 투구: T자 틈, 코가리개, 뺨가리개, 뒷목 챙"""
    add = ch.add; hd = lambda m: setw(m, Head=1.0); fc = take(sk, np.nonzero((sk.v[sk.f][:, :, 1] > 1.53).all(1) & (X(sk)[sk.f] < .115).all(1))[0]); fc = clip(Mesh(fc.v, fc.f), np.minimum(fc.v[:, 2] - .035, 1.775 - fc.v[:, 1])); fc = deci_w(fc, 2300, sk); add('face', fc, FACE, dens=1.8, fix=False)
    def shape(a0, a1, nu, ys, off, val, th, n=None, closed=False):
        a = np.radians(np.linspace(a0, a1, nu, endpoint=not closed)); dg = np.degrees(np.abs((a + np.pi) % TAU - np.pi)); G = np.stack([HELM(a, np.full(nu, y), off + .024 * smooth(1.690, 1.630, y) * smooth(72, 112, dg)) for y in ys]); m = grid(G, closed_u=closed)
        if closed: m = join([m, cap_to(G[-1], (0, 1.856, .016), (0, 1, 0))])
        m = Mesh(m.v, m.f); m = weld(m, 1e-6); m = m.flip() if (m.normals() * (m.v - (0, 1.70, .035))).sum() < 0 else m; m = clip(m, val(m, np.degrees(np.abs(np.arctan2(m.v[:, 0], m.v[:, 2] - .035))))); m = deci(m, n) if n else m; edge_dist(m); return hd(thicken(m, th, .02))
    def op(m, a): p = m.v[:, :2]; d = seg_dist(p, OPEN); return np.where((m.v[:, 2] > .06), np.where(inside(p, OPEN), -d, d), 1.0)
    ys = np.r_[np.linspace(1.585, 1.75, 18), 1.768, 1.785, 1.800, 1.815, 1.828, 1.838, 1.846, 1.850]; low = lambda a: np.interp(a, [0, 22, 34, 50, 68, 82, 94, 112, 180], [1.60, 1.592, 1.588, 1.592, 1.614, 1.642, 1.652, 1.636, 1.628]); add('skull', shape(0, 360, 84, ys, 0.0, lambda m, a: np.minimum(op(m, a), m.v[:, 1] - low(a)), .006, n=1500, closed=True), STEEL, fix=False, dens=1.35)
    top = lambda x: np.interp(x, [0, .012, .034, .062, .107], [1.812, 1.796, 1.776, 1.768, 1.757]); bot = lambda x: np.interp(x, [0, .0134, .0136, .022, .050, .078, .107], [1.674, 1.674, 1.716, 1.737, 1.741, 1.729, 1.722]); add('brow', shape(-96, 96, 65, np.r_[np.linspace(1.665, 1.82, 22)], .0065, lambda m, a: np.minimum(np.minimum(top(X(m)) - m.v[:, 1], m.v[:, 1] - bot(X(m))), op(m, a) + .0005), .005, n=560), STEEL, fix=False, dens=1.45)
    y = np.r_[1.790, 1.812, 1.830, 1.843]; q = np.concatenate([HELM(np.zeros(4), y, .002), [(0, 1.853, .016)], HELM(np.full(8, np.pi), np.r_[1.843, 1.830, 1.812, 1.785, 1.755, 1.72, 1.69, 1.665], .002)]); C = spline(q, 18); nr = norm(C - A((0, 1.70, .035))); add('ridge', hd(strap(C, nr, .013, .010, n=8)), STEEL, dens=1.1, lod=.6); add('spike', hd(orient(sweep(A([(0, 1.852, .022), (0, 1.866, .020), (0, 1.880, .017)]), [.013, .008, .0006], n=6))), STEEL, dens=1.0, lod=.6)
    for s, sd in ((1, '_l'), (-1, '_r')):
        c = A((.1125 * s, 1.730, .020)); add('disc' + sd, hd(join([button(c - A((s, 0, 0)) * .004, (s, 0, 0), r=.0225, h=.015, n=14, rim=False), button(c + A((s, 0, 0)) * .008, (s, 0, 0), r=.012, h=.010, n=10, rim=False)])), STEEL, dens=1.2, lod=.4); L = []; TP = A([(.142, 1.986, -.102), (.156, 1.950, -.121), (.165, 1.906, -.124), (.166, 1.862, -.110), (.160, 1.818, -.092), (.152, 1.776, -.074), (.144, 1.742, -.058), (.134, 1.712, -.036)]); n = len(TP)
        for row, (cnt, ln, w, lf) in enumerate(((n, 1.0, .0165, 0), (7, .62, .0150, .0055), (6, .36, .0135, .0105))):
            for i in range(cnt): u = i / (cnt - 1); e = A([np.interp(u, np.linspace(0, 1, n), TP[:, j]) for j in range(3)]); r0 = A((.115, lerp(1.744, 1.716, u), lerp(.020, -.004, u))); e = r0 + (e - r0) * ln; g = (s, 1, 1); L.append(FE.feather((r0 + (lf, 0, 0)) * g, (e + (lf * 1.3, 0, 0)) * g, (s, .10, .25), w * (1 - .15 * u), (.05, .06 * s), n=8, seed=('hw', row, i), tip=.70, sharp_=1.7, root=.55, th=.003))
        add('hwing' + sd, hd(join(L)), ch.plume, dens=1.15, cover=.55)
    nk = wear(sk, lambda m: np.minimum(np.minimum(1.70 - m.v[:, 1], m.v[:, 1] - 1.575), np.minimum(.030 - m.v[:, 2], .12 - X(m))), off=.016, it=10); add('nape', deci_w(nk, 420, sk), dict(PALE, d=(0, -1, 0)), dens=.8, fix=False)
def braids(ch, P):
    """투구 밑에서 가슴받이를 타고 허리띠까지 내려오는 두 갈래 땋은 머리"""
    f = lambda x, y, o: ch.SB.front(x, y)[2] + o
    for s, sd in ((1, '_l'), (-1, '_r')):
        q = A([(.088, 1.640, .062), (.098, 1.585, .098), (.104, 1.520, .142), (.100, 1.440, f(.100, 1.440, .026)), (.098, 1.350, f(.098, 1.350, .024)), (.100, 1.252, f(.100, 1.252, .024))]) * (s, 1, 1); L = [FW.braid(q, .0205, m=6, taper=(.85, 1.05, 1.0, .82), up=(0, 0, 1), step=.95)]; e = q[-1]; t = [sweep(spline(A([e + (j * .006, .012, 0), e + (j * .011, -.035, .006), e + (j * .004 + .002 * s, -.092, .000)]), 6), [.007, .010, .011, .009, .005, .0008], [.006, .008, .008, .006, .003, .0006], n=6) for j in (-1, 0, 1)]
        for w in t: w = orient(w); w.attr['hv'] = np.linspace(0, 1, len(w.v)); w.attr['hu'] = np.zeros(len(w.v)); w.attr['id'] = np.full(len(w.v), .4); L.append(w)
        pts = np.stack([q[0], q[2], q[3], q[4], q[5], e + (0, -.09, 0)]); ns = ch.rig.chain('x_braid', 'Head', pts, z=(0, 0, 1), side=sd, stiffness=.30, damping=.35, gravity=.7, wind=.25, collide=['spine_03', 'spine_02'], radius=.03); m = join(L); m.w = along_chain(m.v, pts, ns, 'Head', .5); ch.add('braid' + sd, m, FW.hair_paint('#c9c0c3', '#6f6470', '#f4efec'), dens=1.05, cover=.4); T = norm(q[-1] - q[-2]); g = sweep(A([e - T * .012, e, e + T * .014]), [.0125, .0135, .0125], [.0115, .0125, .0115], n=9, up=(0, 0, 1)); g.w = along_chain(g.v, pts, ns, 'Head', .5); ch.add('tie' + sd, orient(g), LEATH, dens=.9, lod=.4)
def fur(ch, sk):
    """목 뒤를 감고 앞가슴으로 내려오는 두툼한 털깃"""
    q = [(.074, 1.478, .150, .024), (.100, 1.522, .112, .032), (.128, 1.556, .050, .038), (.134, 1.568, -.022, .042), (.098, 1.560, -.088, .046), (0, 1.548, -.112, .050)]; q = A(q + [(-x, y, z, r) for x, y, z, r in q[-2::-1]]); C = spline(q[:, :3], 25); rd = np.interp(np.linspace(0, 1, 25), np.linspace(0, 1, len(q)), q[:, 3]); st = lambda p: np.stack([p[:, 0], (p[:, 1] - 1.55) * .72 + 1.55, p[:, 2]], 1); D = st(C)
    def f(p):
        p = st(p); d = np.full(len(p), 9.0)
        for a, c, ra, rc in zip(D[:-1], D[1:], rd[:-1], rd[1:]): d = smin(d, sd_cap(p, a, c, ra, rc), .012)
        return d - .010 * (fbm(p, 26.0, 3, 9) - .5)
    m = sdf_mesh(f, C.min(0) - .09, C.max(0) + .09, .013, relax=1); m = deci_w(m, 700, sk); S = Surface(m); r = hash01('vfur'); g_ = m.f; a = m.v[g_]; ar = np.linalg.norm(np.cross(a[:, 2] - a[:, 0], a[:, 3] - a[:, 1]), axis=1); L = []; nr = m.normals()
    for i in r.choice(len(g_), 330, p=ar / ar.sum()):
        w = r.dirichlet(np.ones(4)); q = (a[i] * w[:, None]).sum(0); n = norm(nr[g_[i]].mean(0)); up = .10 if q[1] > 1.575 else -1; g = A((np.sign(q[0]) * (.5 if abs(q[0]) > .05 else .15), up, -.4 if q[2] < .02 else .3)); g = norm(g - n * (g @ n) + n * .14 + (r.rand(3) - .5) * .36); ln = .024 + .018 * r.rand(); L.append(lock([q - n * .010, q + g * ln * .45 + n * .006, q + g * ln + n * (.010 * (r.rand() - .1))], .0066 + .0035 * r.rand(), .0036, q - n * .2, n=3, m=3, root=.8, peak=.25))
    ch.add('furbase', m, FUR, dens=.8); ch.add('furtuft', dress(join(L), sk), FUR, dens=.8, lod=.5)
def icicle(c, l, r_, n=5):
    a = np.arange(n) * TAU / n; R = lambda y, r: np.stack([c[0] + np.sin(a) * r, 0 * a + c[1] + y, c[2] + np.cos(a) * r], 1); m = join([grid(np.stack([R(.004, r_), R(-l * .45, r_ * .62)]), closed_u=True), fan(R(-l * .45, r_ * .62), A(c) - (0, l, 0))]); return orient(weld(Mesh(m.v, m.f), 1e-7))
def ice(ch, W):
    """판의 아래 가장자리에 매달린 고드름. 선 자세에서 아래로 짓고 기준 자세로 되돌린다"""
    r = hash01('ice'); L = []
    for p in list(ch.pieces):
        n = {'pauldron': 3, 'tasset3': 3, 'tasset0': 1, 'lame2': 1, 'copfin': 1, 'haute': 0}.get(p.name[:-2], 0)
        if not n: continue
        v = ch.rig.lbs(p.mesh, W); q = v[0] if isinstance(v, tuple) else v; f = p.mesh.f; e = np.unique(np.nonzero(q[:, 1] < np.percentile(q[:, 1], 16))[0]); e = e[(q[e, 2] > -.10)] if len(e[(q[e, 2] > -.10)]) else e; s = r.rand() * .2 + .1
        for j in range(n):
            t = np.quantile(q[e, 0] * (.6 if p.name.startswith('tas') else 1) + q[e, 2], clamp(s + j * .30)); i = e[np.argmin(np.abs(q[e, 0] * (.6 if p.name.startswith('tas') else 1) + q[e, 2] - t))]
            for g, h in ((0, 1.0), (.012 * (r.rand() + .4), .55)):
                l = (.034 + .030 * r.rand()) * h; c = q[i] + (g, .004, g * .4); m = icicle(c, l, .0054 * (.7 + .3 * h)); w = {k: np.full(len(m.v), float(x[i])) for k, x in p.mesh.w.items() if x[i] > 1e-4}; m.w = w; L.append(unpose(m, W, ch.rig))
    ks = sorted({k for m in L for k in m.w})
    for m in L: m.w = {k: m.w.get(k, np.zeros(len(m.v))) for k in ks}
    ch.add('ice', join(L), ICE, dens=.9, lod=.3, cover=0)
U = U0 / K; FIT = [dict(name=n, yaw=y, cx=x, k=k) for n, y, x, k in (('front', 0, CF, 1.0), ('left', 90, CS, .45), ('back', 180, CB, 1.0))]; FIT[2]['x1'] = 2210
if __name__ == '__main__':
    mode = (sys.argv[sys.argv.index('--') + 1:] or ['shape'])[0]; reset(); ch, b, sk = build()
    if mode == 'shape':
        for p in ch.pieces: to_obj(p.name, p.mesh, p.mat['c'] if isinstance(p.mat, dict) else '#c0b9c4' if 'wing' in p.name or p.name[:3] in ('pri', 'sec', 'cov', 'edg', 'bra') else '#393745')
        shot(WORK + 'shots/valk_s1.png', [0, 40, 90, 180, 220], at=(0, 1.40, 0), size=3.0, w=440, h=620); shot(WORK + 'shots/valk_s2.png', [0, 45, 90, 180], at=(0, 2.25, 0), size=1.25, w=550, h=560)
    else:
        ch.lifted = ('prim', 'sec', 'cov', 'arm_', 'edge'); ch.cull(keep=[p.name for p in ch.pieces if p.name.startswith(ch.lifted)]); ch.atlas(ao=mode in ('paint', 'export')); ch.base()   # 날개는 펼 때 드러나므로 가려진 면도 남긴다
        if mode == 'fit': ch.place('boss_valkyrie_turn', FIT, POSE, name='valk_fit', fixu=U, W=2720)
        else:
            X0, X1 = 885, 1365; p, W, cx = flip_view('boss_valkyrie_turn', X0, X1, 'valk_wide'); mr = lambda q: [(W - (x - X0), y) for x, y in q]; AR = ('pauldron', 'haute', 'lame', 'armstrap', 'cop', 'fore', 'vambrace', 'hand', 'back', 'finger', 'mail'); BR = ('braid', 'tie'); arm = [(996, 380), (1030, 345), (1120, 345), (1160, 420), (1160, 490), (1142, 520), (1145, 590), (1148, 660), (1118, 690), (1080, 790), (1062, 900), (975, 900), (975, 800), (1010, 770), (1030, 650), (1035, 590), (1040, 500), (996, 480)]; bs = [(1030, 300), (1048, 330), (1002, 420), (978, 480), (978, 650), (940, 662), (944, 480), (972, 400), (1008, 320)]; bl = [(330, 330), (372, 330), (374, 470), (370, 655), (330, 662), (324, 560), (322, 440)]; br = [(462, 330), (505, 330), (514, 440), (510, 560), (507, 668), (468, 662), (466, 470)]
            V = FIT + [dict(name='right', yaw=-90, cx=cx(CS), k=.45)]; ch.sheet(p, V, POSE, W=W, fixu=U, name='valk', guard=('hand', 'vambrace', 'cop', 'fore', 'back', 'finger'), side=(.82, .5), nobg=.14, maxd=18, ban=ban, still=('skull', 'brow', 'ridge', 'prim', 'sec', 'cov', 'arm_', 'edge', 'hwing', 'braid', 'belt'), own=[(arm, AR), (mr(arm), AR), (bs, BR), (mr(bs), BR), (bl, BR), (br, BR)]); ch.finish()
            if mode == 'export': ch.export(tris=58500, lod=.25, height=2.6, note='빙하 발키리', quality=84)
            ch.look('valk_l1', (0, 40, 90, 180, 220), at=(0, 1.40, 0), size=3.0, pose=POSE, w=460, h=640, ss=1); ch.look('valk_l2', (0, 45, 90, 180), at=(0, 2.10, 0), size=1.35, w=575, h=600, pose=POSE, ss=1)
