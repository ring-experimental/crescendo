"""산왕 — 바위와 이끼가 자란 5m의 트롤. 전나무 뿌리 왕관, 이끼 수염, 바위 몽둥이. 2.0m 틀로 짓고 2.5배로 키운다"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bosses import *
from char import flip_view
from wardrobe import *
from wild import *
from rig import Rig, setw, by_length, along_chain, mixw
FLESH = dict(c='#5a5675', lo='#28243c', hi='#8f8aa8', k=.16, f=.8, d=(.2, -1, 0), cvk=1.2); STONE = dict(c='#5d5b72', lo='#2a273a', hi='#a3a1b4', k=.18, f=.7, d=(.4, -1, 0), cvk=1.8); MOSS = dict(c='#4c473f', lo='#1f1c1d', hi='#847c6c', k=.35, d=(0, -1, 0), f=1.2); WOOD = dict(c='#5f5048', lo='#251e20', hi='#9a8878', k=.30, d=(0, 1, 0)); FUR = dict(c='#4f444a', lo='#211c23', hi='#857880', k=.40, d=(0, -1, .1), f=1.3); HIDE = dict(c='#5a463a', lo='#2a2020', hi='#94785f', inner='#2b2222', k=.18, seam=.01); ROPE = dict(c='#7b6450', lo='#33271f', hi='#b79a78', k=.2); HORN = dict(c='#8a6a4c', lo='#3a2a20', hi='#cda67a', k=.18, d=(1, 0, 0))
X = lambda m: np.abs(m.v[:, 0]); smax = lambda a, b, k: -smin(-a, -b, k); K = 2.5
def deci_(m, n, sk): q = deci(m, n); dress(q, sk); return edge_dist(q)

def head_sdf(c):
    """얼굴: 무거운 눈두덩, 길고 둥근 코, 아래로 처진 넓은 입. c는 두 눈 사이의 높이"""
    c = A(c, float)
    def f(p):
        q = p - c; s = np.stack([np.sqrt(q[:, 0] ** 2 + 1e-6), q[:, 1], q[:, 2]], 1); E = lambda o, r: sd_ell(s, A(o, float), A(r, float))
        d = E((0, .060, -.010), (.126, .150, .152)); d = smin(d, E((0, -.055, .045), (.116, .115, .105)), .04); d = smin(d, E((0, -.158, .040), (.108, .062, .098)), .045); d = smin(d, E((.070, -.052, .100), (.042, .040, .045)), .03); d = smin(d, sd_cap(s, A((0, .024, .140)), A((.086, .046, .100)), .024, .021), .018); d = smin(d, sd_cap(s, A((.036, .001, .143)), A((.084, .016, .118)), .0125, .010), .006)
        d = smin(d, sd_cap(s, A((0, .026, .142)), A((0, -.040, .188)), .021, .033), .016); d = smin(d, E((0, -.053, .195), (.040, .042, .040)), .015); d = smin(d, E((.034, -.060, .164), (.022, .019, .027)), .012); d = smin(d, E((0, -.106, .122), (.070, .030, .042)), .02); d = smin(d, E((0, -.150, .130), (.082, .019, .034)), .014)
        d = smax(d, -E((.059, -.006, .168), (.024, .0110, .040)), .006); t = s + np.stack([0 * s[:, 0], 3.2 * s[:, 0] ** 2, 0 * s[:, 0]], 1); return smax(d, -sd_ell(t, A((0, -.131, .180)), A((.082, .0055, .062))), .006)
    return f
def ear(c, s):
    P = spline(A([(0, 0, 0), (.032, .026, -.018), (.064, .056, -.044), (.090, .092, -.075)]), 8); w = np.interp(np.linspace(0, 1, 8), [0, .25, .55, .85, 1], [.030, .040, .029, .010, .001]); up = norm(A((-.55, .75, -.1))); n = norm(A((.55, .1, 1.))); u = np.linspace(-1, 1, 6); G = P[:, None] + up * (u[None, :, None] * w[:, None, None]) + n * ((u[None] ** 2 - .6) * w[:, None] * .5)[..., None]; m = orient(shell(G, .012)); m.v = m.v * (s, 1, 1) + A(c); return orient(m.flip()) if s < 0 else m
def crown(ch, c0):
    """엮은 뿌리 띠와 오르간 파이프처럼 솟은 뿌리들"""
    tilt = rot('x', math.radians(6)); L = []; r = hash01('crown'); a = np.linspace(0, TAU, 40, endpoint=False)
    for j in range(6):
        ph = r.rand() * TAU; k = 2 + j % 3; y = .046 * np.sin(a * k + ph) * (.6 + .4 * np.sin(a * 2 + j)) + (j - 2.5) * .011; o = .009 * np.cos(a * k + ph) + .004 * (j % 2); P = np.stack([np.sin(a) * (.150 + o), y, np.cos(a) * (.161 + o)], 1); rr = .0145 + .003 * np.sin(a * 5 + ph); L.append(sweep(P, rr, rr * .92, n=5, closed=True, up=(0, 1, 0)))
    for i, (d, top, lean, br) in enumerate(((0, .362, -.004, 1), (-30, .285, .012, 1), (37, .228, .012, 0), (-82, .230, .016, 0), (75, .272, .006, 1), (112, .240, .02, 0), (-118, .195, -.02, 1), (150, .225, .02, 0), (180, .235, 0, 1), (-150, .245, -.02, 0))):
        t = math.radians(d); e = A((math.sin(t), 0, math.cos(t))); b0 = e * (.152, 1, .163); q = r.rand(6) - .5; s = A((math.cos(t), 0, -math.sin(t))); P = [b0 + s * -.055 * np.sign(q[0]) + (0, -.030, 0), b0 + (0, .012, 0) + e * .008, b0 + (0, top * .33, 0) + e * (.012 + .015 * q[1]) + s * .022 * q[2] * 2, b0 + (0, top * .64, 0) + e * .004 + s * (lean * .4 - .020 * q[2] * 2), b0 + (0, top, 0) + e * (.010 * q[3] - (.062 if i == 0 else .012)) + s * lean]; L.append(root(P, A([.020, .0215, .0165, .0110, .0015]) * (1.38 if i == 0 else 1.0), n=10, seed=('sp', i), m=6, wob=.18, knots=.16))
        if br: m0 = lerp(P[2], P[3], .25); L.append(root([m0 - (0, .012, 0), m0 + s * .026 * np.sign(q[4]) + (0, .040, 0), m0 + s * .034 * np.sign(q[4]) + (0, top * .30, 0)], [.0095, .0075, .001], n=6, seed=('br', i), m=5, wob=.15))
    m = join(L); m.v = m.v @ tilt.T + c0; ch.add('crown', setw(m, Head=1.0), dict(WOOD), dens=.95, lod=.6)
def strands(ch, c, sk):
    """이끼 수염(뼈 셋)과 옆머리"""
    r = hash01('beard'); L = []; pts = A([c + (0, -.180, .120), c + (0, -.300, .150), c + (0, -.420, .150), c + (0, -.525, .125)]); ns = ch.rig.chain('x_beard', 'Head', pts, z=(0, 0, 1), stiffness=.22, damping=.30, gravity=.8, wind=.4, collide=['spine_02', 'spine_03'], radius=.25)
    for row, (n, k) in enumerate(((13, 1.0), (15, .86), (11, .62))):
        for i in range(n):
            t = math.radians(lerp(-104, 104, (i + .5) / n) + 7 * (r.rand() - .5)); s_, q = math.sin(t), math.cos(t); y0 = -.165 + .150 * (1 - max(q, 0)) ** 1.4 + .012 * row; p0 = c + (s_ * .110, y0, .045 + .088 * q - .012 * row); ln = np.interp(abs(math.degrees(t)), [0, 25, 60, 104], [.375, .33, .25, .19]) * (1.05 - .1 * row) * (.82 + .30 * r.rand()) * k; e = p0 + (s_ * .050 + .03 * (r.rand() - .5), -ln, .030 * q - .02 + .02 * (r.rand() - .5)); m1 = lerp(p0, e, .35) + (s_ * .030, 0, .040 * max(q, 0) + .010); m2 = lerp(p0, e, .70) + (s_ * .010 + .02 * (r.rand() - .5), 0, .025 * max(q, 0)); L.append(lock([p0 - (0, -.010, .012), m1, m2, e], .019 + .009 * r.rand(), .010, c + (0, -.1, -.05), n=9, m=5, root=.7, peak=.25))
    for s in (1, -1):                                    # 콧수염
        for i in range(3): p0 = c + (s * (.030 + .018 * i), -.092 - .010 * i, .160 - .012 * i); L.append(lock([p0, p0 + (s * .030, -.040, .010), p0 + (s * .050, -.105 - .02 * r.rand(), .000)], .012, .007, c, n=6, m=5, root=.7, peak=.3))
    m = join(L); m.w = along_chain(m.v, pts, ns, 'Head', .5); k = smooth(-.10, -.18, m.v[:, 1] - c[1]) * smooth(.13, .09, np.abs(m.v[:, 0])); m.w = {n: x * k for n, x in m.w.items()}; m.w['Head'] = m.w.get('Head', 0) + (1 - k); ch.add('beard', m, dict(MOSS), dens=.9, lod=.55); L = []; r = hash01('hair')
    for s in (1, -1):
        for i in range(9): t = math.radians(74 + 13 * i + 6 * r.rand()); d = A((math.sin(t), 0, math.cos(t))); p0 = c + d * (.126, 1, .150) + (0, .080, -.010); ln = .27 + .10 * r.rand() - .010 * i; e = p0 + d * (.045, 1, .060) + (0, -ln, -.02 * r.rand()); e = e * (1, 1, 1); m = lock([p0, p0 + d * .022 + (0, -.09, 0), lerp(p0, e, .65) + d * .018, e], .020 + .008 * r.rand(), .009, c, n=8, m=5, root=.8, peak=.3); m.v = m.v * (s, 1, 1); L.append(m if s > 0 else m.flip())
    cap = sdf_mesh(lambda p: sd_ell(p, c + (0, .072, -.022), (.136, .158, .158)) + .004 * np.sin(np.arctan2(p[:, 0], p[:, 2] - c[2]) * 21), c + (-.17, .035, -.20), c + (.17, .25, .16), .017, relax=1); cap = clip(cap, cap.v[:, 1] - c[1] - .055); m = join([Mesh(q.v, q.f) for q in L] + [Mesh(cap.v, cap.f)]); y = m.v[:, 1] - c[1]; k = smooth(-.05, -.20, y); setw(m, Head=1 - .75 * k, spine_03=.75 * k); ch.add('hair', m, dict(MOSS), dens=.85, lod=.55)
def mantle(ch, sk):
    """어깨를 덮은 이끼 털"""
    def cut(m):
        x, y, z = X(m), m.v[:, 1], m.v[:, 2]; low = np.where(z > .02, np.interp(x, [.10, .17, .30, .42], [1.72, 1.640, 1.615, 1.600]), np.interp(x, [0, .08, .20, .32, .42], [1.330, 1.365, 1.465, 1.560, 1.610])); w = smooth(-.02, .06, z); low = np.interp(x, [0, .08, .20, .32, .42], [1.330, 1.365, 1.465, 1.560, 1.610]) * (1 - w) + np.interp(x, [.10, .17, .30, .42], [1.74, 1.640, 1.615, 1.600]) * w; return np.minimum(np.minimum(y - low - rag(x * 3 + z * 2, 5, .03, .02), .305 + .02 * np.sin(z * 40) - x), np.where(z > .03, x - .125, 1.0))
    base = wear(sk, cut, off=.030, it=10); base.v = base.v + base.normals() * ((fbm(base.v, 13.0, 3, 9) - .5) * .035)[:, None]; base.n = None; base = deci_(base, 1400, sk); S = Surface(base); r = hash01('fur'); f = base.f; a = base.v[f]; ar = np.linalg.norm(np.cross(a[:, 2] - a[:, 0], a[:, 3] - a[:, 1]), axis=1); ed = base.attr['ed'][f].mean(1); p = ar * (1 + 2.4 * (ed < .05)); idx = r.choice(len(f), 270, p=p / p.sum()); L = []
    for i in idx:
        w = r.dirichlet(np.ones(4)); q = (a[i] * w[:, None]).sum(0); n = S.nrm(q[None], 12)[0]; g = A((np.sign(q[0]) * (.55 if abs(q[0]) > .1 else .1), -1.0, -.25 if q[2] < 0 else .25)); g = norm(g - n * (g @ n) + n * .22 + (r.rand(3) - .5) * .45); ln = .062 + .050 * r.rand(); L.append(lock([q - n * .012, q + g * ln * .45 + n * .010, q + g * ln + n * (.012 * (r.rand() - .2))], .0125 + .008 * r.rand(), .0055, q - n * .2, n=4, m=3, root=.8, peak=.25))
    fu = dress(join(L), sk); ch.add('mantle', thicken(base, .012, .03), dict(FUR), dens=.8, fix=False); ch.add('tufts', fu, dict(FUR), dens=.75, lod=.45); return S
def skirt(ch, b, sk, SF):
    """허리에 두른 가죽, 접어 넘긴 윗단, 두 줄 밧줄, 부러진 뿔피리"""
    R = ch.rig; WY = 1.000; S = Surface(take(sk, np.nonzero((sk.v[sk.f][:, :, 1] > .36).all(1) & (np.abs(sk.v[sk.f][:, :, 0]) < .40).all(1))[0])); nu = 57; a = np.linspace(-math.pi, math.pi, nu); dg = np.degrees(a); hem = np.interp(dg, [-180, -165, -150, -128, -105, -90, -72, -58, -46, -34, -27, -17, 0, 9, 18, 27, 34, 46, 58, 72, 90, 105, 128, 150, 165, 180], [.52, .60, .625, .71, .67, .66, .69, .75, .69, .585, .59, .50, .445, .515, .50, .575, .69, .69, .75, .68, .66, .67, .71, .625, .60, .52]) + rag(a * .32, 11, .045, .02) - .012; hem[-1] = hem[0]; c = (0, .06); fw = .5 + .5 * np.cos(a); wy = np.interp(np.abs(dg), [0, 30, 60, 90, 180], [.935, .965, 1.0, 1.03, 1.055])
    G = drape(S, a, wy, hem, nv=10, off=.026 - .012 * fw, slope=.02 + .10 * np.sin(a) ** 2, c=c, r=.8, fold=lambda u, t: .014 * t * np.cos(u * TAU * 8 + .6 * np.sin(u * 20)) * smooth(.05, .4, t)); G[..., 2] -= .055 * np.clip((.93 - G[..., 1]) / .45, 0, 1) ** .8 * np.maximum(np.cos(a), 0)[None] ** 2; m = orient(shell(G, .010)); y = m.v[:, 1]; th = np.arctan2(m.v[:, 0], m.v[:, 2] - c[1]); dn = smooth(.90, .66, y); lf = smooth(-.9, .9, np.sin(th) * 1.5); cen = np.abs(np.cos(th)) ** 2.2; ns = {}
    for nm, z in (('x_hidef', 1), ('x_hideb', -1)): zc = S.cast((0, .9, z * .9 + .0), (0, 0, -z))[2] + z * .03; ns[z] = R.chain(nm, 'pelvis', [(0, .92, zc), (0, .72, zc + z * .02), (0, .50, zc + z * .03), (0, .37, zc + z * .035)], z=(0, 0, z), stiffness=.25, damping=.35, gravity=1.0, wind=.3, collide=['thigh_l', 'thigh_r'], radius=.15)
    setw(m, pelvis=1 - .70 * dn, thigh_l=.70 * dn * lf, thigh_r=.70 * dn * (1 - lf)); k = cen * smooth(.94, .84, y); w = {}
    for z in (1, -1):
        for n, x in by_length(.92 - y, [0, .20, .42, .55], ns[z], 'pelvis', .5).items(): w[n] = w.get(n, 0) + x * (np.cos(th) * z > 0)
    mixw(m, w, k); ch.add('hide', m, HIDE, dens=.8, bdens=.5)
    top = drape(S, a, wy + .012, wy - np.interp(np.abs(dg), [0, 12, 30, 90, 180], [.075, .040, .055, .040, .045]) + rag(a * .3, 7, .035, .02), nv=4, off=.036 - .012 * fw, slope=.30, c=c, r=.8); q = orient(shell(top, .009)); ch.add('hidetop', setw(q, pelvis=.65, spine_01=.35), dict(HIDE, c='#6f5a48', hi='#a98d70'), dens=.8, bdens=.5)
    SK = Surface(m, q); lob = 1 + .16 * np.cos(np.arange(9) / 9 * TAU * 3); sec = np.stack([np.cos(np.arange(9) / 9 * TAU), np.sin(np.arange(9) / 9 * TAU)], 1) * lob[:, None]
    RA, RB = ([-180, -120, -90, -70, -45, -30, -12, 0, 20, 45, 70, 90, 120, 180], [1.035, 1.02, 1.01, .995, .95, .922, .905, .900, .915, .945, .985, 1.0, 1.015, 1.035]), ([-180, -135, -120, -100, -80, -60, -30, 0, 20, 45, 70, 90, 110, 135, 180], [.92, .988, .96, .89, .88, .885, .905, .885, .885, .905, .890, .875, .864, .875, .92])
    for i, (tb, o) in enumerate(((RA, .017), (RB, .021))):
        t = np.linspace(-math.pi, math.pi, 48, endpoint=False); p = SK.around(t, np.interp(np.degrees(t), *tb), c, .9); p = np.stack([ndi.gaussian_filter1d(p[:, k], 1.2, mode='wrap') for k in range(3)], 1) + np.stack([np.sin(t), 0 * t, np.cos(t)], 1) * o; ch.add('rope%d' % i, setw(sweep(p, .0175, sec=sec, up=(0, 1, 0), closed=True, twist=TAU * 7), pelvis=.8, spine_01=.2), ROPE, dens=.8, lod=.45)
    k = SK.front(-.174, .908) + (0, 0, .030); kn = join([sweep(k + np.stack([np.cos(t) * .030, np.sin(t) * .026, .012 * np.sin(2 * t + .5)], 1), .015, n=7, closed=True, up=(0, 0, 1)) for t in [np.linspace(0, TAU, 12, endpoint=False)]] + [sweep(spline([k + (-.016, .03, 0), k + (0, 0, .018), k + (.016, -.034, .004)], 5), .015, n=7)]); ch.add('knot', setw(kn, pelvis=1.0), ROPE, dens=.8, lod=.5)
    for i, (dx, l) in enumerate(((-.018, .155), (.046, .215))):
        p0 = k + (dx, -.012, .004); P = A([p0 + (dx * .4 * t, -l * t, .012 * t) for t in (0, .5, 1.0)]); nm = R.chain('x_rope%d' % (i + 1), 'pelvis', P, z=(0, 0, 1), stiffness=.12, damping=.25, gravity=1.1, collide=['thigh_l', 'thigh_r'], radius=.16); q = spline(P, 8); e = sweep(q, np.r_[np.full(6, .0140), .0195, .012], sec=sec, up=(0, 0, 1), twist=TAU * 1.8); tl = tassels(P[2] + (-.012, 0, 0), P[2] + (.012, 0, 0), (0, -1, .02), 6, .050, .005, 3 + i, m=4); m = join([Mesh(e.v, e.f), Mesh(tl.v, tl.f)]); ds = p0[1] - m.v[:, 1]; ch.add('ropeend%d' % i, setw(m, **by_length(ds, [0, l / 2, l], nm)), ROPE, dens=.75, lod=.5)
    # 뿔피리
    P = spline(A([(-.045, .862, 0), (.064, .823, 0), (.195, .809, 0), (.285, .856, 0), (.343, .930, 0)]), 14); f = SK.cast(np.c_[P[:, 0], P[:, 1], np.full(14, 1.0)], (0, 0, -1.0)); r_ = np.interp(np.linspace(0, 1, 14), [0, .35, .7, .92, 1], [.021, .028, .037, .050, .057]); P[:, 2] = ndi.gaussian_filter1d(f[:, 2], 2.0, mode='nearest') + r_ + .006; o = sweep(P, r_, n=14, up=(0, 0, 1), cap=(True, False)); T = norm(P[-1] - P[-2]); inn = sweep(np.stack([P[-1], P[-1] - T * .010, P[-1] - T * .07]), [.056, .047, .030], n=14, up=(0, 0, 1), cap=(False, False)); inn = Mesh(inn.v, inn.f); inn = inn.flip() if ((inn.v - P[-2]) * inn.normals()).sum() > 0 else inn; bk = fan(P[-1] - T * .07 + (inn.v[-14:] - inn.v[-14:].mean(0)), P[-1] - T * .075); bk = bk.flip() if bk.normals().mean(0) @ T < 0 else bk
    hb = R.chain('x_horn', 'pelvis', [P[7] + (0, .10, 0), P[7]], z=(0, 0, 1), stiffness=.30, damping=.30, gravity=1.0, collide=['thigh_l'], radius=.16); o = Mesh(o.v, o.f); ch.add('horn', setw(orient(o), **{hb[0]: 1.0}), HORN, dens=1.1, fix=False, lod=.7); ch.add('hornin', setw(join([inn, Mesh(bk.v, bk.f)]), **{hb[0]: 1.0}), dict(c='#2c1f1b', lo='#120d0d', hi='#5b4334', k=.1), dens=.8, fix=False, cover=.6, lod=.6)
    for t in (.33, .62): i = int(t * 13); T = norm(P[i + 1] - P[i - 1]); u = norm(np.cross(T, (0, 0, 1.))); v = np.cross(T, u); th_ = np.linspace(0, TAU, 14, endpoint=False); ch.add('horncord%d' % i, setw(sweep(P[i] + (np.cos(th_)[:, None] * u + np.sin(th_)[:, None] * v) * (r_[i] + .003), .0055, n=5, closed=True, up=T), **{hb[0]: 1.0}), ROPE, dens=.7, lod=.3)
def rocks(ch, b, sk, SM):
    """어깨·등·팔뚝에 돋은 바위"""
    P = b.P; S = Surface(sk); yA = P['upperarm_l'][1]; zA = P['upperarm_l'][2]; xE, xH = P['lowerarm_l'][0], P['hand_l'][0]; L = []
    for s in (1, -1): L += [((s * .378, yA + .16, zA + .034), (.068, .086, .040), 8 * s), ((s * .412, yA + .10, zA + .150), (.036, .030, .020), 20), ((s * .335, yA + .16, zA - .040), (.046, .036, .022), 0), ((s * .462, yA + .11, zA + .066), (.028, .025, .016), 35), ((s * .436, yA + .11, zA - .034), (.028, .021, .015), -20), ((s * .300, yA + .06, zA + .22), (.034, .021, .016), 10), ((s * .362, yA - .02, zA + .22), (.037, .030, .018), -30)]
    for s in (1, -1):
        for i, (x, dz, r) in enumerate(((.655, .035, (.046, .034, .024)), (.700, -.020, (.056, .036, .030)), (.765, .030, (.060, .034, .030)), (.815, -.025, (.055, .034, .027)), (.875, .020, (.052, .030, .024)), (.930, -.015, (.042, .026, .018)), (.740, .075, (.040, .026, .020)), (.845, .068, (.040, .024, .018)))): L.append(((s * x, yA + .12, zA + dz), r, 8 * s * (i % 3 - 1)))
    m = slabs(S, L, 3); ch.add('rocks', stiff(m, sk, 16), STONE, dens=1.0, lod=.7); B = [((.0, 1.593, -.5), (.142, .102, .050), 10), ((.180, 1.725, -.46), (.090, .048, .034), 14), ((-.200, 1.725, -.46), (.090, .046, .034), -16), ((.0, 1.425, -.5), (.062, .052, .032), 5), ((.212, 1.535, -.45), (.048, .044, .028), 25), ((-.168, 1.505, -.45), (.042, .036, .026), -30), ((.115, 1.480, -.5), (.030, .026, .018), 30), ((-.255, 1.600, -.40), (.036, .046, .024), 10)]
    m = slabs(SM, B, 5, out=.55); ch.add('backrocks', stiff(m, sk, 16), STONE, dens=1.0, lod=.8)

def build():
    b = human('boss_troll'); sk = skin(b); P = b.P; ch = Char('boss_troll', Rig(b), tex=2048, dist=.11); add = ch.add; R = ch.rig; xH = P['hand_l'][0]
    def cut(m): return np.minimum(np.where(X(m) > .26, 1.0, 1.76 - m.v[:, 1] - .3 * np.maximum(m.v[:, 2] - .1, 0)), xH + .012 - X(m))
    fl = wear(sk, cut, off=0.0, it=2); n = fl.normals(); x, y, z = X(fl), fl.v[:, 1], fl.v[:, 2]; fr = smooth(-.05, .20, z) * smooth(.42, .25, x); leg = smooth(.40, .28, y) * smooth(.045, .10, y)
    d = fr * (.040 * np.exp(-((y - 1.085) / .10) ** 2) - .034 * np.exp(-((y - 1.33) / .09) ** 2)) + leg * .016; g = (np.abs(fbm(fl.v, 7.0, 4, 2) - .5) - .1) * .035 * smooth(.06, .16, y); fl.v = fl.v + n * (d + g)[:, None]; fl.v[:, 2] += .040 * np.exp(-((fl.v[:, 1] - .36) / .12) ** 2); fl.n = None; fl = deci_(fl, 11000, sk); add('flesh', fl, FLESH, fix=False, dens=1.0)
    hands(ch, sk, b, FLESH, n=2600, x0=-.004, dens=1.0); grips(ch, b, palm=.050)
    c = A((0, 1.799, .215)); hd = sdf_mesh(head_sdf(c), c - (.16, .26, .19), c + (.16, .25, .27), .0066, relax=1, project=2); hd = deci(hd, 6000); add('head', setw(hd, Head=1.0), FLESH, dens=1.45)
    for s, sd in ((1, '_l'), (-1, '_r')):
        add('ear' + sd, setw(ear(c + (.114 * s, -.012, -.040), s), Head=1.0), FLESH, dens=1.2); eb = lathe([(0, .0165), (.010, .0135), (.0160, .004), (.0165, -.004), (.0, -.016)], 14); eb = orient(eb); eb.v = eb.v @ rot('x', math.pi / 2).T + c + (.059 * s, -.005, .117); add('eye' + sd, setw(eb, Head=1.0), eye, dens=1.8, glb='glow_eye', cover=0)
        t = orient(sweep(spline(A([(.050 * s, -.150, .150), (.056 * s, -.122, .174), (.060 * s, -.080, .180)]), 7), [.0145, .0140, .0125, .0105, .008, .005, .001], n=8)); t.v = t.v + c; add('tusk' + sd, setw(t, Head=1.0), dict(c='#c9b994', lo='#6b5c4c', hi='#eadfc0', k=.10), dens=1.2)
    crown(ch, c + (0, .117, .006)); strands(ch, c, sk); SM = mantle(ch, sk); skirt(ch, b, sk, None); rocks(ch, b, sk, SM); ch.mats['glow_eye'] = dict(rough=.5, emissive='#e8c86a', etex=False); n = ch.tri_count(); ch.log('면 수', sum(n.values()), sorted(n.items(), key=lambda q: -q[1])[:18]); ch.scale(K); return ch, b, sk
def eye(T):
    """작고 깊은 금빛 눈"""
    d = np.hypot(T.P[:, 0] - T.P[:, 0].mean(), T.P[:, 1] - T.P[:, 1].mean()) / K; c = np.broadcast_to(hexc('#d9b04e'), (len(T), 3)); c = mixc(c, hexc('#f6df94'), smooth(.010, .004, d)); return mixc(c, hexc('#120d10'), np.maximum(smooth(.0048, .0034, d), smooth(.0105, .0135, d)))
POSE = RG.stand(75.5, clav=4, fore=1, leg=1.0, curl=(24, 38, 28), toe=24, thumb=12); r_ = lambda a, d: rot(a, math.radians(d))
for q, k in (('_l', 1), ('_r', -1)): POSE['upperarm' + q] = POSE['upperarm' + q] @ r_('y', 9 * k); POSE['lowerarm' + q] = r_('y', -26 * k) @ r_('x', 14); POSE['hand' + q] = r_('x', 14)
U = 609.5 / K
FIT = [dict(name=n, yaw=y, cx=x, k=k) for n, y, x, k in (('front', 0, 440, 1.0), ('left', 90, 1120, .45), ('back', 180, 1768, 1.0))]
if __name__ == '__main__':
    mode = (sys.argv[sys.argv.index('--') + 1:] or ['shape'])[0]; reset(); ch, b, sk = build()
    if mode == 'shape':
        for p in ch.pieces: to_obj(p.name, p.mesh, p.mat['c'] if isinstance(p.mat, dict) else '#d9b04e')
        shot(WORK + 'shots/troll_s1.png', [0, 40, 90, 180], at=(0, 2.85, 0), size=6.2, w=460, h=560); shot(WORK + 'shots/troll_s2.png', [0, 35, 90], at=A((0, 1.76, .2)) * K, size=2.0, w=613, h=560)
    else:
        ch.cull(); ch.atlas(ao=mode in ('paint', 'export')); ch.base()
        if mode == 'fit': ch.place('boss_troll_turn', FIT, POSE, name='troll_fit', fixu=U)
        else:
            f = lambda P: [(x / .7143 + 30, y / .7143 + 60) for x, y in P]; arm = f([(752, 285), (850, 283), (884, 335), (888, 480), (852, 560), (838, 640), (812, 768), (765, 776), (715, 748), (702, 690), (735, 610), (752, 545), (775, 475), (748, 395)]); beard = [(855, 478), (958, 478), (1004, 560), (992, 650), (960, 712), (900, 730), (860, 610)]; gold = f([(618, 448), (668, 448), (700, 490), (704, 545), (640, 545), (618, 530)])
            p, W, cx = flip_view('boss_troll_turn', 855, 1370, 'troll_wide'); mr = lambda q: [(W - (x - 855), y) for x, y in q]; AR, BD_ = ('flesh', 'hand', 'rocks', 'mantle', 'tufts'), ('beard', 'hair', 'head', 'tusk', 'crown', 'tufts', 'mantle', 'ear', 'eye'); own = [(arm, AR), (mr(arm), AR), (beard, BD_), (mr(beard), BD_), (gold, ('-',)), (mr(gold), ('-',))]; V = FIT + [dict(name='right', yaw=-90, cx=cx(1128), k=.45)]; ch.sheet(p, V, POSE, W=W, fixu=U, name='troll', guard=('hand',), side=(.8, .5), nobg=.24, still=('rope', 'horn', 'eye'), skip=('tusk_l', 'tusk_r'), maxd=22, own=own); ch.finish()
            if mode == 'export': ch.export(tris=58500, lod=.25, height=5.0, note='산왕. 바위와 이끼의 트롤', quality=84)
            ch.look('troll_l1', (0, 40, 90, 180, 220), at=(0, 2.85, 0), size=6.2, pose=POSE, w=460, h=620, ss=1); ch.look('troll_l2', (0, 45, 90, 180), at=A((0, 1.70, .1)) * K, size=2.9, w=575, h=600, pose=POSE, ss=1)
