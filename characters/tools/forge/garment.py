"""몸의 겉면에서 옷을 떠내는 도구. 모두 T자 기준 자세에서 짓는다.

  sk = skin(b)                       몸 전체 (무게·uv·법선을 가진 Mesh)
  c  = wear(sk, cut, off=.012)       cut(메시)>0 인 자리를 띄워 매끈하게 편 옷감
  c  = thicken(c, .004)              가장자리에 두께와 안감을 준다 (attr back=1)
  Surface(c)                         옷 위에 덧붙일 때 쓰는 광선 (front/back/around/ring)
무게는 정점마다 kit.Mesh.w에 뼈 이름으로 들어간다.
"""
import os, sys
import body as BD
sys.path.append(BD.ROOT + '/work/pylib')
from kit import *
from scipy.spatial import cKDTree
from scipy import ndimage as ndi
from mathutils.bvhtree import BVHTree
from mathutils import Vector
SK = BD.SK

def lin(a, b, x): return np.clip((x - a) / (b - a), 0, 1)

# ───────────────────────── 메시 다루기 ─────────────────────────
def triq(m):
    """삼각형 번호와 uv, 어느 면에서 왔는지"""
    f = m.f; q = f[:, 2] != f[:, 3]; t = np.vstack([f[:, :3], f[q][:, [0, 2, 3]]]); u = None if m.uv is None else np.concatenate([m.uv[:, :3], m.uv[q][:, [0, 2, 3]]]); return t, u
def take(m, faces):
    """면을 골라 새 메시로 (안 쓰는 정점은 버린다)"""
    f = m.f[faces]; used, inv = np.unique(f, return_inverse=True); r = Mesh(m.v[used], inv.reshape(f.shape), None if m.uv is None else m.uv[faces], None if m.n is None else m.n[used])
    r.w = {k: x[used] for k, x in m.w.items() if x[used].max() > 1e-6}; r.attr = {k: x[used] for k, x in m.attr.items()}; r.morph = {k: x[used] for k, x in m.morph.items()}; return r
def edges(f):
    """겹치지 않는 변과, 변마다 면이 몇 개 붙는지"""
    tri = f[:, 2] == f[:, 3]; e = np.vstack([f[:, [0, 1]], f[:, [1, 2]], np.c_[f[:, 2], np.where(tri, f[:, 0], f[:, 3])], f[~tri][:, [3, 0]]]); s = np.sort(e, 1); u, inv, c = np.unique(s, axis=0, return_inverse=True, return_counts=True); return u, c, e, inv.ravel()
def rim(m):
    """열린 가장자리의 변 (면이 도는 방향 그대로)"""
    u, c, e, inv = edges(m.f); return e[c[inv] == 1]
def loops(m):
    """열린 가장자리를 이은 고리들 (정점 번호)"""
    e = rim(m); nx = {}
    for a, b in e: nx.setdefault(a, []).append(b)
    out = []
    while nx:
        a = next(iter(nx)); L = [a]
        while True:
            b = nx[L[-1]].pop() if L[-1] in nx else None
            if b is None: break
            if not nx[L[-1]]: del nx[L[-1]]
            if b == L[0]: break
            L.append(b)
        out.append(L)
    return out
def clip(m, val, snap=.12):
    """val>0인 쪽만 남긴다. 걸친 면은 잘라 매끈한 가장자리를 만든다"""
    val = A(val, float).copy(); u, _, _, _ = edges(m.f)
    # 가장자리에 아주 가까운 정점은 선 위로 옮겨 가느다란 조각을 막는다
    a, b = val[u[:, 0]], val[u[:, 1]]; k = a * b < 0; t = a[k] / (a[k] - b[k]); p, q = u[k, 0], u[k, 1]; mv = {}
    for i, j, s in zip(p, q, t):
        if s < snap and s < mv.get(i, (1, 0))[0]: mv[i] = (s, j)
        if 1 - s < snap and 1 - s < mv.get(j, (1, 0))[0]: mv[j] = (1 - s, i)
    m = m.copy()
    if mv:
        i = A(list(mv)); s = A([mv[x][0] for x in i])[:, None]; j = A([mv[x][1] for x in i]); m.v[i] = m.v[i] * (1 - s) + m.v[j] * s; val[i] = 0
        for d in (m.w, m.attr):
            for key in d: d[key][i] = d[key][i] * (1 - s[:, 0]) + d[key][j] * s[:, 0]
        for key in m.morph: m.morph[key][i] = m.morph[key][i] * (1 - s) + m.morph[key][j] * s
    T, U = triq(m); s = val[T]; pos = s > 1e-12; neg = s < -1e-12; full = ~neg.any(1) & pos.any(1); mix = pos.any(1) & neg.any(1); F, UV = [np.c_[T[full], T[full][:, 2]]], [None if U is None else np.concatenate([U[full], U[full][:, 2:]], 1)]
    # 네모였던 면은 되도록 네모로
    qf = m.f[:, 2] != m.f[:, 3]; vq = val[m.f]; fq = qf & ~(vq < -1e-12).any(1) & (vq > 1e-12).any(1); nq = len(m.f); src = np.r_[np.arange(nq), np.nonzero(qf)[0]]; keep = full & ~fq[src]; F, UV = [np.c_[T[keep], T[keep][:, 2]], m.f[fq]], [None if U is None else np.concatenate([U[keep], U[keep][:, 2:]], 1), None if U is None else m.uv[fq]]
    N = len(m.v); ek, et = {}, []
    def cut(i, j):
        k = (i, j) if i < j else (j, i)
        if k not in ek: ek[k] = N + len(et); et.append((k[0], k[1], val[k[0]] / (val[k[0]] - val[k[1]])))
        return ek[k]
    f2, u2 = [], []
    for r in np.nonzero(mix)[0]:
        P, uvp = [], []
        for k in range(3):
            i, j = T[r, k], T[r, (k + 1) % 3]; a, b = val[i], val[j]
            if a > -1e-12: P.append(i); uvp.append(None if U is None else U[r, k])
            if (a > 1e-12 and b < -1e-12) or (a < -1e-12 and b > 1e-12):
                P.append(cut(i, j)); t = a / (a - b); uvp.append(None if U is None else U[r, k] * (1 - t) + U[r, (k + 1) % 3] * t)
        if len(P) == 3: P.append(P[2]); uvp.append(uvp[2])
        if len(P) == 4: f2.append(P); u2.append(uvp)
    if f2: F.append(A(f2, int)); UV.append(None if U is None else A(u2, float))
    r = Mesh(m.v, np.vstack(F), None if U is None else np.concatenate(UV)); r.w, r.attr, r.morph = m.w, m.attr, m.morph
    if et:
        e = A(et); i, j, t = e[:, 0].astype(int), e[:, 1].astype(int), e[:, 2]; mix_ = lambda x: np.concatenate([x, x[i] * (1 - t) + x[j] * t]) if x.ndim == 1 else np.vstack([x, x[i] * (1 - t)[:, None] + x[j] * t[:, None]])
        r.v = mix_(r.v); r.w = {k: mix_(x) for k, x in r.w.items()}; r.attr = {k: mix_(x) for k, x in r.attr.items()}; r.morph = {k: mix_(x) for k, x in r.morph.items()}
    return take(r, np.arange(len(r.f)))
def subdiv(m, smooth_=True):
    """Catmull-Clark 한 번. 무게·속성은 고르게 나눈다"""
    f = m.f; tri = f[:, 2] == f[:, 3]; nv, nf = len(m.v), len(f); k = np.where(tri, 3, 4)
    u, cnt, _, inv = edges(f); ne = len(u); n4 = (~tri).sum(); E = np.full((nf, 4), -1); E[:, 0], E[:, 1], E[:, 2] = inv[:nf], inv[nf:2 * nf], inv[2 * nf:3 * nf]; E[~tri, 3] = inv[3 * nf:3 * nf + n4]
    fw = np.ones((nf, 4)); fw[tri, 3] = 0
    def lift(X, sm):
        X2 = X[:, None] if X.ndim == 1 else X; fc = (X2[f] * fw[..., None]).sum(1) / k[:, None]; em = (X2[u[:, 0]] + X2[u[:, 1]]) / 2; vv = X2
        if sm:
            s = np.zeros((ne, X2.shape[1]))
            for c in range(4):
                o = E[:, c] >= 0; np.add.at(s, E[o, c], fc[o])
            ep = np.where((cnt == 2)[:, None], (X2[u[:, 0]] + X2[u[:, 1]] + s) / 4, em); Q = np.zeros_like(X2); nq = np.zeros(nv)
            for c in range(4):
                o = fw[:, c] > 0; np.add.at(Q, f[o, c], fc[o]); np.add.at(nq, f[o, c], 1)
            Rr = np.zeros_like(X2); nr = np.zeros(nv); Bd = np.zeros_like(X2); nb = np.zeros(nv); bd = cnt == 1
            for c in range(2): np.add.at(Rr, u[:, c], em); np.add.at(nr, u[:, c], 1); np.add.at(Bd, u[bd, c], em[bd]); np.add.at(nb, u[bd, c], 1)
            n = np.maximum(nr, 3)[:, None]; inn = (Q / np.maximum(nq, 1)[:, None] + 2 * Rr / np.maximum(nr, 1)[:, None] + (n - 3) * X2) / n; edg = X2 * .5 + Bd / np.maximum(nb, 1)[:, None] * .5; vv = np.where((nb == 2)[:, None], edg, np.where((nb == 0)[:, None], inn, X2)); em = ep
        r = np.vstack([vv, em, fc]); return r[:, 0] if X.ndim == 1 else r
    F, UV = [], []
    for c in range(4):
        o = fw[:, c] > 0; pc = np.where(c > 0, c - 1, k - 1)[o] if c else (k - 1)[o]; ii = np.nonzero(o)[0]; F.append(np.stack([f[ii, c], nv + E[ii, c], nv + ne + ii, nv + E[ii, pc]], 1))
        if m.uv is not None:
            nx = np.where(c + 1 < k[ii], c + 1, 0); U = m.uv; a = U[ii, c]; UV.append(np.stack([a, (a + U[ii, nx]) / 2, (U[ii] * fw[ii][..., None]).sum(1) / k[ii][:, None], (a + U[ii, pc]) / 2], 1))
    r = Mesh(lift(m.v, smooth_), np.vstack(F), None if m.uv is None else np.concatenate(UV)); r.w = {a: lift(x, False) for a, x in m.w.items()}; r.attr = {a: lift(x, False) for a, x in m.attr.items()}; r.morph = {a: lift(x, smooth_) for a, x in m.morph.items()}; return r
def relax(m, it=10, lam=.55, floor=None, pin=None, keep_rim=False):
    """이웃 평균으로 편다. floor=(자리, 법선, 최소 거리)이면 몸 안으로 들어가지 않는다 (팽팽하게 당긴 천)"""
    u, c, _, _ = edges(m.f); deg = np.bincount(u.ravel(), minlength=len(m.v)).astype(float)[:, None]; v = m.v.copy(); fix = np.zeros(len(v), bool)
    if pin is not None: fix |= pin
    b = np.zeros(len(v), bool); b[u[c == 1].ravel()] = True; bu = u[c == 1]; bdeg = np.bincount(bu.ravel(), minlength=len(v)).astype(float)[:, None]
    if keep_rim: fix |= b
    for _ in range(it):
        s = np.zeros_like(v); np.add.at(s, u[:, 0], v[u[:, 1]]); np.add.at(s, u[:, 1], v[u[:, 0]]); t = s / np.maximum(deg, 1)
        if not keep_rim and b.any(): s = np.zeros_like(v); np.add.at(s, bu[:, 0], v[bu[:, 1]]); np.add.at(s, bu[:, 1], v[bu[:, 0]]); t = np.where(b[:, None], s / np.maximum(bdeg, 1), t)
        q = v + lam * (t - v)
        if floor is not None: p, n, d = floor; h = ((q - p) * n).sum(1); q = q + n * np.maximum(d - h, 0)[:, None]
        v = np.where(fix[:, None], v, q)
    m.v = v; return m
def smooth_w(m, it=4, only=None):
    """무게를 이웃과 고르게 섞는다"""
    ks = list(m.w); W = np.stack([m.w[k] for k in ks], 1); u, _, _, _ = edges(m.f); deg = np.bincount(u.ravel(), minlength=len(m.v)).astype(float)[:, None]
    for _ in range(it): s = np.zeros_like(W); np.add.at(s, u[:, 0], W[u[:, 1]]); np.add.at(s, u[:, 1], W[u[:, 0]]); t = W * .5 + .5 * s / np.maximum(deg, 1); W = t if only is None else np.where(only[:, None], t, W)
    W /= np.maximum(W.sum(1, keepdims=True), 1e-9); m.w = {k: W[:, i] for i, k in enumerate(ks)}; return m
def edge_dist(m, name='ed', loops_=None):
    """가장자리까지의 거리"""
    e = rim(m)
    if not len(e): m.attr[name] = np.full(len(m.v), 1.0); return m
    p, q = m.v[e[:, 0]], m.v[e[:, 1]]; S = np.vstack([p + (q - p) * t for t in (0, .25, .5, .75)]); m.attr[name] = cKDTree(S).query(m.v)[0]; return m
def thicken(m, th=.004, depth=.05, rows=1):
    """열린 가장자리에 두께를 주고, 가장자리에서 depth까지 안감을 붙인다"""
    if 'ed' not in m.attr: edge_dist(m)
    n = m.normals(); m.n = None; near = m.attr['ed'][m.f].min(1) < depth; inn = take(Mesh_like(m, m.v - n * th), np.nonzero(near)[0]); inn.flip(); inn.attr['back'] = np.ones(len(inn.v)); m.attr.setdefault('back', np.zeros(len(m.v)))
    e = rim(m); a, b = e[:, 0], e[:, 1]; mid = m.v - n * th * .5; out = rim_out(m) * th * .5
    ids = np.unique(e); mp = np.full(len(m.v), -1); mp[ids] = np.arange(len(ids)); k = len(ids); V = np.vstack([m.v[ids], (mid + out)[ids], (m.v - n * th)[ids]]); f1 = np.stack([mp[b], mp[a], mp[a] + k, mp[b] + k], 1); f2 = np.stack([mp[b] + k, mp[a] + k, mp[a] + 2 * k, mp[b] + 2 * k], 1)
    L = np.linalg.norm(m.v[a] - m.v[b], axis=1); c0 = np.r_[0, np.cumsum(L)][:-1]; uv = lambda y0, y1: np.stack([np.stack([c0 + L, c0 * 0 + y0], 1), np.stack([c0, c0 * 0 + y0], 1), np.stack([c0, c0 * 0 + y1], 1), np.stack([c0 + L, c0 * 0 + y1], 1)], 1)
    # 테두리 띠의 uv: 긴 띠 하나로는 자리를 많이 먹으므로 짧게 접는다
    s = Mesh(V, np.vstack([f1, f2]), np.concatenate([uv(0, th * .8), uv(th * .8, th * 1.6)]) if m.uv is not None else None)
    s.w = {q: np.tile(x[ids], 3) for q, x in m.w.items()}; s.attr = {q: np.tile(x[ids], 3) for q, x in m.attr.items()}; s.attr['back'] = np.repeat([0., .5, 1.], k); s.attr['ed'] = np.zeros(3 * k); s.morph = {q: np.vstack([x[ids] + (V[i * k:(i + 1) * k] - m.v[ids]) for i in range(3)]) for q, x in m.morph.items()}
    if m.uv is not None: s = fold_strip(s, .25)
    return join([m, inn, s])
def Mesh_like(m, v):
    r = m.copy(); d = v - m.v; r.v = v; r.morph = {k: x + d for k, x in r.morph.items()}; r.n = None; return r
def fold_strip(s, w):
    """길이 방향 uv를 w마다 접어 여러 줄로 쌓는다"""
    u = s.uv.copy(); c = u[..., 0].min(1); k = np.floor(c / w); u[..., 0] -= (k * w)[:, None]; u[..., 1] += (k * (u[..., 1].max() + .002))[:, None]; s.uv = u; return s
def rim_out(m):
    """가장자리 정점에서 천의 바깥으로 향하는 방향"""
    e = rim(m); n = m.normals(); r = np.zeros_like(m.v); d = np.cross(m.v[e[:, 1]] - m.v[e[:, 0]], n[e[:, 0]] + n[e[:, 1]]); np.add.at(r, e[:, 0], norm(d)); np.add.at(r, e[:, 1], norm(d)); return norm(r)
def uv_size(m):
    """uv 섬마다 실제 크기에 맞춘다 (텍셀 밀도를 고르게)"""
    from atlas import islands
    ids = islands(m); t, u = triq(m); q = m.f[:, 2] != m.f[:, 3]; it = np.r_[ids, ids[q]]; n = ids.max() + 1
    a3 = np.bincount(it, np.linalg.norm(np.cross(m.v[t[:, 1]] - m.v[t[:, 0]], m.v[t[:, 2]] - m.v[t[:, 0]]), axis=1), n); a2 = np.bincount(it, np.abs(np.cross(u[:, 1] - u[:, 0], u[:, 2] - u[:, 0])), n); m.uv = m.uv * np.sqrt(a3 / np.maximum(a2, 1e-14))[ids][:, None, None]; return m

# ───────────────────────── 몸과 옷 ─────────────────────────
def skin(b, group='body'):
    f, uv = b.F[group]; used, inv = np.unique(f, return_inverse=True); m = Mesh(b.V[used], inv.reshape(f.shape), None if uv is None else uv.copy()); W = b.W[used]
    m.w = {n: W[:, i].astype(float) for i, n in enumerate(SK.names) if W[:, i].max() > 1e-4}; m.morph = {k: m.v + d[used] for k, d in b.morph.items()}; m.src = used; return m
def dress(m, b_or_sk, k=6, p=2.0, it=0):
    """가장 가까운 몸의 무게를 물려받는다"""
    s = b_or_sk; t = getattr(s, '_kd', None)
    if t is None: t = s._kd = cKDTree(s.v)
    d, i = t.query(m.v, k=k); w = 1 / np.maximum(d, 1e-5) ** p; w /= w.sum(1, keepdims=True); m.w = {}
    for n, x in s.w.items():
        y = (x[i] * w).sum(1)
        if y.max() > 1e-4: m.w[n] = y
    return smooth_w(m, it) if it else m
def bind(m, **w): m.w = {k: np.full(len(m.v), float(x)) for k, x in w.items()}; return m
def stiff(m, sk, k=8):
    """덩어리마다 무게를 하나로 (단추·버클처럼 휘면 안 되는 것)"""
    dress(m, sk, k); c = components(m); n = c.max() + 1; q = np.bincount(c, minlength=n); m.w = {a: (np.bincount(c, x, n) / q)[c] for a, x in m.w.items()}; return m
def wear(sk, cut, off=.010, it=12, sub=0, dmin=None, lam=.55, post=0):
    """몸을 cut(메시)>0에서 떠내 off만큼 띄우고 팽팽하게 편다. off는 수나 off(메시) 함수"""
    v = cut(sk); q = take(sk, np.nonzero((v[sk.f] > -.03).any(1))[0]); q.morph = {}
    n = q.normals()
    for _ in range(3): n = norm(blur_v(q, n))
    d = off(q) if callable(off) else np.full(len(q.v), float(off)); p = q.v.copy(); q.v = p + n * d[:, None]
    relax(q, it, lam, (p, n, d * .8 if dmin is None else np.full(len(p), dmin)))
    q.n = None; q = clip(q, cut(q))
    for _ in range(sub): q = subdiv(q)
    if post: relax(q, post, .5, keep_rim=True)
    if q.uv is not None: uv_size(q)
    return edge_dist(q)
def blur_v(m, X, k=.5):
    u, _, _, _ = edges(m.f); deg = np.bincount(u.ravel(), minlength=len(m.v)).astype(float); s = np.zeros_like(X); np.add.at(s, u[:, 0], X[u[:, 1]]); np.add.at(s, u[:, 1], X[u[:, 0]]); d = np.maximum(deg, 1); return X * (1 - k) + k * (s / (d[:, None] if X.ndim > 1 else d))

def mir(m):
    """좌우를 뒤집은 짝. 뼈 이름의 _l·_r도 바꾼다"""
    import re
    q = m.mirror(); q.w = {re.sub(r'_(l|r)(?=_|$)', lambda k: '_r' if k[1] == 'l' else '_l', n): x for n, x in m.w.items()}; return q
def ws(m, *names):
    """이름이 맞는 뼈들의 무게 합 (끝에 *를 쓸 수 있다)"""
    r = np.zeros(len(m.v))
    for n, x in m.w.items():
        if any(n.startswith(k[:-1]) if k.endswith('*') else n == k for k in names): r += x
    return r
def drape(S, th, ytop, ybot, nv=14, off=.012, slope=.10, c=(0, 0), r=.6, fold=None, smooth_=1.2, ease=1.0):
    """허리에서 늘어지는 천의 점 격자 (행: 아래→위, 열: 각 th 차례). ytop·ybot은 각마다의 높이, slope는 내려갈수록 벌어지는 정도, fold(열 0..1, 아래로 0..1)는 더할 반지름"""
    th = A(th, float); nu = th.shape[-1]; t = np.linspace(0, 1, nv) ** ease; ytop, ybot, sl = (np.broadcast_to(A(x(th if th.ndim == 1 else th[0]) if callable(x) else x, float), nu) for x in (ytop, ybot, slope)); Y = ytop + (ybot - ytop) * t[:, None]; TH = np.broadcast_to(th, Y.shape); P = S.around(TH, Y, c, r); R = np.hypot(P[..., 0] - c[0], P[..., 2] - c[1]); R = np.where(S.hit, R, 0) + off
    for i in range(1, nv): R[i] = np.maximum(R[i], R[i - 1] + sl * (Y[i - 1] - Y[i]))
    Q = ndi.gaussian_filter(R, smooth_, mode='nearest'); Q[0] = R[0]; R = np.maximum(Q, R - .006)
    if fold: R = R + fold(np.linspace(0, 1, nu)[None], t[:, None])
    G = np.stack([c[0] + R * np.sin(TH), Y, c[1] + R * np.cos(TH)], -1); return G[::-1]

class Surface:
    """겉면에 광선을 쏘아 덧붙일 자리를 찾는다"""
    def __init__(s, *ms):
        m = join([Mesh(x.v, x.f) for x in ms]) if len(ms) > 1 else ms[0]; t, _ = triq(m); s.t = BVHTree.FromPolygons([tuple(v) for v in m.v], [tuple(int(k) for k in f) for f in t]); n = m.normals(); s.m, s.n = m, n
        s.kd = cKDTree(m.v)
    def cast(s, O, D, far=3.0):
        O, D = np.broadcast_arrays(A(O, float), A(D, float)); sh = O.shape; P = np.empty((O.size // 3, 3)); ok = np.zeros(len(P), bool)
        for i, (o, d) in enumerate(zip(O.reshape(-1, 3), D.reshape(-1, 3))):
            h = s.t.ray_cast(Vector(o), Vector(d), far)
            if h[0] is None: P[i] = s.t.find_nearest(Vector(o + d * min(far, .3)))[0]
            else: P[i] = h[0]; ok[i] = True
        s.hit = ok.reshape(sh[:-1]); return P.reshape(sh)
    def front(s, x, y, z=1.0):
        x, y = np.broadcast_arrays(A(x, float), A(y, float)); return s.cast(np.stack([x, y, np.full(x.shape, z)], -1), (0, 0, -1.0))
    def back(s, x, y, z=-1.0):
        x, y = np.broadcast_arrays(A(x, float), A(y, float)); return s.cast(np.stack([x, y, np.full(x.shape, z)], -1), (0, 0, 1.0))
    def around(s, th, y, c=(0, 0), r=.6):
        """세로축 (x, z)=c 둘레의 각 th(정면 0, 왼쪽 π/2)에서 안으로"""
        th, y = np.broadcast_arrays(A(th, float), A(y, float)); d = np.stack([np.sin(th), np.zeros(th.shape), np.cos(th)], -1); o = d * r + np.stack([np.full(th.shape, c[0]), y, np.full(th.shape, c[1])], -1); return s.cast(o, -d, r * 1.2)
    def ring(s, c, ax, up, n=40, r=.3, off=0.0, th=None):
        """축 ax에 직각인 둘레. up이 각 0. 돌려주는 값: 자리 (n,3), 바깥 방향 (n,3)"""
        ax = norm(A(ax, float)); u = A(up, float); u = norm(u - ax * (u @ ax)); v = np.cross(ax, u); a = np.linspace(0, TAU, n, endpoint=False) if th is None else A(th, float); d = np.cos(a)[:, None] * u + np.sin(a)[:, None] * v; P = s.cast(A(c, float) + d * r, -d, r * 1.05); return P + d * off, d
    def near(s, P):
        """가장 가까운 겉면과 그 법선"""
        Q, N = np.empty_like(A(P, float)), np.empty_like(A(P, float))
        for i, p in enumerate(P): h = s.t.find_nearest(Vector(p)); Q[i], N[i] = h[0], h[1]
        return Q, N
    def nrm(s, P, k=6):
        """매끈한 법선"""
        d, i = s.kd.query(P, k=k); w = 1 / np.maximum(d, 1e-4); return norm((s.n[i] * w[..., None]).sum(-2))
    def push(s, P, d):
        """겉면 안으로 들어간 점을 겉에서 d만큼 밖으로"""
        Q, N = s.near(P); h = ((P - Q) * N).sum(1); k = h < d; P = P.copy(); P[k] = Q[k] + N[k] * d; return P

def epaulet(m, P, x1=.238, lift=.0, dy=(-.004, .032), x0=.12, w=.016):
    """재단된 어깨: 어깨 끝까지는 쇄골을 따르게 해 팔을 내려도 각이 남는다"""
    import rig as RG_
    for s, sd in ((1, '_l'), (-1, '_r')):
        x, y = m.v[:, 0] * s, m.v[:, 1]; yA = P['upperarm_l'][1]; k = smooth(x1 + w, x1 - w * .6, x) * smooth(yA + dy[0], yA + dy[1], y) * smooth(x0 - .03, x0 + .03, x); m.v[:, 1] += k * lift; RG_.mixw(m, {'clavicle' + sd: 1.0}, k)
    return m

def smooth_fn(fn, dx=.006):
    """광선으로 얻은 겉면 함수를 이웃과 평균 내어 매끈하게 한다 (panel에 쓴다)"""
    def g(a, b):
        a, b = A(a, float), A(b, float); return (fn(a, b) * 2 + fn(a + dx, b) + fn(a - dx, b) + fn(a, b + dx) + fn(a, b - dx)) / 6
    return g
def gridfn(P):
    """점 격자 (행, 열, 3)를 매끈한 (u, v)∈[0,1] 함수로"""
    P = A(P, float); nv, nu = P.shape[:2]
    def f(u, v):
        x = np.clip(A(u, float), 0, 1) * (nu - 1); y = np.clip(A(v, float), 0, 1) * (nv - 1); c = np.stack([y.ravel(), x.ravel()]); return np.stack([ndi.map_coordinates(P[..., k], c, order=3, mode='nearest') for k in range(3)], -1).reshape(x.shape + (3,))
    return f

# ───────────────────────── 거리장으로 감싸기 (신발·장갑처럼 갈라진 것을 한 덩어리로) ─────────────────────────
class Field:
    """격자에 담은 거리장. from_mesh로 뜨고, 함수와 섞고, mesh()로 뽑는다"""
    def __init__(s, lo, hi, h): s.lo, s.h = A(lo, float), h; s.n = np.ceil((A(hi, float) - s.lo) / h).astype(int) + 1; s.a = None
    def points(s):
        g = np.meshgrid(*[s.lo[i] + np.arange(s.n[i]) * s.h for i in range(3)], indexing='ij'); return np.stack([x.ravel() for x in g], 1)
    def fill(s, f):
        P = s.points(); s.a = np.concatenate([f(q) for q in np.array_split(P, max(len(P) // 400000, 1))]).reshape(s.n).astype(np.float32); return s
    @staticmethod
    def from_mesh(m, h=.004, pad=.05, blur=0.0, lo=None, hi=None):
        """막힌 메시의 부호 있는 거리 (가까운 띠만 정확하고 먼 곳은 자른다)"""
        lo = m.v.min(0) - pad if lo is None else A(lo, float); hi = m.v.max(0) + pad if hi is None else A(hi, float); s = Field(lo, hi, h); t, _ = triq(m); bw = int(pad / h) + 2
        g = vdb.FloatGrid.createLevelSetFromPolygons(((m.v - s.lo) / h).astype(np.float32), triangles=t.astype(np.uint32), transform=vdb.createLinearTransform(1.0), halfWidth=float(bw)); a = np.full(s.n, bw, np.float32); g.copyToArray(a, ijk=(0, 0, 0)); s.a = a * h
        if blur: s.a = ndi.gaussian_filter(s.a, blur / h)
        return s
    def at(s, P): return ndi.map_coordinates(s.a, ((P - s.lo) / s.h).T, order=1, mode='nearest')
    def mesh(s, iso=0.0, relax_=2):
        a = np.clip(s.a - iso, -3 * s.h, 3 * s.h).astype(np.float32); g = vdb.FloatGrid(3 * s.h); g.copyFromArray(a); g.gridClass = vdb.GridClass.LEVEL_SET; p, q = g.convertToQuads(isovalue=0.0); m = Mesh(s.lo + A(p, float) * s.h, A(q, int)); f = lambda P: s.at(P) - iso
        G = grad(f, m.v, s.h); a_, b_, c_, d_ = (m.v[m.f[:, i]] for i in range(4))
        if (np.cross(c_ - a_, d_ - b_) * G[m.f[:, 0]]).sum() < 0: m.f = m.f[:, ::-1]
        if relax_: relax(m, relax_, .5)
        return m

# ───────────────────────── 띠·단추 ─────────────────────────
def belt(S, y, c=(0, 0), w=.018, th=.006, off=.001, n=72, tilt=None, r=.5):
    """허리를 두르는 띠. tilt(각)→높이를 더한다"""
    a = np.linspace(0, TAU, n, endpoint=False); yy = y + (tilt(a) if tilt else 0); P = S.around(a, np.broadcast_to(yy, n), c, r); P = np.stack([ndi.gaussian_filter1d(P[:, k], 1.5, mode='wrap') for k in range(3)], 1); N = np.stack([np.sin(a), 0 * a, np.cos(a)], 1); return strap(P, N, w, th, off, n=14, closed=True)
def tube(S, pts, off, n=36, up=(0, 1, 0), r=.2, th=.004, flare=None):
    """마디 pts를 따라 옷 겉을 두르는 소맷부리·장화 목. off: 마디마다 띄우는 거리. 결과는 두께 있는 고리"""
    P = A(pts, float); T = norm(np.gradient(P, axis=0)); off = np.broadcast_to(A(off, float), len(P)); R = []
    for p, t, o in zip(P, T, off): q, d = S.ring(p, t, up, n, r); q = np.stack([ndi.gaussian_filter1d(q[:, k], 1.2, mode='wrap') for k in range(3)], 1); R.append(q + d * o)
    return shell(np.stack(R), th, closed_u=True)
