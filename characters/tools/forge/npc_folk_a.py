"""마을 여인 — 땋은 머리를 두른 호숫가 사람. 조끼는 tint_a, 치마는 tint_b (색을 바꿔 여럿으로 쓴다)"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import char as CH
from folkwear import *
CH.MASK.update(hole=2.5e5)
U, BY, CF, CS, CB = 818.8, 1458.0, 445, 1372, 2278; X = lambda m: np.abs(m.v[:, 0])
SKIN = dict(c='#e0a583', lo='#a9684f', hi='#f8d6bb', k=.04); CREAM = dict(c='#e3d6b6', lo='#9c8a6d', hi='#f6ecd2', k=.07); WHITE = dict(c='#ece6da', lo='#a39c93', hi='#fbf8f0', k=.06); BLUE = dict(c='#5d6a7a', lo='#333c49', hi='#8492a1', k=.08, inner='#4a4644', seam=.005); GREEN = dict(c='#6b7759', lo='#39422f', hi='#939e7c', k=.10, inner='#3d4234'); LEATHER = dict(c='#6d4a33', lo='#36221a', hi='#a0785a', k=.10)
HAIR = ('#7d5c3b', '#3f2a1c', '#b8925f')
SKIRT = [(1.015, .113, .112, .080, 0), (.975, .146, .138, .096, 0), (.90, .183, .164, .131, 0), (.828, .205, .178, .155, 0), (.755, .222, .191, .171, 0), (.681, .236, .203, .185, 0), (.608, .249, .214, .199, 0), (.535, .260, .224, .212, 0), (.462, .271, .233, .224, 0), (.388, .281, .240, .234, 0), (.315, .289, .245, .243, 0), (.262, .294, .248, .248, 0)]
FOLD = dict(folds=15, amp=.0085, seed=4)

def build():
    b = human('npc_folk_a'); sk = skin(b); P = b.P; ch = Char('npc_folk_a', Rig(b), tex=1024); add = ch.add; xH, xE, xS, yA = P['hand_l'][0], P['lowerarm_l'][0], P['upperarm_l'][0], P['upperarm_l'][1]; ch.log('치수', b.marks())
    # ── 양말과 신발 ──
    for s, sd in ((1, '_l'), (-1, '_r')):
        st = wear(sk, lambda m: np.minimum(np.where(m.v[:, 0] * s > 0, 1.0, -1.0), np.minimum(m.v[:, 1] - .070, .60 - m.v[:, 1])), off=.004, it=6); add('stock' + sd, thin(st, 330, sk), dict(c='#ddd6c9', lo='#958d84', hi='#f5f1e8', k=.05), dens=.8, fix=False)
        sh = shoe(sk, sd, top=.102, off=.0075, tris_=420, h=.005, blur=.008); add('shoe' + sd, sh, LEATHER, dens=.95, fix=False); add('sole' + sd, sole(sh, sk, sd, th=.016, y0=-.001, grow=-.002, n=22), dict(c='#3f2c22', lo='#1f1512', hi='#6b4c39', k=.08), dens=.6)
        S = Surface(sh); an = P['foot' + sd]; bl = P['ball' + sd]; c = S.cast(A((lerp(an[0], bl[0], .52), .30, lerp(an[2], bl[2], .50))), (0, -1.0, 0), .4); n = norm(A((0, .80, .60))); R_ = basis(n); q = A([(-.021, -.016), (.021, -.016), (.021, .016), (-.021, .016)]); q = np.repeat(q, 2, 0) * .92 + np.roll(np.repeat(q, 2, 0), -1, 0) * .08; add('buckle' + sd, bind(orient(sweep(c + n * .004 + q[:, :1] * A((1, 0, 0)) + q[:, 1:] * norm(np.cross(n, (1, 0, 0))), .0040, .0030, n=4, closed=True, up=n)), **{'foot' + sd: 1.0}), dict(c='#a99a80', lo='#57493a', hi='#e6dcc4', k=.05), dens=1.1, lod=.3)
    # ── 치마와 앞치마 ──
    sm = skirt(SKIRT, nu=46, nv=9, th=.005, **FOLD); f = sm.v[sm.f]; an = np.degrees(np.abs(np.arctan2(f[..., 0], f[..., 2]))).max(1); sm = take(sm, np.nonzero(~((an < 47) & (f[..., 1].min(1) > .36)))[0])   # 앞치마 밑은 비운다 (걸을 때 뚫고 나오지 않게)
    add('skirt', skirt_w(sm, P, 1.0), GREEN, dens=.72, glb='tint_b', bdens=.4)
    a = np.arange(-7, 8)[None] * TAU / 46; y = np.r_[.338, np.linspace(.262, 1.015, 9)[1:-1], 1.010][:, None]; G = skirt_pts([(r[0], r[1] + .010, r[2] + .011, r[3], 0) for r in SKIRT], a, y, **FOLD)   # 치마와 같은 결로 나눠 서로 엇갈리지 않게
    ap = orient(shell(G, .004)); add('apron', skirt_w(ap, P, 1.0), CREAM, dens=.85)
    # ── 조끼 ──
    def bod_cut(m):
        x, y, z = X(m), m.v[:, 1], m.v[:, 2]; top = np.where(z > -.01, 1.226 + .10 * smooth(.080, .125, x), 1.335); return np.minimum(np.minimum(y - .995, top - y), np.minimum(np.interp(y, [1.0, 1.17, 1.23, 1.29, 1.34], [.30, .170, .146, .143, .150]) - x, 1.0))
    bd = wear(sk, bod_cut, off=lambda m: .011 - .006 * smooth(1.06, 1.0, m.v[:, 1]), it=70, dmin=.0065); bd = thicken(thin(bd, 560, sk), .004, .012); add('bodice', bd, BLUE, fix=False, dens=1.05, glb='tint_a'); SB = Surface(bd)
    # ── 블라우스: 가슴의 주름과 부푼 소매 ──
    bl = wear(sk, lambda m: np.minimum(np.minimum(m.v[:, 1] - 1.206, 1.300 + .035 * smooth(.02, .07, X(m)) - m.v[:, 1]), np.minimum(.110 - X(m), m.v[:, 2] - .0)), off=lambda m: .0025 + .003 * smooth(1.225, 1.25, m.v[:, 1]), it=4); add('blouse', thicken(thin(bl, 170, sk), .003, .008), WHITE, fix=False, dens=.9)
    x1 = .345
    for s, sd in ((1, '_l'), (-1, '_r')):
        sl = wear(sk, lambda m: np.minimum(m.v[:, 0] * s - np.interp(m.v[:, 1], [1.17, 1.22, 1.27, 1.315], [.165, .152, .134, .122]), np.minimum(x1 - m.v[:, 0] * s, m.v[:, 1] - 1.12)), off=lambda m: np.interp(m.v[:, 0] * s, [.12, .146, .17, .22, .275, .312, .332, .345], [.002, .003, .013, .022, .031, .030, .017, .006]), it=10); sl = thin(sl, 520, sk); add('sleeve' + sd, sl, WHITE, fix=False, dens=.85)
        ax = lambda x: A([[s * q, np.interp(q, [xS, xE, xH], [P[n + sd][1] for n in ('upperarm', 'lowerarm', 'hand')]), np.interp(q, [xS, xE, xH], [P[n + sd][2] for n in ('upperarm', 'lowerarm', 'hand')])] for q in x]); S1 = Surface(take(sk, np.nonzero((sk.v[sk.f][:, :, 0] * s > .27).all(1) & (sk.v[sk.f][:, :, 0] * s < .44).all(1))[0])); add('cuff' + sd, dress(orient(tube(S1, ax([.365, .351, .335]), [.0105, .0115, .0100], n=16, r=.12, th=.003)), sk), WHITE, dens=.9)
    hands(ch, sk, b, SKIN, n=780, x0=-(xH - .347), dens=1.05)
    # ── 어깨의 숄 ──
    SS = Surface(join([Mesh(q.v, q.f) for q in [take(sk, np.nonzero((sk.v[sk.f][:, :, 1] < 1.40).all(1) & (sk.v[sk.f][:, :, 1] > 1.10).all(1) & (np.abs(sk.v[sk.f][:, :, 0]) < .26).all(1))[0]), bd] + [p.mesh for p in ch.pieces if p.name.startswith(('sleeve', 'blouse'))]]))
    inn = [(.011, 1.216, .126), (.029, 1.262, .101), (.051, 1.313, .068), (.060, 1.345, .042), (.0635, 1.378, -.004), (.040, 1.396, -.042), (0, 1.398, -.054)]; out = [(.034, 1.210, .125), (.078, 1.236, .110), (.130, 1.282, .062), (.174, 1.320, -.030), (.105, 1.268, -.110), (0, 1.196, -.140)]; mi = lambda q: q + [(-x, y, z) for x, y, z in q[-2::-1]]
    sw = shawl(SS, mi(inn), mi(out), (0, 1.235, -.030), nu=37, nv=9, d=lambda H: .010 + .010 * smooth(.10, .15, np.abs(H[..., 0])), rise=.24, folds=2.2, amp=.0035, roll=.013, seed=2, sway=.5); add('shawl', smooth_w(dress(sw, sk), 2), CREAM, dens=1.0)
    # 숄에 완전히 덮인 조끼는 지운다 (어깨를 움직일 때 숄을 뚫고 나오지 않게). 숄 가장자리에서 2cm 안쪽부터
    SH, SK, bp = Surface(sw), Surface(sk), next(p for p in ch.pieces if p.name == 'bodice'); C = bp.mesh.v[bp.mesh.f].mean(1); nn = SK.nrm(C); t1 = norm(np.cross(nn, (0, 1.0, .01))); t2 = np.cross(nn, t1); hid = np.ones(len(C), bool)
    for a, b_ in ((0, 0), (.02, 0), (-.02, 0), (0, .02), (0, -.02)): SH.cast(C + t1 * a + t2 * b_ - nn * .012, nn, .06); hid &= SH.hit
    ch.log('숄에 덮여 지운 조끼 면', int(hid.sum()), '/', len(hid)); bp.mesh = take(bp.mesh, np.nonzero(~hid)[0])
    # ── 허리띠와 나비매듭 ──
    SW = Surface(join([Mesh(q.v, q.f) for q in (bd, sm, ap)])); add('band', dress(orient(belt(SW, 1.012, w=.0215, th=.006, off=.003, n=40)), sk), CREAM, dens=.9)
    k = SW.front(.073, 1.004) + (0, 0, .012); L = [ball(k, (.017, .017, .012), 8, 6)]
    for d, w in (((-.044, -.092, .004), .024), ((.056, -.088, -.012), .024)): L.append(lock([k, k + A(d) * .5 + (0, 0, .012), k + A(d)], w, .013, k + (0, 0, -.3), n=7, m=5, root=.45, peak=.62, cone=3.0, sharp=.6))
    for pts in ([(.070, .985), (.068, .90), (.066, .78), (.067, .675)], [(.080, .985), (.094, .90), (.112, .80), (.126, .735)]):
        q = A(pts); q = spline(np.c_[q, q[:, 0] * 0], 8)[:, :2]; f = SW.front(q[:, 0], q[:, 1]); f[:, 2] = ndi.gaussian_filter1d(f[:, 2], 1.0, mode='nearest') + .007; G, _ = ribbon(f, (1, 0, 0), [.009, .014, .016, .017], n=8, folds=.8, amp=.0018, seed=len(L), nu=4); L.append(orient(shell(G[::-1], .003)))
    add('bow', skirt_w(join(L), P, 1.0), CREAM, dens=.95)
    head(ch, b, sk); grips(ch, b); n = ch.tri_count(); ch.log('면 수', sum(n.values()), sorted(n.items(), key=lambda q: -q[1])[:26]); return ch, b, sk

def head(ch, b, sk):
    """얼굴, 가르마를 타서 빗어 넘긴 머리, 머리를 두른 땋은 머리, 뒤통수의 쪽"""
    C = A((0, 1.535, -.038)); LN = ([0, 14, 30, 48, 64, 80, 96, 118, 145, 180], [1.589, 1.586, 1.569, 1.541, 1.517, 1.507, 1.514, 1.470, 1.437, 1.428]); line_ = lambda m: np.interp(face_deg(m, C), *LN)
    face(ch, b, sk, c=SKIN['c'], lo=SKIN['lo'], hi=SKIN['hi'], y0=1.262, xw=.118, eyes=('#6f6a55', '#9c987c', '#2b2723'), dens=2.1, top=line_)
    hc = cap(sk, line_, lambda m: .003 + np.interp(face_deg(m, C), [0, 50, 100, 180], [.011, .020, .027, .033]) * smooth(-.004, .030, m.v[:, 1] - line_(m)) + .001 * smooth(1.58, 1.62, m.v[:, 1]), xw=.125, it=9, n=900); edge_dist(hc); SH = Surface(hc)
    def field(P): s = np.sign(P[:, :1] + 1e-6); fr = smooth(-.05, .02, P[:, 2:]); return np.concatenate([s * (.35 + .65 * fr), -.45 - 0 * s, -.9 + .55 * fr], 1)
    ch.add('haircap', hc, comb(*HAIR, field), dens=1.35, fix=False); H = dict(Head=1.0)
    half = A([(.062, 1.468, -.098), (.092, 1.507, -.074), (.101, 1.552, -.040), (.086, 1.597, -.006), (.048, 1.630, .016), (0, 1.640, .022)]); d = norm(half - C); half = SH.cast(C + d * .3, -d, .3) + d * .006; path = np.vstack([half, half[-2::-1] * (-1, 1, 1)]); bz = braid(path, .0165, n=46, turns=7, m=5, fr=ear_out(C)); ch.add('crown', setw(bz, **H), hair_paint(*HAIR), dens=1.35)
    c = A((0, 1.484, -.080)); a = np.linspace(0, TAU * 1.55, 20); r = np.linspace(.038, .008, 20); sp = np.stack([c[0] + r * np.cos(a) * 1.12, c[1] + r * np.sin(a), c[2] - .018 - .014 * (1 - r / .038)], 1); bn = braid(sp, .0175, n=30, turns=5.2, m=5, up=(0, 0, -1), flat=.75); ch.add('bun', setw(join([bn, _hv(ball(c + (0, 0, .004), (.054, .046, .032), 12, 8))]), **H), hair_paint(*HAIR, seed=3), dens=1.3)
    L = []
    for s in (1, -1): L += [lock([(s * .084, 1.522, -.004), (s * .092, 1.482, .000), (s * .087, 1.440, .004), (s * .093, 1.408, -.002)], .0050, .0028, C, n=7, m=3, root=.8, peak=.2), lock([(s * .082, 1.512, -.022), (s * .087, 1.468, -.022), (s * .082, 1.436, -.020)], .0036, .002, C, n=5, m=3, root=.8, peak=.2)]
    L.append(lock([(.02, 1.440, -.090), (.026, 1.418, -.092), (.022, 1.400, -.084)], .003, .002, C, n=4, m=3)); ch.add('strands', setw(join(L), **H), hair_paint(*HAIR, seed=5), dens=1.0, lod=.3, cover=0)
def _hv(m): m.attr['hv'] = smooth(m.v[:, 1].max(), m.v[:, 1].min(), m.v[:, 1]); m.attr['hu'] = m.v[:, 0] * 40; m.attr['id'] = np.full(len(m.v), .5); return m

def ban(n, c, bk):
    """조각마다 받아들일 색: 초록은 치마만, 푸른 잿빛은 조끼만, 살빛은 살만"""
    r, g, b = c[:, 0], c[:, 1], c[:, 2]; L = c.mean(1); q = np.maximum(r, .02); sat = (r - b) / q; gr = g / q
    if n == 'skirt': return smooth(.955, .985, gr) * smooth(.70, .62, L)
    if n in ('apron', 'band', 'bow', 'shawl', 'blouse') or n.startswith(('sleeve', 'cuff', 'stock')): return smooth(1.0, .975, gr) * np.maximum(smooth(.30, .24, sat), .3 * smooth(.50, .40, L)) * smooth(-.02, .03, sat)
    if n == 'bodice': return smooth(.26, .17, sat) * smooth(.78, .70, L)
    if n.startswith('hand'): return smooth(.17, .25, sat)
    if n in ('haircap', 'crown', 'bun', 'strands'): return smooth(.64, .54, L) * smooth(.24, .34, sat)
    return np.ones(len(c))
POSE = RG.stand(74.5, clav=4, fore=-8, leg=-1.6, curl=(12, 20, 14), toe=20, thumb=6)
for sd, k in (('_l', 1), ('_r', -1)): POSE['lowerarm' + sd] = rot('y', math.radians(-13 * k)) @ POSE['lowerarm' + sd]; POSE['upperarm' + sd] = rot('y', math.radians(-2 * k)) @ POSE['upperarm' + sd]
FIT = [dict(name='front', yaw=0, cx=CF, by=BY), dict(name='side', yaw=90, cx=CS, by=BY, k=.5), dict(name='back', yaw=180, cx=CB, by=BY)]
if __name__ == '__main__':
    mode = (sys.argv[sys.argv.index('--') + 1:] or ['shape'])[0]; reset(); ch, b, sk = build(); at = dict(at=(0, .84, 0), size=1.86, pose=POSE, w=460, h=760, ss=1)
    ch.cull(); ch.atlas(ao_size=512 if mode in ('shape', 'fit') else 1024); ch.base()
    if mode in ('shape', 'fit'):
        if mode == 'shape': ch.look('fa_s1', (0, 40, 90, 180, 220), **at); ch.look('fa_s2', (0, 45, 90, 180), at=(0, 1.44, 0), size=.62, w=575, h=640, pose=POSE, ss=1)
        ch.place('npc_folk_a_turn', FIT, POSE, name='fa_fit', fixu=U)
    else:
        X0, X1 = 1140, 1610; p, W, cx = flip_view('npc_folk_a_turn', X0, X1, 'fa_wide'); mr = lambda q: [(W - (x - X0), y) for x, y in q]; AR = ('sleeve', 'cuff', 'hand', 'shawl'); V = FIT + [dict(name='right', yaw=-90, cx=cx(CS), k=.5)]
        arm = [(1352, 392), (1381, 372), (1419, 380), (1446, 417), (1465, 515), (1465, 558), (1448, 596), (1441, 623), (1430, 689), (1397, 754), (1370, 830), (1343, 901), (1302, 904), (1292, 852), (1302, 819), (1332, 765), (1354, 689), (1373, 602), (1348, 558), (1341, 428)]
        EYE = [(1281, 209), (1314, 209), (1314, 230), (1281, 230)]; STR = [(1346, 228), (1364, 232), (1366, 282), (1352, 282)]; JAW = band_poly([(384, 226), (386, 242), (393, 263), (405, 285), (424, 305), (445, 313), (466, 305), (485, 285), (497, 263), (504, 242), (506, 226)], 5); ch.sides['head'] = (.52, .28)
        ch.sheet(p, V, POSE, W=W, fixu=U, name='fa', gap={'': 3, 'eyes': 0, 'head': 1, 'haircap': 2, 'strands': 1, 'crown': 1, 'bun': 1, 'buckle': 0, 'sole': 1}, clean=[(('sleeve', 'cuff', 'shawl', 'apron', 'bow', 'band', 'stock'), 7), (('skirt', 'blouse'), 3)], soft=[(q, 3, ('head',)) for q in (EYE, mr(EYE), STR, mr(STR), JAW)], guard=('hand', 'sleeve', 'cuff'), side=(.80, .5), maxd=20, ban=ban, own=[(arm, AR), (mr(arm), AR)] , still=('band', 'crown', 'skirt', 'apron', 'bow', 'bodice', 'shawl', 'sleeve', 'cuff', 'stock', 'shoe', 'bun', 'haircap', 'blouse')); ch.finish()
        ch.look('fa_l1', (0, 40, 90, 180, 220), **at); ch.look('fa_l2', (0, 45, 90, 180), at=(0, 1.50, 0), size=.46, w=575, h=640, pose=POSE, ss=1)
        if mode == 'export': ch.nape = dict(z1=.020, top=(.006, .040)); ch.tint('tint_a', 'tint_b'); ch.export(tris=14300, lod=.25, height=1.65, note='마을 여인. 조끼 tint_a, 치마 tint_b', quality=88, info=dict(face=.47))
