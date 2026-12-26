"""깃털과 날개. 한 장의 깃은 뿌리·끝·겉면 방향으로 정하고, 줄(row)은 뿌리 선과 끝 선을 따라 비늘처럼 겹쳐 늘어놓는다.
  chain = wing_bones(rig, 'x_wing', '_l', 'spine_03', pts)          # x_wing_l_01..04
  row(ch, 'prim', roots, tips, n=9, w=(.10, .13), N=바깥 방향, chain=chain, paint=…)"""
from kit import *
from paint import *
import rig as RG
def prof(s, tip=.74, sharp_=2.2, root=.42):
    """깃의 반너비 0..1: 뿌리에서 좁고 tip 어름에서 가장 넓고 끝은 뾰족하게 둥글다"""
    a = root + (1 - root) * smooth(0, tip * .75, s); b = np.maximum(1 - (np.maximum(s - tip, 0) / (1 - tip)) ** sharp_, 0) ** .56; return a * b
def feather(R, T, N, w, bend=(0.0, 0.0), n=9, th=.004, ridge=.10, tip=.74, sharp_=2.2, root=.42, asym=0.0, seed=None, notch=0, roll=0.0):
    """R 뿌리, T 끝, N 겉면 방향, w 반너비, bend (겉면 쪽으로 부푼 정도, 옆으로 휜 정도: 길이에 대한 비율), notch 벌어진 틈의 수. 단면은 여섯 모(앞 다섯, 뒤 하나)로 닫혀 있다"""
    R, T, N = (A(x, float) for x in (R, T, N)); L = np.linalg.norm(T - R); d = (T - R) / L; N = norm(N - d * (N @ d)); X = np.cross(d, N); N, X = N * math.cos(roll) + X * math.sin(roll), X * math.cos(roll) - N * math.sin(roll)
    s = np.unique(np.r_[np.linspace(0, tip, max(n - 4, 3)), tip + (1 - tip) * A([.36, .66, .88, 1.0])]); r = hash01('feather', seed) if seed is not None else None; cuts = []
    if notch and r is not None:
        for _ in range(notch): c = .30 + .56 * r.rand(); cuts.append((c, r.rand() < .5, .35 + .4 * r.rand())); s = np.unique(np.r_[s, c, c + .006])
    C = R + d * (s * L)[:, None] + N * (bend[0] * L * np.sin(math.pi * s ** .8))[:, None] + X * (bend[1] * L * s * s)[:, None]; pr = prof(s, tip, sharp_, root); W = w * pr; W[-1] = max(W[-1], w * .015); H = ridge * w * prof(s, tip, sharp_, 1.0) + th * .5; H[-1] = th * .1; cols = []
    for u, h in ((-1, 0), (-.46, .62), (0, 1), (.50, .60), (1, 0), (0, None)):
        k = W * abs(u) * (1 + asym * (1 if u > 0 else -1))
        for c, left, dp in cuts:
            if (u < 0) == left and abs(u) > .4: k = k * (1 - dp * np.where((s > c + 1e-4) & (s < c + .16), np.exp(-(s - c) / .05), 0) * (1 if abs(u) == 1 else .25))
        cols.append(C + X * (k * np.sign(u))[:, None] + N * ((-th * .5 * np.minimum(pr * 2, 1)) if h is None else H * h)[:, None])
    P = np.stack(cols, 1); P = np.concatenate([np.repeat(C[:1], 6, 0)[None] - d * w * .05, P], 0); z = np.r_[0, s]; g = []
    for ix, gu in ((( 0, 1, 2, 3, 4), (-1, -.46, 0, .5, 1)), ((4, 5, 0), (1, 0, -1))): x = grid(P[:, ix]); k = len(ix); x.attr['gv'] = np.repeat(z * L, k); x.attr['gu'] = np.tile(A(gu, float), len(z)); x.attr['back'] = np.full(len(x.v), float(k == 3)); x.attr['ed'] = np.tile(1 - np.abs(A(gu, float)), len(z)) * w; g.append(x)
    return orient(join(g))
def polyat(P, u):
    """꺾은선(또는 고운 곡선) P 위의 비율 u 자리"""
    P = A(P, float); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; u = np.atleast_1d(u) * L[-1]; return np.stack([np.interp(u, L, P[:, i]) for i in range(P.shape[1])], 1)
def wing_bones(rig, prefix, side, parent, pts, z=(0, 0, -1), **phys):
    """날개뼈 사슬 (마디 수 = 점 수 - 1). 규격의 x_wing_l_01..04"""
    phys = {**dict(stiffness=180, damping=14, gravity=.4, wind=.35), **phys}; return rig.chain(prefix, parent, pts, z, side, **phys)
def row(ch, name, roots, tips, cnt, w, N, bones, pts, parent, paint, u=(0, 1), bend=(.05, 0), step=.004, lift=0.0, roll=0.0, jitter=.03, seed=0, notch=1, miss=(), blend=.35, dens=1.0, join_=True, um=None, cover=1.0, **k):
    """뿌리 선과 끝 선을 따라 깃 cnt장. N: 바깥 방향(3) 또는 u→방향, w: 반너비 (처음, 끝) 또는 여럿, step: 겹침 높이, lift: 줄 전체를 겉으로 띄우기, miss: 빠진 깃 번호, um: 깃의 u → 날개뼈 길이 비율"""
    q = np.linspace(u[0], u[1], cnt); R_ = polyat(spline(roots, 40) if len(roots) > 2 else roots, q); T_ = polyat(spline(tips, 40) if len(tips) > 2 else tips, q); r = hash01(name, seed); W = np.interp(np.linspace(0, 1, cnt), np.linspace(0, 1, len(w)), w); ms = []; L = np.linalg.norm(np.diff(A(pts, float), axis=0), axis=1); S = np.r_[0, np.cumsum(L)]
    for i in range(cnt):
        j = r.rand(4)
        if i in miss: continue
        nn = A(N(q[i]) if callable(N) else N, float); nn = nn / np.linalg.norm(nn); o = nn * (lift + step * (i % 2) + step * .5 * j[0]); ln = np.linalg.norm(T_[i] - R_[i]); t = T_[i] + (T_[i] - R_[i]) * (j[1] - .5) * 2 * jitter; b = (bend[0] * (1 + .4 * (j[2] - .5)), bend[1] + .03 * (j[3] - .5))
        m = feather(R_[i] + o, t + o * 1.4, nn, W[i], b, roll=roll, seed=(name, seed, i), notch=notch, **k)
        s = float((um(q[i]) if um else q[i]) * S[-1]); g = RG.by_length(A([s]), S, bones, parent, blend); m.w = {b_: np.full(len(m.v), float(x[0])) for b_, x in g.items() if x[0] > 1e-4}; ms.append(m)
    if join_:
        ks = sorted({b_ for m in ms for b_ in m.w})
        for m in ms: m.w = {b_: m.w.get(b_, np.zeros(len(m.v))) for b_ in ks}
        return ch.add(name, join(ms), paint, dens=dens, cover=cover)
    return [ch.add('%s_%d' % (name, i), m, paint, dens=dens, cover=cover) for i, m in enumerate(ms)]

def plume(ch, c, lo, hi, ink='#0a0912', kk=1.0, shaft=.55, barb=.10, edge=.62, k=.06, tipk=0.0, d=(0, -1, 0)):
    """깃의 결: 밝은 깃대, 비스듬한 깃가지, 짙은 가장자리. kk: ch.scale 배율 (gu·gv·ed도 함께 커져 있다)"""
    def f(T):
        r = ch.plain(T, c, lo=lo, hi=hi, k=k, d=d, ao=.90, top=.06); u, v, e = T.a('gu') / kk, T.a('gv') / kk, T.a('ed') / kk; H, L, K_ = hexc(hi), hexc(lo), hexc(ink); a = np.abs(u); q = n3(np.stack([v * 60 - a * 2.2, u * 1.4, v * 0 + T.P[:, 0] * 3], 1), 1.0, 3) - .5; w = np.sin(TAU * (v * 95 - a * 2.6) + q * 5) * .5 + q
        r = mixc(r, H, clamp(w) * barb * 2 * smooth(.08, .3, a)); r = mixc(r, L, clamp(-w) * barb * 3 * smooth(.08, .3, a)); r = mixc(r, L, .20 * smooth(-.1, .5, u)); r = mixc(r, L, .45 * np.exp(-((a - .13) / .05) ** 2) * shaft); r = mixc(r, clamp(H * 1.12 + .02), smooth(.085, .035, a) * shaft * (T.bk < .5)); r = mixc(r, K_, smooth(.0032, .0010, e) * edge); return r * (1 - tipk * smooth(.5, 1, v / max(v.max(), 1e-6)))[:, None]
    return f
