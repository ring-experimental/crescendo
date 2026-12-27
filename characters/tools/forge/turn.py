"""턴테이블 영상에서 되살린 입체본(work/turn/<이름>)을 모델 짓기에 쓴다.

  T = Turn('hero')
  T.sd(P), T.grad(P), T.col(P)      겉면까지의 거리(m, 바깥 +), 바깥 방향, 색
  T.cast(O, D)                      광선이 겉면에 닿는 자리
  T.pix(P, i)                       모델 좌표 → i번째 화면의 화소
  fit(rig, m, W, T, ok)             선 자세로 옮긴 조각을 겉면에 붙이고 기준 자세로 되돌린다
좌표는 모델과 같다 (m, +Y 위, +Z 정면). 입체본은 인물이 영상 속에서 선 자세 그대로다.
"""
from garment import *
from scipy.sparse import coo_matrix, diags, identity
from scipy.sparse.linalg import splu

class Turn:
    def __init__(s, name):
        d = BD.ROOT + '/work/turn/' + name + '/'; z = np.load(d + 'scan.npz'); s.a = z['s'].astype(np.float32); s.c = z['c']; s.lo = z['lo']; s.h = float(z['h']); s.K = float(z['K']); s.off = z['off']
        q = np.load(d + 'cam.npz'); s.C, s.G, s.x0 = q['c'], q['g'], int(q['x0']); s.F = 349 * s.C[0]; s.N = len(s.G)
        s.img = np.memmap(d + 'frames.bin', np.uint8, 'r', shape=(s.N, 720, 400, 3)); s.msk = np.memmap(d + 'mask.bin', np.uint8, 'r', shape=(s.N, 720, 400)); s.yaw = np.degrees(s.G[:, 0])
    def _i(s, P, k=1): q = (A(P, float) - s.lo) / (s.h * k); return np.stack([q[..., 1], q[..., 2], q[..., 0]])
    def sd(s, P): return ndi.map_coordinates(s.a, s._i(P), order=1, mode='nearest')
    def grad(s, P, e=None):
        e = s.h * 1.2 if e is None else e; P = A(P, float); g = np.empty_like(P)
        for i in range(3): d = np.zeros(3); d[i] = e; g[..., i] = s.sd(P + d) - s.sd(P - d)
        return norm(g)
    def col(s, P):
        u = s._i(P, 2); return np.stack([ndi.map_coordinates(s.c[..., i], u, order=1, mode='nearest') for i in range(3)], -1).astype(float) / 255
    def cast(s, O, D, far=1.0, start=0.0):
        """바깥에서 쏜 광선이 처음 닿는 자리. s.hit에 닿았는지를 남긴다"""
        O, D = np.broadcast_arrays(A(O, float), norm(A(D, float))); t = np.full(O.shape[:-1], float(start)); hit = np.zeros(t.shape, bool); p = np.full(t.shape, 1.0)
        for _ in range(400):
            k = ~hit & (t < far)
            if not k.any(): break
            d = s.sd(O[k] + D[k] * t[k][..., None]); n = d <= 0; tk = t[k]; pk = p[k]; back = np.where(pk < .9, d / np.maximum(pk - d, 1e-9), 0) * s.h * .5; tk = np.where(n, tk + back, tk + np.maximum(d * .7, s.h * .5)); t[k] = tk; h = hit[k]; h |= n; hit[k] = h; p[k] = d
        s.hit = hit; return O + D * np.minimum(t, far)[..., None]
    def front(s, x, y, z=.45): x, y = np.broadcast_arrays(A(x, float), A(y, float)); return s.cast(np.stack([x, y, np.full(x.shape, z)], -1), (0, 0, -1.0))
    def back(s, x, y, z=-.45): x, y = np.broadcast_arrays(A(x, float), A(y, float)); return s.cast(np.stack([x, y, np.full(x.shape, z)], -1), (0, 0, 1.0))
    def around(s, th, y, c=(0, 0), r=.4):
        th, y = np.broadcast_arrays(A(th, float), A(y, float)); d = np.stack([np.sin(th), np.zeros(th.shape), np.cos(th)], -1); o = d * r + np.stack([np.full(th.shape, c[0]), y, np.full(th.shape, c[1])], -1); return s.cast(o, -d, r)
    def settle(s, P, n=6, k=1.0):
        P = A(P, float).copy()
        for _ in range(n): P -= s.grad(P) * s.sd(P)[..., None] * k
        return P
    # ── 색으로 옷을 가린다 ──
    def label(s, P):
        """자리마다 옷감 (0..1): red 진홍, navy 남색, brown 가죽·바지, pale 흰천·조끼, hair, skin"""
        c = s.col(P); r, g, b = c[..., 0], c[..., 1], c[..., 2]; L = c @ A((.3, .59, .11)); q = r / np.maximum(g, .01); w = (r - b) / np.maximum(r, .02)
        red = smooth(1.55, 1.85, q) * smooth(.16, .22, r); pale = smooth(.50, .60, L) * smooth(.45, .35, w); hair = smooth(.26, .34, L) * smooth(.24, .16, w) * smooth(.66, .58, L); skin = smooth(.30, .40, L) * smooth(.26, .32, w) * (1 - red); navy = smooth(.02, -.06, w) * smooth(.34, .26, L) * (1 - red); brown = smooth(.08, .16, w) * smooth(.36, .30, L) * (1 - red)
        return dict(red=red, pale=pale, hair=hair, skin=skin, navy=navy, brown=brown, L=L)
    # ── 카메라 ──
    def pix(s, P, i, d=False):
        """모델 좌표 → 잘라 둔 화면(400×720)의 화소"""
        Q = (A(P, float) - s.off) / s.K; D, pt, rl, tx = s.C; th, ox, oy = s.G[i]; c, q = math.cos(th), math.sin(th); xr = Q[..., 0] * c + Q[..., 2] * q; zr = -Q[..., 0] * q + Q[..., 2] * c; a = xr + tx; cp, sp = math.cos(pt), math.sin(pt); b = -(Q[..., 1] * cp - zr * sp); dd = D - (Q[..., 1] * sp + zr * cp); cr, sr = math.cos(rl), math.sin(rl)
        u, v = s.F * (a * cr - b * sr) / dd + 640 + ox - s.x0, s.F * (a * sr + b * cr) / dd + 360 + oy; return (u, v, dd * s.K) if d else (u, v)
    def eye(s, i):
        """i번째 화면의 카메라 자리 (모델 좌표)"""
        D, pt, rl, tx = s.C; th = s.G[i, 0]; z = A([0, D * math.sin(pt), D * math.cos(pt)]); c, q = math.cos(th), math.sin(th); x = -tx; return A([x * c - z[2] * q, z[1], x * q + z[2] * c]) * s.K + s.off

# ───────────────────────── 자세를 되돌리기 ─────────────────────────
def unpose(rig, m, W, v):
    """rig.lbs의 역: 선 자세의 자리 v를 기준 자세로"""
    M = np.zeros((len(v), 3, 3)); t = np.zeros((len(v), 3)); tot = np.zeros(len(v))
    for n, w in m.w.items():
        D, q = W[n]; M += w[:, None, None] * D; t += w[:, None] * (q - D @ rig.P[n]); tot += w
    tot = np.maximum(tot, 1e-9); return np.linalg.solve(M / tot[:, None, None], (v - t / tot[:, None])[..., None])[..., 0]
def posed(rig, m, W):
    """선 자세로 옮긴 복사본 (표정도 함께)"""
    q = m.copy(); q.v = rig.lbs(m, W); q.morph = {k: rig.lbs(m, W, v=x) for k, x in m.morph.items()}; q.n = None; return q
def rest(rig, m, W):
    """선 자세에서 지은 조각을 기준 자세로"""
    q = m.copy(); q.v = unpose(rig, m, W, m.v); q.morph = {k: unpose(rig, m, W, x) for k, x in m.morph.items()}; q.n = None; return q

def lapl(m, eps=1e-5):
    """겹친 정점을 하나로 본 그래프 라플라시안과 번호"""
    _, inv = np.unique(np.round(m.v / eps).astype(np.int64), axis=0, return_inverse=True); inv = inv.ravel(); n = inv.max() + 1; f = inv[m.f]; e = np.concatenate([np.sort(f[:, [i, (i + 1) % 4]], 1) for i in range(4)]); e = np.unique(e[e[:, 0] != e[:, 1]], axis=0); A_ = coo_matrix((np.ones(len(e) * 2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), shape=(n, n)).tocsr(); d = np.maximum(A_.sum(1).A1 if hasattr(A_.sum(1), 'A1') else np.asarray(A_.sum(1)).ravel(), 1); return identity(n, format='csr') - diags(1 / d) @ A_, inv, n
def conform(m, T, ok=None, it=4, lam=.6, maxd=.030, gap=None, hide=.5, tie=.004, face=.25, step=1.0, only=None):
    """선 자세의 메시를 입체본의 겉면으로 끌어간다. 옮김은 이웃과 매끈하게 이어진다.
    ok(메시, 자리, 겉면의 표지) → 0..1: 그 겉면이 제 옷인 정도. gap을 주면 남의 옷에 덮인 자리는 겉면에서 gap보다 안쪽에 둔다.
    lam: 매끈함(클수록 뻣뻣하다), tie: 제자리에 남으려는 힘, only: 정점마다 움직여도 되는 정도"""
    L, inv, n = lapl(m); cnt = np.bincount(inv, minlength=n); LL = (L.T @ L).tocsr()
    for k in range(it):
        nv = m.normals(); d = T.sd(m.v); g = T.grad(m.v); al = (g * nv).sum(1); c = smooth(face, face + .35, al) * smooth(maxd, maxd * .7, np.abs(d)); q = m.v - g * d[:, None]; o = np.ones(len(d)) if ok is None else A(ok(m, q, T.label(q)), float); t = -d; c1 = c * o
        if gap is not None: c2 = hide * (1 - o) * (d > -gap) * smooth(.06, .03, np.abs(d)) * smooth(-.2, .2, al); t = np.where(c2 > c1, -gap - d, t); c1 = np.maximum(c1, c2)
        if only is not None: c1 = c1 * only
        t = nv * np.clip(t / np.maximum(al, .35), -maxd, maxd)[:, None]; C = np.bincount(inv, c1, n) / cnt; B = np.stack([np.bincount(inv, c1 * t[:, i], n) for i in range(3)], 1) / cnt[:, None]
        M = diags(C + tie) + LL * lam * (.35 if k == it - 1 else 1.0); u = splu(M.tocsc()).solve(B); m.v = m.v + u[inv] * step
    m.n = None; m.attr['fit'] = c1; return m
def under(m, S, gap=.003, reach=.03, it=2, lam=.3, only=None):
    """안쪽 옷 m을 바깥 옷 S(Surface)의 안으로 gap만큼 밀어 넣는다. 가까이 있는 자리만"""
    L, inv, n = lapl(m); cnt = np.bincount(inv, minlength=n); LL = (L.T @ L).tocsr()
    for _ in range(it):
        Q, N = S.near(m.v); nv = m.normals(); h = ((m.v - Q) * N).sum(1); d = np.linalg.norm(m.v - Q, axis=1); k = (h > -gap) & (d < reach) & ((N * nv).sum(1) > .3)
        if only is not None: k &= only
        t = -N * np.where(k, h + gap, 0)[:, None]; C = np.bincount(inv, k * 1.0, n) / cnt; B = np.stack([np.bincount(inv, t[:, i], n) for i in range(3)], 1) / cnt[:, None]; m.v = m.v + splu((diags(C + .02) + LL * lam).tocsc()).solve(B)[inv]
    m.n = None; return m
def squash(ms, S, gap, box, sig=.010, h=.004, ref=None):
    """정면에서 본 높이로, 겉옷 S(Surface)보다 gap만큼 안쪽에 오도록 ms를 함께 민다. 같은 만큼 밀리므로 ms끼리의 차례는 그대로다. 앞이 트인 자리로 들어가 뒤판에 맞은 것은 세지 않는다"""
    X, Y = np.meshgrid(np.arange(box[0], box[1], h), np.arange(box[2], box[3], h)); zs = S.front(X, Y)[..., 2]; k = S.hit & (zs > -.01); R = Surface(ref or ms[0]); zr = R.front(X, Y)[..., 2]; k = k & R.hit; p = np.where(k, np.maximum(zr - zs + gap, 0), 0); p = np.minimum(p, .05); q = p.copy()
    for _ in range(8): q = np.maximum(p, ndi.gaussian_filter(q, sig / h))
    for m in ms: u = np.stack([(m.v[:, 1] - box[2]) / h, (m.v[:, 0] - box[0]) / h]); m.v[:, 2] -= ndi.map_coordinates(q, u, order=1, mode='constant') * smooth(-.01, .04, m.v[:, 2]); m.n = None
    return q
def squash_polar(ms, S, gap, y0, y1, c=(0, 0), r=.4, sig=(.02, 7.0), h=.008, da=3.0):
    """세로축 둘레에서 본 반지름으로, 겉옷 S보다 gap만큼 안쪽에 오도록 ms를 축 쪽으로 민다"""
    a = np.arange(0, 360, da); ys = np.arange(y0, y1, h); AA, YY = np.meshgrid(np.radians(a), ys); R_ = lambda s: (lambda q: (np.hypot(q[..., 0] - c[0], q[..., 2] - c[1]), s.hit))(s.around(AA, YY, c, r)); rs, k = R_(S); rm, k2 = R_(Surface(ms[0])); p = np.where(k & k2, np.maximum(rm - rs + gap, 0), 0); p = np.minimum(p, .05); q = p.copy(); sg = (sig[0] / h, sig[1] / da)
    for _ in range(8): q = np.maximum(p, ndi.gaussian_filter(q, sg, mode=('constant', 'wrap')))
    q = np.concatenate([q, q[:, :1]], 1)
    for m in ms: d = m.v[:, [0, 2]] - A(c); th = np.degrees(np.arctan2(d[:, 0], d[:, 1])) % 360; rr = np.hypot(d[:, 0], d[:, 1]); f = np.maximum(rr - ndi.map_coordinates(q, np.stack([(m.v[:, 1] - y0) / h, th / da]), order=1, mode='constant'), .02) / np.maximum(rr, 1e-6); m.v[:, 0] = c[0] + d[:, 0] * f; m.v[:, 2] = c[1] + d[:, 1] * f; m.n = None
    return q
def covered(m, S, reach=.04):
    """겉옷 S 밑에 깔렸거나 S를 뚫고 나온 정점"""
    n = m.normals(); hit = lambda p, d: S.t.ray_cast(Vector(p + d * 1e-4), Vector(d), reach)[0] is not None; return A([hit(p, q) or hit(p, -q) for p, q in zip(m.v, n)])
