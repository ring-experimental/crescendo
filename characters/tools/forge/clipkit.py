"""덧동작을 짓는 도구. 열쇠 자세(골반, 등, 머리, 손발이 닿을 자리와 방향)를 시간에 따라 잇고, 팔다리를 풀어 규격 뼈대의 뼈 회전으로 굽는다.
좌표: m, +Y 위, +Z 앞, +X 인물의 왼쪽. 규격 뼈대(키 1.83)의 기준 자세가 바탕이다. 각도는 도.
자세의 칸 (없으면 REST):
  pel  골반을 옮긴 만큼(x,y,z)          pelr 골반 회전(숙임, 왼쪽으로 돌기, 기울임: +면 왼쪽이 올라간다)
  sp   등 세 마디에 나눠 주는 회전       hd   머리의 회전 (세계 기준. 동작에 head='rel'이면 가슴 기준)
  cl cr 빗장뼈(올림, 앞으로)를 더하는 값   hl hr 손목 자리   el er 팔꿈치가 향할 쪽   ol or 손의 방향(3×3)
  fl fr 발목 자리   kl kr 무릎이 향할 쪽   tl tr 발의 회전(+숙임이면 발끝이 내려간다)   bl br 발가락 꺾기(+면 들린다)
  gl gr 손가락 (-1 활짝, 0 느슨, 1 주먹)   all 골반을 축으로 온몸을 돌린다
팔은 동작의 arm='c'면 가슴에 붙은 좌표로 잇고(휘두르기), 'w'면 세계 좌표로 잇는다(짚고 매달리기). 적을 때는 늘 세계 좌표다 (C()로 감싸면 가슴 좌표).
"""
import json, sys
from kit import *
import body as BD
import rig as RG
SK = BD.SK; FPS = 30; rad = math.radians; EYE = np.eye(3)
P0 = SK.P; Rr = {n: SK.R[n] for n in SK.names}
def E(p, y=None, r=None):
    if y is None: p, y, r = p
    return rot('y', rad(y)) @ rot('x', rad(p)) @ rot('z', rad(r))
def q_of(m): return BD.mat2quat(m)
def m_of(q): return BD.quat(q)
def nlerp(a, b, t):
    a, b = A(a, float), A(b, float); b = -b if a @ b < 0 else b; q = a + (b - a) * t; return q / np.linalg.norm(q)
def basis(f, up):
    f = norm(A(f, float)); up = A(up, float); up = up - f * (up @ f); up = norm(up); return np.stack([f, up, np.cross(f, up)], 1)
# 손의 방향: 기준 자세에서 왼손은 손끝 +X, 오른손은 -X, 손바닥은 아래(-Y), 엄지는 앞(+Z)
def hand(side, f, palm): f0 = (1, 0, 0) if side == 'l' else (-1, 0, 0); return basis(f, palm) @ basis(f0, (0, -1, 0)).T
def grip(side, b, f):
    """무기의 날이 b로, 손가락 마디가 f로 향하게"""
    b = norm(A(b, float)); f = A(f, float); f = norm(f - b * (f @ b)); f0 = (1, 0, 0) if side == 'l' else (-1, 0, 0); return basis(b, f) @ basis((0, 0, 1), f0).T
def HL(f, p): return hand('l', f, p)
def HR(f, p): return hand('r', f, p)
def GL(b, f): return grip('l', b, f)
def GR(b, f): return grip('r', b, f)
PALM = .095, .030                      # 손목에서 손아귀까지 (손끝 쪽, 손바닥 쪽)
def hold(side, D): return D @ A(((1 if side == 'l' else -1) * PALM[0], -PALM[1], 0))
def two(hr, Or, fl, gap=.12):
    """오른손이 쥔 자루를 왼손으로 함께 쥔다. gap: 자루를 따라 아래로 떨어진 거리"""
    b = Or @ A((0, 0, 1.0)); Ol = GL(b, fl); c = A(hr, float) + hold('r', Or) - b * gap; return dict(hl=c - hold('l', Ol), ol=Ol)
class C:
    """가슴 좌표(기준 자세의 가슴에 붙은 세계 축)로 적은 자리나 방향"""
    def __init__(s, *v): s.v = A(v[0] if len(v) == 1 else v, float)

REST = dict(pel=(0, 0, 0), pelr=(0, 0, 0), sp=(0, 0, 0), hd=(0, 0, 0), cl=(0, 0), cr=(0, 0), hl=(.27, .915, .03), hr=(-.27, .915, .03), el=(.35, 0, -1), er=(-.35, 0, -1),
            ol=HL((.05, -1, .12), (-1, 0, -.15)), fl=tuple(P0['foot_l']), fr=tuple(P0['foot_r']), kl=(.12, 0, 1), kr=(-.12, 0, 1), tl=(0, 8, 0), tr=(0, -8, 0), bl=(0,), br=(0,), gl=(0,), gr=(0,), all=(0, 0, 0))
REST['or'] = HR((-.05, -1, .12), (1, 0, -.15))
ORI = ('ol', 'or'); ARM = ('hl', 'hr', 'el', 'er', 'ol', 'or')
def K(base=None, **kw):
    p = dict(base or REST); p.update({k.rstrip('_'): v for k, v in kw.items()}); return p
M3 = np.diag([-1.0, 1, 1])
def mirror(p):
    """왼쪽과 오른쪽을 바꾼 자세"""
    o = {}
    fl = lambda v: A((-v[0], v[1], v[2]), float) if not isinstance(v, C) else C(-v.v[0], v.v[1], v.v[2])
    for k, v in p.items():
        j = k[:-1] + {'l': 'r', 'r': 'l'}[k[-1]] if k in ('cl', 'cr', 'hl', 'hr', 'el', 'er', 'ol', 'or', 'fl', 'fr', 'kl', 'kr', 'tl', 'tr', 'bl', 'br', 'gl', 'gr') else k
        if k in ('pelr', 'sp', 'hd', 'tl', 'tr', 'all'): v = (v[0], -v[1], -v[2])
        elif k in ORI: v = C(M3 @ v.v @ M3) if isinstance(v, C) else M3 @ v @ M3
        elif k in ('pel', 'hl', 'hr', 'el', 'er', 'fl', 'fr', 'kl', 'kr'): v = fl(v)
        o[j] = v
    return o

# ── 몸통 ──
CH = {n: [m for m, p in zip(SK.names, SK.par) if p == n] for n in SK.names}
def torso(p):
    """골반·등·가슴의 (회전 변화, 자리). all은 나중에 얹는다"""
    D, Q = {}, {}; D['root'] = EYE; Q['root'] = P0['root']; D['pelvis'] = E(p['pelr']); Q['pelvis'] = P0['pelvis'] + A(p['pel'], float); s = A(p['sp'], float)
    for n, a, k in (('spine_01', 'pelvis', .30), ('spine_02', 'spine_01', .35), ('spine_03', 'spine_02', .35)): D[n] = D[a] @ E(s * k); Q[n] = Q[a] + D[a] @ (P0[n] - P0[a])
    return D, Q
def to_world(p):
    """C()로 적은 칸을 세계 좌표로"""
    if not any(isinstance(p[k], C) for k in ARM): return p
    D, Q = torso(p); d, q = D['spine_03'], Q['spine_03']; p = dict(p)
    for k in ARM:
        if isinstance(p[k], C): p[k] = d @ p[k].v if k[0] in 'eo' else q + d @ (p[k].v - P0['spine_03'])
    return p
def flatten(p, arm):
    """이을 수 있게 숫자 줄로. 팔은 arm 좌표로"""
    p = to_world(p); o = {}
    if arm == 'c':
        D, Q = torso(p); d, q = D['spine_03'], Q['spine_03']
        for k in ARM: v = A(p[k], float); o[k] = q_of(d.T @ v) if k in ORI else d.T @ v if k[0] == 'e' else d.T @ (v - q) + P0['spine_03']
    else:
        for k in ARM: v = A(p[k], float); o[k] = q_of(v) if k in ORI else v
    for k in p:
        if k not in ARM: o[k] = A(p[k], float).ravel()
    return o
def pchip(T, V, t, flat):
    """멈춘 곳에서는 멈추고 지나치지 않는 매끈한 이음. flat: 그 열쇠에서 속도를 0으로"""
    h = np.diff(T); d = np.diff(V, axis=0) / h[:, None]; m = np.zeros_like(V)
    for i in range(1, len(T) - 1):
        w1, w2 = 2 * h[i] + h[i - 1], h[i] + 2 * h[i - 1]; a, b = d[i - 1], d[i]; ok = a * b > 0
        with np.errstate(divide='ignore', invalid='ignore'): m[i] = np.where(ok, (w1 + w2) / (w1 / np.where(ok, a, 1) + w2 / np.where(ok, b, 1)), 0)
        if flat[i]: m[i] = 0
    i = np.clip(np.searchsorted(T, t, 'right') - 1, 0, len(T) - 2); x = ((t - T[i]) / h[i])[:, None]; H = h[i][:, None]
    return V[i] * (1 + 2 * x) * (1 - x) ** 2 + m[i] * H * x * (1 - x) ** 2 + V[i + 1] * x * x * (3 - 2 * x) + m[i + 1] * H * x * x * (x - 1)

# ── 손가락: 라이브러리 동작의 쥔 손과 느슨한 손 ──
FING = [n for n in SK.names if n[:-2].rstrip('0123456789_').split('_')[0] in ('index', 'middle', 'ring', 'pinky', 'thumb') and 'leaf' not in n]
def _fingers():
    fist, _ = RG.clip_pose('swordidle'); idle, _ = RG.clip_pose('idle'); o = {}
    for n in FING:
        r = n[:-1] + 'r'; f = fist.get(r, EYE); i = idle.get(r, EYE)
        if n.endswith('_l'): f, i = M3 @ f @ M3, M3 @ i @ M3
        o[n] = (q_of(EYE), q_of(i), q_of(f))
    return o
FG = _fingers()

L_ = lambda a, b: float(np.linalg.norm(P0[b] - P0[a]))
def limb(S, T, pole, l1, l2, warn=None):
    """두 마디를 푼다: 윗마디·아랫마디의 방향과 접히는 축"""
    d = T - S; L = np.linalg.norm(d); d = d / max(L, 1e-9); mx = (l1 + l2) * .9985
    if L > mx and warn is not None: warn.append((L - mx, L))
    L = min(max(L, abs(l1 - l2) + .02), mx); c = (l1 * l1 + L * L - l2 * l2) / (2 * l1 * L); s = math.sqrt(max(0, 1 - c * c)); p = A(pole, float); p = p - d * (p @ d); p = norm(p); return d * c + p * s, norm(d * L - (d * c + p * s) * l1), np.cross(p, d)
def twist_of(R, ax):
    """R에서 축 ax를 도는 몫(라디안)"""
    q = q_of(R); return 2 * math.atan2(q[:3] @ ax, q[3])
SIDE = {}
for sd, k in (('l', 1), ('r', -1)):
    a = '_' + sd; SIDE[sd] = dict(k=k, u0=norm(P0['lowerarm' + a] - P0['upperarm' + a]), l0=norm(P0['hand' + a] - P0['lowerarm' + a]), a0=(0, -k, 0), la=(L_('upperarm' + a, 'lowerarm' + a), L_('lowerarm' + a, 'hand' + a)),
        t0=norm(P0['calf' + a] - P0['thigh' + a]), s0=norm(P0['foot' + a] - P0['calf' + a]), ll=(L_('thigh' + a, 'calf' + a), L_('calf' + a, 'foot' + a)))

def solve(p, head='abs', warn=None, legs='w'):
    """한 순간의 자세를 뼈마다의 회전 변화 D(세계)와 골반 자리로. p: 숫자 줄(팔은 세계 좌표)"""
    D, Q = torso(p); d3, q3 = D['spine_03'], Q['spine_03']; H = E(p['hd']); H = d3 @ H if head == 'rel' else H; D['Head'] = H; D['neck_01'] = m_of(nlerp(q_of(d3), q_of(H), .45)); tw = {}
    for sd, g in SIDE.items():
        a, k = '_' + sd, g['k']; cl = p['c' + sd]; T = A(p['h' + sd], float); S0 = q3 + d3 @ (P0['upperarm' + a] - P0['spine_03']); v = d3.T @ (T - S0); v = v / (sum(g['la'])); hz = math.hypot(v[0], v[2]); el = math.degrees(math.atan2(v[1], max(hz, 1e-3))); n = min(1, np.linalg.norm(v))
        up = cl[0] + 30 * smooth(5, 88, el) * n - 3 * smooth(-20, -80, el); fw = cl[1] + 20 * max(0, v[2] - .55 * max(0, k * v[0])) * n - 10 * max(0, -v[2]) * n + 10 * max(0, -k * v[0]) * n
        D['clavicle' + a] = d3 @ rot('y', rad(-fw * k)) @ rot('z', rad(up * k)); Qc = q3 + d3 @ (P0['clavicle' + a] - P0['spine_03']); S = Qc + D['clavicle' + a] @ (P0['upperarm' + a] - P0['clavicle' + a])
        u, l, ax = limb(S, T, p['e' + sd], *g['la'], warn); D['upperarm' + a] = basis(u, ax) @ basis(g['u0'], g['a0']).T; Dl = basis(l, ax) @ basis(g['l0'], g['a0']).T; Dh = m_of(p['o' + sd]) if np.ndim(p['o' + sd]) == 1 else p['o' + sd]
        D['lowerarm' + a] = Dl; D['hand' + a] = Dh; tw[sd] = twist_of(Dl.T @ Dh, g['l0'])
        c = float(np.ravel(p['g' + sd])[0])
        for n in FING:
            if n.endswith(a):
                o, i, f = FG[n]; q = nlerp(i, f, min(c, 1.12)) if c >= 0 else nlerp(i, o, -c); D[n] = D[SK.par[SK.idx[n]]] @ m_of(q)
        Hp = Q['pelvis'] + D['pelvis'] @ (P0['thigh' + a] - P0['pelvis']); u, l, ax = limb(Hp, A(p['f' + sd], float), p['k' + sd], *g['ll'], warn); D['thigh' + a] = basis(u, ax) @ basis(g['t0'], (1, 0, 0)).T; D['calf' + a] = basis(l, ax) @ basis(g['s0'], (1, 0, 0)).T
        D['foot' + a] = E(p['t' + sd]); D['ball' + a] = D['foot' + a] @ rot('x', rad(-float(np.ravel(p['b' + sd])[0])))
    G = E(p['all'])
    if abs(G - EYE).max() > 1e-9:
        for n in D:
            if n != 'root': D[n] = G @ D[n]
    return D, Q['pelvis'], tw
def local(D):
    o = np.zeros((len(SK.names), 4))
    for i, (n, a) in enumerate(zip(SK.names, SK.par)):
        if n not in D: D[n] = D[a]
        o[i] = q_of(D[n] @ Rr[n]) if a is None else q_of((D[a] @ Rr[a]).T @ D[n] @ Rr[n])
    return o
IX = {n: i for i, n in enumerate(SK.names)}
class Clip:
    """keys: [(시각, 자세[, 'flat'])] 또는 fn(시각)→자세. ends: (앞, 뒤) = (라이브러리 자세 이름, 섞는 시간)"""
    def __init__(s, name, dur, keys=None, fn=None, arm='c', head='abs', lag=None, add=None, ends=(None, None), marks=None, note='', fore=.55):
        s.name, s.dur, s.keys, s.fn, s.arm, s.head, s.lag, s.add, s.ends, s.marks, s.note, s.fore = name, dur, keys, fn, arm, head, lag or {}, add, ends, marks or {}, note, fore; s.loop = name.endswith('_Loop')
    def bake(s):
        n = int(round(s.dur * FPS)) + 1; ts = np.linspace(0, s.dur, n)
        if s.fn: fr = [flatten(s.fn(t % s.dur if s.loop else t), s.arm) for t in ts]
        else:
            ks = [(k[0], flatten(k[1], s.arm), len(k) > 2 and k[2] == 'flat') for k in s.keys]
            if s.loop: ks = [k for k in ks if k[0] < s.dur - 1e-6]; ks = [(t + j * s.dur, p, f) for j in (-1, 0, 1, 2) for t, p, f in ks]
            T = A([k[0] for k in ks]); fl = [k[2] for k in ks]; O = {}
            for c in ks[0][1]:
                V = np.stack([k[1][c] for k in ks])
                if c in ORI:
                    for i in range(1, len(V)):
                        if V[i] @ V[i - 1] < 0: V[i] = -V[i]
                t = ts - s.lag.get(c, 0); t = t if s.loop else np.clip(t, T[0], T[-1]); v = pchip(T, V, t, fl); O[c] = v / np.linalg.norm(v, axis=1, keepdims=True) if c in ORI else v
            fr = [{c: O[c][i] for c in O} for i in range(n)]
        q = np.zeros((n, len(SK.names), 4)); pos = np.zeros((n, 3)); warn = []; W = []; tws = []
        for i, p in enumerate(fr):
            if s.add:
                for c, v in s.add(ts[i]).items(): p[c] = p[c] + A(v, float)
            if s.arm == 'c':
                D, Q = torso(p); d, c0 = D['spine_03'], Q['spine_03']
                for sd in 'lr': p['h' + sd] = c0 + d @ (p['h' + sd] - P0['spine_03']); p['e' + sd] = d @ p['e' + sd]; p['o' + sd] = q_of(d @ m_of(p['o' + sd]))
            w = []; D, pos[i], tw = solve(p, s.head, w); W.append(D); tws.append((tw['l'], tw['r'])); warn += [(round(a, 3), round(float(ts[i]), 2)) for a, _ in w]
        tws = np.unwrap(A(tws), axis=0); tws -= TAU * np.round(np.median(tws, 0) / TAU)
        for i, D in enumerate(W):
            for j, sd in enumerate('lr'): D['lowerarm_' + sd] = D['lowerarm_' + sd] @ rot(SIDE[sd]['l0'], tws[i, j] * s.fore)
            q[i] = local(D)
        # 라이브러리 자세로 이어지는 앞뒤
        for e, at in zip(s.ends, (0, 1)):
            if not e: continue
            R, M = RG.clip_pose(e[0]); lq = np.stack([q_of(m_of(SK.q[n]) if n not in R else Rr[a].T @ R[n] @ Rr[n] if (a := SK.par[SK.idx[n]]) else R[n] @ Rr[n]) for n in SK.names]); lp = P0['pelvis'] + (M.get('pelvis', np.zeros(3)))
            for i in range(n):
                k = float(1 - smooth(0, e[1], ts[i] if at == 0 else s.dur - ts[i]))
                if k > 0: q[i] = np.stack([nlerp(a, b, k) for a, b in zip(q[i], lq)]); pos[i] = lerp(pos[i], lp, k)
        for i in range(1, n): f = (q[i] * q[i - 1]).sum(1) < 0; q[i][f] *= -1
        s.over = max(warn)[0:2] if warn else None; s.nover = len(warn); s.tw = np.degrees(np.abs(tws).max(0)); s.q, s.pos = q, pos
        jump = np.degrees(2 * np.arccos(np.clip(np.abs((q[1:] * q[:-1]).sum(2)), 0, 1))); k = np.unravel_index(jump.argmax(), jump.shape); s.jump = (round(float(jump.max()), 1), SK.names[k[1]], round(float(ts[k[0]]), 2)); seam = float(np.degrees(2 * np.arccos(np.clip(np.abs((q[0] * q[-1]).sum(1)), 0, 1))).max()) if s.loop else 0
        print('%-20s %.2f초 %3d장 | 한 장 사이 가장 큰 회전 %s° %s @%s | 손목 비틀림 %s | 닿지 않음 %s | 이음매 %.1f°' % (s.name, s.dur, n, *s.jump, np.round(s.tw), (s.nover, s.over) if warn else '-', seam)); return s
def write(clips, path):
    """work/out/anims_extra.json·.bin (tools/pack-anims.mjs가 GLB로 묶는다)"""
    H = []; off = 0; Rt = Rr['root']
    with open(path + '.bin', 'wb') as f:
        for c in clips:
            t = (c.pos - P0['root']) @ Rt; b = c.q.astype('<f4').tobytes() + t.astype('<f4').tobytes(); f.write(b); H.append(dict(name=c.name, dur=c.dur, n=len(c.q), off=off, loop=c.loop, marks=c.marks, note=c.note)); off += len(b)
    json.dump(dict(bones=SK.names, clips=H), open(path + '.json', 'w', encoding='utf8'), ensure_ascii=False)
