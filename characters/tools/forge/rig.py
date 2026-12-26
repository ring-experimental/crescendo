"""뼈대(규격 65개 + x_ 덧뼈), 자세 잡기, 정점 무게, 내보내기"""
import json
from kit import *
import body as BD
SK = BD.SK

class Rig:
    """names·par 차례, P 자리, R 세계 회전 (기준 자세)"""
    def __init__(s, b=None):
        s.names, s.par, s.P, s.R, s.springs, s.extras = [], {}, {}, {}, [], {}; s.own = b is None   # own: 규격 뼈대가 아닌 전용 뼈대
        if b is not None:
            for n, p in zip(SK.names, SK.par): s.add(n, p, b.P[n], b.R[n])
    def add(s, name, parent, pos, R=None):
        assert name not in s.P, name; assert parent is None or parent in s.P, parent
        s.names.append(name); s.par[name] = parent; s.P[name] = A(pos, float); s.R[name] = np.eye(3) if R is None else A(R, float); return name
    def aim(s, name, parent, pos, y, z=(0, 0, 1)):
        """+Y가 y를, +Z가 되도록 z를 보는 뼈"""
        return s.add(name, parent, pos, aim(y, z))
    def chain(s, prefix, parent, pts, z=(0, 0, 1), side='', first=1, **phys):
        """pts: 마디 자리들과 끝점. 뼈마다 +Y가 다음 마디를 본다. phys: 흔들림 권장값 (장면 extras.springs로 나간다)"""
        P = A(pts, float); ns = []
        for i in range(len(P) - 1):
            zz = z[i] if np.ndim(z) == 2 else z
            ns.append(s.aim('%s%s_%02d' % (prefix, side, i + first), parent if i == 0 else ns[-1], P[i], P[i + 1] - P[i], zz)); s.extras[ns[-1]] = dict(len=round(float(np.linalg.norm(P[i + 1] - P[i])), 4))
        s.springs.append(dict(nodes=ns, tip=round(float(np.linalg.norm(P[-1] - P[-2])), 4), **phys)); return ns
    # ── 자세 ──
    def world(s, rot=None, move=None):
        """rot: 뼈 이름 → 세계 축 기준의 회전(3×3, 기준 자세에서 돌린 만큼). 결과: 이름 → (회전 변화 D, 자리)"""
        D, Q = {}, {}
        for n in s.names:
            p = s.par[n]; d = np.eye(3) if p is None else D[p]; Q[n] = s.P[n].copy() if p is None else Q[p] + D[p] @ (s.P[n] - s.P[p])
            if move and n in move: Q[n] = Q[n] + d @ A(move[n], float)
            D[n] = d @ rot[n] if rot and n in rot else d
        return {n: (D[n], Q[n]) for n in s.names}
    def lbs(s, m, W, v=None, normals=None):
        """메시 정점을 자세 W로 옮긴다. normals를 주면 (자리, 법선)"""
        v = m.v if v is None else v; O = np.zeros_like(v); N = np.zeros_like(v); tot = np.zeros(len(v))
        for n, w in m.w.items():
            k = np.nonzero(w > 1e-5)[0]
            if not len(k): continue
            D, q = W[n]; O[k] += w[k][:, None] * ((v[k] - s.P[n]) @ D.T + q); tot[k] += w[k]
            if normals is not None: N[k] += w[k][:, None] * (normals[k] @ D.T)
        z = tot < 1e-5; O[z] = v[z]; tot[z] = 1; O /= tot[:, None]
        return O if normals is None else (O, norm(np.where(z[:, None], normals, N)))
def aim(y, z=(0, 0, 1)):
    y = norm(A(y, float)); z = A(z, float); z = z - y * (z @ y)
    if np.linalg.norm(z) < 1e-4: z = np.cross((1.0, 0, 0), y)
    z = norm(z); return np.stack([np.cross(y, z), y, z], 1)
def apose(deg=48, clav=6):
    """팔을 내린 자세 (그림을 받을 때)"""
    r = {}
    for sd, k in (('_l', -1), ('_r', 1)): r['clavicle' + sd] = rot('z', math.radians(clav) * k); r['upperarm' + sd] = rot('z', math.radians(deg - clav) * k); r['lowerarm' + sd] = rot('z', math.radians(4) * k)
    return r

def stand(arm=62, clav=6, fore=4, curl=(16, 26, 18), leg=2.2, toe=18, thumb=8):
    """설정화의 서 있는 자세: 팔을 내리고, 손가락은 살짝 굽히고, 다리는 조금 벌려 발끝을 연다"""
    r = apose(arm, clav); R_ = lambda a, d: rot(a, math.radians(d))
    for sd, k in (('_l', -1), ('_r', 1)):
        r['lowerarm' + sd] = R_('z', fore * k); r['thigh' + sd] = R_('z', -leg * k); r['foot' + sd] = R_('z', leg * k) @ R_('y', -toe * k); r['thumb_01' + sd] = R_('z', thumb * k)
        for f in ('index', 'middle', 'ring', 'pinky'):
            for i, a in enumerate(curl): r['%s_%02d%s' % (f, i + 1, sd)] = R_('z', a * k)
    return r

_PO = None
def clip_pose(name, rig=None):
    """tools/poses.json의 한 순간을 (회전, 옮김)으로"""
    global _PO
    if _PO is None: _PO = json.load(open(BD.HERE + '/../poses.json', encoding='utf8'))
    p = _PO[name]; R, M = {}, {}; k = rig.P['pelvis'][1] / SK.P['pelvis'][1] if rig else 1.0
    for n, q in p['r'].items():
        if n in SK.idx: a = SK.par[SK.idx[n]]; Rp = np.eye(3) if a is None else SK.R[a]; R[n] = Rp @ BD.quat(q) @ BD.quat(SK.q[n]).T @ Rp.T
    for n, t in p['t'].items(): a = SK.par[SK.idx[n]]; Rp = np.eye(3) if a is None else SK.R[a]; M[n] = Rp @ (A(t, float) - SK.t[n]) * k
    return R, M

# ───────────────────────── 무게 ─────────────────────────
def setw(m, **w): m.w = {k: np.broadcast_to(A(x, float), len(m.v)).copy() for k, x in w.items()}; return m
def along_chain(v, P, names, root=None, blend=0.5):
    """꺾은선 P의 마디를 따라 무게를 나눈다. root가 있으면 첫 마디 위쪽을 거기에 묶는다"""
    P = A(P, float); L = np.linalg.norm(np.diff(P, axis=0), axis=1); S = np.r_[0, np.cumsum(L)]; best = np.full(len(v), 1e9); s = np.zeros(len(v))
    for i in range(len(L)):
        ab = P[i + 1] - P[i]; t = (v - P[i]) @ ab / (ab @ ab); tc = np.where(i == 0, np.minimum(t, 1), np.where(i == len(L) - 1, np.maximum(t, 0), clamp(t)))
        d = np.linalg.norm(v - P[i] - tc[:, None] * ab, axis=1); k = d < best - 1e-9; best[k] = d[k]; s[k] = S[i] + tc[k] * L[i]
    return by_length(s, S, names, root, blend)
def by_length(s, S, names, root=None, blend=.5):
    """길이 s가 마디 자리 S 어디쯤인지로 무게를 나눈다"""
    S = A(S, float); L = np.diff(S); w = {}; acc = np.ones(len(s))
    for i in range(len(names)):
        b = min(L[max(i - 1, 0)], L[min(i, len(L) - 1)]) * blend; up = smooth(S[i] - b, S[i] + b, s) if (i or root) else np.ones(len(s))
        if i == 0:
            if root: w[root] = 1 - up
            acc = up; w[names[0]] = acc.copy()
        else: w[names[i]] = up * acc; w[names[i - 1]] = w[names[i - 1]] - w[names[i]]; acc = acc * up
    return w
def mixw(m, other, k):
    """무게를 other(이름→배열)와 k만큼 섞는다"""
    k = np.broadcast_to(A(k, float), len(m.v)); w = {n: x * (1 - k) for n, x in m.w.items()}
    for n, x in other.items(): w[n] = w.get(n, 0) + np.broadcast_to(x, len(m.v)) * k
    m.w = w; return m

# ───────────────────────── 내보내기 ─────────────────────────
def merge(parts, rig, size):
    """조각들을 재질마다 한 덩어리의 정점 배열로. 결과: 재질 이름 → 배열들"""
    out = {}; B = {n: i for i, n in enumerate(rig.names)} if rig else {}
    for p in parts:
        q, u = p.mesh, p.uvp; o = out.setdefault((p.group, p.glb), dict(pos=[], nrm=[], uv=[], j=[], w=[], idx=[], lod=[])); base = sum(len(x) for x in o['pos'])
        f = q.f; tri3 = f[:, 2] == f[:, 3]; N = q.n if q.n is not None else q.normals()
        c = np.concatenate([f.reshape(-1, 1), np.round(u.reshape(-1, 2) * 64).astype(np.int64)], 1); _, first, inv = np.unique(c, axis=0, return_index=True, return_inverse=True); inv = inv.ravel().reshape(-1, 4)
        vi = f.reshape(-1)[first]; uv = u.reshape(-1, 2)[first] / size; t = np.vstack([inv[:, [0, 1, 2]], inv[~tri3][:, [0, 2, 3]]])
        o['pos'].append(q.v[vi]); o['nrm'].append(N[vi]); o['uv'].append(np.c_[uv[:, 0], 1 - uv[:, 1]]); o['idx'].append(t + base); o['lod'].append(np.full(len(vi), p.lod))
        for k in q.morph: o.setdefault('m_' + k, {})[base] = (q.morph[k] - q.v)[vi]
        if not rig: continue
        ks = [k for k in q.w if q.w[k].max() > 1e-4]; assert ks, '무게가 없습니다: ' + p.name; W = np.maximum(np.stack([q.w[k] for k in ks], 1), 0); W /= np.maximum(W.sum(1, keepdims=True), 1e-9); assert W.sum(1).min() > .5, '무게가 빈 정점: ' + p.name
        J = A([B[k] for k in ks]); top = np.argsort(-W, 1)[:, :4]; pad = 4 - top.shape[1]; ww = np.take_along_axis(W, top, 1); jj = J[top]
        if pad > 0: ww = np.pad(ww, ((0, 0), (0, pad))); jj = np.pad(jj, ((0, 0), (0, pad)))
        ww /= np.maximum(ww.sum(1, keepdims=True), 1e-9); jj = np.where(ww > 1e-3, jj, 0); o['j'].append(jj[vi]); o['w'].append(ww[vi])
    for o in out.values():
        n = sum(len(x) for x in o['pos'])
        for k in list(o):
            if k.startswith('m_'):
                a = np.zeros((n, 3))
                for b, d in o[k].items(): a[b:b + len(d)] = d
                o[k] = a
            elif len(o[k]): o[k] = np.concatenate(o[k])
            else: del o[k]
    return out
def write(path, meshes, rig, info, mats):
    """tools/pack.mjs가 읽는 중간 파일: path.json(설명)과 path.bin(배열)"""
    H = dict(meshes=[], bones=[], springs=rig.springs if rig else [], info=info, mats=mats)
    if rig:
        for n in rig.names:
            p = rig.par[n]; L = np.eye(4)
            if n in SK.idx and not rig.own: q = [float(x) for x in SK.q[n]]
            else: q = [float(x) for x in BD.mat2quat(rig.R[n] if p is None else rig.R[p].T @ rig.R[n])]
            t = rig.P[n] if p is None else rig.R[p].T @ (rig.P[n] - rig.P[p]); H['bones'].append(dict(name=n, parent=p, t=[round(float(x), 6) for x in t], q=q, extras=rig.extras.get(n)))
    T = dict(j='u2', idx='u4'); off = 0
    with open(path + '.bin', 'wb') as f:
        for (name, mat), m in meshes.items():
            e = dict(name=name, mat=mat, at={})
            for k, a in m.items(): t = T.get(k, 'f4'); b = np.ascontiguousarray(a, '<' + t).tobytes(); f.write(b); e['at'][k] = [off, int(np.prod(a.shape)), a.shape[1] if a.ndim > 1 else 1, t]; off += len(b)
            H['meshes'].append(e)
    json.dump(H, open(path + '.json', 'w'))
    print('쓰기', path, {'%s/%s' % n: (len(m['pos']), len(m['idx'])) for n, m in meshes.items()}, '%.1fMB' % (off / 1e6))
