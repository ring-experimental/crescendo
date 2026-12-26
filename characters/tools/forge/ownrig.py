"""전용 뼈대를 쓰는 것들(메트로놈, 까마귀)의 동작을 굽는다. 결과 work/out/<id>_anim.json·.bin을 tools/pack.mjs가 GLB에 함께 넣는다.
동작은 fn(t) → (회전, 옮김) 또는 열쇠 [(시각, 자세 dict[, 'flat'])]와 pose(자세 dict) → (회전, 옮김). 회전은 세계 축 기준 3×3을 어미의 틀 안에서 얹는다(Rig.world와 같다)."""
import json
from clipkit import pchip, limb, q_of, E, FPS
from kit import *
import body as BD
rad = math.radians
def fr(f, up):
    f = norm(A(f, float)); up = A(up, float); up = norm(up - f * (up @ f)); return np.stack([f, up, np.cross(f, up)], 1)
class Leg:
    """두 마디 다리: 기준 자세에서 무릎이 나온 쪽을 기억해 두고, 발끝 자리로 두 뼈의 회전을 푼다"""
    def __init__(s, rig, a, b, tip, base):
        s.a, s.b, s.base, s.rig = a, b, base, rig; s.H, s.K, s.T = rig.P[a].copy(), rig.P[b].copy(), A(tip, float); s.l1, s.l2 = np.linalg.norm(s.K - s.H), np.linalg.norm(s.T - s.K); d = norm(s.T - s.H); p = s.K - s.H; s.p0 = norm(p - d * (p @ d)); s.u0, s.v0 = norm(s.K - s.H), norm(s.T - s.K); s.x0 = np.cross(s.p0, d)
    def solve(s, D, Q, tip, pole=None):
        """D, Q: 어미(몸)의 회전 변화와 자리. 결과: {뼈: 회전}"""
        H = Q + D @ (s.H - s.rig.P[s.base]); u, l, x = limb(H, A(tip, float), s.p0 if pole is None else pole, s.l1, s.l2); Da = fr(u, x) @ fr(s.u0, s.x0).T; Db = fr(l, x) @ fr(s.v0, s.x0).T; return {s.a: D.T @ Da, s.b: Da.T @ Db}
def run_keys(keys, dur, loop, ts, lag=None):
    """열쇠 자세를 이어 시각마다의 자세 dict로"""
    lag = lag or {}; base = {}; ks = []
    for k in keys: base = {**base, **k[1]}; ks.append((k[0], dict(base), len(k) > 2))
    names = sorted({c for k in ks for c in k[1]}); first = {c: next(k[1][c] for k in ks if c in k[1]) for c in names}
    if loop: ks = [k for k in ks if k[0] < dur - 1e-6]; ks = [(t + j * dur, p, f) for j in (-1, 0, 1, 2) for t, p, f in ks]
    T = A([k[0] for k in ks]); out = {}
    for c in names: V = np.stack([np.ravel(A(k[1].get(c, first[c]), float)) for k in ks]); t = ts - lag.get(c, 0); out[c] = pchip(T, V, t if loop else np.clip(t, T[0], T[-1]), [k[2] for k in ks])
    return [{c: (out[c][i] if out[c].shape[1] > 1 else float(out[c][i, 0])) for c in names} for i in range(len(ts))]
def bake(rig, name, dur, pose=None, keys=None, fn=None, loop=False, lag=None, add=None, marks=None, note=''):
    n = int(round(dur * FPS)) + 1; ts = np.linspace(0, dur, n); K = run_keys(keys, dur, loop, ts, lag) if keys else [None] * n; R, T = {}, {}
    for i, t in enumerate(ts):
        if fn: rot_, mv = fn(t % dur if loop else t)
        else:
            p = K[i]
            if add: p = {**p, **{c: p[c] + A(v, float) if np.ndim(p[c]) else p[c] + float(v) for c, v in add(t).items()}}
            rot_, mv = pose(p)
        for b in rig.names:
            a = rig.par[b]; Rp = np.eye(3) if a is None else rig.R[a]; R.setdefault(b, np.zeros((n, 4)))[i] = q_of(Rp.T @ rot_.get(b, np.eye(3)) @ rig.R[b])
            if b in mv: T.setdefault(b, np.tile(Rp.T @ (rig.P[b] - (0 if a is None else rig.P[a])), (n, 1)))[i] = Rp.T @ (rig.P[b] - (0 if a is None else rig.P[a]) + A(mv[b], float))
    j = 0; w = ''
    for b in R:
        for i in range(1, n):
            if R[b][i] @ R[b][i - 1] < 0: R[b][i] *= -1
        d = np.degrees(2 * np.arccos(np.clip(np.abs((R[b][1:] * R[b][:-1]).sum(1)), 0, 1))); k = int(d.argmax())
        if d[k] > j: j, w = float(d[k]), '%s @%.2f' % (b, ts[k])
    print('%-10s %.2f초 %d장 | 한 장 사이 가장 큰 회전 %.1f° %s' % (name, dur, n, j, w)); return dict(name=name, dur=dur, n=n, loop=loop, marks=marks or {}, note=note, R=R, T=T)
def write(id, clips):
    H = []; off = 0; p = BD.HERE + '/../../work/out/%s_anim' % id
    with open(p + '.bin', 'wb') as f:
        for c in clips:
            tr = []
            for k, D in (('rotation', c['R']), ('translation', c['T'])):
                for b, v in D.items(): x = v.astype('<f4').tobytes(); f.write(x); tr.append([b, k, off, v.shape[1]]); off += len(x)
            H.append({**{k: c[k] for k in ('name', 'dur', 'n', 'loop', 'marks', 'note')}, 'tracks': tr})
    json.dump(H, open(p + '.json', 'w', encoding='utf8'), ensure_ascii=False)
