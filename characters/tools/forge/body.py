"""MakeHuman(MPFB)의 기본 몸(CC0)에 체형 값을 주고, 규격 뼈대(UAL2)의 T자 기준 자세로 옮긴다.

좌표는 게임과 같다: m, +Y 위, +Z 정면, +X 인물의 왼쪽.
  h = Human(gender=1, age=.5, muscle=.6, weight=.45, targets={'nose/nose-hump-incr': .3})
  b = h.pose(height=1.78, scale={'upperarm': (1.1, 1.0)})   # 뼈마다 (길이, 굵기) 배율
결과 b: V 정점, F 면(사각형), UV, W (정점, 뼈) 무게, P 뼈의 자리, R 뼈의 세계 회전
"""
import gzip, json, math, os
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(HERE + '/../..').replace('\\', '/')
DATA = ROOT + '/work/src/mpfb/x/data/'
A = np.asarray
def unit(v): v = A(v, float); return v / max(np.linalg.norm(v), 1e-12)
def quat(q):
    x, y, z, w = q; n = math.sqrt(x*x + y*y + z*z + w*w); x, y, z, w = x/n, y/n, z/n, w/n
    return A([[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)], [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)], [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]])
def mat2quat(m):
    t = np.trace(m)
    if t > 0: s = math.sqrt(t + 1) * 2; q = [(m[2,1]-m[1,2])/s, (m[0,2]-m[2,0])/s, (m[1,0]-m[0,1])/s, s/4]
    else:
        i = int(np.argmax(np.diag(m))); j, k = (i + 1) % 3, (i + 2) % 3; s = math.sqrt(max(1 + m[i,i] - m[j,j] - m[k,k], 1e-12)) * 2; q = [0, 0, 0, 0]; q[i] = s/4; q[j] = (m[j,i]+m[i,j])/s; q[k] = (m[k,i]+m[i,k])/s; q[3] = (m[k,j]-m[j,k])/s
    return A(q) / np.linalg.norm(q)
def between(a, b):
    """a를 b로 보내는 가장 작은 회전"""
    a, b = unit(a), unit(b); v = np.cross(a, b); c = a @ b
    if c < -0.9999: return -np.eye(3)
    K = A([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / (1 + c)
def about(axis, a):
    k = unit(axis); K = A([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]]); return np.eye(3) + math.sin(a) * K + (1 - math.cos(a)) * K @ K

# ───────────────────────── 규격 뼈대 ─────────────────────────
class Skeleton:
    """UAL2의 뼈 65개. R: 기준 자세의 세계 회전 (바꾸지 않는다)"""
    def __init__(s):
        d = json.load(open(HERE + '/../ual2.json', encoding='utf8'))['bones']
        s.names = [b['name'] for b in d]; s.idx = {n: i for i, n in enumerate(s.names)}; s.par = [None if b['parent'] is None else b['parent'] for b in d]
        s.t = {b['name']: A(b['t'], float) for b in d}; s.q = {b['name']: A(b['r'], float) for b in d}
        s.R, s.P = {}, {}
        for n, p in zip(s.names, s.par):
            r = quat(s.q[n]); s.R[n] = r if p is None else s.R[p] @ r; s.P[n] = s.t[n] if p is None else s.P[p] + s.R[p] @ s.t[n]
SK = Skeleton()

# ───────────────────────── 원본 ─────────────────────────
_base = None
def base():
    """기본 메시: 정점(dm), 묶음마다의 면, uv"""
    global _base
    if _base: return _base
    V, T, G, g = [], [], {}, None
    for l in open(DATA + '3dobjs/base.obj'):
        if l.startswith('v '): V.append([float(x) for x in l.split()[1:4]])
        elif l.startswith('vt '): T.append([float(x) for x in l.split()[1:3]])
        elif l.startswith('g '): g = l.split()[1]; G.setdefault(g, [])
        elif l.startswith('f '): G[g].append([[int(k) - 1 for k in x.split('/')[:2]] for x in l.split()[1:]])
    V, T = A(V), A(T); F = {}
    for k, fs in G.items():
        if not fs: continue
        v = A([[p[0] for p in (f if len(f) == 4 else f + [f[2]])] for f in fs]); t = A([[p[1] if len(p) > 1 else 0 for p in (f if len(f) == 4 else f + [f[2]])] for f in fs]); F[k] = (v, T[t] if len(T) else None)
    _base = (V, F); return _base
_tg = {}
def target(name):
    if name not in _tg:
        p = DATA + 'targets/' + name + '.target.gz'
        if not os.path.exists(p): _tg[name] = None
        else:
            r = [l.split() for l in gzip.open(p, 'rt') if l.strip() and l[0] not in '#"']; r = [x for x in r if len(x) == 4]
            _tg[name] = (A([int(x[0]) for x in r], int), A([[float(k) for k in x[1:]] for x in r], float).reshape(-1, 3))
    return _tg[name]
_M = None
def axis(kind, v):
    global _M
    if _M is None: _M = json.load(open(DATA + 'targets/macrodetails/macro.json'))['macrotargets']
    for p in _M[kind]['parts']:
        if p['lowest'] <= v <= p['highest']: k = min(max((v - p['lowest']) / (p['highest'] - p['lowest']), 0), 1); return [(p['low'], 1 - k), (p['high'], k)]
    return [('', 1.0)]

RIG = json.load(open(DATA + 'rigs/standard/rig.game_engine.json')) if os.path.exists(DATA) else {}
FING = dict(thumb=1, index=2, middle=3, ring=4, pinky=5)

class Human:
    def __init__(s, gender=1.0, age=0.5, muscle=0.5, weight=0.5, height=0.5, proportions=0.6, race='caucasian', cup=0.4, firm=0.6, targets=None):
        V, s.F = base(); V = V.copy(); s.macro = {}
        def add(name, k):
            if abs(k) < 1e-4: return
            t = target(name)
            if t is None: return False
            V[t[0]] += t[1] * k; return True
        races = {race: 1.0} if isinstance(race, str) else race
        ax = {k: axis(k, v) for k, v in dict(gender=gender, age=age, muscle=muscle, weight=weight, height=height, proportions=proportions, cupsize=cup, firmness=firm).items()}
        for g, a in ax['gender']:
            for ag, b in ax['age']:
                for r, c in races.items(): add('macrodetails/%s-%s-%s' % (r, g, ag), a * b * c)
                for m, c in ax['muscle']:
                    for w, d in ax['weight']:
                        k = a * b * c * d; n = '%s-%s-%s-%s' % (g, ag, m, w); add('macrodetails/universal-' + n, k)
                        for p, e in ax['proportions']:
                            if p: add('macrodetails/proportions/%s-%s' % (n, p), k * e)
                        for p, e in ax['height']:
                            if p: add('macrodetails/height/%s-%s' % (n, p), k * e)
                        if g == 'female':
                            for p, e in ax['cupsize']:
                                for q, f in ax['firmness']: add('breast/%s-%s-%s' % (n, p, q), k * e * f)
        for n, k in (targets or {}).items(): s._detail(V, n, k)
        s.V = V * 0.1
    def _detail(s, V, n, k):
        """좌우가 나뉜 것은 이름에 l-/r- 없이 적으면 둘 다 넣는다"""
        d, f = n.rsplit('/', 1); hit = False
        for x in ('%s/%s' % (d, f), '%s/l-%s' % (d, f), '%s/r-%s' % (d, f)):
            t = target(x)
            if t is not None: V[t[0]] += t[1] * k; hit = True
        if not hit: raise ValueError('그런 변형이 없습니다: ' + n)
    def cube(s, name): f = s.F['joint-' + name][0]; return s.V[np.unique(f)].mean(0)
    def joints(s):
        J = {'root': A([0, 0, 0.0])}
        for n, c in dict(pelvis='pelvis', spine_01='spine-4', spine_02='spine-3', spine_03='spine-2', neck_01='neck', Head='head', headtop='head-2').items(): J[n] = s.cube(c)
        for sd, q in (('_l', 'l-'), ('_r', 'r-')):
            for n, c in dict(clavicle='clavicle', upperarm='shoulder', lowerarm='elbow', hand='hand', thigh='upper-leg', calf='knee', foot='ankle', ball='foot-1', ball_leaf='toe-2-4').items(): J[n + sd] = s.cube(q + c)
            for f, i in FING.items():
                for k in (1, 2, 3): J['%s_%02d%s' % (f, k, sd)] = s.cube('%sfinger-%d-%d' % (q, i, k))
                J['%s_04_leaf%s' % (f, sd)] = s.cube('%sfinger-%d-4' % (q, i))
        return J
    def weights(s):
        w = json.load(open(DATA + 'rigs/standard/weights.game_engine.json'))['weights']; W = np.zeros((len(s.V), len(SK.names)), np.float32)
        for b, r in w.items():
            j = SK.idx['root' if b == 'Root' else 'Head' if b == 'head' else b]; r = A(r, float).reshape(-1, 2); W[r[:, 0].astype(int), j] += r[:, 1]
        n = W.sum(1); W[n > 0] /= n[n > 0][:, None]; return W
    def pose(s, height=1.78, scale=None, morphs=None, sole=0.0, spread=0.0, shift=None):
        """scale: 뼈 이름(좌우 표시 없이) → (길이, 굵기) 배율. 굵기는 뼈의 축에 직각인 방향. morphs: 이름 → {변형: 세기}. shift: 뼈 → 어미에서 더 옮길 거리 (왼쪽 기준, 자식도 따라간다)"""
        J = s.joints(); W = s.weights(); top = s.V[np.unique(s.F['body'][0])][:, 1].max(); bot = s.V[np.unique(s.F['body'][0])][:, 1].min(); k0 = height / (top - bot); sc = scale or {}
        get3 = lambda n: (lambda q: q if len(q) == 3 else A([q[0], q[1], q[1]]))(A(sc.get(n, sc.get(n.replace('_l', '').replace('_r', ''), (1.0, 1.0))), float)); get = lambda n: get3(n)[:2]   # (길이, 너비[, 앞뒤 두께])
        J = {n: p * k0 for n, p in J.items()}; V = s.V * k0
        R = {n: np.eye(3) for n in SK.names}; P = {}; S = {n: np.ones(3) for n in SK.names}; twist = {}
        sf = lambda n: A((shift or {}).get(n.replace('_l', '').replace('_r', ''), (0, 0, 0)), float) * A((-1 if n.endswith('_r') else 1, 1, 1))
        # 몸통: 원래 자세 그대로. 마디 사이의 길이만 배율을 받는다
        P['root'] = A([0.0, 0, 0])
        def torso(n, p):
            l, w, d = get3(p); P[n] = P[p] + (J[n] - J[p]) * A([w, l, d]) + sf(n) if p != 'root' else J[n].copy()
        for n, p in (('pelvis', 'root'), ('spine_01', 'pelvis'), ('spine_02', 'spine_01'), ('spine_03', 'spine_02'), ('neck_01', 'spine_03'), ('Head', 'neck_01')): torso(n, p)
        for n in ('pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head'): l, w, d = get3(n); S[n] = A([w, l, d])
        for sd in ('_l', '_r'):
            c, u, f, h = 'clavicle' + sd, 'upperarm' + sd, 'lowerarm' + sd, 'hand' + sd
            torso(c, 'spine_03'); l, w, d = get3('clavicle'); P[u] = P[c] + (J[u] - J[c]) * l + sf(u); S[c] = A([l, l if w == d else w, d])
            # 팔: 팔꿈치가 굽는 면을 규격의 X축(굽는 축)에 맞춘다
            du, df = unit(J[f] - J[u]), unit(J[h] - J[f]); x = unit(np.cross(du, df)); fr = lambda y: np.stack([x, y, np.cross(x, y)], 1)
            R[u] = SK.R[u] @ fr(du).T; R[f] = SK.R[f] @ fr(df).T
            mid, ix, pk = J['middle_01' + sd], J['index_01' + sd], J['pinky_01' + sd]; hy = unit(mid - J[h]); hz = unit((ix - pk) - hy * ((ix - pk) @ hy)); Fs = np.stack([np.cross(hy, hz), hy, hz], 1)
            q = lambda n: SK.P[n + sd]; ty = unit(q('middle_01') - q('hand')); tz = q('index_01') - q('pinky_01'); tz = unit(tz - ty * (tz @ ty)); Ft = np.stack([np.cross(ty, tz), ty, tz], 1); R[h] = Ft @ Fs.T
            # 손과 아래팔이 서로 비틀린 각을 아래팔을 따라 나눈다
            rel = R[h] @ R[f].T; ax = SK.R[f][:, 1]; d = rel - between(ax, rel @ ax) + np.eye(3); v = np.cross(ax, (1.0, .3, .2)); v = unit(v); z = between(rel @ ax, ax) @ rel @ v; twist[f] = math.atan2(np.cross(v, z) @ ax, v @ z)
            lu, wu = get('upperarm'); lf, wf = get('lowerarm'); lh, wh = get('hand')
            P[f] = P[u] + SK.R[u][:, 1] * np.linalg.norm(J[f] - J[u]) * lu; P[h] = P[f] + SK.R[f][:, 1] * np.linalg.norm(J[h] - J[f]) * lf
            S[u], S[f], S[h] = (A([wu, lu, wu]), A([wf, lf, wf]), A([wh, lh, wh]))
            for fg in FING:
                a = '%s_01%s' % (fg, sd); P[a] = P[h] + R[h] @ (J[a] - J[h]) * lh; pr = h; lg, wg = get('fingers')
                for k in (1, 2, 3):
                    n, m = '%s_%02d%s' % (fg, k, sd), ('%s_%02d%s' % (fg, k + 1, sd) if k < 3 else '%s_04_leaf%s' % (fg, sd)); dsrc = R[pr] @ unit(J[m] - J[n]); R[n] = between(dsrc, SK.R[n][:, 1]) @ R[pr]
                    P[m] = P[n] + SK.R[n][:, 1] * np.linalg.norm(J[m] - J[n]) * lh * lg; S[n] = A([wh * wg, lh * lg, wh * wg]); pr = n
                R['%s_04_leaf%s' % (fg, sd)] = R[pr]; S['%s_04_leaf%s' % (fg, sd)] = S[pr]
            t, c2, ft, bl, lf_ = 'thigh' + sd, 'calf' + sd, 'foot' + sd, 'ball' + sd, 'ball_leaf' + sd
            l, w, d = get3('pelvis'); P[t] = P['pelvis'] + (J[t] - J['pelvis']) * A([w, l, d]) + sf(t)
            R[t] = between(J[c2] - J[t], SK.R[t][:, 1]); R[c2] = between(R[t] @ (J[ft] - J[c2]), SK.R[c2][:, 1]) @ R[t]
            lt, wt = get('thigh'); lc, wc = get('calf'); P[c2] = P[t] + SK.R[t][:, 1] * np.linalg.norm(J[c2] - J[t]) * lt; P[ft] = P[c2] + SK.R[c2][:, 1] * np.linalg.norm(J[ft] - J[c2]) * lc; S[t], S[c2] = A([wt, lt, wt]), A([wc, lc, wc])
            # 발: 바닥이 기울지 않게 수평 방향만 맞춘다
            hd = lambda v: math.atan2(v[0], v[2]); a = hd(SK.R[ft][:, 1]) - hd(J[bl] - J[ft]); R[ft] = about((0, 1, 0), a); lo, wo = get('foot'); S[ft] = A([wo, lo, wo])
            P[bl] = P[ft] + R[ft] @ ((J[bl] - J[ft]) * lo); R[bl] = R[ft]; S[bl] = S[ft]; P[lf_] = P[bl] + R[ft] @ ((J[lf_] - J[bl]) * lo); R[lf_] = R[ft]; S[lf_] = S[ft]
        # 스키닝으로 자세를 옮긴다
        def skin(V, delta=False):
            O = np.zeros_like(V)
            for i, n in enumerate(SK.names):
                w = W[:, i]; k = np.nonzero(w > 1e-5)[0]
                if not len(k): continue
                d = V[k] - (0 if delta else J.get(n, np.zeros(3))); base_ = n[:-2] if n[-2:] in ('_l', '_r') else n
                if base_ in ('upperarm', 'lowerarm', 'hand', 'thigh', 'calf') or base_[:-3] in FING or base_.endswith('leaf') and not base_.startswith('ball'):
                    q = d @ R[n].T; Rb = SK.R[n]; q = ((q @ Rb) * S[n]) @ Rb.T        # 뼈의 축으로 늘이고 굵게
                    if base_ == 'lowerarm':
                        ax = Rb[:, 1]; L = np.linalg.norm(P['hand' + n[-2:]] - P[n]); t = np.clip(((V[k] - J[n]) @ (J['hand' + n[-2:]] - J[n])) / np.linalg.norm(J['hand' + n[-2:]] - J[n]) ** 2, 0, 1); t = t * t * (3 - 2 * t); a = twist[n] * t; par = np.outer(q @ ax, ax); pe = q - par; q = par + pe * np.cos(a)[:, None] + np.cross(ax, pe) * np.sin(a)[:, None]
                elif base_ in ('foot', 'ball', 'ball_leaf'): q = (d * S[n][[0, 0, 0]]) @ R[n].T
                else: q = d * S[n]
                O[k] += w[k][:, None] * (q + (0 if delta else P.get(n, np.zeros(3))))
            z = W.sum(1) < 1e-5; O[z] = V[z]; return O
        # 뼈에 묶이지 않은 도우미 정점(눈알·이·혀)은 머리를 따른다
        loose = W.sum(1) < 1e-5; W[loose, SK.idx['Head']] = 1
        O = skin(V); s.k0 = k0; b = Body(); y0 = O[np.unique(s.F['body'][0])][:, 1].min() - sole; sh = A([0, y0, 0])
        b.V = O - sh; b.P = {n: (p - sh if n != 'root' else p) for n, p in P.items()}; b.R = {n: SK.R[n] for n in SK.names}; b.W = W; b.F = s.F; b.height = b.V[np.unique(s.F['body'][0])][:, 1].max(); b.morph = {}
        for name, d in (morphs or {}).items():
            D = np.zeros_like(s.V); 
            for n, k in d.items(): s._detail(D, n, k)
            b.morph[name] = skin(D * 0.1 * k0, True)
        for n in SK.names: b.P.setdefault(n, SK.P[n])
        return b

class Body:
    def marks(b):
        """몸의 치수: 정수리, 눈, 턱, 코, 뒤통수, 목, 어깨, 팔꿈치, 손목, 손끝, 가랑이, 무릎, 발"""
        v = b.V[np.unique(b.F['body'][0])]; e = b.V[np.unique(b.F['helper-l-eye'][0])]; ye = e[:, 1].mean(); c = np.abs(v[:, 0]) < .012; f = v[c & (v[:, 2] > b.P['Head'][2] - .01) & (v[:, 1] > b.P['neck_01'][1])]; hd = v[(v[:, 1] > ye - .03) & (np.abs(v[:, 0]) < .12)]; nose = f[np.argmax(f[:, 2])]; lo = f[(f[:, 2] > nose[2] - .045)]; r = lambda *x: tuple(round(float(q), 3) for q in x)
        return dict(top=r(v[:, 1].max()), eye=r(ye, e[:, 2].max()), chin=r(lo[:, 1].min()), nose=r(*nose[1:]), back=r(hd[:, 2].min()), headw=r(np.abs(hd[:, 0]).max()), neck=r(*b.P['neck_01'][1:]), Head=r(*b.P['Head'][1:]), shoulder=r(*b.P['upperarm_l']), elbow=r(*b.P['lowerarm_l']), wrist=r(*b.P['hand_l']), tip=r(v[:, 0].max()), pelvis=r(*b.P['pelvis'][1:]), thigh=r(*b.P['thigh_l']), knee=r(*b.P['calf_l']), ankle=r(*b.P['foot_l']), foot=r(v[v[:, 1] < .08][:, 2].min(), v[v[:, 1] < .08][:, 2].max()))
    def local(b, n):
        """어미 뼈에서 본 자리"""
        p = SK.par[SK.idx[n]]; return b.P[n] if p is None else b.R[p].T @ (b.P[n] - b.P[p])
