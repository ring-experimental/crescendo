"""주인공 — 턴테이블 영상에서 되살린 입체본(turn.py)에 맞춘 지휘자 견습생 (2판. 보관한 1판은 hero_v1.py)

옷은 몸에서 떠낸 뒤, 영상 속에서 선 자세 그대로 입체본의 겉면에 붙이고, 뼈 무게로 되돌려 T자 기준 자세에 둔다.
자리의 수치는 모두 선 자세에서 잰 m 값이다 (+X 인물의 왼쪽, +Z 정면).
"""
import sys, os, copy, threading
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from char import *
from garment import *
from wardrobe import *
from hair import Scalp, lock
from rig import Rig, setw, by_length, along_chain, mixw
from turn import *
import char as CH
import hero_head as HD
NAVY, CRIM, IVORY, WHITE, TROU, BOOT, CUFFB, GLOVE, SKIN = '#232b3f', '#7f2429', '#ddd0b0', '#e6e1d6', '#40372d', '#4c3326', '#6a4835', '#4e3427', HD.SKIN
MORPH = {'blink': {'expression/units/caucasian/eye-left-closure': 1, 'expression/units/caucasian/eye-right-closure': 1}, 'mouth_open': {'expression/units/caucasian/mouth-open': .6}, 'smile': {'expression/units/caucasian/mouth-corner-puller': .7}}
FACE = {'eyes/eye-scale-incr': .30, 'nose/nose-scale-horiz-decr': .3, 'chin/chin-width-decr': .35, 'head/head-invertedtriangular': .20, 'neck/neck-scale-horiz-decr': .45, 'cheek/cheek-bones-incr': .25, 'ears/ear-scale-decr': .2, 'head/head-age-decr': .3}
SCALE = {'Head': (1.045, 1.035), 'hand': (.865, .975), 'clavicle': (.89, .96), 'upperarm': (1.125, .97), 'lowerarm': (1.07, 1.005), 'pelvis': (1.10, 1.12, 1.23), 'spine_01': (1.10, 1.12, 1.23), 'spine_02': (1.10, 1.12, 1.23), 'spine_03': (1.10, 1.075, 1.19), 'thigh': (.99, .965), 'calf': (.925, .89), 'foot': (1.0, 1.0)}
XC = -.008      # 선 자세에서 앞섶의 가운데
YW = 1.046      # 허리 솔기의 높이

def scan_pose():
    """영상 속에서 선 자세: 뼈 → 세계 축 기준 회전 (입체본에 맞춰 구한 각, 도)"""
    E = dict(pelvis=(-5.1, -4.9, -.8), spine_01=(.2, .3, -.3), spine_02=(0, 1.0, .9), spine_03=(3.4, 1.7, 1.9), neck_01=(9.0, 2.0, -.8), Head=(-7.5, 0, -.9),
        clavicle_l=(-1.1, 2.5, -8.6), upperarm_l=(5.7, -1.8, -68.9), lowerarm_l=(-2.9, -21.9, -.4), hand_l=(6.2, 6.4, -1.0), thigh_l=(.9, 5.6, .1), calf_l=(4.1, 0, 4.6), foot_l=(5.7, 10.6, 5.1),
        clavicle_r=(-.2, -3.4, 7.2), upperarm_r=(5.1, 1.0, 66.6), lowerarm_r=(2.8, 22.6, 2.1), hand_r=(1.4, -4.5, .6), thigh_r=(1.0, -8.9, 1.5), calf_r=(4.4, 0, -5.0), foot_r=(7.5, -6.7, .2))
    r = {n: euler_(*a) for n, a in E.items()}
    for sd, y in (('_l', 11.5), ('_r', -19.5)): r['foot' + sd] = (r['pelvis'] @ r['thigh' + sd] @ r['calf' + sd]).T @ rot('y', math.radians(y))
    for sd, k, c, fan_, th, tc in (('_l', -1, (29.0, 34.4, 24.9), 1.5, (-1.5, -7.6, -11.5), 10.0), ('_r', 1, (26.5, 31.8, 23.4), 2.1, (.5, -6.3, -11.8), 8.3)):
        for q, f in enumerate(('index', 'middle', 'ring', 'pinky')):
            for i in range(3): r['%s_%02d%s' % (f, i + 1, sd)] = rot('z', math.radians(k * (c[i] + (q - 1.5) * fan_ * (1 if i < 2 else .5))))
        r['thumb_01' + sd] = euler_(th[0], th[1] * k, th[2] * k)
        for n in ('thumb_02', 'thumb_03'): r[n + sd] = rot('y', math.radians(-k * tc))
        r['x_hip' + sd] = r['x_hipm' + sd] = r['x_hipb' + sd] = rot('x', math.radians(E['thigh' + sd][0]))     # 꼬리를 싣는 뼈는 허벅지를 뒤로 간 만큼만 따른다 (springs.ts의 Lead)
    return r
def euler_(x, y, z): return rot('y', math.radians(y)) @ rot('x', math.radians(x)) @ rot('z', math.radians(z))

def body():
    h = BD.Human(gender=1, age=.40, muscle=.52, weight=.40, height=.5, proportions=.9, race='caucasian', targets=FACE)
    return h.pose(height=1.738, sole=.021, scale=SCALE, shift={'Head': (0, -.006, -.018)}, morphs=MORPH)

class V2:
    """짓는 동안 함께 쓰는 것들: 뼈대, 선 자세, 입체본, 선 자세의 몸"""
    def __init__(s):
        s.b = b = body(); s.sk = skin(b); s.ch = Char('hero', Rig(b), tex=2048); s.R = s.ch.rig; s.T = Turn('hero'); s.W = s.R.world(scan_pose()); s.skp = posed(s.R, s.sk, s.W); s.P = {n: q for n, (D, q) in s.W.items()}
        for i, k in enumerate(('px', 'py', 'pz')): s.sk.attr[k] = s.skp.v[:, i].copy(); s.skp.attr[k] = s.skp.v[:, i].copy()
        s.sf, s.meta = {}, {}
    def pose(s, m): return posed(s.R, m, s.W)
    def rest(s, m): return rest(s.R, m, s.W)
    def dress(s, m, **k): return dress(m, s.skp, **k)
    def chain(s, prefix, parent, pts, side='', **k):
        """선 자세에서 잰 마디로 흔들림 뼈를 잇는다"""
        q = A(pts, float); ns = s.R.chain(prefix, parent, unpose(s.R, Mesh_w(q, {parent: np.ones(len(q))}), s.W, q), side=side, **k); s.W = s.R.world(scan_pose()); return ns
    def add(s, name, m, paint, **k): s.sf[name] = m; s.meta[name] = (paint, k); return m
    def commit(s):
        """선 자세에서 지은 조각들을 기준 자세로 되돌려 올린다"""
        for n, m in s.sf.items(): paint, k = s.meta[n]; q = s.rest(m); s.ch.add(n, calm(q) if n in ('coat', 'trousers', 'vest') else q, paint, **k)

def calm(m, it=6, keep=.010):
    """입체본의 잔 울퉁불퉁함이 빛에 어른거리지 않게 법선만 고른 모양에서 얻는다. 가장자리는 제 법선을 지킨다"""
    n0 = m.normals(); q = m.copy(); q.n = None
    for i in range(it): q.v = blur_v(m, q.v)
    n1 = q.normals(); k = smooth(keep * .5, keep, m.attr['ed']) if 'ed' in m.attr else np.ones(len(m.v)); k = k * smooth(.55, .85, (n0 * n1).sum(1)); m.n = norm(lerp(n0, n1, k[:, None])); return m
def hidden(m, reach=.12):
    """제 몸에 가려 바깥에서 보이지 않는 정점 (겨드랑이, 팔 안쪽)"""
    n = m.normals(); S = Surface(m); return A([S.t.ray_cast(Vector(p + q * .004), Vector(q), reach)[0] is not None for p, q in zip(m.v, n)], float)
PX = lambda m: m.attr['px']; PY = lambda m: m.attr['py']; PZ = lambda m: m.attr['pz']
def arm(m, sd=None): return ws(m, 'upperarm*', 'lowerarm*', 'hand*', 'index*', 'middle*', 'ring*', 'pinky*', 'thumb*') if sd is None else ws(m, *[n + '*' + sd if 0 else n for n in ()])

def build(commit=True):
    v = V2(); ch = v.ch; trousers(v); vest(v); coat(v); tails(v); scarf(v); tuck(v); trims(v); neckcloth(v); boots(v); gloves(v); layers(v)
    if commit: v.commit(); HD.head(v); HD.hair(v); n = ch.tri_count(); ch.log('면 수', sum(n.values()), sorted(n.items(), key=lambda q: -q[1])[:24])
    return v
one = lambda m: Mesh(m.v, m.f[(m.attr['back'][m.f].max(1) < .5)] if 'back' in m.attr else m.f)   # 겉쪽 한 겹
NV, IV = dict(c=NAVY, inner='#4c1e25', k=.10, seam=.007), dict(c=IVORY, k=.02, ao=.55)
def tuck(v):
    """두께를 주기 전에 겹친 옷을 안으로 넣는다: 스카프 > 깃 > 연미복 > 조끼"""
    c, w = v.coat_, v.vest_; W, F = Surface(one(v.sf['scarfwrap'])), Surface(one(v.sf['scarffront'])); under(c, W, .017, reach=.05, it=4, lam=.25, only=covered(c, W, .05)); SB = Surface(one(v.sf['scarfback'])); under(c, SB, .0080, reach=.035, it=4, lam=.9, only=covered(c, SB, .04) & (c.v[:, 1] > 1.405)); squash([c, w], F, .0170, (.0, .22, 1.10, 1.47), .012); squash([w], Surface(c), .0078, (-.21, .21, 1.0, 1.47), .006)
    q = thicken(c.copy(), .005, .022); v.SC = Surface(q); v.add('coat', q, NV, fix=False); q = thicken(w.copy(), .003, .016); v.SV = Surface(one(q)); v.add('vest', q, IV, fix=False)
def over(m, S, c, gap=.0015):
    """조끼 밑단을 허리띠 겉으로 내민다: 안감이 띠의 겉(그 위로는 완만히 들어가는 비탈)보다 안쪽인 만큼만"""
    a = np.arange(-64, 65, 4.0); q = S.around(np.radians(a)[:, None] + np.zeros(6), np.linspace(.968, 1.000, 6)[None] + np.zeros((len(a), 1)), c, .23); rb = np.where(S.hit, np.hypot(q[..., 0] - c[0], q[..., 2] - c[1]), 0).max(1); th = np.degrees(np.arctan2(m.v[:, 0] - c[0], m.v[:, 2] - c[1])); r = np.hypot(m.v[:, 0] - c[0], m.v[:, 2] - c[1]); y = m.v[:, 1]
    need = np.maximum(np.interp(th, a, rb) + gap - .45 * np.maximum(y - 1.004, 0) - r, 0) * smooth(60, 48, np.abs(th)); k = (m.attr['back'] > .5) & (y < 1.07) & (np.abs(th) < 64); H = np.zeros((len(a), 16)); np.maximum.at(H, (np.clip(np.round((th[k] + 64) / 4).astype(int), 0, len(a) - 1), np.clip(np.round((y[k] - .960) / .008).astype(int), 0, 15)), need[k]); H = ndi.gaussian_filter(ndi.maximum_filter(H, (3, 3)), (1.0, .8), mode='nearest'); d = ndi.map_coordinates(H, [(th + 64) / 4, (y - .960) / .008], order=1, mode='constant') * (np.abs(th) < 66); m.v[:, 0] += np.sin(np.radians(th)) * d; m.v[:, 2] += np.cos(np.radians(th)) * d; m.n = None; print('  조끼 밑단을 내민 거리 %.1f mm' % (H.max() * 1000)); return m
def back_off(ms, S, gap):
    """뒷자락을 꼬리 겉에서 gap만큼 띄운다: 높이마다 가장 많이 묻힌 만큼 뒤로"""
    m = ms[0]; z = S.back(m.v[:, 0], m.v[:, 1])[:, 2]; d = np.where(S.hit, np.maximum(m.v[:, 2] - z + gap, 0), 0); ys = np.arange(.70, 1.10, .01); w = np.zeros(len(ys)); np.maximum.at(w, np.clip(np.round((m.v[:, 1] - .70) / .01).astype(int), 0, len(ys) - 1), d * (m.v[:, 1] < 1.09)); w = ndi.gaussian_filter1d(ndi.maximum_filter1d(w, 7), 2.0); w[:14] = np.maximum(w[:14], w[14]); print('  뒷자락을 띄운 거리 %.1f mm' % (w.max() * 1000))
    for m in ms: m.v[:, 2] -= np.interp(m.v[:, 1], ys, w); m.n = None
def beneath(m, S, gap, **k):
    """두께 있는 옷을 겉옷 밑으로: 겉을 민 만큼 안감과 가장자리도 함께 옮긴다"""
    v0 = m.v.copy(); under(m, S, gap, **k); b = m.attr['back'] > .25; d = (m.v - v0)[~b]; m.v[b] = v0[b] + d[cKDTree(v0[~b]).query(v0[b])[1]]; m.n = None
def hug(v, n, lo, hi, lim=None, it=2):
    """몸을 감은 천이 어깨를 따라가게: 밑에 깔린 외투의 뼈 무게를 가까운 만큼(lo 안쪽은 온전히, hi 바깥은 그대로) 옮긴다"""
    c, m = v.sf['coat'], v.sf[n]; q, _ = Surface(one(c)).near(m.v); o = np.nonzero(c.attr['back'] < .5)[0]; d, i = cKDTree(c.v[o]).query(q, k=10); w = 1 / np.maximum(d, .004) ** 2; w /= w.sum(1, keepdims=True); f = smooth(hi, lo, np.linalg.norm(m.v - q, axis=1)); f = f if lim is None else f * lim(m.v)
    new = {a: (x[o][i] * w).sum(1) for a, x in c.w.items()}; t = sum(new.values()); m.w = {a: m.w.get(a, 0) * (1 - f) + new.get(a, 0) / t * f for a in {*m.w, *new}}; m.w = {a: x for a, x in m.w.items() if x.max() > 1e-3}; smooth_w(m, it)
def layers(v):
    """겹친 옷의 안팎: 안쪽 옷을 바깥 옷 밑으로"""
    f = v.sf; over(f['vest'], Surface(f['belt']), (0, 0)); W, F = Surface(one(f['scarfwrap'])), Surface(one(f['scarffront'])); squash([f['lapel+1'], f['coatcollar+1']], F, .0075, (.0, .20, 1.15, 1.46), .008, ref=join([one(f['lapel+1']), one(f['coatcollar+1'])]))
    back_off([f['scarfback'], f['tassel2']], Surface(join([one(f['tail_l']), one(f['tail_r'])])), .007)
    w = f['scarfwrap']; c = w.v[w.f].mean(1); a, b_, c_, d = (w.v[w.f[:, i]] for i in range(4)); n = np.cross(c_ - a, d - b_); WO = Surface(join([Mesh(w.v, w.f[(n[:, 0] * c[:, 0] + n[:, 2] * c[:, 2]) > .1 * np.linalg.norm(n, axis=1) * np.hypot(c[:, 0], c[:, 2])]), one(f['scarfback'])]))
    for k, x in ((1, (.03, .21)), (-1, (-.21, -.03))): L = [f['lapel%+d' % k], f['coatcollar%+d' % k]]; squash(L, WO, .0045, (*x, 1.36, 1.50), .007, h=.003, ref=join([one(q) for q in L]))
    for sd, k in (('_l', 1), ('_r', -1)): c = f['coat']; beneath(c, Surface(one(f['cuff' + sd])), .0030, reach=.022, it=3, lam=.12, only=(c.attr['bx'] * k > v.b.P['lowerarm_l'][0]) & (c.attr['fa'] > .50))
    under(f['cravat'], W, .0045, reach=.03, it=3, lam=1.5, only=covered(f['cravat'], W) & (f['cravat'].v[:, 2] < .05))
    t = f['trousers']; under(t, Surface(f['belt']), .004, reach=.03, lam=.15, only=t.v[:, 1] < 1.004); under(t, Surface(one(f['vest'])), .0065, reach=.03, it=3, lam=.25, only=t.v[:, 1] > .995); squash_polar([t], Surface(join([one(f['tail_l']), one(f['tail_r'])])), .0105, .45, 1.04, (-.004, 0), .34)
    for sd in ('_l', '_r'): under(t, Surface(one(f['bootcuff' + sd])), .012, reach=.03, it=3)
    hug(v, 'scarfwrap', .012, .045); hug(v, 'scarffront', .020, .045, lambda p: smooth(1.34, 1.42, p[:, 1]))
    # 뒷자락은 어깨 위에서는 감은 천과, 등에서는 외투와 함께 움직이다가 흔들림 뼈로 넘어간다
    hug(v, 'scarfback', .024, .055, lambda p: smooth(1.23, 1.36, p[:, 1])); s = f['scarfback']; d, i = cKDTree(w.v).query(s.v, k=8); g = 1 / np.maximum(d, .004) ** 2; g /= g.sum(1, keepdims=True); k = smooth(.030, .014, d[:, 0]) * smooth(1.44, 1.47, s.v[:, 1]); s.w = {a: s.w.get(a, 0) * (1 - k) + ((w.w[a][i] * g).sum(1) if a in w.w else 0) * k for a in {*s.w, *w.w}}

# ───────────────────────── 보이지 않는 면, 뚫린 속 ─────────────────────────
def sight(ch, V, u=760, yaws=range(0, 360, 30), pits=(-32, 6, 38), W=760, H=1520):
    """빙 둘러 보았을 때 삼각형마다 (앞면이 보인 화소, 뒷면이 보인 화소)"""
    T = ch.at.T; fn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); r = np.zeros((2, len(T)))
    def one_(q):
        vw = dict(yaw=q[1], pitch=q[0], cx=W / 2, by=H / 2, u=u); c = A((0, .90, 0), float) @ vrot(vw); vw['x0'], vw['y0'] = c[0], c[1]; t = ch.view(V, vw, W, H)[0]; n = np.bincount(t[t >= 0], minlength=len(T)); k = (fn @ vrot(vw))[:, 2] > 0; return n * k, n * ~k
    from concurrent.futures import ThreadPoolExecutor
    with ThreadPoolExecutor(6) as ex:
        for f, b in ex.map(one_, [(p, y) for p in pits for y in yaws]): r[0] += f; r[1] += b
    return r
LINER = {'haircap': ('hairline', '#5d544c'), 'boot_l': ('bootline_l', '#241813'), 'boot_r': ('bootline_r', '#241813'), 'coat': ('coatline', '#3a161d'), 'vest': ('vestline', '#857b66')}
def strip(v, thr=.004, line=LINER):
    """옷에 덮여 어디서도 보이지 않는 면을 버리고, 한 겹이라 속이 들여다보이는 곳에는 안쪽 면을 덧댄다.
    그늘(기준 자세)로 고르되, 선 자세로 빙 둘러 보아 한 번이라도 눈에 띈 면은 남긴다"""
    ch = v.ch
    for p in ch.pieces:
        if p.mesh.n is None: p.mesh.n = p.mesh.normals()
        if p.mesh.uv is None: AT.smart_uv(p.mesh)
    at = ch.at = AT.Atlas(ch.pieces, 2048); a = np.nan_to_num(bake_ao(at, 2048, .30, 20), nan=1.0); m = np.full(len(at.T), -1.0); np.maximum.at(m, at.tid, a[at.iy, at.ix]); m[m < 0] = 1.0; Vp = ch.posed(scan_pose())[0]; fr, bk = sight(ch, Vp); o, r, add = 0, [], []; ch.bk = (Vp, at.T, at.own, bk)
    for p in ch.pieces:
        f = p.mesh.f; q = np.nonzero(f[:, 2] != f[:, 3])[0]; j = slice(o, o + len(f)), slice(o + len(f), o + len(f) + len(q)); o += len(f) + len(q)
        def face(x): y = x[j[0]].copy(); y[q] = np.maximum(y[q], x[j[1]]); return y
        k = (face(m) > thr) | (face(fr + bk) > 0); vk = np.zeros(len(p.mesh.v), bool); vk[np.unique(f[k])] = True; k = vk[f].any(1)
        if p.group == 'face' and p.mesh.morph: k[:] = True
        b = face(bk); r.append((p.name, len(f), int((~k).sum()), int((b > 2).sum()), int(b.sum())))
        if p.name in line and (b > 2).any():
            vb = np.zeros(len(p.mesh.v), bool); vb[np.unique(f[b > 2])] = True; x = GM.take(p.mesh, np.nonzero(vb[f].any(1))[0]); x = GM.take(x, np.arange(len(x.f))); x.v = x.v - (x.n if x.n is not None else x.normals()) * (.0030 if p.name in ('coat', 'vest') else .0015); x.flip(); x.n = x.uv = None; x.morph = {}; x.attr = {}; add.append((p, x))
        if not k.all(): p.mesh = GM.take(p.mesh, np.nonzero(k)[0]) if k.any() else None
    ch.pieces = [p for p in ch.pieces if p.mesh is not None]; ch.at = None
    for p, x in add: ch.add(line[p.name][0], x, dict(c=line[p.name][1], k=.05), dens=.35, group=p.group, lod=.3, fix=False, cover=0); print('  안쪽 면', p.name, len(x.f))
    print('  버린 면', sorted([(n, c) for n, _, c, _, _ in r if c], key=lambda q: -q[1])[:14]); print('  뒷면이 보이는 곳 (면 수, 화소)', sorted([(n, c, e) for n, _, _, c, e in r if c], key=lambda q: -q[2])[:20])

def reflat(m, method='MINIMUM_STRETCH'):
    """늘어짐이 가장 적게 다시 펼친다. 겉의 이음매는 그대로 두고, 가장자리 띠는 겉에 잇고, 안감은 따로 뗀다. 섬마다 가장 작은 네모에 맞게 돌린다"""
    import bpy
    _, first, inv = np.unique(np.round(m.v / 1e-6).astype(np.int64), axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); f, uv = inv[m.f], m.uv; bk = m.attr['back'][m.f].mean(1) if 'back' in m.attr else np.zeros(len(f)); z = np.where(bk > .9, 2, np.where(bk > .1, 1, 0))
    I = np.stack([f, np.roll(f, -1, 1)], -1).reshape(-1, 2); a, b = uv.reshape(-1, 2), np.roll(uv, -1, 1).reshape(-1, 2); zz = np.repeat(z, 4); ok = I[:, 0] != I[:, 1]; I, a, b, zz = I[ok], a[ok], b[ok], zz[ok]; s = (I[:, 0] > I[:, 1])[:, None]; J = np.sort(I, 1).astype(np.int64); A0, B0 = np.where(s, b, a), np.where(s, a, b); N = len(first); key = J[:, 0] * N + J[:, 1]; o = np.argsort(key, kind='stable'); k = key[o]; q = np.nonzero(k[1:] == k[:-1])[0]; d = np.abs(A0[o][q + 1] - A0[o][q]).max(1) + np.abs(B0[o][q + 1] - B0[o][q]).max(1); z0, z1 = zz[o][q], zz[o][q + 1]; e_ = k[q]; c_ = np.where((z0 == 2) != (z1 == 2), True, np.where((z0 == 1) | (z1 == 1), False, d > 1e-5)); vb = m.attr['back'][first] if 'back' in m.attr else np.zeros(N); ea, eb = e_ // N, e_ % N; S = np.zeros(N, bool); out_ = c_ & (z0 == 0) & (z1 == 0); S[ea[out_]] = S[eb[out_]] = True
    for lo, hi in ((0, .5), (.5, 1)):   # 겉의 이음매가 가장자리에 닿으면 띠도 거기서 끊는다
        x, y = np.where(vb[ea] < vb[eb], ea, eb), np.where(vb[ea] < vb[eb], eb, ea); t = (z0 == 1) & (z1 == 1) & (np.abs(vb[x] - lo) < .1) & (np.abs(vb[y] - hi) < .1) & S[x]; c_ |= t; S[y[t]] = True
    cut = np.unique(e_[c_])
    c = Mesh(m.v[first], f, uv); c.n = None; ob = to_obj('uvtmp', c); me = ob.data; e = np.empty(len(me.edges) * 2, np.int32); me.edges.foreach_get('vertices', e); e = np.sort(e.reshape(-1, 2), 1).astype(np.int64); me.edges.foreach_set('use_seam', np.isin(e[:, 0] * N + e[:, 1], cut)); bpy.context.view_layer.objects.active = ob
    for x in bpy.context.selected_objects: x.select_set(False)
    ob.select_set(True); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.unwrap(method=method, fill_holes=True, correct_aspect=False, margin=0.0, iterations=30, no_flip=True); bpy.ops.object.mode_set(mode='OBJECT')
    me = ob.data; u = np.empty(len(me.loops) * 2, np.float32); me.uv_layers.active.data.foreach_get('uv', u); u = u.reshape(-1, 2); st, ct = np.empty(len(me.polygons), np.int32), np.empty(len(me.polygons), np.int32); me.polygons.foreach_get('loop_start', st); me.polygons.foreach_get('loop_total', ct); m.uv = np.stack([u[st + np.minimum(i, ct - 1)] for i in range(4)], 1).astype(float); bpy.data.objects.remove(ob); bpy.data.meshes.remove(me); GM.uv_size(m)
    ids = AT.islands(m)
    for i in range(ids.max() + 1):
        k = ids == i; x = m.uv[k].reshape(-1, 2); (_, _), (w, h), g = cv2.minAreaRect((x * 1000).astype(np.float32)); t = math.radians(g if w >= h else g + 90); m.uv[k] = (x @ A([[math.cos(t), -math.sin(t)], [math.sin(t), math.cos(t)]])).reshape(-1, 4, 2)
    return m
def folded(m, u=500):
    """펼친 그림이 제 위에 접혀 겹친 넓이 (mm²). 겹치면 서로 다른 자리가 같은 그림을 나눠 써서 얼룩이 진다"""
    t, q = AT.tris(m); ids = AT.islands(m); it = np.r_[ids, ids[m.f[:, 2] != m.f[:, 3]]]; n = ids.max() + 1; lo, hi = np.full((n, 2), 1e9), np.full((n, 2), -1e9); np.minimum.at(lo, np.repeat(it, 3), q.reshape(-1, 2)); np.maximum.at(hi, np.repeat(it, 3), q.reshape(-1, 2)); w = (hi - lo) * u + 4; x0 = np.r_[0, np.cumsum(w[:, 0])]
    P = (q - lo[it][:, None]) * u + 2; P[..., 0] += x0[it][:, None]; tid, b0, b1 = AT.raster(P, int(x0[-1]) + 2, int(w[:, 1].max()) + 2)[:3]; X = m.v[t]; ar = .5 * np.abs(np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0])) * 1e6; bad = np.zeros(len(t))
    for b in ((1 / 3, 1 / 3, 1 / 3), (.7, .15, .15), (.15, .7, .15), (.15, .15, .7)): b = A(b); c = (P * b[None, :, None]).sum(1).astype(int); o, e0, e1 = tid[c[:, 1], c[:, 0]], b0[c[:, 1], c[:, 0]], b1[c[:, 1], c[:, 0]]; y = X[np.maximum(o, 0)]; y = y[:, 0] * e0[:, None] + y[:, 1] * e1[:, None] + y[:, 2] * (1 - e0 - e1)[:, None]; bad += (o >= 0) * (np.linalg.norm((X * b[None, :, None]).sum(1) - y, axis=1) > .012) / 4
    return float((bad * ar).sum())
def flat(ch, skip=('hair', 'eyes', 'teeth', 'tongue', 'buttons', 'vbuttons', 'buckle')):
    for p in ch.pieces:
        if p.mesh.uv is None: AT.smart_uv(p.mesh)
        elif p.name not in skip:
            u0 = p.mesh.uv; reflat(p.mesh); a = folded(p.mesh)
            if a < 20: continue
            Z = [(a, p.mesh.uv)]      # 접혔으면 다른 방법으로 다시 펼친다
            for how in ('ANGLE_BASED', 'CONFORMAL', None):
                p.mesh.uv = u0; how and reflat(p.mesh, how); Z.append((folded(p.mesh), p.mesh.uv))
                if Z[-1][0] < 20: break
            b, p.mesh.uv = min(Z, key=lambda z: z[0]); print('  접힌 그림 %s: %.0f → %.0f mm²' % (p.name, a, b))

# ───────────────────────── 바지·조끼 ─────────────────────────
def trousers(v):
    T = v.T; tr = wear(v.sk, lambda m: np.minimum(np.minimum(1.050 - PY(m), PY(m) - .372), .5 - arm(m)), off=lambda m: .010 + .010 * smooth(.95, .75, PY(m)), it=70); q = v.pose(tr); relax(q, 24, .5, keep_rim=True)
    cr = smooth(.05, .12, np.hypot((q.v[:, 0] - XC) * .9, q.v[:, 1] - .80)); ok = lambda m, p, L: L['brown'] * smooth(.425, .455, m.v[:, 1]); conform(q, T, ok, it=5, lam=1.6, maxd=.045, gap=.012, only=cr); relax(q, 24, .5, pin=np.hypot((q.v[:, 0] - XC) * .9, q.v[:, 1] - .78) > .115); q = clip(q, np.minimum(lerp(.990, 1.041, smooth(-.01, .05, q.v[:, 2])) - q.v[:, 1], q.v[:, 1] - .385)); edge_dist(q); v.tr = v.add('trousers', q, dict(c=TROU, d=(0, -1, 0)), dens=.8, fix=False)

def edge(y): return np.interp(y, [1.0, 1.035, 1.05, 1.10, 1.15, 1.20, 1.25, 1.30, 1.35, 1.40, 1.46, 1.52], [.062, .060, .056, .048, .044, .047, .055, .061, .064, .066, .068, .066])   # 앞섶 (가운데에서의 반너비)
def vest(v):
    T = v.T
    def shape(P, e=0.0):
        x, y, z = np.abs(P[:, 0] - XC), P[:, 1], P[:, 2]; hem = y - np.interp(x, [0, .005, .048, .140, .2], [1.034, 1.030, .975, 1.012, 1.020]) + e; return np.minimum(np.minimum(np.minimum(hem, .172 + e - x), np.where(y > 1.283 - e, x - np.interp(y, [1.283, 1.40, 1.46], [0, .058, .074]) + e, 1.0)), np.minimum(1.450 - y, z + .01 + e))
    m = wear(v.sk, lambda m: np.minimum(shape(np.stack([PX(m), PY(m), PZ(m)], 1), .016), .5 - arm(m) * 2), off=.0115, it=18); q = v.pose(m); ok = lambda m, p, L: L['pale']; conform(q, T, ok, it=5, lam=2.5, maxd=.03, gap=.012); q = clip(q, shape(q.v)); smooth_rim(q); q.attr.pop('ed', None); edge_dist(q); v.vest_ = q

# ───────────────────────── 연미복 ─────────────────────────
def smooth_rim(m, it=3, corner=.75):
    """잘라 낸 가장자리의 정점을 가장자리를 따라 고르게 편다. 모난 귀퉁이는 그대로"""
    e = rim(m); nx = np.full(len(m.v), -1); pv = nx.copy(); nx[e[:, 0]] = e[:, 1]; pv[e[:, 1]] = e[:, 0]; k = np.nonzero((nx >= 0) & (pv >= 0))[0]; d = lambda: (norm(m.v[k] - m.v[pv[k]]) * norm(m.v[nx[k]] - m.v[k])).sum(1); k = k[d() > corner]
    for _ in range(it): m.v[k] = m.v[k] * .4 + .3 * (m.v[nx[k]] + m.v[pv[k]])
    m.n = None; return m
def refine(m, k):
    """고른 면의 변을 반으로 나눈다. 이웃한 면은 가운데에서 부채꼴로 잇는다"""
    E, new, out = {}, [], []; N = len(m.v); poly = lambda r: list(r[:3]) if r[2] == r[3] else list(r); key = lambda i, j: (min(i, j), max(i, j))
    def add(ids): new.append(ids); return N + len(new) - 1
    for r in m.f[k]:
        p = poly(r)
        for i, j in zip(p, p[1:] + p[:1]):
            if key(i, j) not in E: E[key(i, j)] = add([i, j])
    for r in m.f:
        p = poly(r); n = len(p); e = [E.get(key(i, j)) for i, j in zip(p, p[1:] + p[:1])]; full = all(x is not None for x in e)
        if all(x is None for x in e): out.append(list(r)); continue
        if full and n == 3: out += [[p[0], e[0], e[2], e[2]], [e[0], p[1], e[1], e[1]], [e[2], e[1], p[2], p[2]], [e[0], e[1], e[2], e[2]]]; continue
        c = add(p)
        if full: out += [[p[j], e[j], c, e[j - 1]] for j in range(4)]; continue
        g = [x for a, b in zip(p, e) for x in (a, b) if x is not None]; out += [[a, b, c, c] for a, b in zip(g, g[1:] + g[:1])]
    f = lambda x: np.concatenate([x, np.stack([x[i].mean(0) for i in new])]); q = Mesh(f(m.v), A(out, int)); q.w = {a: f(x) for a, x in m.w.items()}; q.attr = {a: f(x) for a, x in m.attr.items()}; return q
def rings(S, pts, off, n, r):
    """축을 따라 겉옷 S를 두르는 한 겹의 고리들 (면이 바깥을 본다)"""
    P = A(pts, float); D = norm(np.gradient(P, axis=0)); R = []
    for p, t, o in zip(P, D, off): q, d = S.ring(p, t, (0, 0, 1), n, r); R.append(np.stack([ndi.gaussian_filter1d(q[:, k], 1.2, mode='wrap') for k in range(3)], 1) + d * o)
    m = grid(np.stack(R), closed_u=True); c = P.mean(0); k = ((m.v - c - ((m.v - c) @ D[0])[:, None] * D[0]) * m.normals()).sum(1).mean() < 0; m.n = None; return Mesh(m.v, m.f[:, ::-1]) if k else m
def forearm(v, sd):
    """선 자세의 아래팔: 팔꿈치 자리, 손목 쪽 방향, 길이"""
    a, c = v.P['lowerarm' + sd], v.P['hand' + sd]; L = np.linalg.norm(c - a); return a, (c - a) / L, L
def coat(v):
    T, b, sk, P = v.T, v.b, v.sk, v.b.P; xE, xS, xH = P['lowerarm_l'][0], P['upperarm_l'][0], P['hand_l'][0]
    def shape(Q, e=0.0):
        x, y, z = np.abs(Q[:, 0] - XC), Q[:, 1], Q[:, 2]; return np.minimum(np.minimum(y - lerp(YW - .001, np.interp(x, [.055, .150], [1.0335, 1.0485]), smooth(.0, .05, z)) + e, np.where(z > .0, x - edge(y) - .006 * smooth(1.205, 1.235, y) + e, 1.0)), 1.505 - y + .015 * smooth(.02, -.04, z) + e)
    def cut(m): a = arm(m); X_ = np.abs(m.v[:, 0]); return np.minimum(np.where((X_ > .165) & (a > .3), 1.0, shape(np.stack([PX(m), PY(m), PZ(m)], 1), .014)), xH - .012 - X_)
    def off(m): x, y = np.abs(m.v[:, 0]), m.v[:, 1]; return .016 + smooth(xS, xS + .07, x) * (y > 1.2) * .004
    c = wear(sk, cut, off=off, it=20); smooth_w(c, 2); epaulet(c, P, x1=.225, w=.018); q = v.pose(c); fa = np.zeros(len(q.v))
    for sd, k in (('_l', 1), ('_r', -1)): o, d, L = forearm(v, sd); g = c.v[:, 0] * k > xE; fa = np.where(g, ((q.v - o) @ d) / L, fa)
    # 겨드랑이 둘레는 입체본에서 팔과 몸이 붙어 있으므로 조금만 끌려간다
    ap = np.hypot(np.abs(q.v[:, 0] - XC) - .178, (q.v[:, 1] - 1.275) * .75); near = smooth(.045, .125, ap)
    q.attr['fa'] = fa; q.attr['bx'] = c.v[:, 0]; ok = lambda m, p, L: L['navy'] * smooth(.60, .52, m.attr['fa']); vis = 1 - hidden(q); vis = np.minimum(vis, blur_v(q, blur_v(q, vis))) * lerp(.12, 1, near); conform(q, T, ok, it=5, lam=.9, maxd=lerp(.010, .035, near), gap=.008, only=vis); q.attr['vis'] = vis; fc = q.v[q.f].mean(1); q = refine(q, (np.abs(np.abs(fc[:, 0]) - .212) < .044) & (np.abs(fc[:, 1] - 1.440) < .050) & (np.abs(fc[:, 2] + .015) < .085)); vis = q.attr['vis']; sh = np.exp(-((np.abs(q.v[:, 0] - XC) - .224) / .040) ** 2 - ((q.v[:, 1] - 1.447) / .036) ** 2); conform(q, T, ok, it=8, lam=.055, maxd=.034, gap=.003, only=clamp(sh * 1.7) * smooth(.1, .5, vis), face=.05); full = q.copy(); q = clip(q, np.where((np.abs(q.attr['bx']) > .165) & (arm(q) > .3), np.minimum((.85 - q.attr['fa']) * .27, 1.0), shape(q.v))); smooth_rim(q); q.attr.pop('ed', None); edge_dist(q); v.coat_ = q
    # 소맷부리와 셔츠 소매
    for sd, k in (('_l', 1), ('_r', -1)):
        o, d, L = forearm(v, sd); ax = lambda t: o + d * (t[:, None] * L); f = full.f; S1 = Surface(take(full, np.nonzero((full.attr['fa'][f] > .25).all(1) & ((full.attr['bx'][f] * k) > 0).all(1))[0])); t = np.array([.925, .915, .80, .66, .565, .555]); m = rings(S1, ax(t), [.011, .014, .014, .013, .012, .009], 26, .14); conform(m, T, lambda q, p, L: L['navy'], it=3, lam=1.5, maxd=.02); m = orient(shell(m.v.reshape(len(t), 26, 3), .005, closed_u=True)); m.w = {'lowerarm' + sd: np.ones(len(m.v))}; v.add('cuff' + sd, m, dict(c=NAVY, hi='#3d4a68', fn=stitch(.006), k=.09, inner='#121622'))
        S0 = Surface(take(v.skp, np.nonzero((np.abs(sk.v[sk.f][:, :, 0]) > xE).all(1) & ((sk.v[sk.f][:, :, 0] * k) > 0).all(1) & (ws(sk, 'thumb*')[sk.f].max(1) < .2))[0])); t = np.array([1.022, 1.017, .97, .92, .84]); m = orient(tube(S0, ax(t), [.0085, .0115, .0125, .0125, .011], up=(0, 0, 1), n=22, r=.10, th=.0025)); v.dress(m); v.add('shirtcuff' + sd, m, dict(c=WHITE, lo='#9f999c', k=.05))

def tails(v):
    """허리 뒤에서 갈라지는 긴 꼬리: 각과 높이의 격자로 입체본의 겉면을 읽는다. 왼쪽은 스카프 자락에 가린 곳을 오른쪽에서 가져온다"""
    T, ch, R = v.T, v.ch, v.R; nu, nv = 17, 19; u = np.linspace(0, 1, nu); t = np.linspace(0, 1, nv); D = np.radians
    yb = lambda a: np.interp(a, [90, 96, 105, 118, 135, 152, 168], [.655, .620, .578, .545, .510, .484, .468]); aT = lerp(74, 180, u); aB = lerp(90, 168.5, u ** .9); bot = yb(aB); f = t[:, None] ** (1 + 1.6 * u[None] ** 2); TH = D(aT + (aB - aT) * f); Y = YW + .008 + (bot - YW - .008) * t[:, None]; c0 = (-.004, .0); G = {}
    for s in (1, -1): q = T.around(TH * s, Y, c0, .238); L = T.label(q); n = T.grad(q); d = np.stack([np.sin(TH * s), 0 * TH, np.cos(TH * s)], -1); ok = L['navy'] * smooth(.2, .5, (n * d).sum(-1)) * T.hit; G[s] = (np.hypot(q[..., 0] - c0[0], q[..., 2] - c0[1]), ok)
    r0, k0 = G[1]; r1, k1 = G[-1]; print('  꼬리: 읽은 비율 왼 %.2f 오른 %.2f, 좌우 차이 %.1fmm' % (k0.mean(), k1.mean(), 1e3 * np.median(np.abs(r0 - r1)[(k0 > .8) & (k1 > .8)]))); bl = lambda a, z: ndi.gaussian_filter(a, z, mode='nearest')
    for s, sd in ((1, '_l'), (-1, '_r')):
        r, k = G[s]; r2, k2 = G[-s]; val = r * k + r2 * k2 * .15; w = k + k2 * .15 + 1e-6; Q, Z = np.zeros_like(r), np.zeros_like(r); m_ = 1.0
        for z in (.55, 1.2, 2.5, 5): Q += bl(val, z) * m_; Z += bl(w, z) * m_; m_ *= .04
        Rr = np.maximum(Q / Z, .09); g = np.stack([c0[0] + Rr * np.sin(TH * s), Y, c0[1] + Rr * np.cos(TH * s)], -1)
        # 허리에서는 몸판의 겉에 붙는다
        S = Surface(v.coat_); e = S.around(TH[0] * s, np.maximum(Y[0], YW + .004), c0, .212); h = S.hit; rr = np.hypot(e[:, 0] - c0[0], e[:, 2] - c0[1]); d = np.stack([np.sin(TH[0] * s), 0 * u, np.cos(TH[0] * s)], 1); g[0] = np.where(h[:, None], np.stack([c0[0] + (rr - .0045) * d[:, 0], Y[0], c0[1] + (rr - .0045) * d[:, 2]], 1), g[0]); e1 = np.where(h[:, None], np.stack([c0[0] + (rr - .0012) * d[:, 0], np.full(nu, YW - .004), c0[1] + (rr - .0012) * d[:, 2]], 1), lerp(g[0], g[1], .4)); g = np.concatenate([g[:1], e1[None], g[1:]]); m = orient(shell(g[::-1], .005) if s > 0 else shell(g[::-1, ::-1], .005)); m.n = None
        # 뼈: 옆·뒤옆·뒤에 세 마디 사슬을 하나씩 늘인다. 사슬을 실은 뼈 x_hip은 엉덩관절에서 허벅지를 옷이 밀리는 쪽으로만 따르고(springs.ts의 Lead), 뒤로 갈수록 바깥으로 덜 벌어진다. 정점은 이웃한 두 사슬이 각도로 나눠 갖는다
        y = m.v[:, 1]; an = np.degrees(np.arctan2(np.abs(m.v[:, 0] - c0[0]), m.v[:, 2])); rr = np.hypot(m.v[:, 0] - c0[0], m.v[:, 2]) * .97; HANG = (('', 108, (1.03, .84, .68, .57), 1.0), ('m', 135, (1.03, .84, .68, .50), .65), ('b', 162, (1.03, .84, .68, .48), .35)); aa = [q[1] for q in HANG]
        for i, (tag, a, ys, out) in enumerate(HANG):
            n_ = A([s * math.sin(D(a)), 0, math.cos(D(a))]); pt = A([n_ * rr[np.argmin(((an - a) * .0035) ** 2 + (y - h) ** 2)] + (c0[0], h, 0) for h in ys]); hip = v.R.add('x_hip' + tag + sd, 'pelvis', v.R.P['thigh' + sd]); v.W = v.R.world(scan_pose())
            w = by_length(ys[0] - y, ys[0] - A(ys), v.chain('x_coat' + tag, hip, pt, z=(0, 0, 1), side=sd, stiffness=.5, damping=.45, gravity=1.0, collide=[n + sd for n in ('thigh', 'calf', 'foot')], radius=.12, lead='thigh' + sd, out=out, face=[round(float(x), 3) for x in n_]), root='pelvis', blend=.55)
            if i == 0: setw(m, **w)
            else: mixw(m, w, smooth(aa[i - 1], a, an))
        mixw(m, {'thigh' + sd: 1.0}, .20 * smooth(130, 90, an) * smooth(YW - .05, YW - .22, y)); k = smooth(YW - .07, YW + .0, y); mixw(m, v.dress(Mesh(m.v, m.f)).w, k); v.add('tail' + sd, m, dict(c=NAVY, inner='#4c1e25', k=.09, fn=stitch(.0075, .0022, .34)), bdens=.45, dens=.95)
        a = np.radians(np.linspace(77.5, 112, 10)) * s; St = Surface(m); rows = [St.around(a, np.full(10, y_), c0, .212) + np.stack([np.sin(a), 0 * a, np.cos(a)], 1) * o for y_, o in ((.992, .0078), (1.018, .0078), (1.044, .0054))]; f_ = orient(shell(np.stack(rows) if s > 0 else np.stack(rows)[:, ::-1], .004)); d_, j = cKDTree(m.v).query(f_.v, k=8); g_ = 1 / np.maximum(d_, .004) ** 2; g_ /= g_.sum(1, keepdims=True); f_.w = {n: (x[j] * g_).sum(1) for n, x in m.w.items()}; v.add('flap' + sd, f_, dict(c='#222838', hi='#3c455c', lo='#0e1018', fn=stitch(.0004, .0030, .55), k=.07), cover=0)
def Mesh_w(v, w): m = Mesh(v, np.zeros((1, 4), int)); m.w = w; return m

# ───────────────────────── 장화·장갑 ─────────────────────────
YAWF = {'_l': 11.5, '_r': -19.5}     # 발끝이 벌어진 각 (도)
def boots(v):
    """발목 위는 입체본의 둘레를 읽고, 발은 영상에서 잰 옆모습(발등선·바닥선)과 너비로 고리를 부채처럼 돌려 잇는다"""
    T, skp, P = v.T, v.skp, v.P; n = 24; a = np.arange(n) * TAU / n; bl = lambda x, z: ndi.gaussian_filter(x, z, mode=('nearest', 'wrap')); LE = dict(c=BOOT, hi='#93694c', k=.10)
    TP = A([(.0525, .148), (.056, .131), (.064, .120), (.072, .110), (.080, .099), (.089, .0885), (.104, .0755), (.120, .0645), (.136, .0580), (.152, .0545), (.168, .0520), (.184, .0495), (.196, .0445), (.2035, .0365), (.2065, .0285)]); BT = A([(-.0585, .142), (-.0600, .112), (-.0620, .082), (-.0615, .053), (-.0570, .0275), (-.0200, .0195), (.0250, .0240), (.0620, .0170), (.0950, .0112), (.1250, .0100), (.1520, .0100), (.1750, .0104), (.1915, .0116), (.2015, .0140), (.2060, .0185)])
    HW = A([.0405, .0405, .0410, .0410, .0405, .0390, .0380, .0400, .0410, .0420, .0385, .0335, .0270, .0180, .0095]); CX = A([.010, .010, .010, .010, .010, .012, .014, .0155, .014, .0115, .0125, .0100, .0075, .0070, .0070])
    for s, sd in ((1, '_l'), (-1, '_r')):
        yw = math.radians(YAWF[sd]); R_ = rot('y', yw); kn, an = P['calf' + sd], P['foot' + sd]; o = an * (1, 0, 1); G = lambda q: A(q, float) @ R_.T + o; ax = lambda y: lerp(kn, an, (kn[1] - y) / (kn[1] - an[1])); sn, cs = np.sin(a + yw), np.cos(a + yw)
        def read(y, ang, r=.115): c = ax(y); q = T.around(ang, np.full(len(ang), y), (c[0], c[2]), r); return np.where(T.hit, np.hypot(q[:, 0] - c[0], q[:, 2] - c[2]), np.nan)
        ys = A([.412, .385, .358, .334, .312, .291, .271, .252, .235, .219, .204, .190, .177, .165]); r = np.stack([read(min(y, .313), a + yw) for y in ys]); r = np.where(np.isnan(r), np.nanmedian(r, 1, keepdims=True), r); r[ys > .313] *= 1 + .5 * (ys[ys > .313] - .313)[:, None]; r = bl(r, (.35, .8)); C = np.stack([ax(y) for y in ys]); U = np.stack([C[:, None, 0] + r * sn, np.broadcast_to(ys[:, None], r.shape), C[:, None, 2] + r * cs], -1)
        # 발목의 마지막 고리에 발의 고리들을 잇는다
        q = (U[-1] - o) @ R_; df = q[0, 2] - .0515, q[n // 2, 2] + .0575; w0, c0 = (q[:, 0].max() - q[:, 0].min()) / 2, (q[:, 0].max() + q[:, 0].min()) / 2; f = np.clip(1 - np.arange(len(TP)) / 5, 0, 1) ** 1.5; tp, bt = TP.copy(), BT.copy(); tp[:, 0] += df[0] * f; bt[:, 0] += df[1] * f; hw = lerp(HW, w0, f); cx = lerp(CX * s, c0, f); m = (tp + bt) / 2; h = (tp - bt) / 2; e1 = np.linspace(2.0, 2.3, len(TP)); e2 = np.interp(np.arange(len(TP)), [0, 4, 8, 14], [2.0, 2.3, 3.2, 2.4]); c, k = np.cos(a), np.sin(a); L = []
        for i in range(len(TP)): e = np.where(c > 0, e1[i], e2[i]); t = np.sign(c) * np.abs(c) ** (2 / e); L.append(np.stack([cx[i] + hw[i] * np.sign(k) * np.abs(k) ** (2 / e), m[i, 1] + h[i, 1] * t, m[i, 0] + h[i, 0] * t], 1))
        F = G(np.stack(L)); g = np.concatenate([U, F]); b = grid(g, closed_u=True); tip = fan(g[-1], G(A([cx[-1], .0250, .2078]))); b = orient(weld(join([b, tip]), 1e-6)); b.n = None; k = np.full(len(b.v), 0.0); zl = ((b.v - o) @ R_)[:, 2]; row = cKDTree(g.reshape(-1, 3)).query(b.v)[1] // n - len(U); cf = np.interp(row, [-1, 0, 1, 2, 3, 4, 5, 6], [1, .82, .64, .44, .26, .12, .04, 0]); bw = smooth(.092, .150, zl) * (1 - cf); setw(b, **{'calf' + sd: cf, 'ball' + sd: bw, 'foot' + sd: 1 - cf - bw}); edge_dist(b); v.add('boot' + sd, b, LE, dens=.95); S = Surface(b); v.add('sole' + sd, heel(sd, s, G), dict(c='#33241c', k=.08), dens=.5, lod=.6)
        # 접어 내린 목: 오른쪽은 바깥에 쐐기꼴 트임, 왼쪽은 뒤 바깥에 가는 트임
        t0, dt, hh = (math.radians(150), .075, .052) if s > 0 else (math.radians(270), .20, .056); base = np.arange(28) * TAU / 28; dd = np.abs((base - t0 + math.pi) % TAU - math.pi); B_ = np.sort(np.r_[base[dd > dt + .07], t0 - dt, t0 - dt * .5, t0, t0 + dt * .5, t0 + dt]); dd = np.abs((B_ - t0 + math.pi) % TAU - math.pi); yL = .3295 - .0085 * np.cos(B_ - yw) ** 2 + hh * clamp(1 - dd / dt); hs = A([.331, .345, .362, .380, .398, .412, .420]); ro = np.stack([read(y, B_, .13) for y in hs]); ro = np.where(np.isnan(ro), np.nanmedian(ro, 1, keepdims=True), ro); md = np.median(ro, 1, keepdims=True); ro = bl(np.clip(ro, md * .85, md * 1.16), (.8, 1.1)); rs = np.interp((B_ - yw) % TAU, np.r_[a, TAU], np.r_[r[3], r[3, 0]]); ro = np.maximum(ro, rs + .008); ro[-2:] = np.minimum(ro[-2:], ro[-3:-2] + .001)
        at = lambda y: np.stack([np.interp(y[i], hs, ro[:, i]) for i in range(len(B_))]); rows = [(np.full(len(B_), .372), rs + .001)] + [(yL + dy, at(yL + dy) - dr) for dy, dr in ((.004, .0062), (.0005, .0055), (-.0012, .003), (.0004, .0006))] + [(lerp(yL, .4235, t), at(lerp(yL, .4235, t))) for t in (.12, .32, .52, .72, .88, 1.0)] + [(np.full(len(B_), y), at(np.full(len(B_), .42)) - dr) for y, dr in ((.4262, .0025), (.4266, .0065), (.4235, .0105), (.408, .0125))]; q = []
        for y, r_ in rows: cc = np.stack([ax(z) for z in y]); q.append(np.stack([cc[:, 0] + r_ * np.sin(B_), y, cc[:, 2] + r_ * np.cos(B_)], 1))
        c = orient(weld(grid(np.stack(q), closed_u=True), 1e-6)); c.n = None; c.w = {'calf' + sd: np.ones(len(c.v))}; edge_dist(c); c.attr['ed'] = np.minimum(np.abs(c.v[:, 1] - np.interp(np.arctan2(c.v[:, 0] - ax(.37)[0], c.v[:, 2] - ax(.37)[2]) % TAU, B_, yL)), .05); v.add('bootcuff' + sd, c, dict(c=CUFFB, hi='#a97b5b', fn=stitch(.006), k=.10), dens=.9)
        # 발목을 감는 끈: 발등에서 높고 바깥쪽 버클에서 낮다
        d_ = np.degrees(a * s % TAU); y = np.interp(d_, [0, 40, 78, 130, 180, 235, 270, 320, 360], [.124, .113, .098, .104, .110, .105, .101, .113, .124]); y = ndi.gaussian_filter1d(y, .8, mode='wrap'); c = o + R_ @ A((0, 0, .014)); q_ = S.around(a + yw, y, (c[0], c[2]), .15); d = np.stack([sn, 0 * a, cs], 1); st = strap(ndi.gaussian_filter1d(q_, .7, axis=0, mode='wrap'), d, .0100, .0042, .0006, n=10, closed=True); setw(st, **{'foot' + sd: np.ones(len(st.v))}); v.add('bootstrap' + sd, orient(st), dict(c='#4c3325', hi='#8a644a'), dens=.8, lod=.4)
        j = int(np.argmin(np.abs(d_ - 75))); p, n_ = q_[j], norm(S.nrm(q_[j:j + 1], 8)[0] * (1, .5, 1)); t_ = norm(q_[(j + 1) % n] - q_[j - 1]); bk = orient(frame_loop(p + n_ * .0058, t_, np.cross(n_, t_), n_, .0125, .0128, .0022, n=16)); setw(bk, **{'foot' + sd: np.ones(len(bk.v))}); v.add('bootbuckle' + sd, bk, dict(c='#6b5130', hi='#b08d52', lo='#2e2218', top=.30, k=.14), dens=1.2, lod=.2, cover=0)
def heel(sd, s, G):
    """장화 바닥: 굽과 앞창. 발의 길이를 따라 네 모서리를 잇는다"""
    K = A([(-.0630, .012, .009, .0285, 0), (-.0600, .0205, .009, .0285, 0), (-.052, .0300, .009, .0285, 0), (-.038, .0350, .009, .0285, 0), (-.022, .0355, .010, .0285, 0), (-.004, .0350, .012, .0285, 0), (-.004, .0350, .012, .0285, .0170), (.015, .0345, .015, .0265, .0155), (.035, .0345, .0165, .0232, .0120), (.055, .0355, .0165, .0190, .0078), (.075, .0385, .0155, .0152, .0038), (.100, .0420, .0140, .0125, .0010), (.125, .0440, .0118, .0113, 0), (.150, .0408, .0125, .0113, 0), (.172, .0364, .0110, .0117, .0008), (.190, .0301, .0083, .0129, .0022), (.2015, .0216, .0072, .0146, .0038), (.2085, .0128, .0070, .0160, .0052), (.2115, .0050, .0070, .0170, .0062)]); z, hw, cx, yt, yb = K.T; cx = cx * s
    P = np.stack([np.stack([cx - hw, yt, z], 1), np.stack([cx - hw + .0012, yb, z], 1), np.stack([cx + hw - .0012, yb, z], 1), np.stack([cx + hw, yt, z], 1)], 1); m = grid(P, closed_u=True); n = len(P); f = np.array([[3, 2, 1, 0], [4 * n - 4, 4 * n - 3, 4 * n - 2, 4 * n - 1]]); m = Mesh(P.reshape(-1, 3), np.vstack([m.f, f])); m = weld(m, 1e-7); a, b, c, d = (m.v[m.f[:, i]] for i in range(4)); m = take(m, np.nonzero(np.linalg.norm(np.cross(c - a, d - b), axis=1) > 1e-10)[0]); m = sharp(orient(m), 38); zl = m.v[:, 2].copy(); m.v = G(m.v); m.n = m.n @ rot('y', math.radians(YAWF[sd])).T; k = smooth(.092, .150, zl); setw(m, **{'foot' + sd: 1 - k, 'ball' + sd: k}); return m

def fingertip(b, m):
    """손가락마다 장갑이 끝나는 마디에서 손끝 쪽으로 나간 거리 (기준 자세, m). 손바닥은 음수"""
    P = b.P; r = np.full(len(m.v), -.05); best = np.full(len(m.v), .25)
    for sd in ('_l', '_r'):
        for f in ('index', 'middle', 'ring', 'pinky', 'thumb'):
            j, e, o = ('_02', '_03', .004) if f != 'thumb' else ('_03', '_02', .004); p = P[f + j + sd]; d = norm(P[f + e + sd] - p) * (1 if f != 'thumb' else -1); w = ws(m, *[f + '_0%d' % i + sd for i in (1, 2, 3)]); t = (m.v - p) @ d - o; k = w > best; r[k] = t[k]; best[k] = w[k]
    return r
def cap(m, d=.002):
    """열린 끝을 부채꼴 면으로 막는다"""
    L = [A(q, int) for q in loops(m) if len(q) > 2]; N = len(m.v); f = lambda x: np.concatenate([x, np.stack([x[q].mean(0) for q in L])]); e = rim(m); k = {}
    for i, q in enumerate(L):
        for j in q: k[j] = N + i
    F = A([[b, a, k[a], k[a]] for a, b in e if k.get(a) == k.get(b) and a in k], int); n = Mesh(f(m.v), np.vstack([m.f, F])); n.w = {a: f(x) for a, x in m.w.items()}; n.attr = {a: f(x) for a, x in m.attr.items()}; r = rim_out(m); n.v[N:] += np.stack([norm(r[q].mean(0)) * 0 + r[q].mean(0) * d for q in L]); return n
def gloves(v):
    T, sk, b = v.T, v.sk, v.b; xH = b.P['hand_l'][0]; X = lambda m: np.abs(m.v[:, 0]); cutg = lambda m: np.minimum(X(m) - (xH - .012), -fingertip(b, m)); cutf = lambda m: np.minimum(X(m) - xH, fingertip(b, m) + .008)
    gl = wear(sk, cutg, off=.0030, it=2, dmin=.0018); gl = dress(deci(gl, 1900), sk); q = v.pose(gl); fa = np.zeros(len(q.v))
    for sd, k in (('_l', 1), ('_r', -1)): o, d, L = forearm(v, sd); g = gl.v[:, 0] * k > 0; fa = np.where(g, ((q.v - o) @ d) / L, fa)
    conform(q, T, lambda m, p, L: np.maximum(L['brown'], L['skin'] * .6), it=3, lam=4.0, maxd=.010, tie=.03, only=smooth(1.04, 1.12, fa) * smooth(.30, .04, ws(gl, 'index*', 'middle*', 'ring*', 'pinky*', 'thumb*'))); edge_dist(q); q.attr['fx'] = ws(gl, 'index*', 'middle*', 'ring*', 'pinky*', 'thumb*'); v.add('gloves', thicken(q, .002, .003), dict(c=GLOVE, hi='#8a644a', k=.10, seam=.003), dens=1.05, fix=False)
    fg = wear(sk, cutf, off=0.0, it=0); fg = dress(deci(take(fg, np.arange(len(fg.f))), 1900), sk); q = cap(v.pose(fg)); v.add('fingers', q, dict(c=SKIN, lo='#a0604a', hi='#f6d0b0', k=.04), dens=1.15, fix=False)

# ───────────────────────── 깃·단추·허리띠 ─────────────────────────
def slope(S, x, y, d=.006, back=False):
    """앞(뒤)에서 본 겉면의 기울기로 얻은 바깥 방향"""
    z = (S.back if back else S.front)(A([x, x - d, x + d, x, x]), A([y, y, y, y - d, y + d]))[:, 2]; z = np.where(np.abs(z - z[0]) < .010, z, z[0]); n = norm(A([-(z[2] - z[1]) / (2 * d), -(z[4] - z[3]) / (2 * d) * .6, 1.0])); return -n if back else n
def trims(v):
    """접은 깃, 단추, 허리띠: 선 자세의 겉에 얹는다"""
    T, ch, skp = v.T, v.ch, v.skp; SB = Surface(v.coat_)
    def ground(x, y):
        x, y = np.broadcast_arrays(A(x, float), A(y, float)); u = x - XC; xe = XC + np.sign(u) * np.maximum(np.abs(u), edge(y) + .007); q = SB.front(xe, y).copy(); q[..., 0] = x; return q
    fc = smooth_fn(ground, .008)
    for s in (1, -1):
        lp = [(.0510, 1.197), (.076, 1.243), (.120, 1.312), (.168, 1.390), (.150, 1.408), (.108, 1.412), (.0655, 1.410), (.0625, 1.35), (.0595, 1.30), (.0540, 1.25)]; m = panel(fc, outline([(XC + x * s, y) for x, y in lp], .010), th=.0045, off=.0035, h=.016); v.dress(m); v.add('lapel%+d' % s, m, dict(c='#283149', k=.09, fn=stitch(.005), hi='#46536f'), dens=1.05)
        cl = [(.076 if s < 0 else .102, 1.410), (.112, 1.415), (.160, 1.420), (.144, 1.450), (.112, 1.470), (.078 if s < 0 else .102, 1.455)]; m = panel(fc, outline([(XC + x * s, y) for x, y in cl], .010), th=.005, off=.0055, h=.016); v.dress(m); v.add('coatcollar%+d' % s, m, dict(c='#191d2b', k=.07, fn=stitch(.005), hi='#343c52'), dens=1.0)
    SA = Surface(join([Mesh(q.v, q.f) for n, q in v.sf.items() if n.startswith(('coat', 'lapel'))])); B, VB = [], []; put = lambda S, x, y, r, h, n, B=B: (lambda p: B.append(button(p + (0, 0, -.0006), slope(S, x, y), r, h, n, rim=False)))(S.front(A([x]), A([y]))[0])
    for x, y in ((.117, 1.246), (.104, 1.189), (.0985, 1.131), (.0975, 1.077)):
        for s in (1, -1): put(SA, XC + x * s, y, .0108, .0052, 14)
    for y in (1.248, 1.200, 1.150, 1.100, 1.057): put(v.SV, -.004, y, .0068, .0036, 12, VB)
    for s in (1, -1): p = v.SC.back(A([.0615 * s]), A([1.066]))[0]; n = slope(v.SC, .0615 * s, 1.066, back=True); B.append(button(p - n * .0004, n, .0108, .0052, 14, rim=False))
    for s, sd in ((1, '_l'), (-1, '_r')):
        S = Surface(v.sf['cuff' + sd]); o, d, L = forearm(v, sd)
        for t in (.70, .845): c = o + d * L * t; e = norm(A((s * .80, .05, -.62))); e = norm(e - d * (e @ d)); p = S.cast((c + e * .14)[None], -e, .14)[0]; B.append(button(p - e * .0006, e, .0088, .0045, 12, rim=False))
    m = join(B); stiff(m, skp); v.add('buttons', m, brass('#33261a', '#8a6c3b', '#d6bb80'), dens=1.7, lod=.35, cover=0); m = join(VB); stiff(m, skp); v.add('vbuttons', m, brass('#7a6440', '#b3986a', '#e2cf9f'), dens=1.7, lod=.35, cover=0)
    # 허리띠
    yB = .984; ST = Surface(v.tr); a = np.radians(np.linspace(-100, 100, 27)); q = ST.around(a, np.full(27, yB), (0, 0), .23); d = np.stack([np.sin(a), 0 * a, np.cos(a)], 1); r0, r1 = (np.hypot(z[:, 0], z[:, 2]) for z in (q, T.around(a, np.full(27, .988), (0, 0), .21))); q = q * (np.where(np.abs(np.degrees(a)) < 56, np.minimum(r0, r1 - .0065), r0) / r0)[:, None] * (1, 0, 1) + (0, yB, 0); m = strap(ndi.gaussian_filter1d(q, 1.2, axis=0, mode='nearest'), d, .0185, .005, .001, n=10); v.dress(m); v.add('belt', m, dict(c='#6b472f', hi='#9a7049', fn=stitch(.004)), dens=.9)
    p = ST.front(A([-.007]), A([yB]))[0] + (0, 0, .0085); m = join([frame_loop(p, (1, 0, 0), (0, 1, 0), (0, 0, 1), .0215, .0205, .0028, n=20), sweep(A([p + (-.020, 0, .002), p + (.005, 0, .003)]), .0019, n=6)]); stiff(m, skp); v.add('buckle', m, dict(c='#7b5d30', hi='#cfa95e', lo='#33251a', top=.30, k=.14), dens=1.3, lod=.4, cover=0)

# ───────────────────────── 스카프와 목의 흰 천 ─────────────────────────
WRAP = A([(0, 1.402, 1.480), (15, 1.402, 1.487), (30, 1.408, 1.502), (45, 1.418, 1.527), (60, 1.432, 1.545), (75, 1.455, 1.550), (90, 1.470, 1.556), (105, 1.468, 1.562), (120, 1.468, 1.566), (135, 1.474, 1.564), (150, 1.473, 1.557), (165, 1.468, 1.555), (180, 1.468, 1.548), (195, 1.468, 1.547), (210, 1.474, 1.551), (225, 1.480, 1.562), (240, 1.488, 1.562), (255, 1.484, 1.560), (270, 1.484, 1.552), (285, 1.462, 1.546), (300, 1.445, 1.527), (315, 1.427, 1.503), (330, 1.412, 1.490), (345, 1.402, 1.484), (360, 1.402, 1.480)])   # 각마다 스카프의 아래·위 높이
def fringe(e0, e1, down, n, l, w, seed=0, out=(0, 0, 1)):
    """끝단을 따라 곧게 드리운 술"""
    r = np.random.default_rng(seed); L = []; e0, e1, down, out = (A(q, float) for q in (e0, e1, down, out))
    for i in range(n):
        a = lerp(e0, e1, (i + .5) / n); d = norm(down + r.normal(0, .045, 3)); k = l * r.uniform(.84, 1.04); b = out * r.uniform(-.0035, .0035); L.append(sweep(spline(np.stack([a - d * .006, a + d * k * .5 + b, a + d * k + b * 1.6]), 4), [w * .9, w * 1.05, w, w * .62], n=4, cap=(True, True)))
    return join(L)
def scarf(v):
    T, ch, R = v.T, v.ch, v.R; sp = dict(c=CRIM, lo='#4e1420', hi='#c24a40', k=.13); n, m = 72, 12; a = np.arange(n) * 360 / n; yb, yt = (ndi.gaussian_filter1d(np.interp(a, WRAP[:, 0], WRAP[:, i]), 1.9, mode='wrap') for i in (1, 2)); t = np.linspace(0, 1, m); Y = lerp(yb, yt, t[:, None]); TH = np.radians(np.broadcast_to(a, Y.shape)); q = T.around(TH, Y, (0, 0), .42); L = T.label(q); r = np.hypot(q[..., 0], q[..., 2]); k = L['red'] + .02; bl = lambda x, z: ndi.gaussian_filter(x, z, mode=('nearest', 'wrap')); r = np.where(k > .5, r, bl(r * k, (1.5, 2)) / bl(k, (1.5, 2))); r = bl(r, (.5, .5)); f = (smooth(.30, .0, t) + smooth(.72, 1.0, t))[:, None]; r = lerp(r, bl(r, (.8, 2.6)), f); r = r + .7 * (r - bl(r, (1.6, 2.4))) * (1 - f)
    row = lambda i, dr, dy: (r[i] + dr, Y[i] + dy); rows = [row(0, -.030, .030), row(0, -.026, .010), row(0, -.014, -.002), row(0, -.004, -.0025)] + [(r[i], Y[i]) for i in range(m)] + [row(-1, -.005, .0035), row(-1, -.013, .002), row(-1, -.020, -.010), row(-1, -.022, -.034)]
    lim = lambda y_: np.stack([np.interp(y_[j], Y[:, j], r[:, j]) for j in range(n)]); rows = [(np.minimum(R_, lim(y_) - d_), y_) if d_ else (R_, y_) for (R_, y_), d_ in zip(rows, [.013, .010] + [0] * (len(rows) - 4) + [0, .009, .012])]; rows.append((np.minimum(rows[-1][0] - .004, .072), np.maximum(rows[-1][1] - .004, 1.4735 + .012 * (1 - np.cos(TH[0])) / 2))); G = np.stack([np.stack([R_ * np.sin(TH[0]), y_, R_ * np.cos(TH[0])], -1) for R_, y_ in rows]); w = orient(weld(grid(G, closed_u=True), 1e-6)); w.n = None; k = smooth(1.40, 1.50, w.v[:, 1]); setw(w, spine_03=1 - .55 * k, neck_01=.55 * k); v.add('scarfwrap', w, {**sp, 'd': (1, 0, 0)}, dens=1.15, fix=False); v.SW = Surface(w)
    # 앞자락: 왼쪽 가슴으로 늘어진다
    ys = np.linspace(1.432, 1.207, 12); xl = np.interp(ys, [1.20, 1.29, 1.38, 1.44], [.068, .062, .062, .066]); xr = np.interp(ys, [1.20, 1.29, 1.38, 1.44], [.151, .148, .143, .136]); u = np.linspace(0, 1, 11); X = xl[:, None] + (xr - xl)[:, None] * u; YY = np.broadcast_to(ys[:, None], X.shape); q = T.front(X, YY); z = q[..., 2]; k = T.label(q)['red'] + .01; bl = lambda x, s: ndi.gaussian_filter(x, s, mode='nearest'); z = np.where(k > .5, z, bl(z * k, (1.5, 1.2)) / bl(k, (1.5, 1.2))); z = bl(z, (.8, .5)); z = z + .8 * (z - bl(z, (3, 1.6))); G = np.stack([X, YY, z], -1); G[0, :, 2] -= .006; f = orient(shell(G[::-1], .005)); f.n = None
    pc = G[:, 5]; pts = [pc[0], pc[6], pc[-1]]; ns = v.chain('x_scarff', 'spine_03', pts, z=(1, 0, 0), stiffness=.5, damping=.4, gravity=1.0, collide=['spine_03', 'spine_01'], radius=.13); Lp = np.r_[0, np.cumsum(np.linalg.norm(np.diff(A(pts), axis=0), axis=1))]; v.add('scarffront', setw(f, **by_length(pts[0][1] - f.v[:, 1], Lp, ns, root='spine_03')), sp, dens=1.1)
    e = G[-1]; tt = fringe(e[0] + (.001, .006, -.0025), e[-1] + (-.001, .006, -.0025), (0.02, -1, .03), 13, .054, .0030, 1); v.add('tassel1', setw(tt, **{ns[-1]: 1}), sp, dens=.8, lod=.5)
    # 뒷자락: 감은 천의 아래 겹이 왼 어깨를 넘어 등으로 흘러내린다. 어깨 위는 각과 높이로, 등에서는 앞뒤 광선으로 입체본을 읽는다
    u = np.linspace(0, 1, 11); e0 = A([(20, 1.4135), (28, 1.4315), (38, 1.4530), (50, 1.4745), (64, 1.4930), (78, 1.5060), (92, 1.515), (106, 1.519), (119, 1.517), (130, 1.508), (137, 1.493), (140.5, 1.475), (142, 1.457)]); e1 = A([(20, 1.4060), (28.5, 1.4090), (39, 1.4140), (51, 1.4240), (65, 1.4395), (79, 1.4630), (90, 1.4735), (98, 1.4785), (105, 1.479), (110.5, 1.4755), (114, 1.4675), (116, 1.456), (117, 1.4445)]); K_ = len(e0); TH, YY = (e0[:, i:i + 1] + (e1 - e0)[:, i:i + 1] * u for i in (0, 1)); bl = lambda x, s: ndi.gaussian_filter(x, s, mode='nearest')
    q = T.around(np.radians(TH), YY, (0, 0), .42); k = T.label(q)['red'] + .02; r_ = np.hypot(q[..., 0], q[..., 2]); r_ = np.where(k > .5, r_, bl(r_ * k, (1.0, 1.2)) / bl(k, (1.0, 1.2))); r_ = bl(r_, (.7, .7)); q = np.stack([r_ * np.sin(np.radians(TH)), YY, r_ * np.cos(np.radians(TH))], -1); nv_ = T.grad(q); nv_ = norm(np.stack([bl(nv_[..., i], (1.0, 1.0)) for i in range(3)], -1)); top = q + nv_ * (A([.0008, .0015, .0022, .0028, .0030, .0030, .0030, .0030, .0030, .0035, .0035, .003, .002])[:, None] - .0045 * np.exp(-((u - .45) / .13) ** 2)[None] * A([0] * 8 + [.2, .6, 1, 1, .8])[:, None])[..., None]; g_ = v.SW.around(np.radians(TH), YY, (0, 0), .42); r_ = np.hypot(top[..., 0], top[..., 2]); dr = np.maximum(np.hypot(g_[..., 0], g_[..., 2]) + A([.0010, .0016, .0020, .0020, .0015, .001] + [0] * 7)[:, None] - r_, 0) * v.SW.hit * (np.arange(len(e0)) < 7)[:, None]; top = top * (1 + ndi.gaussian_filter(dr, (.6, .6), mode='nearest') * 1.2 / r_)[..., None] * (1, 0, 1) + top * (0, 1, 0)
    ys = np.linspace(1.428, .838, 19); xl = np.interp(ys, [.83, .90, .96, 1.02, 1.08, 1.2, 1.3, 1.4, 1.44], [.043, .047, .052, .056, .060, .062, .068, .080, .083]); xr = np.interp(ys, [.83, .90, .96, 1.02, 1.08, 1.2, 1.3, 1.4, 1.44], [.173, .172, .169, .164, .158, .153, .155, .163, .165]); X = xl[:, None] + (xr - xl)[:, None] * u; YY = np.broadcast_to(ys[:, None], X.shape).copy(); q = T.back(X, YY); z = q[..., 2]; k = T.label(q)['red'] + .01; z = np.where(k > .5, z, bl(z * k, (1.5, 1.2)) / bl(k, (1.5, 1.2))); z = bl(z, (1.0, .6)); z = z + .6 * (z - bl(z, (4, 1.6)))
    CB = Surface(v.coat_); b_ = CB.back(X, YY)[..., 2] - .0045; z = np.where(YY > 1.06, np.minimum(z, b_), z); z = z + np.interp(YY, [.82, .88, .94, 1.0, 1.06, 1.12], [.017, .014, .012, .008, .004, 0]); ph = np.radians(19) * smooth(1.30, 1.02, YY); xc = (xl + xr)[:, None] / 2; dx = X - xc; X1 = xc + dx * np.cos(ph); z = z + dx * np.sin(ph) + .0032 * np.cos(TAU * (u[None] * 2.4 + .12)) * smooth(1.42, 1.28, YY); b1 = CB.back(X1, YY)[..., 2] - .0060; b2 = Surface(join([one(v.sf['tail' + q_]) for q_ in ('_l', '_r')])); t2 = b2.back(X1, YY)[..., 2] - .009; dz = np.maximum(np.where(YY > 1.05, np.maximum(z - b1, 0), 0), np.where((YY < 1.05) & b2.hit, np.maximum(z - t2, 0), 0)).max(1); z = z - ndi.gaussian_filter1d(ndi.maximum_filter1d(dz, 3), 1.2)[:, None]
    G = np.concatenate([top, np.stack([X1, YY, z], -1)]); g_ = np.stack([ndi.gaussian_filter1d(G[..., i], 1.0, axis=0, mode='nearest') for i in range(3)], -1); j = np.arange(len(G)); G = lerp(G, g_, np.exp(-((j - K_ + .5) / 2.2) ** 2)[:, None, None]); f = orient(shell(G[::-1, ::-1], .005)); f.n = None; row = cKDTree(G.reshape(-1, 3)).query(f.v)[1] // 11
    # 자락 밑에 깔린 감은 천은 안으로
    d_, i_ = cKDTree(G.reshape(-1, 3)).query(w.v); under(w, Surface(one(f)), .0068, reach=.022, it=3, lam=.12, only=(i_ // 11 >= 1) & (d_ < .022) & (i_ % 11 > 0) & (np.hypot(w.v[:, 0], w.v[:, 2]) > .075)); v.SW = Surface(w)
    pc = G[:, 5]; J = pc[[K_ - 1, K_ + 4, K_ + 9, K_ + 14, K_ + 18]]; ns = v.chain('x_scarf', 'spine_03', J, z=(1, 0, 0), stiffness=.12, damping=.22, gravity=.55, wind=1.0, collide=['spine_03', 'spine_02', 'spine_01', 'pelvis', 'upperarm_l', 'thigh_l', 'thigh_r'], radius=.17); Lp = np.r_[0, np.cumsum(np.linalg.norm(np.diff(J, axis=0), axis=1))]; cl = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pc, axis=0), axis=1))]; sl = (cl - cl[K_ - 1])[row]; setw(f, **by_length(sl, Lp, ns, root='spine_03')); mixw(f, {'neck_01': 1.0}, .55 * smooth(1.40, 1.50, f.v[:, 1]) * smooth(K_ + 1, K_ - 3, row)); v.add('scarfback', f, sp, dens=1.05)
    e = G[-1]; dn = norm(pc[-1] - pc[-3]); tt = fringe(e[0] + (.002, 0, .0025) - dn * .006, e[-1] + (-.002, 0, .0025) - dn * .006, dn, 15, .098, .0042, 2); v.add('tassel2', setw(tt, **{ns[-1]: 1}), sp, dens=.8, lod=.5)

def vneck(y): return np.interp(y, [1.283, 1.40, 1.46], [0, .058, .074])     # 조끼 앞의 V (가운데에서의 반너비)
def neckcloth(v):
    """세운 깃, 목을 감은 흰 천, 앞가슴의 주름 장식"""
    T, skp = v.T, v.skp; wh = dict(c=WHITE, lo='#9a9396', k=.05, ao=.45); bl = lambda x, s: ndi.gaussian_filter(x, s, mode='nearest')
    # 앞가슴: 열이 조끼의 V선을 따라간다. V 안쪽은 입체본의 겉, V선부터는 조끼의 뒤
    ys = np.linspace(1.430, 1.268, 13); u = A([-1, -.9, -.8, -.64, -.48, -.32, -.16, 0, .16, .32, .48, .64, .8, .9, 1]); xv = np.maximum(vneck(ys), .0045)[:, None]; k = np.abs(u)[None]; X = XC + np.sign(u) * np.where(k <= .8, k / .8 * xv, xv + (k - .8) / .2 * .015); YY = np.broadcast_to(ys[:, None], X.shape); q = T.front(X, YY); w = T.label(q)['pale'] * (k < .7) * (YY < 1.405) + .01; z = bl(q[..., 2] * w, (1.5, 1.5)) / bl(w, (1.5, 1.5)); xi = XC + np.sign(X - XC + 1e-9) * np.maximum(np.abs(X - XC), xv + .0035); zv = v.SV.front(xi, YY)[..., 2]; zv = np.where(v.SV.hit, zv, z); inn = z - .001 + .0024 * np.cos(u * math.pi * 3.4 + .5)[None] * smooth(.75, .5, k); z = np.where(k > .79, zv - .0042 - .004 * smooth(.8, 1, k), np.minimum(lerp(zv - .0042, inn, smooth(.8, .5, k) * smooth(1.284, 1.308, YY)), np.where(YY > 1.30, inn, 9))); G = np.stack([X, YY, z], -1); m = orient(shell(G[::-1], .0025)); v.dress(m); v.add('jabot', m, wh, dens=.95)
    # 목을 감은 천: 목에 붙어 감긴다. 윗선은 앞에서 처지고 귀밑으로 올라가며, 가로 주름이 그 선을 따른다
    a = np.radians(np.arange(0, 360, 10.0)); c = A((-.003, 0, .004)); e = np.degrees(np.arccos(np.clip(np.cos(a), -1, 1))); top = np.interp(e, [0, 12, 25, 50, 70, 90, 110, 130, 180], [1.5125, 1.5140, 1.5215, 1.5440, 1.5520, 1.5535, 1.5480, 1.5400, 1.5340]); bot = np.interp(e, [0, 30, 60, 90, 180], [1.470, 1.476, 1.494, 1.502, 1.490]); base = np.interp(e, [0, 25, 50, 70, 90, 180], [.0880, .0868, .0818, .0778, .0758, .0748]); rows = []
    for k, dr in [(-.10, -.018)] + [(k, -.003 * smooth(.12, 0, k) - .0015 * smooth(.90, 1, k)) for k in np.linspace(0, 1, 15)] + [(1.02, -.0055), (.97, -.014), (.85, -.036)]: fold = .0023 * np.cos(TAU * (k * 2.7 + .16 * np.sin(a + .5) + .05 * np.sin(3 * a))) * smooth(0, .15, k) * smooth(1.04, .84, k); R_ = base - .0036 * smooth(.45, 1, k) * smooth(30, 70, e) + dr + fold; rows.append(np.stack([c[0] + R_ * np.sin(a) * .97, lerp(bot, top, k) + .002 * np.sin(a) * k, c[2] + R_ * np.cos(a)], 1))
    m = orient(weld(grid(np.stack(rows), closed_u=True), 1e-6)); m.n = None; nk = lerp(.55, 1.0, smooth(1.470, 1.545, m.v[:, 1])); setw(m, neck_01=nk, spine_03=1 - nk); v.add('cravat', m, wh, dens=.95, fix=False)
    # 세운 깃: 앞은 좁은 V로 트이고 깃 끝이 턱 아래로 선다. 옆은 턱선을 따라 귀밑까지 올라간다
    d = np.r_[10.5, 15.5, 20.5, 28, 37, 46, 56, np.arange(68, 181, 14)]; d = np.r_[d, 360 - d[::-1][1:]]; a = np.radians(d); e = np.minimum(d, 360 - d); yt = np.interp(e, [10.5, 15.5, 20.5, 28, 37, 50, 70, 90, 110, 130, 180], [1.5115, 1.5210, 1.5350, 1.5395, 1.5455, 1.5550, 1.5625, 1.5630, 1.5560, 1.5470, 1.5400]); lo_ = np.interp(e, [10, 40, 60, 180], [.0750, .0760, .0735, .0705]); hi_ = np.interp(e, [10, 20.5, 40, 60, 90, 130, 180], [.0815, .0845, .0800, .0738, .0692, .0730, .0745]); rows = [np.stack([c[0] + lerp(lo_, hi_, k) * np.sin(a) * .97, lerp(1.488, yt, k), c[2] + lerp(lo_, hi_, k) * np.cos(a)], 1) for k in (0, .35, .7, 1.0)]
    P = np.stack(rows); g = grid(P); g.n = None; g = g if (g.normals() * norm((g.v - c) * (1, 0, 1))).sum() > 0 else (g.flip() or g); under(g, Surface(one(v.sf['scarfwrap'])), .0070, reach=.03, it=3, lam=1.5, only=covered(g, Surface(one(v.sf['scarfwrap']))) & (g.v[:, 2] < .05)); m = orient(shell(g.v.reshape(P.shape), .0025)); nk = lerp(.55, 1.0, smooth(1.470, 1.545, m.v[:, 1])); setw(m, neck_01=nk, spine_03=1 - nk); v.add('collar', m, dict(c='#d6cfc1', lo='#938a87', k=.05, ao=.60), dens=.9)

# ───────────────────────── 그림 입히기 ─────────────────────────
def tone(n, c, bk):
    """조각마다 받아들일 색. 옆 조각의 색과 종이색, 먹선이 번지지 않게 거른다"""
    r, g, b = c[:, 0], c[:, 1], c[:, 2]; L = c @ A((.3, .59, .11), F4); sat = (r - b) / np.maximum(r, .02); gr = g / np.maximum(r, .02); red = smooth(.66, .54, gr) * smooth(1.05, 1.25, r / np.maximum(b, .02)) * smooth(.10, .18, r); cool = smooth(.01, .05, b - r); gold = smooth(.33, .43, sat) * smooth(.24, .32, L) * smooth(.60, .68, gr)
    if n.startswith(('scarf', 'tassel')): return smooth(1.35, 1.6, r / np.maximum(g, .02)) * smooth(.12, .19, r)
    if n.startswith('tail') and np.any(bk > .5): return np.where(bk > .5, 0, smooth(.035, .010, r - b) * smooth(.42, .34, L))
    if n.startswith(('coat', 'lapel', 'cuff', 'flap', 'tail')): return smooth(.035, .010, r - b) * smooth(.46, .38, L)
    if n == 'trousers': return (1 - red) * (1 - cool) * (1 - gold) * smooth(.46, .38, L)
    if n.startswith(('boot', 'sole')): return (1 - red) * (1 - cool) * smooth(.62, .54, L)
    if n == 'belt': return (1 - red) * (1 - cool) * (1 - smooth(.69, .74, gr) * smooth(.25, .35, L)) * smooth(.50, .42, L)
    if n == 'gloves': return smooth(.10, .22, sat) * smooth(.80, .72, L)
    if n == 'fingers': return smooth(.16, .28, sat) * smooth(.30, .42, r) * smooth(.60, .70, gr)
    if n.startswith('vest'): return (1 - red) * (1 - cool) * smooth(.15, .23, L) * (1 - smooth(.13, .10, sat) * smooth(.50, .58, L))
    if n.startswith('jabot'): return (1 - red) * smooth(.42, .54, L) * smooth(.165, .135, sat)
    if n.startswith(('cravat', 'collar', 'shirt')): return (1 - red) * (1 - cool * smooth(.45, .35, L)) * smooth(.24, .34, L) * smooth(.30, .22, sat)
    return np.ones(len(c))
# 조각이 맞닿는 화면 속 경계에서 물러나는 너비와, 그림에서 남의 색이 있는 자리에서 물러나는 너비 (화소)
GAP = {'': 3, 'vest': 4, 'coat': 4, 'trousers': 4, 'lapel': 2, 'coatcollar': 2, 'belt': 2, 'gloves': 2, 'fingers': 1, 'tassel': 0, 'bootstrap': 1, 'collar': 2, 'cravat': 2, 'shirtcuff': 2}
FEATHER = [((n,), 1) for n in ('coat', 'lapel', 'vest', 'cuff', 'tail', 'trousers', 'jabot', 'scarf', 'belt', 'boot', 'sole', 'cravat', 'collar', 'shirtcuff', 'gloves')]
# 조각마다 (안쪽의 짙은 주름선을 메우는 너비, 가장자리의 윤곽선을 피해 물러나는 너비) 화소
MARGIN = {'': (3, 3), 'scarf': (4, 6), 'vest': (4, 5), 'coat': (3, 5), 'coatcollar': (3, 3), 'lapel': (3, 3), 'cuff': (3, 4), 'tail': (3, 8), 'trousers': (4, 6), 'jabot': (4, 3), 'belt': (3, 3), 'boot': (3, 3), 'gloves': (2, 2), 'fingers': (1, 1), 'tassel': (0, 0)}
def ban(n, c, bk):
    """색으로 거른다. 그림 전체가 들어오면 받을 자리를 넓이로 정한다: 가는 주름선은 메우고, 작은 점은 버리고, 남의 옷과 맞닿은 윤곽선에서는 물러난다"""
    q = tone(n, c, bk)
    if len(c) != 2720 * 1530: return q
    cl, er = MARGIN[max((k for k in MARGIN if n.startswith(k)), key=len)]; el = lambda r: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1,) * 2); m = (np.asarray(q).reshape(1530, 2720) > .5).astype(np.uint8)
    if cl: m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, el(cl))
    k, l, st, _ = cv2.connectedComponentsWithStats(1 - m, connectivity=4); m[(st[:, 4] < 90)[l] & (l > 0)] = 1
    if er: m = cv2.erode(m, el(er))
    k, l, st, _ = cv2.connectedComponentsWithStats(m, connectivity=4); m[(st[:, 4] < 40)[l]] = 0; return m.astype(F4).ravel()
FACE_ = ('head', 'hair', 'haircap', 'eyes', 'teeth', 'tongue')
# 그림 속 단추와 버클의 자리 (화소, 반지름): 모델에는 따로 달려 있으므로 그림에서는 둘레 천으로 메운다
STUD = [(q, 13) for q in ((908, 510), (918, 555), (923, 599), (924, 642), (1082, 599), (1081, 640), (1762, 510), (1772, 555), (1778, 598), (1781, 640), (248, 598), (247, 639), (2301, 650), (2387, 651))] + [(q, 11) for q in ((372, 742), (362, 767), (1658, 742), (1668, 767))] + [(q, 17) for q in ((350, 1389), (1682, 1389), (855, 1372), (1150, 1374), (2189, 1387), (2483, 1389))] + [(q, 10) for q in ((1004, 507), (1004, 544), (1005, 582), (1006, 620), (1007, 656))]
def bare_art(art, W=None, H=None, load=CH.load_art):
    I = load(art, W, H); m = np.zeros(I.shape[:2], np.uint8)
    for c, r in STUD: cv2.circle(m, c, r, 1, -1)
    cv2.rectangle(m, (975, 686), (1023, 734), 1, -1); return cv2.inpaint((I * 255 + .5).astype(np.uint8), m, 6, cv2.INPAINT_TELEA).astype(F4) / 255
# 뒷모습 그림에서 스카프 곁에 드리운 짙은 그늘: 모델의 스카프와 조금 어긋나 줄로 남으므로 연미복은 비켜 간다
ARM_ = [(309, 588), (433, 588), (424, 641), (407, 681), (400, 734), (389, 791), (360, 809), (352, 862), (349, 897), (252, 897), (258, 822), (280, 760), (298, 699)]     # 옆모습 그림에서 소매와 손이 옷자락을 가린 자리
SHADE = [(ARM_, 5, ('tail', 'trousers')), ([(2032 - x, y) for x, y in ARM_], 5, ('tail', 'trousers')), ([(2258, 232), (2414, 232), (2414, 293), (2258, 293)], 3, ('scarfwrap',)), ([(2280, 325), (2316, 325), (2322, 660), (2286, 660)], 5, ('coat',)), ([(2285, 312), (2470, 306), (2475, 350), (2316, 366), (2285, 366)], 5, ('coat',)), ([(2190, 880), (2304, 880), (2304, 930), (2190, 930)], 6, ('tail',))]
def settle(ch, sig=1.6):
    """그림과 바탕이 만나는 가장자리를 텍셀에서 부드럽게 푼다. 장갑의 손가락에 묻은 살색은 버린다"""
    Q = ch.C / np.maximum(ch.Wt, 1e-6)[..., None]; K = smooth(0, .02, ch.Wt).astype(F4); M = np.zeros(K.shape, bool)
    for i, p in enumerate(ch.pieces):
        if p.name in FACE_: continue
        t = ch.at.sel(i); y, x = ch.at.iy[t], ch.at.ix[t]; M[y, x] = True
        if p.name == 'gloves': K[y, x] *= 1 - smooth(.10, .30, ch.at.attr(i, t, 'fx')) * smooth(.36, .46, lum(Q[y, x]))
        if p.name == 'fingers': K[y, x] *= smooth(.35, .65, tone(p.name, Q[y, x], 0 * t))
    g = lambda a: cv2.GaussianBlur(a.astype(F4), (0, 0), sig); K = np.minimum(K, smooth(.45, .95, g(K * M) / np.maximum(g(M), 1e-3))); w = .02 * (.5 - np.sin(np.arcsin(np.clip(1 - 2 * K, -1, 1)) / 3)); ch.Wt = np.where(M, w, ch.Wt).astype(F4); ch.C = Q * ch.Wt[..., None]
def match(ch, a, b, r=.07, k=1.0):
    """조각 a의 바탕색을 곁에 있는 조각 b의 겉이 띤 색에 맞춘다"""
    P = {p.name: i for i, p in enumerate(ch.pieces)}; i, j = P[a], P[b]; t, u = ch.at.sel(i), ch.at.sel(j); X, Y = ch.at.vert(t, ch.at.V), ch.at.vert(u, ch.at.V); d = cKDTree(X).query(Y, distance_upper_bound=r)[0]; q = np.isfinite(d) & (d > .012) & (ch.at.attr(j, u, 'back') < .5); m = np.median(ch.rgb[ch.at.iy[u[q]], ch.at.ix[u[q]]], 0); y, x = ch.at.iy[t], ch.at.ix[t]; c = ch.rgb[y, x]; ch.rgb[y, x] = clamp(c * (m * k / np.maximum(np.median(c, 0), .01)))
def once(fn, n):
    """n개짜리 큰 입력은 이름마다 한 번만 셈한다 (여러 갈래에서 함께 불러도)"""
    top, locks, memo = threading.Lock(), {}, {}
    def f(name, c, bk):
        if len(c) != n: return fn(name, c, bk)
        with top: l = locks.setdefault(name, threading.Lock())
        with l:
            if name not in memo: memo[name] = fn(name, c, bk)
        return memo[name]
    return f
def blend(ch, sig=3.2):
    """그림을 화면마다 따로 받아 합친다: 한 화면의 그림이 끊기는 자리에서 이웃 화면으로 몇 텍셀에 걸쳐 넘어간다"""
    put0 = type(ch)._put
    def put(V, N, views, *a, **k):
        def one(w): c = copy.copy(ch); c.C, c.Wt = np.zeros((ch.tex, ch.tex, 3), F4), np.zeros((ch.tex, ch.tex), F4); put0(c, V, N, [w], *a, **k); return c.C, c.Wt
        with ThreadPoolExecutor(4) as ex: O = list(ex.map(one, views))
        ok = ch.at.ok.astype(F4); g = lambda x: cv2.GaussianBlur(x, (0, 0), sig); n = np.maximum(g(ok), 1e-3); C = Wt = S_ = 0
        for c, w in O: s = (smooth(.45, 1.0, g((w > 1e-4).astype(F4) * ok) / n) + 1e-3).astype(F4); C = C + c * s[..., None]; S_ = S_ + w * s; Wt = Wt + w
        C = C / np.maximum(S_, 1e-12)[..., None] * Wt[..., None]
        if not hasattr(ch, 'C'): ch.C, ch.Wt = C, Wt
        else: ch.C, ch.Wt = ch.C + C, ch.Wt + Wt
    return put
# 몸의 설정화(hero_body): 그림 속 자세, 네 화면이 보는 방향과 가운데 화소, 옆모습에서 지울 곳(바람에 날린 스카프 자락)
POSE = RG.stand(63.5, fore=8, leg=1.8, curl=(24, 36, 24))
FIT = [dict(name=n, yaw=y, cx=x, k=.3 if abs(y) == 90 else 1.0) for n, y, x in (('left', 90, 330), ('front', 0, 1005), ('right', -90, 1680), ('back', 180, 2340))]
SC_SIDE = [(441, 345), (443, 480), (447, 600), (468, 730), (486, 850), (486, 912), (600, 912), (575, 760), (530, 680), (490, 560), (470, 420), (456, 345)]
ERASE = [SC_SIDE, [(2032 - x, y) for x, y in SC_SIDE]]
def texture(v):
    ch = v.ch; HD.paint(v); load, CH.load_art = CH.load_art, bare_art; ch._put = blend(ch)
    try: ch.sheet('hero_body', FIT, POSE, fixu=762, skip=['head', 'hair', 'haircap', 'eyes', 'collar'] + [n for n, _ in LINER.values()], erase=ERASE, guard=('cuff', 'gloves', 'fingers', 'shirtcuff'), ban=once(ban, 2720 * 1530), gap=GAP, feather=FEATHER, still=('tail',), soft=SHADE)
    finally: CH.load_art = load; del ch._put
    settle(ch); ch.finish()
    for sd in ('_l', '_r'): match(ch, 'flap' + sd, 'tail' + sd, k=1.12)
class stitch:
    """가장자리와 나란한 박음 선. 텍셀보다 가는 선은 점선으로 끊기므로 두어 텍셀 너비로 부드럽게 긋는다"""
    def __init__(s, at, w=.0022, k=.42): s.a = at, w, k
    def __call__(s, T, r): at, w, k = s.a; return r * (1 - np.exp(-((T.ed - at) / w) ** 2) * k * (T.bk < .5))[:, None]
class brass:
    """놋쇠 단추: 위가 밝고 아래와 테두리가 어두운 둥근 돔. 가운데에 옅은 동심원"""
    def __init__(s, lo, mid, hi): s.c = lo, mid, hi
    def __call__(s, T):
        lo, mid, hi = s.c
        m = T.ch.pieces[T.i].mesh; c = components(m); n = c.max() + 1; k = np.bincount(c, minlength=n)[:, None]; C = np.stack([np.bincount(c, m.v[:, i], n) for i in range(3)], 1) / k; nv = m.normals(); X = norm(np.stack([np.bincount(c, nv[:, i], n) for i in range(3)], 1) + 1e-9); j = cKDTree(C).query(T.P)[1]; d = T.P - C[j]; x = X[j]; q = d - x * (d * x).sum(1)[:, None]; R = np.zeros(n); np.maximum.at(R, j, np.linalg.norm(q, axis=1)); r = np.linalg.norm(q, axis=1) / R[j]
        up = np.where(np.abs(C[j][:, :1]) > .45, np.stack([-np.sign(C[j][:, 0]), 0 * r, 0 * r], 1), A((0., 1., 0.))[None]); u = (q * norm(up - x * (up * x).sum(1)[:, None])).sum(1) / R[j]; g = fbm(T.P, 260, 3, 2) - .5
        a = mixc(np.broadcast_to(hexc(lo), (len(T), 3)), hexc(mid), smooth(-.95, .05, u + g * .5)); a = mixc(a, hexc(hi), smooth(.10, .85, u + g * .6) * smooth(.98, .80, r)); a = mixc(a, hexc(lo), .45 * np.exp(-((r - .58) / .07) ** 2)); return mixc(a, hexc(lo) * .6, smooth(.86, .97, r) * .85)

if __name__ == '__main__':
    mode = (sys.argv[sys.argv.index('--') + 1:] or ['look'])[0]; reset(); v = build(); ch = v.ch
    if mode == 'export':
        # 보이지 않는 면을 걷고, 텍스처를 칠해 dist/hero.glb로 묶는다
        strip(v); flat(ch); AT.CONCAVE = True; AT.pack_bl.__defaults__ = (3,); ch.atlas(ao=True); ch.base(); texture(v); grips(ch, v.b); ch.export(tris=44000, lod=.25, height=1.78, note='지휘자 견습생 (턴테이블 영상 판)', quality=90)
    elif mode in ('shape', 'zoom', 'near'):
        # 선 자세의 모양을 본다
        for n, m in v.sf.items(): p = next(q for q in ch.pieces if q.name == n); to_obj(n, m, p.mat['c'] if isinstance(p.mat, dict) else '#a3a2a6')
        if mode == 'shape': shot(WORK + 'shots/hv_s1.png', [0, 45, 90, 180, 270], at=(0, .9, 0), size=1.95, w=560, h=860)
        elif mode == 'near': shot(WORK + 'shots/hv_n.png', [-25, 0, 25, 50], at=(0, 1.40, .1), size=.32, w=640, h=640)
        else:
            shot(WORK + 'shots/hv_z1.png', [0, 40, 180, 230], at=(0, 1.28, 0), size=.62, w=640, h=640); shot(WORK + 'shots/hv_z2.png', [0, 60, 180, 270], at=(0, .16, .03), size=.52, w=640, h=520); shot(WORK + 'shots/hv_z3.png', [0, 45, 120, 180], at=(0, .85, 0), size=.62, w=640, h=640)
