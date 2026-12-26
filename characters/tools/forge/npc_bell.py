"""종지기 할머니 — 귀마개, 두꺼운 뜨개 숄, 허리에 매단 작은 종 꾸러미"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import char as CH
from folkwear import *
CH.MASK.update(hole=2.5e5)
U, BY, CF, CS, CB = 832.5, 1462.0, 452, 1385, 2270; X = lambda m: np.abs(m.v[:, 0]); I = np.interp
SKIN = dict(c='#d29a7a', lo='#94573f', hi='#f0c6a4', k=.04); PLUM = dict(c='#573b3b', lo='#2a1a1e', hi='#7e5a57', k=.10, inner='#33242a'); CREAM = dict(c='#cbb99b', lo='#87755a', hi='#e8dcc2', k=.07, inner='#94846a'); KNIT = dict(c='#a04e37', lo='#4e1f18', hi='#c4745a', k=.10, inner='#9a4835'); GREY = dict(c='#7b766c', lo='#403c37', hi='#a8a297', k=.10); BOOT = dict(c='#6b503b', lo='#33241a', hi='#9a7a5c', k=.10); BELT = dict(c='#5c4431', lo='#2a1d14', hi='#8a6a4c', k=.08); BRASS = dict(c='#a5793c', lo='#4a3018', hi='#e0b970', k=.06); IRON = dict(c='#5d5a5c', lo='#2a282b', hi='#a3a1a4', k=.05); SILVER = dict(c='#8b8a88', lo='#3a3938', hi='#dbd9d4', k=.05); FUR = dict(c='#94714f', lo='#4b3524', hi='#c4a077', k=.24, f=2.2)
HAIR = ('#a9a59d', '#5f5b57', '#e9e5dc')
SKIRT = [(.935, .196, .198, .136, 0), (.891, .206, .205, .150, 0), (.843, .225, .216, .168, 0), (.795, .241, .224, .186, 0), (.747, .252, .238, .204, 0), (.651, .271, .253, .234, 0), (.555, .287, .267, .249, 0), (.459, .299, .280, .267, 0), (.363, .303, .284, .272, 0), (.267, .302, .274, .276, 0), (.212, .300, .266, .276, 0)]
FOLD = dict(folds=12, amp=.013, seed=7)
# 숄의 가로 단면 (팔을 내린 자세): 높이, 좌우, 앞, 뒤
SHAWL = [(1.356, .085, .070, .086, 0), (1.332, .116, .092, .102, 0), (1.305, .158, .114, .116, 0), (1.276, .197, .142, .133, 0), (1.228, .235, .173, .160, 0), (1.180, .262, .192, .174, 0), (1.132, .291, .214, .186, 0), (1.083, .302, .226, .197, 0), (1.035, .288, .226, .203, 0), (.987, .252, .218, .200, 0), (.925, .220, .207, .186, 0)]
# 숄의 세로줄: 앞 왼쪽 가장자리(밑자락) → 등 → 앞 오른쪽에서 왼 허리로 넘어온 가장자리. 위·가운데·아래의 (각, 높이)
UK = [0, .10, .20, .32, .42, .50, .58, .68, .78, .86, .93, 1.0]
AT = [36, 53, 77, 112, 148, 180, 212, 248, 283, 307, 317, 324]; YT = [1.316, 1.330, 1.342, 1.350, 1.353, 1.354, 1.353, 1.350, 1.342, 1.330, 1.320, 1.310]
AM = [-2, 38, 68, 105, 145, 180, 215, 255, 292, 324, 346, 362]; YM = [1.195, 1.200, 1.228, 1.245, 1.205, 1.175, 1.205, 1.245, 1.232, 1.200, 1.188, 1.182]
AB = [14, 36, 62, 100, 142, 180, 218, 260, 300, 334, 372, 412]; YB = [1.030, 1.045, 1.085, 1.120, 1.030, .944, 1.030, 1.120, 1.085, 1.010, .955, .945]
def bow3(t, a, m, b, k=.45): return a * (t - k) * (t - 1) / k + m * t * (t - 1) / (k * (k - 1)) + b * t * (t - k) / (1 - k)

def build():
    b = human('npc_bell'); sk = skin(b); P = b.P; ch = Char('npc_bell', Rig(b), tex=1024); add = ch.add; R = ch.rig; xH, xE, xS, yA = P['hand_l'][0], P['lowerarm_l'][0], P['upperarm_l'][0], P['upperarm_l'][1]; ch.log('치수', b.marks()); W = R.world(POSE)
    # ── 장화 ──
    for s, sd in ((1, '_l'), (-1, '_r')):
        sh = shoe(sk, sd, top=.262, off=.0215, tris_=560, h=.0055, blur=.009); y = sh.v[:, 1]; sh.v = sh.v + sh.normals() * (.004 * np.sin((y - .10) / .036 * TAU + sh.v[:, 0] * 30) * smooth(.095, .12, y))[:, None]; sh.n = None; add('boot' + sd, sh, BOOT, dens=.95, fix=False); add('sole' + sd, sole(sh, sk, sd, th=.028, y0=-.001, grow=.011, n=22), dict(c='#5a4636', lo='#2a1e16', hi='#86694f', k=.08), dens=.7)
    # ── 치마와 앞치마 ──
    sm = skirt(SKIRT, nu=44, nv=9, th=.006, hem=lambda a: .008 * np.cos(5 * a + .6) + .006 * np.cos(11 * a), **FOLD); f = sm.v[sm.f]; an = np.degrees(np.abs(np.arctan2(f[..., 0], f[..., 2]))).max(1); sm = take(sm, np.nonzero(~((an < 56) & (f[..., 1].min(1) > .42)))[0]); add('skirt', skirt_w(sm, P, .93), PLUM, dens=.72, bdens=.4)
    a = np.arange(-8, 9)[None] * TAU / 44; y0 = .332 + .028 * np.abs(np.sin(a * 1.3)) ** 2; y = np.linspace(0, 1, 8)[:, None] * (.930 - y0) + y0; G = skirt_pts([(r[0], r[1] + .011, r[2] + .012, r[3], 0) for r in SKIRT], a, y, **FOLD); ap = orient(shell(G, .004)); add('apron', skirt_w(ap, P, .93), CREAM, dens=.85)
    # ── 윗옷: 허리와 가슴께, 소매 ──
    G = skirt_pts([(1.150, .150, .178, .150, 0), (1.05, .196, .200, .150, 0), (.98, .203, .204, .146, 0), (.920, .198, .200, .138, 0)], np.linspace(0, TAU, 20, endpoint=False)[None], A([.922, .985, 1.060, 1.145])[:, None]); wa = orient(shell(G, .004, closed_u=True)); add('waist', dress(wa, sk, 12), PLUM, dens=.6)
    fr = wear(sk, lambda m: np.minimum(np.minimum(m.v[:, 1] - 1.140, 1.246 + .25 * X(m) - m.v[:, 1]), np.minimum(.085 - X(m), m.v[:, 2] - .0)), off=.008, it=10); add('front', thin(fr, 130, sk), PLUM, fix=False, dens=.9)
    x1 = xH - .052
    for s, sd in ((1, '_l'), (-1, '_r')):
        sl = wear(sk, lambda m: np.minimum(m.v[:, 0] * s - .215, np.minimum(x1 - m.v[:, 0] * s, m.v[:, 1] - 1.02)), off=lambda m: I(m.v[:, 0] * s, [.20, .26, xE - .03, xE + .05, x1 - .060, x1 - .025, x1], [.010, .016, .026, .032, .036, .026, .010]), it=8); add('sleeve' + sd, thin(sl, 470, sk), PLUM, fix=False, dens=.8)
        k_ = P['middle_01' + sd][0] * s; mt = wear(sk, lambda m: np.minimum(m.v[:, 0] * s - (x1 - .010), k_ + .010 - m.v[:, 0] * s), off=lambda m: I(m.v[:, 0] * s, [x1 - .010, x1 - .004, x1 + .040, x1 + .050, k_, k_ + .010], [.016, .0225, .0225, .0070, .0055, .0050]), it=3); add('mitt' + sd, thin(mt, 360, sk), GREY, fix=False, dens=1.05)
    hands(ch, sk, b, SKIN, n=430, x0=P['middle_01_l'][0] - xH - .012, dens=1.05)
    # ── 숄: 팔을 내린 자세에서 두르고 기준 자세로 되돌린다 ──
    nu, nv = 45, 9; u = np.linspace(0, 1, nu)[None]; t = np.linspace(0, 1, nv)[:, None]; a = np.radians(bow3(t, I(u, UK, AT), I(u, UK, AM), I(u, UK, AB))); y = bow3(t, I(u, UK, YT), I(u, UK, YM), I(u, UK, YB)); ps = posed_copy(sk, R, W)
    def shawl_at(a, y, u, t):
        G = skirt_pts(SHAWL, a, y); c = np.stack([0 * a, y - .02, 0 * a], -1); D = norm(G - c); h = .010 * smooth(.82, .90, u) - .004 * smooth(.14, .06, u) + .0030 * np.cos((t * 2.2 + .7 * np.sin(u * 9)) * TAU) * smooth(0, .15, t) + .0045 * np.cos(u * TAU * 8 + 3 * t) * t; return G + D * h[..., None]
    G = shawl_at(a, y, np.broadcast_to(u, a.shape), np.broadcast_to(t, a.shape)); sw = orient(shell(G, .007)); arms = lambda m: dress(m, ps, 10); arms(sw); smooth_w(sw, 6); E = G[-1]; ne = norm(E * (1, 0, 1)); fg, at = fringe(E, ne, .0082, l=.060, n=64, th=.0045, seed=2, flare=.32); fg.w = {k: v[cKDTree(sw.v).query(at)[1]] for k, v in sw.w.items()}; add('shawl', unpose(sw, R, W), KNIT, dens=1.0); add('fringe', unpose(fg, R, W), KNIT, dens=.8, lod=.3)
    r = spline([(.006, 1.182, .199), (.044, 1.232, .160), (.081, 1.284, .104), (.106, 1.321, .042), (.101, 1.343, -.028), (.058, 1.350, -.080), (0, 1.351, -.096), (-.058, 1.350, -.080), (-.101, 1.343, -.028), (-.106, 1.321, .042), (-.081, 1.284, .110), (-.044, 1.232, .168), (-.004, 1.180, .208)], 30); e = np.abs(np.linspace(-1, 1, 30)); rl = orient(sweep(r, I(e, [0, .6, .9, 1], [.034, .033, .027, .014]), I(e, [0, .6, .9, 1], [.026, .025, .020, .012]), n=8, fr=ear_out((0, 1.262, .015))(r))); arms(rl); smooth_w(rl, 4); add('roll', unpose(rl, R, W), KNIT, dens=1.0)
    # ── 숄을 여미는 은종 ──
    bc = A((.0, 1.172, .206)); g = bell(.033, .062, n=10); g.v = g.v + bc + (0, -.012, .022); h = [(0, .028), (.007, .024), (.008, .016), (.005, .010), (.013, .009), (.021, .014), (.030, .018), (.038, .013), (.038, .003), (.030, -.003), (.022, -.004), (.014, -.010), (.006, -.014)]; pl = slab(h + [(-x, y) for x, y in h[:0:-1]], .007, r=.002, n=1, concave=True); pl.v = pl.v @ rot('x', math.radians(-24)).T + bc + (0, .010, .012); L = [g, pl]; br = orient(join([Mesh(q.v, q.f) for q in L])); near = cKDTree(ps.v).query([bc], k=12)[1][0]; br.w = {k: np.full(len(br.v), float(v[near].mean())) for k, v in ps.w.items() if v[near].mean() > 1e-3}; add('brooch', unpose(br, R, W), SILVER, dens=1.2, lod=.4)
    # ── 허리띠 둘, 열쇠, 종 꾸러미 ──
    SW = Surface(join([Mesh(q.v, q.f) for q in (sm, ap, wa)])); hip = lambda a: I(np.degrees(np.mod(a, TAU)), [0, 40, 60, 80, 105, 140, 170, 195, 360], [.900, .908, .896, .866, .838, .842, .864, .880, .900]); b1 = ring_band(SW, lambda a: .922 - .022 * np.exp(-((np.mod(a + math.pi, TAU) - math.pi) / .75) ** 2), .0215, .008, .006, n=32)
    a = np.radians(np.linspace(46, 200, 17)); q = SW.around(a, hip(a), (0, 0), .6); o = np.stack([np.sin(a), 0 * a, np.cos(a)], 1); q = q + o * .009; b2 = orient(shell(np.stack([q - (0, .0155, 0), q + (0, .0155, 0)]), .006)); add('belt', setw(join([b1, b2]), pelvis=1.0), BELT, dens=.95)
    bk = SW.front(-.011, .884) + (0, 0, .018); st = A([(.052, .878, 0), (.034, .845, 0), (.024, .800, 0), (.024, .752, 0)]); st = SW.front(st[:, 0], st[:, 1]) + np.outer([.020, .013, .009, .007], (0, 0, 1)); add('buckle', setw(orient(frame_loop(bk, (1, 0, 0), (0, 1, 0), (0, 0, 1), .025, .031, .0050, n=14)), pelvis=1.0), SILVER, dens=1.1, lod=.3); add('strap', skirt_w(orient(sweep(st, [.018, .018, .018, .015], .003, n=5, up=(0, 0, 1))), P, .93), BELT, dens=1.0, lod=.5)
    kc = SW.front(-.131, .845) + (0, 0, .012); d = norm(SW.front(-.131, .70) - SW.front(-.131, .845)); tor = np.linspace(0, TAU, 9)[:-1]; X_, Y_ = A((1.0, 0, 0)), -d; L = [sweep(kc + np.cos(tor)[:, None] * X_ * .024 + np.sin(tor)[:, None] * Y_ * .021, .0048, n=4, closed=True), sweep([kc + d * .021, kc + d * .045, kc + d * .155], [.0085, .0055, .0050], n=5), sweep([kc + d * .048, kc + d * .058], .0098, n=5)] + [sweep([kc + d * q, kc + d * q + X_ * .024], .0042, n=4) for q in (.128, .146)]; add('key', skirt_w(orient(join([Mesh(q.v, q.f) for q in L])), P, .93), IRON, dens=1.1, lod=.4)
    Bs, Ss = [], []
    for i, (x, yt, r, h, grp) in enumerate(((.064, .800, .028, .056, 0), (.136, .786, .044, .084, 0), (.208, .800, .044, .084, 1), (.250, .834, .037, .070, 1))):
        a = math.asin(min(x / .262, .97)); o = A((math.sin(a), 0, math.cos(a))); s0 = SW.around(a, hip(a)) + o * .016; tp = SW.around(a, yt - h * .8) + o * (r * .80); tp = A((tp[0], yt, tp[2])); g = bell(r, h, n=10); T = norm(np.cross((0, 1.0, 0), o)); g.v = g.v @ np.stack([T, A((0, 1.0, 0)), o]) + tp; st = orient(shell(np.stack([np.stack([q - T * .0118, q + T * .0118]) for q in (s0 + (0, .018, 0), lerp(s0, tp, .5) + o * .004, tp + (0, .004, 0))]), .004)); ns = 'x_bell%d' % (i + 1); nm = R.chain(ns, 'pelvis', [s0, tp, tp - (0, h, 0)], z=o, stiffness=.12, damping=.22, gravity=1.0, wind=.15, collide=['thigh_l'], radius=.10); g.w = {nm[1]: np.ones(len(g.v))}; st.w = along_chain(st.v, [s0, tp], nm[:1], 'pelvis', .3); Bs.append(g); Ss.append(st)
    add('bells', orient(join(Bs)), BRASS, dens=1.2, lod=.5); add('thongs', orient(join(Ss)), BELT, dens=1.0, lod=.4)
    # ── 등의 앞치마 매듭 ──
    k = SW.back(0, .888) - (0, 0, .020); L = [ball(k, (.020, .020, .014), 7, 5)]
    for s in (1, -1): L.append(lock([k, k + (s * .034, -.012, -.020), k + (s * .070, -.066, -.022), k + (s * .048, -.092, -.014)], .026, .014, k + (0, 0, .3), n=6, m=5, root=.45, peak=.62, cone=3.0, sharp=.6))
    for s, pts in ((1, [(-.006, .868), (-.020, .78), (-.030, .69), (-.042, .612)]), (-1, [(.008, .868), (.022, .79), (.036, .71), (.040, .640)])):
        q = A(pts); q = spline(np.c_[q, q[:, 0] * 0], 7)[:, :2]; f = SW.back(q[:, 0], q[:, 1]); f[:, 2] = ndi.gaussian_filter1d(f[:, 2], 1.0, mode='nearest') - .010; G, _ = ribbon(f, (1, 0, 0), [.011, .018, .021, .022], n=7, folds=.8, amp=.002, seed=len(L), nu=4); L.append(orient(shell(G, .003)))
    add('bow', skirt_w(join(L), P, .93), CREAM, dens=.9)
    head(ch, b, sk); grips(ch, b); n = ch.tri_count(); ch.log('면 수', sum(n.values()), sorted(n.items(), key=lambda q: -q[1])[:50]); return ch, b, sk
def head(ch, b, sk):
    """얼굴, 가르마를 탄 흰머리와 쪽, 귀마개"""
    H = dict(Head=1.0); C = A((0, 1.460, b.P['Head'][2] + .006)); LN = ([0, 14, 30, 48, 62, 76, 92, 112, 140, 180], [1.549, 1.546, 1.530, 1.500, 1.470, 1.438, 1.420, 1.396, 1.372, 1.364]); line_ = lambda m: I(face_deg(m, C), *LN)
    face(ch, b, sk, c=SKIN['c'], lo=SKIN['lo'], hi=SKIN['hi'], y0=1.225, xw=.128, eyes=('#5c4a38', '#8f7a5e', '#241c17'), dens=2.1, top=line_)
    hc = wear(sk, lambda m: np.minimum(m.v[:, 1] - line_(m), .150 - X(m)), off=lambda m: .004 + (I(face_deg(m, C), [0, 30, 60, 100, 180], [.018, .021, .021, .018, .024]) - .006 * smooth(1.52, 1.58, m.v[:, 1]) - .010 * np.exp(-(m.v[:, 0] / .009) ** 2) * smooth(.0, .06, m.v[:, 2])) * smooth(-.004, .022, m.v[:, 1] - line_(m)), it=4); hc = deci(hc, 820); hc.n = None; setw(hc, **H); hc.attr['hv'] = smooth(hc.v[:, 1].max(), hc.v[:, 1].min(), hc.v[:, 1]); edge_dist(hc); SH = Surface(hc)
    ch.add('haircap', hc, hair_flow(*HAIR, (0, 1.480, b.P['Head'][2] - .01), (0, -.55, -1), n=64), dens=1.3, fix=False)
    c = A((0, 1.408, SH.back(0, 1.41)[2] - .026)); g = ball((0, 0, 0), 1.0, 18, 12); q = g.v.copy(); ro, ta = np.hypot(q[:, 0], q[:, 1]), np.arctan2(q[:, 1], q[:, 0]); g.v = q * (1 + .055 * np.cos(3 * ta + 5.5 * ro) * smooth(.12, .5, ro))[:, None] * (.064, .058, .046) + c - np.outer(-.10 * np.exp(-(ro / .22) ** 2) * (q[:, 2] < 0), (0, 0, .040)); g.n = None; ch.add('bun', setw(_hv(g), **H), hair_paint(*HAIR, seed=3), dens=1.2)
    co = wear(sk, lambda m: np.minimum(np.minimum(m.v[:, 1] - 1.232, I(np.degrees(np.arctan2(X(m), m.v[:, 2] - .01)), [0, 7, 18, 34, 55, 180], [1.250, 1.262, 1.290, 1.318, 1.332, 1.336]) - m.v[:, 1]), .085 - X(m)), off=.011, it=4); ch.add('collar', thin(co, 220, sk), CREAM, fix=False, dens=1.0)
    L = []
    for s in (1, -1): L += [lock([(s * .088, 1.500, .075), (s * .100, 1.470, .066), (s * .098, 1.436, .062), (s * .101, 1.405, .060)], .0055, .003, C, n=6, m=3, root=.8, peak=.2)]
    ch.add('strands', setw(join(L), **H), hair_paint(*HAIR, seed=5), dens=1.0, lod=0, cover=0)
    # ── 귀마개 ──
    zc = .008; L = []; r_ = hash01('muff', 4)
    for s in (1, -1):
        c = A((s * .126, 1.437, zc + .012)); g = ball((0, 0, 0), (.031, .062, .059), 14, 9); g.v = g.v * (1 + .13 * (r_.rand(len(g.v)) - .5))[:, None] + c; L.append(g)
        for i in range(15):
            th = math.radians(62 + 236 * (i + .8 * r_.rand()) / 15); e = A((0, math.cos(th), math.sin(th))); g_ = A((0, -math.sin(th), math.cos(th))); x = s * (-.010 + .024 * r_.rand()); p_ = c + A((x, 0, 0)) + e * A((0, .061, .058)) * (.90 - 260 * x * x); dn = norm(e * .55 + g_ * (.9 * r_.rand() + .2) + A((s * .25, -.45, 0))); L.append(lock([p_, p_ + dn * .009, p_ + dn * (.018 + .008 * r_.rand())], .0125, .0065, c, n=4, m=3, root=.95, peak=.2, cone=1.4))
    mf = join([Mesh(q.v, q.f) for q in L]); ch.add('muff', setw(mf, **H), FUR, dens=.9)
    a = np.linspace(-math.pi / 2, math.pi / 2, 19); mid = np.stack([.1185 * np.sin(a) * (1 + .03 * np.cos(2 * a)), 1.487 + .1265 * np.cos(a) ** .92, zc + .016 + .034 * np.cos(a)], 1); top = SH.cast(A((0, 1.45, zc)) + (mid - A((0, 1.45, zc))) * 1.6, -norm(mid - A((0, 1.45, zc))), .4); r0 = np.linalg.norm(top - A((0, 1.45, zc)), axis=1) + .0045; r1 = np.linalg.norm(mid - A((0, 1.45, zc)), axis=1); mid = A((0, 1.45, zc)) + norm(mid - A((0, 1.45, zc))) * np.maximum(r0, r1 * .99)[:, None]; w = .0210; G = np.stack([mid + A((0, 0, -w)), mid + A((0, .0015, 0)), mid + A((0, 0, w))]); ch.add('band', setw(orient(shell(G, .005)), **H), dict(c='#5e4231', lo='#2a1c14', hi='#93725a', k=.08), dens=1.1)
def _hv(m): m.attr['hv'] = smooth(m.v[:, 1].max(), m.v[:, 1].min(), m.v[:, 1]); m.attr['hu'] = m.v[:, 0] * 40; m.attr['id'] = np.full(len(m.v), .5); return m

def bend(n, w, x, y):
    """모델의 깃은 설정화의 깃보다 높이 있다(옆에서 3~5cm). 그대로 옮기면 깃과 어깨 위쪽이 그림의 목 살갗과 짝지어져 빈자리로 남으므로, 그만큼 아래의 뜨개를 가져온다. 어깨를 내려가며 사라진다"""
    o = np.zeros((len(x), 2)); v = w['name']; d = (x - w['cx']) * (-1 if v == 'right' else 1); K = [-94, -39, 17, 67, 96]
    if n not in ('shawl', 'roll'): return o
    top, up, L = (I(d, K, [370, 341, 321, 316, 327]), I(d, K, [52, 36, 26, 13, 6]), 170) if v in ('side', 'right') else (316, 20, 90) if v == 'back' else (318, 14, 90); o[:, 1] = up * smooth(1, 0, (y - top) / L); return o
def mend(ch):
    """깃과 숄의 겉면을 다시 합친다. 비스듬히 본 그림까지 받고, 그래도 빈 자리(귀마개 뒤, 깃 안쪽)는 둘레의 뜨개 색을 거리로 저울질해 끊기는 선 없이 잇는다. 설정화가 어깨 윤곽에 칠한 보랏빛 반사광은 붉은 그늘로 누른다"""
    LM = A((.2126, .7152, .0722)); r_ = np.random.default_rng(5)
    for i, p in enumerate(ch.pieces):
        if p.name not in ('shawl', 'roll'): continue
        T = CH.Texels(ch, i); W = ch.Wt[ch.at.iy[T.t], ch.at.ix[T.t]]; k = max((np.nonzero(T.bk < .5)[0], np.nonzero(T.bk >= .5)[0]), key=lambda k: W[k].sum()); y, x = ch.at.iy[T.t[k]], ch.at.ix[T.t[k]]; P, N, w = T.P[k], T.N[k], W[k]   # 그림이 더 닿은 쪽이 겉면
        q = ch.C[y, x] / np.maximum(w, 1e-9)[:, None]; b = q[:, 2] / np.maximum(q[:, 1], .02); q[:, 2] *= np.where(b > .76, .76 + .06 * np.tanh((b - .76) / .06), b) / np.maximum(b, 1e-3); tr = cKDTree(P); nb = tr.query(P, k=32)[1]
        u = (w > 5e-5)[nb][..., None]; m = smooth(.6, 1.6, np.log(np.maximum(w, 1e-5))[nb].std(1))[:, None] * (w > 5e-5)[:, None]; q = q * (1 - m) + (q[nb] * u).sum(1) / np.maximum(u.sum(1), 1) * m   # 한 그림이 뚝 끊기고 다른 그림이 드러나는 선은 둘레 색으로 푼다 (안 풀면 톱니가 된다)
        w = smooth(5e-5, 6e-4, w); w = smooth(.5, .95, w[nb].mean(1)); g = np.nonzero(w > .7)[0]; s = r_.choice(g, min(len(g), 5000), replace=False); av = q[g][cKDTree(P[g]).query(P[s], k=min(60, len(g)))[1]].mean(1); f = q.copy(); j = np.nonzero(w < .999)[0]   # 가는 조각은 버리고, 깃에 가려 잘린 가장자리는 1cm 폭으로 푼다 (면을 줄이고 자세를 잡으면 깃 밑이 조금 드러난다)
        for a in range(0, len(j), 4000): t = j[a:a + 4000]; d = np.maximum((P[t] ** 2).sum(1)[:, None] + (P[s] ** 2).sum(1) - 2 * P[t] @ P[s].T, 0) + (1 - clamp(N[t] @ N[s].T)) * .0012; u = 1 / (d + 1e-4) ** 2; f[t] = u @ av / u.sum(1, keepdims=True)
        b = ch.base_rgb[y, x] @ LM; fine = np.clip(b / np.maximum(b[tr.query(P, k=80)[1]].mean(1), .02), .8, 1.25); ch.rgb[y, x] = clamp(f * fine[:, None] * (1 - w[:, None]) + q * w[:, None]); ch.log('숄 잇기', p.name, len(k), '그림이 닿은 비율 %.0f%%' % (100 * (w > .5).mean()))
def meld(ch, keep=.4):
    """숄과 깃의 마지막 손질. 게임이 해와 그늘을 다시 먹이므로 (1) 설정화가 칠한 큰 주름 그늘은 keep만큼만, 옆그림과 뒷그림이 만나는 자리(그림의 무게가 가벼운 곳)에서는 거의 남기지 않는다: 두 그림의 그늘이 뭉치면 얼룩으로 보인다. 그늘의 빛깔도 갈색이 아니라 짙은 붉은색으로 맞춘다. (2) 깃은 둥근 대롱이라 숄에 파묻히는 아랫면이 해를 등져 모난 검은 조각이 된다: 파묻힌 선에 가까울수록 색과 법선을 숄에 가깝게 한다"""
    LM = A((.2126, .7152, .0722)); r_ = np.random.default_rng(7); nm = [p.name for p in ch.pieces]; at = ch.at; V0 = at.V; VP = ch.posed(POSE)[0]; D = {}
    for n in ('shawl', 'roll'):
        i = nm.index(n); T = CH.Texels(ch, i); at.V = VP; Q = CH.Texels(ch, i).P; at.V = V0; W = ch.Wt[at.iy[T.t], at.ix[T.t]]; k = max((np.nonzero(T.bk < .5)[0], np.nonzero(T.bk >= .5)[0]), key=lambda k: W[k].sum()); y, x = at.iy[T.t[k]], at.ix[T.t[k]]; Q, W = Q[k], W[k]
        c = ch.rgb[y, x]; s = r_.choice(len(k), min(len(k), 7000), replace=False); nb = cKDTree(Q).query(Q[s], k=140)[1]; lc = c[nb].mean(1); lo = lc @ LM; ts = cKDTree(Q[s]); wd = lo[ts.query(Q[s], k=90)[1]].mean(1); r = lo / np.maximum(wd, .02)
        K = I(W[nb].mean(1), [.05, .16], [.12, keep]); g = (1 - (1 - r) * np.where(r < 1, K, I(W[nb].mean(1), [.05, .16], [.2, 1]))) / np.maximum(r, .05); h = np.clip(I(r, [.6, 1], [.44, .52]) / np.maximum(lc[:, 1] / np.maximum(lc[:, 0], .02), .1), .8, 1); d, j = ts.query(Q, k=10); u = 1 / (d + .002) ** 2; u /= u.sum(1, keepdims=True); w = smooth(1.12, 1.19, Q[:, 1])[:, None]
        G = (np.stack([g, g * h, g * h], 1)[j] * u[..., None]).sum(1); ch.rgb[y, x] = clamp(c * (1 + (G - 1) * w)); D[n] = (T, k, Q, y, x); ch.log('그늘 누그러뜨리기', n, '가장 어두운 곳 %.2f배' % np.percentile(r, 1))
    (S, a, Qs, ys, xs), (R, b, Qr, yr, xr) = D['shawl'], D['roll']; ts = cKDTree(Qs); d = ts.query(Qr)[0]; cs, cr = ch.rgb[ys, xs], ch.rgb[yr, xr]; f = np.nonzero(d < .022)[0]
    g = cs[ts.query(Qr[f], k=70)[1]].mean(1) / np.maximum(cr[cKDTree(Qr).query(Qr[f], k=70)[1]].mean(1), .02); cr[f] = clamp(cr[f] * np.clip(g, .6, 1.25) ** (smooth(.020, .003, d[f]) * .9)[:, None]); ch.rgb[yr, xr] = cr
    i = nm.index('roll'); o = sum(len(p.mesh.v) for p in ch.pieces[:i]); m = ch.pieces[i].mesh; d, j = ts.query(VP[o:o + len(m.v)]); w = (smooth(.024, .004, d) * .5)[:, None]; m.n = norm(m.n * (1 - w) + S.N[a][j] * w); ch.log('깃 잇기', '색', len(f), '법선', int((w > .2).sum()), '/', len(m.v)); return ch
def nook(ch):
    """목둘레의 깊은 구석(숄 깃의 목 쪽 면, 귀마개 밑의 목 옆). 게임이 틈새 그늘을 화면에서 한 번 더 먹이므로, 설정화에서 번진 그늘을 덜어 붉은 천과 살빛으로 읽히게 한다"""
    LM = A((.2126, .7152, .0722)); r_ = np.random.default_rng(3)
    for i, p in enumerate(ch.pieces):
        if p.name not in ('roll', 'shawl', 'head'): continue
        T = CH.Texels(ch, i); y, x = ch.at.iy[T.t], ch.at.ix[T.t]; c = ch.rgb[y, x]; Q = T.P - A((0, 0, .010)); r = np.hypot(Q[:, 0], Q[:, 2]); inn = -(T.N[:, 0] * Q[:, 0] + T.N[:, 2] * Q[:, 2]) / np.maximum(r, 1e-3)
        if p.name == 'head': w = smooth(.90, .45, T.AO) * smooth(1.415, 1.385, T.P[:, 1]) * smooth(1.255, 1.275, T.P[:, 1]) * smooth(.055, .030, T.P[:, 2]) * (r < .11); want, top = .50, 1.55
        else: w = smooth(-.25, .35, inn) * smooth(1.225, 1.265, T.P[:, 1]) * (r < .16); want, top = float(hexc('#9a4835') @ LM), 2.2
        k = np.nonzero(w > .01)[0]
        if len(k) < 50: continue
        S = r_.choice(k, min(len(k), 6000), replace=False); L = (c[S] @ LM)[cKDTree(T.P[S]).query(T.P[k], k=24)[1]].mean(1); g = np.clip(want / np.maximum(L, .02), 1, top); c[k] = clamp(c[k] * (1 + (g - 1) * w[k])[:, None]); ch.rgb[y, x] = c; ch.log('구석 밝히기', p.name, len(k), '배율 %.2f' % float(np.median(g)))
def ban(n, c, bk):
    """조각마다 받아들일 색"""
    r, g, b = c[:, 0], c[:, 1], c[:, 2]; L = c.mean(1); q = np.maximum(r, .02); sat = (r - b) / q; gr = g / q; bg = b / np.maximum(g, .02)
    if n == 'roll': return smooth(.44, .54, sat) * smooth(.62, .57, gr) * smooth(.95, .87, bg)
    if n in ('shawl', 'fringe'): return smooth(.32, .42, sat) * smooth(.80, .74, gr) * smooth(.95, .87, bg) * smooth(.66, .58, L)
    if n in ('skirt', 'waist', 'front') or n.startswith('sleeve'): return smooth(.82, .75, gr) * smooth(.50, .44, sat) * smooth(.50, .42, L) * smooth(.84, .91, bg)
    if n in ('apron', 'bow', 'collar'): return smooth(.38, .31, sat) * smooth(.82, .87, gr) * smooth(.30, .44, L)
    if n.startswith('mitt'): return smooth(.30, .22, sat) * smooth(.72, .64, L)
    if n in ('haircap', 'bun', 'strands'): return smooth(.30, .22, sat) * smooth(.22, .32, L)
    if n == 'muff': return smooth(.24, .32, sat) * smooth(.685, .720, gr)
    if n == 'bells': return smooth(.34, .46, sat) * smooth(.66, .72, gr)
    if n.startswith('hand'): return smooth(.24, .32, sat)
    if n in ('belt', 'strap', 'thongs', 'band'): return smooth(.56, .48, L) * smooth(.12, .2, sat) * smooth(.54, .62, gr)
    if n in ('key', 'buckle'): return smooth(.34, .24, sat) * smooth(.62, .5, L)
    if n == 'brooch': return smooth(.26, .17, sat)
    return np.ones(len(c))
POSE = RG.stand(60, clav=2, fore=9, leg=1.2, curl=(14, 24, 16), toe=25, thumb=6)
for sd, k in (('_l', 1), ('_r', -1)): POSE['lowerarm' + sd] = rot('y', math.radians(-8 * k)) @ POSE['lowerarm' + sd]; POSE['upperarm' + sd] = rot('y', math.radians(20 * k)) @ POSE['upperarm' + sd]
FIT = [dict(name='front', yaw=0, cx=CF, by=BY), dict(name='side', yaw=90, cx=1392, by=BY, k=.5), dict(name='back', yaw=180, cx=CB, by=BY)]
if __name__ == '__main__':
    mode = (sys.argv[sys.argv.index('--') + 1:] or ['shape'])[0]; reset(); ch, b, sk = build(); at = dict(at=(0, .81, 0), size=1.80, pose=POSE, w=460, h=760, ss=1)
    ch.cull(); ch.atlas(ao_size=512 if mode in ('shape', 'fit') else 1024, pose=POSE, stand=('shawl', 'roll')); ch.base()
    if mode in ('shape', 'fit'):
        if mode == 'shape': ch.look('be_s1', (0, 40, 90, 180, 220), **at); ch.look('be_s2', (0, 45, 90, 180), at=(0, 1.38, 0), size=.60, w=575, h=640, pose=POSE, ss=1)
        ch.place('npc_bell_turn', FIT, POSE, name='be_fit', fixu=U)
    else:
        X0, X1 = 1130, 1660; p, W, cx = flip_view('npc_bell_turn', X0, X1, 'be_wide'); mr = lambda q: [(W - (x - X0), y) for x, y in q]; AR = ('sleeve', 'mitt', 'hand'); FR = ('apron', 'bells', 'thongs', 'belt', 'buckle', 'strap', 'key', 'boot', 'sole'); BE = ('bells', 'thongs', 'belt', 'buckle', 'strap', 'key'); BS = [(1205, 722), (1400, 700), (1400, 850), (1372, 894), (1222, 900), (1222, 832), (1205, 828)]; BF = [[(308, 748), (330, 742), (332, 690), (362, 690), (364, 745), (376, 760), (374, 800), (354, 830), (362, 905), (312, 908), (318, 830), (306, 790)], [(444, 742), (500, 742), (502, 780), (494, 840), (450, 840), (440, 790)], [(474, 780), (500, 742), (570, 730), (690, 735), (708, 800), (690, 852), (664, 887), (600, 902), (530, 902), (518, 864), (474, 864)]]; NK = [(1246, 300), (1440, 300), (1454, 322), (1402, 348), (1354, 378), (1306, 420), (1290, 402), (1250, 366)]; HN = ('head', 'eyes', 'haircap', 'bun', 'strands', 'muff', 'collar'); JW = [(1284, 298), (1326, 298), (1332, 356), (1288, 364)]; V = FIT + [dict(name='right', yaw=-90, cx=cx(1396), by=BY, k=.5)]
        arm = [(1420, 645), (1415, 690), (1402, 728), (1402, 765), (1396, 800), (1370, 855), (1353, 890), (1358, 910), (1378, 908), (1386, 944), (1408, 958), (1430, 952), (1460, 926), (1470, 860), (1478, 822), (1490, 785), (1510, 732), (1530, 690), (1538, 645)]
        ring = lambda x, y, rx, ry: [(x + rx * math.cos(a), y + ry * math.sin(a)) for a in np.linspace(0, TAU, 25)[:-1]]; mu = ring(1382, 268, 58, 62); ml = [(318, 203), (370, 203), (381, 260), (377, 322), (330, 328), (314, 270)]; m2 = [(904 - x, y) for x, y in ml]; FQ = [(1210, 165), (1296, 165), (1312, 240), (1304, 300), (1210, 350)]; ch.sides['head'] = (.62, .36)
        ch.sheet(p, V, POSE, W=W, fixu=U, name='be', guard=('hand', 'sleeve', 'mitt', 'muff', 'band', 'bells', 'thongs'), gpx={'': 22, 'shawl': 5, 'roll': 5}, bend=bend, feather=[(('shawl', 'roll'), 7)], side=(.80, .5), maxd=20, ban=ban, own=[(q, BE) for q in BF + [BS, mr(BS)]] + [([(1140, 690), (1392, 680), (1392, 1210), (1140, 1210)], FR), (mr([(1140, 690), (1392, 680), (1392, 1210), (1140, 1210)]), FR), (arm, AR), (mr(arm), AR), (mu, ('muff',)), (mr(mu), ('muff',)), (ml, ('muff',)), (m2, ('muff',)), (NK, HN + ('roll',)), (mr(NK), HN + ('roll',))], soft=[(FQ, 5, ('head',)), (mr(FQ), 5, ('head',)), (JW, 7, ('head',)), (mr(JW), 7, ('head',))], still=('boot', 'sole', 'skirt', 'apron', 'waist', 'front', 'sleeve', 'mitt', 'shawl', 'fringe', 'roll', 'brooch', 'belt', 'buckle', 'strap', 'key', 'bells', 'thongs', 'bow', 'collar', 'haircap', 'bun', 'strands', 'muff', 'band')); ch.finish(); mend(ch); nook(ch); meld(ch)
        ch.look('be_l1', (0, 40, 90, 180, 220), **at); ch.look('be_l2', (0, 45, 90, 180), at=(0, 1.40, 0), size=.56, w=575, h=640, pose=POSE, ss=1)
        ch.look('be_z', (0, 45, 90, 315), at=(0, .84, 0), size=.62, w=760, h=640, pose=POSE, ss=1)
        if mode == 'export': ch.look('be_f', (0, 30, 90), at=(0, 1.43, .03), size=.32, w=760, h=760, pose=POSE, ss=1); ch.export(tris=14300, lod=.25, height=1.6, note='종지기 할머니. 허리의 종 x_bell1..4_01·02가 흔들린다', quality=88, info=dict(face=.47))
