"""주민의 얼굴과 옷가지: 얼굴·눈, 치마, 앞치마, 땋은 머리, 쪽, 수염, 모자"""
from people import *
from wardrobe import *
from hair import Scalp, lock
from rig import setw, by_length, along_chain, mixw, Rig

def eye_paint(c0='#5f7484', c1='#9fb3bd', rim='#26323f'):
    """눈알: 흰자, 홍채, 동공, 윗눈꺼풀의 그늘, 빛점"""
    def f(T):
        P = T.P; out = np.zeros((len(P), 3), F4)
        for s in (1, -1):
            k = P[:, 0] * s > 0; q = P[k]; m = T.p.mesh.v; m = m[m[:, 0] * s > 0]; c = (m.min(0) + m.max(0)) / 2; r = (m.max(0) - m.min(0))[1] / 2; dx, dy = (q[:, 0] - c[0]) / r, (q[:, 1] - c[1]) / r; d = np.hypot(dx, dy); an = np.arctan2(dy, dx); ri = .52
            w = mixc(np.broadcast_to(hexc('#d3ccc5'), (len(q), 3)), hexc('#9c837d'), smooth(.45, 1.0, d) * .6); g = n2(an * 9, d * 3 + 7, 3); i = mixc(np.broadcast_to(hexc(c0), (len(q), 3)), hexc(c1), clamp(smooth(.1, -.7, dy / ri) * .75 + (g - .5) * .5)); i = mixc(i, hexc(rim), smooth(.80, 1.0, d / ri)); i = mixc(i, hexc('#12141b'), smooth(.44, .36, d / ri))
            c_ = w * (1 - smooth(ri + .04, ri - .03, d))[:, None] + i * smooth(ri + .04, ri - .03, d)[:, None]; c_ = mixc(c_, hexc('#1b1720'), smooth(.05, .62, dy) * .62); h = np.hypot(dx + .17, dy - .20); c_ = mixc(c_, hexc('#ffffff'), smooth(.13, .09, h) * .95); h = np.hypot(dx - .18, dy + .22); c_ = mixc(c_, hexc('#dfe9f0'), smooth(.09, .05, h) * .5); out[k] = c_
        return out
    return f
def face(ch, b, sk, c='#d9a27e', lo='#a0604a', hi='#f8d3b4', y0=None, xw=.125, eyes=(), dens=2.0, top=None, shape=None, fn=None):
    """목에서 정수리까지의 살갗, 눈, 이, 혀. y0: 목을 자르는 높이, top: 함수(메시)→ 이 높이 위는 머리칼·모자에 묻혀 버린다, shape: 함수(메시)→ 정점마다 더 내밀 벡터 (수염), fn: 바탕색을 고치는 함수"""
    y0 = b.P['neck_01'][1] - .02 if y0 is None else y0; hd = take(sk, np.nonzero((sk.v[sk.f][:, :, 1] > y0).all(1) & (np.abs(sk.v[sk.f][:, :, 0]) < xw).all(1))[0]); edge_dist(hd)
    if top is not None: hd = take(hd, np.nonzero((hd.v[hd.f][:, :, 1].min(1) < top(hd)[hd.f].max(1) + .030))[0])
    if shape is not None: swell(hd, shape(hd))
    ch.add('head', uv_size(hd), dict(c=c, lo=lo, hi=hi, k=.035, cvk=.6, fn=fn), dens=dens, group='face', fix=False); ey = join([skin(b, 'helper-l-eye'), skin(b, 'helper-r-eye')]); ch.add('eyes', uv_size(ey), eye_paint(*eyes), dens=dens * 1.2, group='face', fix=False, cover=0)
    mo = join([skin(b, 'helper-upper-teeth'), skin(b, 'helper-lower-teeth')]); ch.add('teeth', uv_size(mo), dict(c='#d9cdbd', lo='#7a4a40'), dens=1.0, group='face', fix=False, cover=0, lod=.2); ch.add('tongue', uv_size(skin(b, 'helper-tongue')), dict(c='#8e4540', lo='#4a1e1e'), dens=1.0, group='face', fix=False, cover=0, lod=.2)
def eye_y(b): e = b.V[np.unique(b.F['helper-l-eye'][0])]; return e[:, 1].mean(), e[:, 2].max()

def skirt_w(m, P, top, spread=.075, legs=1.0, calf=.45, hem=.05):
    """치마의 무게: 허리는 골반, 내려갈수록 좌우 허벅지, 무릎 아래는 종아리도 나눈다"""
    x, y = m.v[:, 0], m.v[:, 1]; kn = P['calf_l'][1]; t = legs * smooth(top - .03, kn + .06, y); L = smooth(-spread, spread, x); c = calf * smooth(kn - .02, hem, y); return setw(m, pelvis=1 - t, thigh_l=t * L * (1 - c), thigh_r=t * (1 - L) * (1 - c), calf_l=t * L * c, calf_r=t * (1 - L) * c)
def skirt_pts(rows, a, y, folds=0, amp=0.0, seed=0, sharp_=1.0, waist=None):
    """rows: [(y, 좌우 반지름, 앞 반지름, 뒤 반지름, 가운데 z)] 위→아래. 각 a와 높이 y의 점"""
    a, y = np.broadcast_arrays(A(a, float), A(y, float)); q = A(rows, float); o = np.argsort(q[:, 0]); f = lambda k: np.interp(y, q[o, 0], q[o, k]); s, c = np.sin(a), np.cos(a); t = smooth(q[:, 0].max(), q[:, 0].min(), y); r = hash01('skirt', seed); ph = r.rand(4) * TAU
    w = (np.cos(folds * a + ph[0] + .9 * np.sin(2 * a + ph[1])) + .45 * np.cos((folds * 1.7 // 1) * a + ph[2] + 1.3 * t)) if folds else 0; w = np.sign(w) * np.abs(w) ** sharp_ if folds else 0; k = 1 + (amp * w * (.15 + .85 * t) / np.maximum(f(1), .05) if folds else 0); return np.stack([f(1) * s * k, y, f(4) + np.where(c > 0, f(2), f(3)) * c * k], -1)
def skirt(rows, nu=56, nv=14, th=.006, hem=None, **k):
    """허리에서 도는 치마 한 벌 (막히지 않은 통). hem: 각 → 끝단 높이 더하기"""
    a = np.linspace(0, TAU, nu, endpoint=False); y1, y0 = A(rows, float)[:, 0].max(), A(rows, float)[:, 0].min(); t = np.linspace(0, 1, nv); Y = np.repeat((y0 + (y1 - y0) * t)[:, None], nu, 1)
    if hem is not None: Y = Y + hem(a)[None] * (1 - t)[:, None] ** 2
    G = skirt_pts(rows, np.broadcast_to(a, Y.shape), Y, **k); return orient(shell(G, th, closed_u=True))
def braid(P, w, n=None, turns=None, m=6, taper=(1, 1), flat=.62, up=(0, 0, 1), fr=None, step=.9):
    """세 갈래로 땋은 머리. w: 반너비. attr hv 길이, hu 가로, id 갈래"""
    P = A(P, float); L = np.linalg.norm(np.diff(spline(P, 60), axis=0), axis=1).sum(); turns = L / (w * 4.4 * step) if turns is None else turns; n = int(turns * 9) + 2 if n is None else n; C = spline(P, n); T, X, Y = frames(C, up) if fr is None else fr(C); t = np.linspace(0, 1, n); k = np.interp(t, np.linspace(0, 1, len(taper)), taper) * w; ph = t * turns * TAU; out = []
    for j in range(3):
        q = ph + TAU * j / 3; c = C + X * (np.sin(q) * k * .56)[:, None] + Y * (np.sin(2 * q) * k * flat * .42)[:, None]; g = orient(sweep(c, k * .50, k * .50 * flat * 1.1, n=m, up=up, cap=(True, True))); s = np.linspace(0, 1, len(g.v)); d = cKDTree(c).query(g.v)[1]; g.attr['hv'] = t[d]; g.attr['hu'] = ((g.v - c[d]) * X[d]).sum(1) / (w * .5); g.attr['id'] = np.full(len(g.v), .2 + .3 * j); out.append(g)
    return join(out)
def hair_paint(c='#7a5a3c', lo='#3a2820', hi='#c09a6a', seed=0):
    """머리칼: 다발을 따라 흐르는 결"""
    def f(T):
        v, u, k = T.a('hv'), T.a('hu'), T.a('id'); g = n2(u * 6 + k * 91, v * 1.4 + k * 37, 1 + seed) * .6 + n2(u * 13 + k * 53, v * 2.2 + k * 11, 2 + seed) * .4; r = np.broadcast_to(hexc(c), (len(T), 3)) * (1 + (n2(k * 311, v * 0, 6 + seed) - .5) * .16)[:, None]; r = mixc(r, hexc(lo), clamp(smooth(.95, .3, T.AO) * .75 + smooth(.46, .22, g) * .45)); return mixc(r, hexc(hi), clamp(smooth(.56, .76, g) * .6 * smooth(-.2, .7, T.N[:, 1] + .3)))
    return f
def cap(sk, line_, off, xw=.11, it=6, n=900):
    """두피를 덮는 머리칼의 바탕. line_: 메시 → 머리선의 높이, off: 메시 → 두께"""
    m = wear(sk, lambda m: np.minimum(m.v[:, 1] - line_(m), xw - np.abs(m.v[:, 0])), off=off, it=it, dmin=.001); m = deci(m, n); m.n = None; y = m.v[:, 1]; setw(m, Head=1.0); m.attr['hv'] = smooth(y.max(), y.min(), y); return m
def beard(b, sk, line_, off, n=1100, it=5):
    """턱을 덮는 수염 덩어리. line_: 메시 → 수염이면 +인 값, off: 메시 → 두께"""
    m = wear(sk, line_, off=off, it=it, dmin=.001); m = deci(m, n); m.n = None; dress(m, sk); y = m.v[:, 1]; m.attr['hv'] = smooth(y.max(), y.min(), y); return m
def face_deg(m, C): return np.degrees(np.arctan2(np.abs(m.v[:, 0]), m.v[:, 2] - C[2]))

def thin(m, n, sk, k=6): return dress(deci(m, n), sk, k)
def shawl(S, inner, outer, C, nu=41, nv=9, d=.010, folds=2.5, amp=.004, th=.004, roll=.010, seed=0, sm=1.0, r=.5, sway=.6, rise=.34):
    """목을 두르는 천 (안쪽 선에서 rise까지는 준 자리를 따른다): 안쪽 선(목)과 바깥 선(끝단) 사이를 몸 위에 얹는다. 두 선은 앞 왼쪽 → 뒤 → 앞 오른쪽의 마디, C는 가슴 속 한 점"""
    P, Q = spline(A(inner, float), nu), spline(A(outer, float), nu); t = np.linspace(0, 1, nv)[:, None, None]; G = P[None] * (1 - t) + Q[None] * t; D = norm(G - A(C)); H = S.cast(A(C) + D * r, -D, r); d = d(H) if callable(d) else d; R = np.linalg.norm(H - A(C), axis=-1); R0 = np.linalg.norm(G - A(C), axis=-1); R = np.where(S.hit, R, R0 - d); R = np.maximum(ndi.gaussian_filter(R, sm, mode='nearest'), R - .003) + d; k_ = smooth(.0, rise, t[..., 0]); R = R0 * (1 - k_) + R * k_; u = np.linspace(0, 1, nu)[None]; ph = hash01('shawl', seed).rand(3) * TAU; v = t[..., 0]
    R = R + amp * (np.cos((v * folds + sway * u) * TAU + ph[0]) + .5 * np.cos((v * folds * 1.8 - sway * 1.7 * u) * TAU + ph[1])) * smooth(0, .12, v + .04) + roll * np.exp(-((v - .06) / .10) ** 2); return orient(shell((A(C) + D * R[..., None])[::-1], th))
def ear_out(C):
    """머리 둘레를 도는 끈·땋은 머리의 틀: 바깥은 머리 가운데 C에서 멀어지는 쪽"""
    def f(P): T = norm(np.gradient(P, axis=0)); Y = norm(P - A(C)); Y = norm(Y - T * (Y * T).sum(1, keepdims=True)); return T, np.cross(Y, T), Y
    return f
def comb(c, lo, hi, field, k=.26, f=1.7, top=.22, seed=0):
    """빗어 넘긴 머리의 결. field: 자리 → 빗은 방향"""
    return lambda T: T.ch.plain(T, c, lo=lo, hi=hi, k=k, d=field(T.P), f=f, top=top, seed=seed)
def hair_flow(c, lo, hi, C, d, n=80, seed=0):
    """d 쪽(쪽머리·꽁지)으로 모이는 머리칼의 결. C: 머리 가운데. 자리만으로 정하므로 다듬은 면에도 쓴다"""
    d = norm(A(d, float)); up = norm(A((0, 1.0, 0)) - d * d[1]); sd = np.cross(up, d)
    def f(T):
        q = T.P - A(C); p = q @ d; az = np.arctan2(q @ sd, q @ up) / TAU * n; po = np.arctan2(np.linalg.norm(q - p[:, None] * d, axis=1), -p); g = n2(az, po * 1.3, 1 + seed) * .6 + n2(az * 2.3, po * 2.1, 2 + seed) * .4; r = np.broadcast_to(hexc(c), (len(T), 3)) * (1 + (n2(az * .22, po * .6, 5 + seed) - .5) * .22)[:, None]; r = mixc(r, hexc(lo), clamp(smooth(.95, .3, T.AO) * .75 + smooth(.46, .22, g) * .50)); return mixc(r, hexc(hi), clamp(smooth(.54, .76, g) * .62))
    return f
def ball(c, r, n=12, m=8): a = np.linspace(-math.pi / 2, math.pi / 2, m); r = A(r, float) * np.ones(3); g = lathe([(max(math.cos(x), 1e-4), math.sin(x)) for x in a], n); g.v = g.v * r + A(c, float); return orient(weld(Mesh(g.v, g.f), 1e-7))
def lace(P, r, n=5, **k): return orient(sweep(A(P, float), r, n=n, **k))

def band_poly(pts, w):
    """꺾은선을 너비 w(화소)의 다각형으로 (얼굴 윤곽선 따위를 비켜 갈 때)"""
    P = A(pts, float); T = norm(np.gradient(P, axis=0)); N = np.stack([-T[:, 1], T[:, 0]], 1); return [tuple(q) for q in np.vstack([P + N * w, (P - N * w)[::-1]])]
def follow(m, sk, k=4):
    """얼굴에 붙은 조각(수염 따위)이 표정을 따라가게 한다"""
    d, i = cKDTree(sk.v).query(m.v, k=k); w = 1 / np.maximum(d, 1e-4) ** 2; w /= w.sum(1, keepdims=True); m.morph = {n: m.v + ((v - sk.v)[i] * w[..., None]).sum(1) for n, v in sk.morph.items()}; return m
def swell(m, d):
    """겉면을 d(정점마다의 벡터)만큼 옮긴다. 표정도 함께"""
    m.v = m.v + d; m.morph = {n: v + d for n, v in m.morph.items()}; m.n = None; return m

def bow(c, out, down=(0, -1.0, 0), r=.020, tail=.045, w=.0045, th=.003, n=5):
    """끈을 묶은 작은 매듭: 고리 둘과 늘어진 끝 둘"""
    c, o, d = A(c, float), norm(A(out, float)), norm(A(down, float)); x = norm(np.cross(d, o)); L = [ball(c + o * w * .6, (w * 1.3, w * 1.2, w * 1.2), 5, 4)]
    for k in (1, -1):
        L.append(sweep(spline([c + o * .001, c + x * k * r * .75 + d * r * .05 + o * w * 1.4, c + x * k * r * 1.05 + d * r * .75 + o * w, c + x * k * r * .45 + d * r * .85 + o * w * .6, c + o * .001 + d * .002], n + 2), w * .62, th * .7, n=4, up=o)); L.append(sweep(spline([c, c + x * k * r * .35 + d * tail * .5 + o * w, c + x * k * r * (.55 + .2 * k) + d * tail * (1 + .12 * k) + o * w * .5], n), np.linspace(w * .62, w * .5, n), th * .7, n=4, up=o))
    return orient(join(L))
def hat(rows, n=28, dent=None, tilt=0.0, c=(0, 0, 0)):
    """펠트 모자. rows: [(좌우 반지름, 앞뒤 반지름, 높이, 앞으로 옮김)] 챙 안쪽 밑 → 챙 끝 → 몸통 → 꼭대기. dent: (행 번호, 각) → 높이 더하기. tilt: 뒤로 젖힌 각"""
    a = np.linspace(0, TAU, n, endpoint=False); G = np.stack([np.stack([rx * np.sin(a), h + (dent(i, a) if dent else 0 * a), z + rz * np.cos(a)], 1) for i, (rx, rz, h, z) in enumerate(rows)]); m = weld(grid(G, closed_u=True), 1e-7); R = rot('x', -math.radians(tilt)); m.v = m.v @ R.T + A(c, float); return m, lambda q: A(q, float) @ R.T + A(c, float)
def plume(P, w, up, n=9, seed=0, bend=.10, tip=.25):
    """깃털 한 장: 깃대 길 P를 따라 양쪽으로 펼친 깃. attr hv 길이, hu 가로"""
    P = spline(P, n); t = np.linspace(0, 1, n); T = norm(np.gradient(P, axis=0)); X = np.cross(T, norm(A(up, float))); X = norm(X); N = np.cross(X, T); k = w * smooth(-.02, .16, t) * (1 - smooth(1 - tip, 1.02, t) ** 1.5 * .92) * (1 + (hash01('plume', seed).rand(n) - .5) * .22); u = np.array([-1, -.5, 0, .5, 1.0]); G = P[:, None] + X[:, None] * (u[None] * k[:, None])[..., None] + N[:, None] * (-bend * w * (u[None] ** 2) * 4)[..., None] - T[:, None] * (np.abs(u)[None] * k[:, None] * .5)[..., None]; m = orient(shell(G, .0016)); q = cKDTree(P).query(m.v)[1]; m.attr['hv'] = t[q]; m.attr['hu'] = ((m.v - P[q]) * X[q]).sum(1) / w; m.attr['id'] = np.full(len(m.v), .5); return m

def unpose(m, rig, W):
    """자세 W로 지은 메시를 기준 자세로 되돌린다 (무게 m.w가 있어야 한다)"""
    n = len(m.v); M = np.zeros((n, 3, 3)); T = np.zeros((n, 3)); tot = np.zeros(n)
    for b, w in m.w.items(): D, q = W[b]; M += w[:, None, None] * D; T += w[:, None] * (q - D @ rig.P[b]); tot += w
    M /= tot[:, None, None]; T /= tot[:, None]; m.v = np.linalg.solve(M, (m.v - T)[..., None])[..., 0]; m.n = None; return m
def posed_copy(m, rig, W): q = m.copy(); q.v = rig.lbs(m, W); q.n = None; q.morph = {}; return q
def ring_band(S, y, w, off, th=.005, n=32, c=(0, 0), r=.6, sm=1.5):
    """허리를 두르는 얇은 띠. y: 수 또는 각의 함수(가운데 높이), w: 반너비"""
    a = np.linspace(0, TAU, n, endpoint=False); yy = np.broadcast_to(A(y(a) if callable(y) else y, float), n); P = S.around(a, yy, c, r); R = ndi.gaussian_filter1d(np.maximum(np.hypot(P[:, 0] - c[0], P[:, 2] - c[1]), 0), sm, mode='wrap'); R = np.maximum(R, np.hypot(P[:, 0] - c[0], P[:, 2] - c[1]) - .002) + off; G = np.stack([np.stack([c[0] + R * np.sin(a), yy + k * w, c[1] + R * np.cos(a)], 1) for k in (-1, 1)]); return orient(shell(G, th, closed_u=True))
def bell(r, h, n=10, clap=True):
    """작은 종 (꼭대기 고리가 원점, 아래로 매달린다). r: 아가리 반지름, h: 높이"""
    P = [(.001, 0), (.30, -.02), (.42, -.10), (.50, -.30), (.58, -.55), (.74, -.80), (1.0, -1.0), (.90, -1.0), (.62, -.78), (.40, -.40)]; m = lathe([(x * r, y * h) for x, y in P[::-1]], n); m = orient(Mesh(m.v, m.f)); L = [m, sweep([(-.13 * r, -.01 * h, 0), (-.16 * r, .12 * h, 0), (.16 * r, .12 * h, 0), (.13 * r, -.01 * h, 0)], .07 * r, n=4)]
    if clap: L.append(ball((0, -1.02 * h, 0), .17 * r, 6, 5))
    return join([Mesh(q.v, q.f) for q in L])
def fringe(P, N, w, l=.05, n=40, th=.0045, seed=0, down=(0, -1.0, 0), flare=.10):
    """끝단 P(점들)를 따라 묶어 늘어뜨린 술 n가닥. N: 바깥 방향들. 결과: 메시, 가닥이 붙은 끝단의 자리(정점마다)"""
    r = hash01('fringe', seed); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; t = (np.arange(n) + .5) / n * s[-1]; f = lambda X: np.stack([np.interp(t, s, X[:, k]) for k in range(3)], 1); Q, M = f(P), norm(f(N)); T = norm(np.gradient(Q, axis=0)); L, at = [], []
    for i in range(n):
        d = norm(A(down, float) + M[i] * flare + T[i] * (r.rand() - .5) * .30); k = l * (.85 + .3 * r.rand()); rows = []
        for a, b in ((-.06, .55), (.16, .8), (.55, 1.0), (1.0, .75)): c = Q[i] + d * k * a + M[i] * (th * .4 + .006 * a * (1 - a)); rows.append([c - T[i] * w * b, c + M[i] * th * b, c + T[i] * w * b])
        g = grid(A(rows), closed_u=False); L.append(Mesh(g.v, g.f)); at.append(np.repeat(Q[i:i + 1], len(g.v), 0))
    return join(L), np.concatenate(at)
def halves(add, name, m, paint, **k):
    """왼쪽·오른쪽 반으로 나누어 넣는다 (비스듬한 뒷모습을 쪽마다 따로 옮길 때). 가운데 솔기의 법선은 이어진다"""
    n = m.normals(); T = cKDTree(m.v)
    for s, sd in ((1, '_l'), (-1, '_r')):
        q = clip(m.copy(), m.v[:, 0] * s); q.n = None; qn = q.normals(); c = np.abs(q.v[:, 0]) < 1e-5; d, i = T.query(q.v, k=min(8, len(m.v))); g = n[i]; w = (1 / np.maximum(d, 1e-5)) * ((g * qn[:, None]).sum(-1) > .35); w = np.where(w.sum(1, keepdims=True) > 0, w, 1 / np.maximum(d, 1e-5)); e = norm((g * w[..., None]).sum(1)); q.n = np.where(c[:, None], norm(e * (0, 1, 1) + (1e-9, 0, 0)), qn); add(name + sd, q, paint, **k)
