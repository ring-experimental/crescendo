"""걷는 메트로놈 — 나무 사각뿔 몸, 앞이 열려 추가 흔들리고, 네 귀퉁이에서 거미 같은 다리가 났다. 전용 뼈대와 동작.
  bash tools/bl.sh tools/forge/metronome.py [shape|fit|paint|export]"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from char import *
from char import flip_view, load_art, fig_mask
import ownrig as OW
from ownrig import E, rad
WOOD = dict(c='#3d3557', lo='#1c1830', hi='#6f6491', k=.18, d=(0, 1, 0), f=1.0, top=.10); DWOOD = dict(c='#332d4c', lo='#171428', hi='#655b85', k=.16, d=(0, 1, 0), f=1.0, top=.10); IRON = dict(c='#55545c', lo='#1d1c24', hi='#9a99a2', k=.12)
# ── 설정화에서 잰 치수 (m) ── 벽은 아래 Y0에서 위 Y1로 좁아진다
Y0, Y1, YD = .559, 1.338, .7776; HX, ZF, ZB = (.217, .081), (.1826, .069), (.2096, .084); LEGS = dict(hip=(.118, .470), knee=(.246, .312), tip=(.218, .0)); PIV = (.752, .1585); TILT = .0555
lerpY = lambda q, y: lerp(q[0], q[1], (y - Y0) / (Y1 - Y0))
U, BY = 905.0, 1454.0
def sq(h, r, y, m=4):
    """모서리를 r로 굴린 네모 고리 (+z에서 +x 쪽으로 돈다)"""
    hx, hz = h if np.ndim(h) else (h, h); o = []
    for k in range(4):
        cx, cz = [(1, 1), (1, -1), (-1, -1), (-1, 1)][k]
        for a in np.linspace(k * math.pi / 2, (k + 1) * math.pi / 2, m): o.append((cx * (hx - r) + r * math.sin(a), y, cz * (hz - r) + r * math.cos(a)))
    return A(o)
def tower(rows, caps=(True, True)):
    R = np.stack([sq(h, r, y) for h, r, y in rows]); L = [grid(R, closed_u=True)]
    if caps[0]: L.append(fan(R[0], R[0].mean(0), flip=True))
    if caps[1]: L.append(fan(R[-1], R[-1].mean(0)))
    return orient(weld(join(L)))
def plate(P4, th, r=.004, n=2):
    """네 모서리(밖에서 보아 반시계)로 정한 두께 있는 판. 두께는 안쪽으로"""
    P = A(P4, float); X = norm(P[1] - P[0]); Z = norm(np.cross(X, P[3] - P[0])); Y = np.cross(Z, X); q = np.stack([(P - P[0]) @ X, (P - P[0]) @ Y], 1); m = slab(rounded(q, min(.003, r), .06), th, r=r, n=n, concave=True); return orient(place(m, P[0] - Z * th, X, Y, Z))
def build():
    rig = RG.Rig(); rig.add('root', None, (0, 0, 0)); rig.add('body', 'root', (0, .50, 0)); hx, zf, zb = (lambda y: lerpY(HX, y)), (lambda y: lerpY(ZF, y)), (lambda y: -lerpY(ZB, y)); rig.add('pendulum', 'body', (0, *PIV)); rig.add('x_key', 'body', (hx(.6775) + .004, .6775, -.010)); ch = Char('metronome', rig, tex=1024, dist=.10); ch.group = 'metronome_mesh'; B = lambda m, **w: RG.setw(m, **(w or dict(body=1)))
    # ── 받침, 아래 상자, 지붕 ──
    ch.add('base', B(tower([(.225, .012, .5050), (.2425, .014, .5075), (.2486, .016, .5140), (.2486, .016, .5345), (.2440, .014, .5420), (.2310, .010, .5450), (.2300, .010, .5555), (.2240, .008, .5590)])), dict(WOOD, d=(1, 0, 0))); ch.add('tray', B(tower([(.150, .012, .4460), (.158, .014, .4500), (.186, .014, .5060)])), dict(DWOOD, d=(1, 0, 0)), dens=.8)
    cap = tower([((.080, .078), .006, 1.332), ((.083, .080), .006, 1.338), ((.0985, .0945), .008, 1.3545), ((.0990, .0950), .008, 1.3700), ((.0890, .0850), .008, 1.3745), ((.0040, .0040), .002, 1.4270)]); cap.v[:, 2] -= .008; ch.add('cap', B(orient(cap)), dict(WOOD, d=(1, 0, 0)))
    # ── 벽 셋, 앞기둥, 서랍 ──
    th = .018; c = lambda x, y, z: (x, y, z); L = lambda k: [c(k * hx(Y0), Y0, zf(Y0)), c(k * hx(Y0), Y0, zb(Y0)), c(k * hx(Y1), Y1, zb(Y1)), c(k * hx(Y1), Y1, zf(Y1))]; ch.add('wall_l', B(plate(L(1), th)), WOOD, dens=1.1); q = L(-1); ch.add('wall_r', B(plate([q[1], q[0], q[3], q[2]], th)), WOOD, dens=1.1)
    ch.add('wall_b', B(plate([c(hx(Y0) - .001, Y0, zb(Y0)), c(-hx(Y0) + .001, Y0, zb(Y0)), c(-hx(Y1) + .001, Y1, zb(Y1)), c(hx(Y1) - .001, Y1, zb(Y1))], th)), WOOD, dens=1.1); sw = lambda y: lerpY((.036, .0235), y)
    for k, n in ((1, 'stile_l'), (-1, 'stile_r')): a = [c(k * (hx(Y0) - sw(Y0)), Y0, zf(Y0) + .001), c(k * hx(Y0), Y0, zf(Y0) + .001), c(k * hx(Y1), Y1, zf(Y1) + .001), c(k * (hx(Y1) - sw(Y1)), Y1, zf(Y1) + .001)]; ch.add(n, B(plate(a if k > 0 else [a[1], a[0], a[3], a[2]], .020)), WOOD, dens=1.2)
    dz = lambda y: lerp(.2096, .1815, (y - Y0) / (YD - Y0)); dx = lambda y: lerp(.2165, .1815, (y - Y0) / (YD - Y0)); ch.add('drawer', B(plate([c(-dx(Y0), Y0 - .002, dz(Y0)), c(dx(Y0), Y0 - .002, dz(Y0)), c(dx(YD), YD, dz(YD)), c(-dx(YD), YD, dz(YD))], .030, .005)), dict(WOOD, d=(1, 0, 0)), dens=1.3)
    yl = 1.294; ins = lambda y, d=0: hx(y) - sw(y) + .004; ch.add('lintel', B(plate([c(-ins(yl), yl, zf(yl) - .006), c(ins(yl), yl, zf(yl) - .006), c(ins(Y1), Y1, zf(Y1) - .006), c(-ins(Y1), Y1, zf(Y1) - .006)], .006, .0015, 1)), IRON, dens=1.4)
    # ── 속: 어두운 빈 곳, 눈금자 ──
    ya, yb_ = YD - .06, 1.334; dp = .080; f0 = lambda y, d: zf(y) - .012 - d; w_ = lambda y: hx(y) - sw(y) * .55; C = [[c(-w_(ya), ya, f0(ya, 0)), c(w_(ya), ya, f0(ya, 0)), c(w_(yb_), yb_, f0(yb_, 0)), c(-w_(yb_), yb_, f0(yb_, 0))], [c(-w_(ya) + .012, ya, f0(ya, dp)), c(w_(ya) - .012, ya, f0(ya, dp)), c(w_(yb_) - .012, yb_, f0(yb_, dp * .55)), c(-w_(yb_) + .012, yb_, f0(yb_, dp * .55))]]; C = A(C); fs = []
    for i in range(4): j = (i + 1) % 4; g = np.stack([[lerp(C[0][i], C[0][j], t) for t in np.linspace(0, 1, 5)], [lerp(C[1][i], C[1][j], t) for t in np.linspace(0, 1, 5)]]); fs.append(grid(g))
    g = np.stack([[lerp(lerp(C[1][0], C[1][1], t), lerp(C[1][3], C[1][2], t), u) for t in np.linspace(0, 1, 5)] for u in np.linspace(0, 1, 9)]); fs.append(grid(g)); cen = C.mean((0, 1)); m = []
    for x in fs: n = x.normals().mean(0); m.append(x if n @ (cen - x.v.mean(0)) > 0 else x.flip())
    ch.add('hollow', B(join(m)), dict(c='#1d1a28', lo='#0c0a13', hi='#33303f', k=.15), dens=.8, fix=False)
    sz = lambda y: f0(y, lerp(dp, dp * .55, (y - ya) / (yb_ - ya))) + .016; ch.add('scale', B(plate([c(-.0372, .735, sz(.735)), c(.0372, .735, sz(.735)), c(.0345, 1.298, sz(1.298)), c(-.0345, 1.298, sz(1.298))], .006, .0015, 1)), dict(c='#b8a887', lo='#6b5c4c', hi='#ddd0b0', k=.12), dens=1.5)
    # ── 추: 조금 앞으로 기운 쇠막대, 사다리꼴 추 ──
    P = lambda m: RG.setw(m, pendulum=1); R_ = rot('x', TILT); o = A((0, *PIV)); y = np.linspace(-.02, (1.5 - PIV[0]) / math.cos(TILT) - .003, 6); rod = orient(sweep(np.stack([0 * y, y, 0 * y], 1), np.r_[np.full(5, .0088), .0072], n=8)); wy = 1.2115 - PIV[0]; w = slab(rounded(A([(-.0300, wy - .0415), (.0300, wy - .0415), (.0445, wy + .0415), (-.0445, wy + .0415)]), .004, .03), .046, r=.005, n=2); w.v[:, 2] -= .0225
    for n, m, d in (('rod', rod, 1.6), ('weight', orient(w), 1.8)): m.v = m.v @ R_.T + o; ch.add(n, P(m), IRON, dens=d)
    ball = lambda c, r, sz=1.0, n=14: (lambda m: (setattr(m, 'v', m.v * (1, 1, sz) + A(c)), orient(m))[1])(lathe([(max(math.cos(t), .001) * r, math.sin(t) * r) for t in np.linspace(-math.pi / 2, math.pi / 2, 9)], n)); ch.add('pivot', P(ball(o + (0, .008, -.004), .037, .42, 18)), IRON, dens=1.2)
    # ── 태엽 열쇠 (왼쪽 옆)와 자물쇠 판 (뒤) ──
    kx, ky, kz = rig.P['x_key']; a = np.linspace(0, TAU, 19)[:-1]; ring = sweep(np.stack([kx + .0405 + np.cos(a) * .0235, ky + np.sin(a) * .0400, kz + 0 * a], 1), .0062, .0062, n=7, closed=True, up=(0, 0, 1)); hub = lathe([(.029, 0), (.029, .004), (.026, .008), (.014, .0095), (.0095, .012), (.0080, .016), (.0080, .022)], 16); hub.v = np.stack([kx - .003 + hub.v[:, 1], ky + hub.v[:, 0], kz + hub.v[:, 2]], 1); ch.add('key', RG.setw(join([orient(ring), orient(hub)]), x_key=1), IRON, dens=1.3)
    Z = norm(A((0, ZB[0] - ZB[1], -(Y1 - Y0)))); X_ = A((-1., 0, 0)); Yb = np.cross(Z, X_); lk = slab(rounded(A([(-.0255, -.0445), (.0255, -.0445), (.0255, .0445), (-.0255, .0445)]), .003, .03), .007, r=.002, n=1); ch.add('plate', B(orient(place(lk, A((.0755, .9215, zb(.9215))) - Z * .001, X_, Yb, Z))), IRON, dens=1.6)
    # ── 다리: 모난 나무 마디 둘과 못 ──
    tips = {}
    for n, sx, sz in (('fl', 1, 1), ('fr', -1, 1), ('bl', 1, -1), ('br', -1, -1)):
        d = lambda r, y: A((sx * r, y, sz * r)); hp, kn, tp = d(*LEGS['hip']), d(*LEGS['knee']), d(*LEGS['tip']); a, b_ = 'leg_%s_01' % n, 'leg_%s_02' % n; side = norm(np.cross(kn - hp, tp - kn)); rig.aim(a, 'body', hp, kn - hp, side); rig.aim(b_, a, kn, tp - kn, side); tips[n] = tp
        W1, W2 = (lambda m: RG.setw(m, **{a: 1})), (lambda m: RG.setw(m, **{b_: 1})); e, f = norm(kn - hp), norm(tp - kn); box = ellipse(8, 4.0); q = np.stack([hp - e * .034, hp - e * .020, lerp(hp, kn, .30), lerp(hp, kn, .70), kn + e * .010, kn + e * .026]); ch.add('thigh_' + n, W1(orient(sweep(q, [.024, .036, .036, .031, .033, .022], [.021, .031, .031, .027, .029, .020], sec=box, up=side))), DWOOD, dens=1.05)
        q = np.stack([kn - f * .004, kn + f * .014, kn + f * .026, lerp(kn, tp, .38), lerp(kn, tp, .72), tp - f * .036, tp]); ch.add('shin_' + n, W2(orient(sweep(q, [.017, .020, .0300, .0235, .0185, .0160, .0045], [.017, .020, .0300, .0235, .0185, .0160, .0045], sec=box, up=side))), DWOOD, dens=1.05)
        for nm, c0, W_, r, wd in (('peg1_', hp, W1, .0150, .0375), ('peg2_', kn, W2, .0125, .0345)):
            m = lathe([(.001, -wd), (r * .72, -wd), (r, -wd + .004), (r, wd - .004), (r * .72, wd), (.001, wd)], 10); X = norm(np.cross(side, A((0, 1., 0)))); m = place(m, c0, X, side, np.cross(X, side)); ch.add(nm + n, W_(orient(m)), dict(DWOOD, c='#2b2640'), dens=.8, lod=.4)
    ch.tips = tips; return ch

def clips(ch):
    rig = ch.rig; LG = {n: OW.Leg(rig, 'leg_%s_01' % n, 'leg_%s_02' % n, t, 'body') for n, t in ch.tips.items()}; T0 = {n: A(t) for n, t in ch.tips.items()}; W = lambda t, T, p=0.0: math.sin(TAU * (t / T + p)); TIP = {n: tuple(t) for n, t in T0.items()}
    KM = .55   # 처음에 어림한 다리 길이에 견준 비율: 몸을 옮기는 거리와 발의 거리에 함께 곱한다
    def pose(p):
        """b 몸을 옮긴 만큼, r 몸의 회전, pen 추 (옆으로, 앞으로), key, 다리 끝 자리 fl fr bl br"""
        D = E(*np.ravel(p.get('r', (0, 0, 0)))); mv = A(p.get('b', (0, 0, 0)), float) * KM; Q = rig.P['body'] + mv; R = {'body': D, 'pendulum': rot('x', rad(np.ravel(p.get('pen', (0, 0)))[1])) @ rot('z', rad(np.ravel(p.get('pen', (0, 0)))[0])), 'x_key': rot('x', rad(float(p.get('key', 0))))}
        for n, L in LG.items(): tip = p.get(n, T0[n]); R.update(L.solve(D, Q, tip, None if not p.get('in') else L.p0 if float(p['in']) < .5 else None))
        return R, {'body': mv}
    A_ = 24.0
    def idle(t): c = math.cos(TAU * t); k = math.exp(-((t * 2) % 1) * 7); return pose(dict(b=(.006 * c, -.010 * k + .004 * W(t, 2.0), 0), r=(0, 0, -1.6 * c), pen=(-A_ * c, 0), key=-90 * t / 2.0))
    def walk(t):
        u = t; c = math.cos(TAU * u); o = {}
        for n, ph in (('fl', 0), ('br', 0), ('fr', .5), ('bl', .5)):
            q = (u + ph) % 1; St, tp = .135, T0[n].copy()
            if q < .5: z, y = St * (1 - 4 * q), 0
            else: x = (q - .5) * 2; z, y = St * (-1 + 2 * float(smooth(0, 1, x))), .10 * math.sin(math.pi * x) ** .8
            o[n] = tp + A((0, y, z))
        return pose(dict(o, b=(.012 * c, -.018 + .020 * abs(math.sin(TAU * u)), 0), r=(3 + 2 * W(u, .5), 0, -3.5 * c), pen=(-A_ * 1.25 * c, 5), key=-90 * t))
    F = lambda n, x=0, y=0, z=0: tuple(T0[n] + A((x, y, z)) * KM); st = dict(b=(0, 0, 0), r=(0, 0, 0), pen=(-A_, 0), fl=TIP['fl'], fr=TIP['fr'], bl=TIP['bl'], br=TIP['br'])
    ly = s_y(ch, -100) / KM; HP = {n: rig.P['leg_%s_01' % n] for n in T0}
    def lie(x, y, z):
        """누운 몸에서 하늘로 뻗은(오므린) 다리 끝"""
        D = E(-100, 0, 0); Q = rig.P['body'] + A((0, ly, -.53)) * KM; return {n: tuple(Q + D @ (HP[n] - rig.P['body']) + A((x * np.sign(HP[n][0]), y * (1 if n[0] == 'f' else .82), z + (.0 if n[0] == 'f' else .10)))) for n in T0}
    sh = lambda t, t0, a, f, d: a * math.exp(-(t - t0) * d) * math.sin((t - t0) * f) if t > t0 else 0.0
    L = [OW.bake(rig, 'idle', 2.0, fn=idle, loop=True, note='똑딱: 0·0.5·1.0·1.5초에 추가 끝에 닿는다 (♩=120)'), OW.bake(rig, 'walk', 1.0, fn=walk, loop=True, note='한 바퀴에 0.54m, 두 박'),
        OW.bake(rig, 'attack', 1.3, pose, keys=[(0, st), (.20, dict(b=(0, .10, -.16), r=(-28, 0, 0), pen=(0, -14), fl=F('fl', -.04, .72, .06), fr=F('fr', .04, .66, .02))), (.34, dict(b=(0, .12, -.19), r=(-32, 0, 0), pen=(0, -17), fl=F('fl', -.04, .80, .08), fr=F('fr', .04, .74, .04)), 'flat'),
            (.50, dict(b=(0, -.12, .20), r=(20, 0, 0), pen=(0, 78), fl=F('fl', -.06, 0, .30), fr=F('fr', .06, 0, .28)), 'flat'), (.74, dict(b=(0, -.09, .18), r=(17, 0, 0), pen=(0, 66))), (1.02, dict(b=(0, .01, .06), r=(4, 0, 0), pen=(0, 10), fl=F('fl', -.02, .10, .12), fr=F('fr', .02, .0, .28))), (1.16, dict(fr=F('fr', .0, .09, .10), fl=TIP['fl'])), (1.3, st)], add=lambda t: dict(pen=(0, sh(t, .50, 16, 40, 9)), r=(sh(t, .50, 3.0, 34, 8), 0, 0)), marks=dict(raise_=.20, hit=.50), note='0.20에 앞다리를 들고 일어서 있다가 0.50에 앞다리와 추를 함께 내리친다'),
        OW.bake(rig, 'stagger', .8, pose, keys=[(0, st), (.10, dict(b=(.03, -.03, -.14), r=(-17, 6, 9), pen=(38, -6), fl=F('fl', .0, .16, -.06))), (.28, dict(b=(.02, -.08, -.10), r=(9, -3, -6), fl=F('fl', .02, 0, -.10), fr=F('fr', -.02, .08, -.08))), (.50, dict(b=(0, -.02, -.03), r=(-3, 0, 2), fr=TIP['fr'], fl=F('fl', .01, .06, -.04))), (.8, st)], add=lambda t: dict(pen=(sh(t, .02, 30, 46, 5), 0)), note='맞고 비틀거린다'),
        OW.bake(rig, 'death', 2.2, pose, keys=[(0, st), (.14, dict(b=(0, .05, -.10), r=(-14, 0, 6), pen=(40, 0), fl=F('fl', 0, .22, .0), fr=F('fr', 0, .16, .02))), (.42, dict(b=(0, .03, -.24), r=(-44, 4, 5), pen=(-34, 0), fl=F('fl', -.02, .85, -.18), fr=F('fr', .02, .78, -.22))),
            (.70, dict(b=(0, ly, -.52), r=(-104, 2, 2), pen=(26, -4), **lie(.10, .40, .06))), (.84, dict(b=(0, ly + .05, -.53), r=(-96, 1, 0), pen=(-20, -2))), (.98, dict(b=(0, ly, -.53), r=(-100, 0, 0), pen=(14, 0), **lie(.09, .33, .02)), 'flat'),
            (1.55, dict(b=(0, ly, -.53), r=(-100, 0, 0), pen=(-5, 0), **lie(.03, .24, -.06))), (2.2, dict(pen=(0, 0), **lie(.02, .21, -.08)))], marks=dict(fall=.70), note='뒤로 벌렁 넘어져 다리를 오므리고 추가 멈춘다')]
    OW.write(ch.id, L); return L
def s_y(ch, pitch):
    """몸을 pitch만큼 눕혔을 때 몸통이 바닥에 닿게 하는 높이"""
    D = E(pitch, 0, 0); P = ch.rig.P['body']; y = min(((p.mesh.v - P) @ D.T)[:, 1].min() for p in ch.pieces if p.name in ('base', 'cap', 'wall_b')); return -y - P[1]
FIT = [dict(name='front', yaw=0, cx=411.5), dict(name='left', yaw=90, cx=1047.4), dict(name='back', yaw=180, cx=1682.4)]
_q = lambda P, ox, m=None: [((m - x if m else x) / .82 + ox, y / .82 + 60) for x, y in P]
_a = [(180, 813), (152, 850), (128, 888), (106, 912), (90, 926), (90, 960), (108, 1092), (143, 1092), (142, 900), (150, 860), (188, 813)]; _b = [(690, 815), (668, 850), (640, 893), (617, 900), (614, 935), (626, 1092), (654, 1092), (650, 900), (672, 856), (700, 815)]; _c = [(185, 812), (160, 850), (130, 893), (99, 906), (97, 935), (118, 1092), (150, 1092), (145, 900), (165, 860), (195, 812)]
ERASE = [_q(_a, 120), _q(_a, 120, 479), _q(_b, 120), _q(_b, 120, 1521), _q(_c, 1380), _q(_c, 1380, 496)]   # 흐리게 비친 뒷다리
if __name__ == '__main__':
    mode = (sys.argv[sys.argv.index('--') + 1:] or ['shape'])[0]; reset(); ch = build(); ch.log('면', sum(ch.tri_count().values()), sorted(ch.tri_count().items(), key=lambda q: -q[1])[:12]); ch.cull(dist=.12, keep=('hollow', 'scale')); ch.atlas(ao=mode != 'fit', ao_size=768); ch.base(); LK = dict(at=(0, .75, 0), size=1.62, w=440, h=640, ss=1)
    if mode in ('shape',): ch.look('metro_s', (0, 40, 90, 180, 220), **LK)
    if mode == 'fit': V = [dict(w, by=BY, u=U) for w in FIT]; I = load_art('metronome_turn', 2720, 1530); ch.compare(I, fig_mask(I), V, *ch.posed(None), 'metro_fit')
    if mode in ('clips', 'draft', 'export'): clips(ch)
    if mode in ('paint', 'export'):
        p, W, cx = flip_view('metronome_turn', 778, 1321, 'metro_wide'); V = [dict(w, by=BY, u=U) for w in FIT] + [dict(name='right', yaw=-90, cx=cx(1047.4), by=BY, u=U)]; f = lambda P: [(cx(x), y) for x, y in P]; hub = [(768 + 27 * math.cos(a), 645 + 27 * math.sin(a)) for a in np.linspace(0, TAU, 16)]
        ch.sheet(p, V, None, W=W, fit=False, pre=0, name='metro', nobg=.16, erase=ERASE + [f(ERASE[2]), f(ERASE[3]), f(_q(hub, 120))], own=[(_q([(195, 20), (285, 20), (285, 563), (195, 563)], 120), ('rod', 'weight', 'pivot', 'scale', 'lintel', 'cap', 'hollow'))], still=('wall', 'drawer', 'base', 'cap', 'scale', 'lintel')); ch.finish(); ch.look('metro_p', (0, 40, 90, 180, 220), **LK)
    if mode == 'draft': ch.finish()
    if mode in ('draft', 'export'): ch.export(tris=9000, lod=.28, height=1.5, note='전용 뼈대와 동작 5개')
