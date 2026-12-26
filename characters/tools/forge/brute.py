"""종 머리 거한 — 금 간 청동 종을 뒤집어쓴 2.7m의 거인"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from char import *
from char import flip_view
from garment import *
from wardrobe import *
from rig import Rig, setw, by_length, mixw

SKIN, ROBE, IN, ROPE, WRAP, TROU, BOOT, BRONZE = '#5d5262', '#4b4238', '#201c22', '#7a6547', '#574d42', '#474038', '#443c34', '#4a4550'
X = lambda m: np.abs(m.v[:, 0])
def body():
    h = BD.Human(gender=1, age=.6, muscle=1.0, weight=.86, height=.5, proportions=.15, race='caucasian', targets={})
    return h.pose(height=2.36, sole=.02, scale={'pelvis': (1.14, 1.06, 1.25), 'spine_01': (1.32, 1.18, 1.36), 'spine_02': (1.36, 1.18, 1.38), 'spine_03': (1.28, 1.16, 1.22), 'clavicle': (1.42, 1.0), 'neck_01': (1.0, 1.0, 1.0), 'Head': (.8, .8), 'upperarm': (1.24, 1.26), 'lowerarm': (1.0, 1.26), 'hand': (1.20, 1.58), 'thigh': (.84, .96), 'calf': (.84, 1.0), 'foot': (1.06, 1.16)}, shift={'thigh': (.032, 0, .045), 'spine_01': (0, 0, -.045), 'upperarm': (.020, .010, 0)})

TILT = math.radians(9.4)
def bell(ch, b):
    """종: 앞으로 조금 기운 돌림체. 앞 아래가 깨졌다"""
    P = b.P; pr = [(.0, .560), (.060, .560), (.118, .552), (.158, .536), (.172, .518), (.178, .500), (.1835, .470), (.1885, .420), (.194, .360), (.2035, .300), (.217, .245), (.236, .195), (.262, .150), (.279, .120), (.283, .108), (.281, .098), (.299, .070), (.3225, .030), (.331, .008), (.327, .0)]
    m = orient(lathe(pr, 40)); inn = lathe([(.3268, .0002), (.303, .003), (.274, .052), (.240, .113), (.205, .200), (.185, .30), (.165, .41), (.0, .425)], 24); pr = [(r, y * .87) for r, y in pr]; C = A((.0, 2.068, .030)); R = rot('x', TILT); th = np.arctan2(m.v[:, 0], m.v[:, 2])
    # 깨진 자리: 앞에서 조금 왼쪽, 아래가 벌어졌다
    q = m.copy(); q.uv = None; S = lambda v: np.stack([np.arctan2(v[:, 0], v[:, 2]) * .30, v[:, 1]], 1); crack = A([(.082, -.02), (.094, .022), (.090, .046), (.106, .074), (.104, .104), (.086, .142), (.070, .172), (.094, .146), (.114, .116), (.126, .076), (.122, .050), (.138, .024), (.150, -.02)]); pq = S(q.v)
    q = subdiv_front(q); pq = S(q.v); d = seg_dist(pq, crack); d = np.where(inside(pq, crack), -d, d); q = clip(q, d, snap=.15); edge_dist(q)
    for x in (q, inn): x.v = x.v @ R.T + C
    ch.add('bell', setw(q, Head=1.0), dict(c=BRONZE, lo='#17141d', hi='#a59a94', k=.16, top=.2, f=.6), dens=1.35, fix=False, keep=True) if False else ch.add('bell', setw(q, Head=1.0), dict(c=BRONZE, lo='#17141d', hi='#a59a94', k=.16, top=.2, f=.6), dens=1.35, fix=False)
    inn = orient(inn); inn = inn.flip(); inn.uv = None; ch.add('bellin', setw(inn, Head=1.0), dict(c='#0d0b12', lo='#050409', hi='#1b1722', k=.05), dens=.35, fix=False, cover=0, lod=.5)
    # 매다는 고리 셋
    L = [sweep(spline([(0, .476, .056), (0, .590, .054), (0, .640, .0), (0, .590, -.054), (0, .476, -.056)], 11), .026, .020, n=8, up=(1, 0, 0))]
    for s in (1, -1): L.append(sweep(spline([(s * .030, .484, 0), (s * .038, .590, 0), (s * .074, .606, 0), (s * .096, .555, 0), (s * .092, .464, 0)], 11), .018, .020, n=8, up=(0, 0, 1)))
    k = join(L); k.v = k.v @ R.T + C; ch.add('crown', setw(k, Head=1.0), dict(c='#3d3946', lo='#15121b', hi='#8e8791', k=.14), dens=1.0)
def subdiv_front(m):
    """앞쪽 면만 잘게 (깨진 자리의 결을 살린다)"""
    c = m.v[m.f].mean(1); k = (np.abs(np.arctan2(c[:, 0], c[:, 2])) < .5) & (c[:, 1] < .22) & (c[:, 2] > 0); a = take(m, np.nonzero(k)[0]); r = take(m, np.nonzero(~k)[0]); a = subdiv(a, False); return weld(join([Mesh(a.v, a.f), Mesh(r.v, r.f)]), 1e-6)

def build():
    b = body(); sk = skin(b); P = b.P; ch = Char('brute', Rig(b), tex=1024, dist=.08); add = ch.add; R = ch.rig; ch.log('치수', b.marks()); WY = 1.375
    xH, xE, xS, yA = P['hand_l'][0], P['lowerarm_l'][0], P['upperarm_l'][0], P['upperarm_l'][1]; ch.log('뼈', dict(hand=xH, elbow=xE, shoulder=(xS, yA), neck=P['neck_01'], knee=P['calf_l'], hip=P['thigh_l'], ankle=P['foot_l']))
    # ── 누더기 윗옷 ──
    def robe_cut(m):
        x, y, z = X(m), m.v[:, 1], m.v[:, 2]; arm = np.interp(y, [1.50, 1.62, 1.84, 2.05], [.46, .345, .325, .325]) - x + rag(y + z * .6 + np.sign(m.v[:, 0]), 2, .05, .05) - .02; neck = np.where(z > .0, np.maximum(x - np.interp(y, [1.83, 1.95, 2.05], [0, .075, .13]), 1.83 - y), 2.085 - y); return np.minimum(np.minimum(y - WY + .03, arm), neck)
    robe = wear(sk, robe_cut, off=lambda m: .032 + .024 * smooth(1.80, 1.55, m.v[:, 1]), it=45); robe = thicken(deci_(robe, 1900, sk), .010, .05); SR = Surface(robe); add('robe', robe, dict(c=ROBE, inner=IN, k=.14, seam=.012), fix=False, dens=.95)
    # ── 몸: 가슴과 팔 ──
    def flesh(m):
        x, y = X(m), m.v[:, 1]; return np.minimum(np.where(x > .28, 1.0, y - 1.76), np.minimum(np.where(x < .25, 2.13 - y, 1.0), xH + .012 - x))
    fl = wear(sk, flesh, off=0.0, it=1); fl = deci_(fl, 2100, sk); add('flesh', fl, dict(c=SKIN, lo='#2a2433', hi='#94879a', k=.12), fix=False, dens=.95)
    hands(ch, sk, b, dict(c=SKIN, lo='#2a2433', hi='#94879a', k=.12), n=820, x0=-.004, dens=1.0); grips(ch, b, palm=.045)
    # ── 아래팔에 감은 천 ──
    for s, sd in ((1, '_l'), (-1, '_r')):
        ax = lambda x: A([[s * a, *lerp(P['lowerarm_l'][1:], P['hand_l'][1:], (a - xE) / (xH - xE))] for a in x]); S0 = Surface(take(sk, np.nonzero((sk.v[sk.f][:, :, 0] * s > xE - .02).all(1) & (ws(sk, 'thumb*')[sk.f].max(1) < .2))[0])); q = ax(np.linspace(xE + .045, xH + .010, 7)); t = tube(S0, q, [.032, .022, .025, .018, .022, .015, .022], n=18, r=.24, th=.010); y = np.arctan2(t.v[:, 1] - yA, t.v[:, 2]); e = np.minimum(s * t.v[:, 0] - (xE + .045), xH + .010 - s * t.v[:, 0]); k = smooth(.03, .0, e); t.v[:, 0] += s * k * (rag(y * .11, 4 + s, .05, .05) - .015) * np.sign(s * t.v[:, 0] - (xE + xH) / 2); add('wrap' + sd, dress(orient(t), sk), dict(c=WRAP, inner=IN, k=.18, d=(0, 1, .4), seam=.01), dens=.95)
    # ── 치마처럼 늘어진 자락 ──
    S = Surface(take(sk, np.nonzero((sk.v[sk.f][:, :, 1] > .45).all(1) & (np.abs(sk.v[sk.f][:, :, 0]) < .42).all(1))[0])); nu = 57; a = np.linspace(-math.pi, math.pi, nu); hem = np.interp(np.degrees(a), [-180, -150, -120, -90, -60, -40, -22, -8, 8, 25, 50, 90, 120, 150, 180], [.62, .73, .78, .80, .78, .84, .74, .60, .61, .72, .78, .80, .78, .72, .62]) + rag(a * .38, 11, .16, .045) - .05; hem[-1] = hem[0]
    G = drape(S, a, WY + .012, hem, nv=8, off=.034, slope=.085 + .165 * np.sin(a) ** 2, c=(0, -.01), r=.8, fold=lambda u, t: .020 * t * np.cos(u * TAU * 9 + .6 * np.sin(u * 20)) * smooth(.05, .4, t)); m = orient(shell(G, .010)); y = m.v[:, 1]; th = np.arctan2(m.v[:, 0], m.v[:, 2] + .01); dn = smooth(WY - .08, .72, y); L = smooth(-.9, .9, np.sin(th) * 1.5); setw(m, pelvis=1 - .62 * dn, thigh_l=.62 * dn * L, thigh_r=.62 * dn * (1 - L)); add('skirt', m, dict(c=ROBE, inner=IN, k=.16, seam=.012), dens=.95, bdens=.45)
    # ── 밧줄 허리띠 ──
    SK = Surface(robe, m); lob = 1 + .16 * np.cos(np.arange(12) / 12 * TAU * 3); sec = np.stack([np.cos(np.arange(12) / 12 * TAU), np.sin(np.arange(12) / 12 * TAU)], 1) * lob[:, None]
    for i, (y0, o) in enumerate(((WY + .018, .020), (WY - .030, .024))):
        n = 60; t = np.linspace(0, TAU, n, endpoint=False); q = SK.around(t, y0 + np.interp(np.degrees(np.arccos(np.cos(t))), [0, 45, 90, 180], [-.036, -.010, .018, .032]) + .006 * np.sin(t * 2 + i), (0, -.01), .9); q = np.stack([ndi.gaussian_filter1d(q[:, k], 2.0, mode='wrap') for k in range(3)], 1) + np.stack([np.sin(t), 0 * t, np.cos(t)], 1) * o; rp = sweep(q, .0255, sec=sec, up=(0, 1, 0), closed=True, twist=TAU * 6); add('rope%d' % i, dress_flat(rp, 'pelvis', 'spine_01', .35), dict(c=ROPE, lo='#2c2320', hi='#b59c70', k=.2), dens=.8, lod=.45)
    k = SK.front(.150, WY - .012) + (0, 0, .040); kn = join([sweep(k + np.stack([np.cos(t) * .042, np.sin(t) * .034, .016 * np.sin(2 * t + .5)], 1), .021, n=8, closed=True, up=(0, 0, 1)) for t in [np.linspace(0, TAU, 14, endpoint=False)]] + [sweep(spline([k + (-.02, .04, .0), k + (.0, .0, .024), k + (.02, -.045, .004)], 6), .021, n=8)]); add('knot', dress_flat(kn, 'pelvis', 'spine_01', .2), dict(c=ROPE, lo='#2c2320', hi='#b59c70', k=.2), dens=.8, lod=.5)
    for i, (dx, l) in enumerate(((-.030, .46), (.050, .30))):
        p0 = k + (dx, -.02, .006); pts = A([p0 + (0, -l * t, .028 * t + .006) for t in (0, .5, 1.0)]); ns = R.chain('x_rope%d' % (i + 1), 'pelvis', pts, z=(0, 0, 1), stiffness=.12, damping=.25, gravity=1.2, collide=['thigh_l', 'thigh_r'], radius=.16); q = spline([p0, lerp(pts[0], pts[1], .5), pts[1], lerp(pts[1], pts[2], .5), pts[2]], 10); rr = np.interp(np.arange(10), [0, 7, 8, 9], [.0205, .0205, .031, .025]); e = sweep(q, rr, sec=sec, up=(0, 0, 1), twist=TAU * 2.2); tl = tassels(pts[2] + (-.018, 0, 0), pts[2] + (.018, 0, 0), (0, -1, .02), 7, .080, .0075, 3 + i, m=4); m = join([Mesh(e.v, e.f), Mesh(tl.v, tl.f)]); ds = p0[1] - m.v[:, 1]; add('ropeend%d' % i, setw(m, **by_length(ds, [0, l / 2, l], ns)), dict(c=ROPE, lo='#2c2320', hi='#b59c70', k=.2), dens=.75, lod=.5)
    # ── 바지: 불룩하게 부츠 목을 덮는다 ──
    def leg_off(m): y = m.v[:, 1]; return .020 + .030 * smooth(.95, .62, y) + .016 * np.exp(-((y - .47) / .07) ** 2) - .012 * smooth(.42, .39, y)
    tr = wear(sk, lambda m: np.minimum(1.12 - m.v[:, 1], m.v[:, 1] - .385), off=leg_off, it=40); tr = deci_(tr, 1500, sk); add('trousers', tr, dict(c=TROU, k=.14, d=(0, -1, 0)), dens=.8, fix=False)
    # ── 부츠 ──
    for s, sd in ((1, '_l'), (-1, '_r')):
        f = shoe(sk, sd, top=.24, off=.014, tris_=620, blur=.010, h=.006, extra=lambda p, k: sd_ell(p, (P['ball_l'][0] * k + .008 * k, .055, P['ball_l'][2] + .045), (.060, .044, .080))); add('shoe' + sd, f, dict(c=BOOT, lo='#16131a', hi='#7f7266', k=.12), dens=.9); add('sole' + sd, sole(f, sk, sd, th=.028, grow=.004, n=20), dict(c='#241f22', hi='#5a514b', k=.1), dens=.5, lod=.6)
        sh = wear(sk, lambda m: np.minimum(np.where(m.v[:, 0] * s > 0, 1.0, -1.0), np.minimum(m.v[:, 1] - .17, .43 - m.v[:, 1])), off=.040, it=14); S1 = Surface(sh); ca, an = P['calf' + sd], P['foot' + sd]; ax = lambda y: lerp(ca, an, (ca[1] - y) / (ca[1] - an[1])); t = tube(S1, [ax(y) for y in (.165, .20, .235, .27, .305, .34)], [.010, .004, .009, .003, .008, .004], up=(0, 0, 1), n=18, r=.3, th=.008); add('shaft' + sd, dress(orient(t), sk), dict(c=WRAP, k=.18, d=(1, .3, 0)), dens=.85); c = tube(S1, [ax(y) for y in (.312, .33, .37, .412, .428)], [.018, .022, .024, .020, .012], up=(0, 0, 1), n=20, r=.3, th=.012); an_ = np.arctan2(c.v[:, 0] - ca[0], c.v[:, 2]); c.v[:, 1] -= smooth(.345, .31, c.v[:, 1]) * (rag(an_ * .13, 8 + s, .05, .05) - .01); add('bootcuff' + sd, dress(orient(c), sk), dict(c=WRAP, inner=IN, k=.14, seam=.01), dens=.9)
    bell(ch, b); n = ch.tri_count(); ch.log('면 수', sum(n.values()), sorted(n.items(), key=lambda q: -q[1])[:22]); return ch, b, sk
def deci_(m, n, sk): q = deci(m, n); dress(q, sk); return edge_dist(q)
def dress_flat(m, a, b_, k): return setw(m, **{a: 1 - k, b_: k})

def ban(n, c, bk):
    L = lum(c); g = smooth(.03, .09, c[:, 0] - c[:, 2])          # 따뜻한 빛(베옷)인가 차가운 빛(살)인가
    if n.startswith(('hand', 'flesh')): return (1 - .92 * g) * (1 - smooth(.62, .70, L))
    if n.startswith(('robe', 'skirt', 'trousers', 'flap')): return 1 - smooth(.55, .62, L)
    return np.ones(len(c))
ARM = [(1055, 425), (1120, 415), (1165, 480), (1185, 640), (1180, 760), (1150, 830), (1085, 990), (955, 990), (955, 870), (1005, 800), (1025, 700), (1030, 520)]   # 옆모습의 팔 (이 자리는 팔만 받는다)
U = 510.6
POSE = RG.stand(67, clav=4, fore=16, leg=3.2, curl=(24, 36, 26), toe=22)
FIT = [dict(name=n, yaw=y, cx=x, k=k) for n, y, x, k in (('front', 0, 429, 1.0), ('left', 90, 1075, .3), ('back', 180, 1691, 1.0))]
if __name__ == '__main__':
    mode = (sys.argv[sys.argv.index('--') + 1:] or ['fit'])[0]; reset()
    if mode == 'body':
        b = body(); print(b.marks()); to_obj('b', skin(b)); shot(WORK + 'shots/brute_b.png', [0, 40, 90, 180], at=(0, 1.2, 0), size=2.6, w=760, h=860); sys.exit()
    ch, b, sk = build()
    if mode == 'shape':
        for p in ch.pieces: to_obj(p.name, p.mesh, p.mat['c'] if isinstance(p.mat, dict) else '#a3a2a6')
        shot(WORK + 'shots/brute_s1.png', [0, 40, 90, 180, 220], at=(0, 1.35, 0), size=2.95, w=640, h=860)
    else:
        ch.cull(); ch.atlas(ao=mode in ('paint', 'export')); ch.base()
        if mode == 'fit': ch.place('brute_turn', FIT, POSE, name='brute_fit', fixu=U)
        else:
            p, W, cx = flip_view('brute_turn', 860, 1260, 'brute_wide'); V = FIT + [dict(name='right', yaw=-90, cx=cx(1092), k=.3)]; mr = lambda q: [(W - (x - 860), y) for x, y in q]
            ch.sheet(p, V, POSE, W=W, fixu=U, name='brute', guard=('hand', 'wrap'), ban=ban, own=[(ARM, ('hand', 'wrap', 'flesh')), (mr(ARM), ('hand', 'wrap', 'flesh'))], side=(.8, .5), nobg=.30, still=('bell', 'crown')); ch.finish()
            if mode == 'export': ch.export(tris=14600, lod=.25, height=2.7, note='종 머리 거한')
            ch.look('brute_l1', (0, 40, 90, 180, 220), at=(0, 1.35, 0), size=2.95, pose=POSE, w=560, h=860, ss=1); ch.look('brute_l2', (0, 45, 90, 180), at=(0, 2.05, 0), size=1.5, w=640, h=700, pose=POSE, ss=1)
