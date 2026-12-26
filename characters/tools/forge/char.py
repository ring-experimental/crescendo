"""인물 한 사람을 짓는 흐름: 조각 → 한 장의 그림(아틀라스) → 그늘 굽기 → 바탕 칠 → 안내 그림 → (Gemini) → 옮겨 칠하기 → 내보내기

  ch = Char('hero', rig, tex=2048)
  ch.add('coat', mesh, dict(c='#26324f', inner='#7d1f2a'), group='body', glb='main')
  ch.atlas(); ch.base(); ch.guide('hero_guide', VIEWS, 2720, 1530)
  ch.project('hero_paint', 'hero_guide'); ch.finish(); ch.export()
색은 모두 sRGB 0..1로 다룬다.
"""
import json, os, sys, time, subprocess
import body as BD
sys.path.append(BD.ROOT + '/work/pylib')
import cv2
from kit import *
from scene import save, load, to_obj, shot, reset
import scene as SC
import atlas as AT
from atlas import Part, raster, sample, curvature, bake_ao, bleed, tris
from paint import hexc, mixc, lum, hsv, n3, fbm, n2, line, F4
import rig as RG
import garment as GM
import neck as NK
from rig import apose
from scipy import ndimage as ndi
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
ART, WORK, DIST = BD.ROOT + '/art-src/', BD.ROOT + '/work/', BD.ROOT + '/dist/'
os.makedirs(WORK + 'out', exist_ok=True); os.makedirs(WORK + 'guide', exist_ok=True); os.makedirs(WORK + 'shots', exist_ok=True)

class Piece(Part):
    """paint: 칠 (dict 또는 함수), dens: 해상도 배율, group: GLB 메시 이름, glb: 재질 이름, lod: 멀리서 남길 중요도, fix: 안팎 바로잡기, cover: 옮겨 칠하기를 받는 정도 (0 안 받음, .4면 그림의 평균색에 바탕의 결이 6할)"""
    def __init__(s, name, mesh, paint, dens=1.0, group='body', glb='main', lod=1.0, bdens=.35, fix=True, cover=1.0, tag=None, views=None):
        s.name, s.mesh, s.mat, s.dens, s.mirror, s.lw, s.group, s.bdens, s.face = name, orient(mesh) if fix else mesh, paint, dens, False, 1.0, group, bdens, False
        s.glb, s.lod, s.cover, s.tag, s.views = glb, lod, cover, tag or name, views

class Texels:
    """조각 하나의 텍셀 묶음"""
    def __init__(s, ch, i):
        at = ch.at; s.ch, s.i, s.p = ch, i, at.parts[i]; s.t = t = at.sel(i); s.P = at.vert(t, at.V).astype(F4); s.N = norm(at.vert(t, at.N)).astype(F4)
        ao = ch.ao2 if s.p.name in ch.stand else ch.ao; s.AO = sample(ao, (at.ix[t] + .5) * ao.shape[1] / at.size, (at.iy[t] + .5) * ao.shape[0] / at.size).astype(F4)
        if s.p.name.startswith(ch.lifted): s.AO = .5 + .5 * s.AO   # 접었다 펴는 조각은 접힌 자세의 그늘을 반만 먹인다
        if 'cv' not in s.p.mesh.attr: s.p.mesh.attr['cv'] = curvature(s.p.mesh)
        s.cv, s.bk = s.a('cv'), s.a('back'); s.ed = s.a('ed', 1.0)
    def a(s, k, d=0.0): return s.ch.at.attr(s.i, s.t, k, d)
    def __len__(s): return len(s.t)

def strokes(P, N, d=(0, -1.0, 0), f=1.0, seed=0, long=7.0, w=90.0):
    """붓자국: 겉면을 따라 d 방향으로 길쭉한 얼룩 -1..1"""
    d = A(d, F4); d = np.broadcast_to(d, P.shape) if d.ndim == 1 else d; t = d - N * (d * N).sum(1, keepdims=True); t = norm(t + 1e-4); b = np.cross(N, t)
    # 결이 자리마다 조금씩 흔들리게
    a = (fbm(P, 7 * f, seed + 5, 2) - .5) * 1.6; c, s = np.cos(a)[:, None], np.sin(a)[:, None]; u = t * c + b * s; v = b * c - t * s
    x = (P * u).sum(1) * w * f / long; y = (P * v).sum(1) * w * f; q = n3(np.stack([x, y, (P * N).sum(1) * w * f * .4], 1), 1.0, seed); r = n3(np.stack([x * 2.1, y * 2.4, (P * N).sum(1) * w * f * .6 + 9], 1), 1.0, seed + 1); return ((q * .65 + r * .35) - .5) * 2

class Char:
    def __init__(s, id, rig, tex=2048, dist=.055):
        s.id, s.rig, s.tex, s.pieces, s.dist = id, rig, tex, [], dist; s.t0 = time.time(); s.ink = '#17131f'; s.mats = {}; s.group = 'body'; s.lifted = (); s.stand = (); s.nape = None; s.sides = {}   # sides: 조각 이름 → 옆모습에서 물러나는 정도 (얼굴은 앞모습을 넓게 쓴다)
    def log(s, *a): print('[%5.1fs]' % (time.time() - s.t0), *a, flush=True)
    def add(s, name, mesh, paint, **k):
        if mesh is None or not len(mesh.v): return None
        if s.rig and not mesh.w: raise ValueError('무게가 없습니다: ' + name)
        k.setdefault('group', s.group); p = Piece(name, mesh, paint, **k); s.pieces.append(p); return p
    def scale(s, k):
        """지은 것을 통째로 k배 (뼈 자리와 흔들림 값도)"""
        for p in s.pieces:
            p.mesh.v = p.mesh.v * k; p.mesh.morph = {n: v * k for n, v in p.mesh.morph.items()}
            for n in ('ed', 'gu', 'gv'):
                if n in p.mesh.attr: p.mesh.attr[n] = p.mesh.attr[n] * k
        for n in s.rig.P: s.rig.P[n] = s.rig.P[n] * k
        for e in s.rig.extras.values():
            if 'len' in e: e['len'] = round(e['len'] * k, 4)
        for q in s.rig.springs:
            for n in ('tip', 'radius'):
                if n in q: q[n] = round(q[n] * k, 4)
        s.dist *= k; return s
    def tri_count(s):
        r = {}
        for p in s.pieces: r[p.name] = len(tris(p.mesh)[0])
        return r
    def cull(s, dist=.30, samples=20, thr=.004, keep=()):
        """어디서도 보이지 않는 면(옷에 덮인 몸 따위)을 버린다. 결과는 모양이 그대로면 다시 쓴다 (work/cull)"""
        import hashlib
        for p in s.pieces:
            if p.mesh.n is None: p.mesh.n = p.mesh.normals()
            if p.mesh.uv is None: AT.smart_uv(p.mesh)
        h = hashlib.md5(b''.join(p.name.encode() + p.mesh.v.astype('f4').tobytes() + p.mesh.f.tobytes() for p in s.pieces)).hexdigest(); os.makedirs(WORK + 'cull', exist_ok=True); path = WORK + 'cull/%s.npz' % s.id; z = np.load(path) if os.path.exists(path) else None
        if z is None or str(z['h']) != h:
            at = AT.Atlas(s.pieces, 2048); a = bake_ao(at, 2048, dist, samples); a = np.nan_to_num(a, nan=1.0); m = np.full(len(at.T), -1.0); np.maximum.at(m, at.tid, a[at.iy, at.ix]); m[m < 0] = 1.0; np.savez(path, h=h, m=m.astype(np.float16)); m = m.astype(np.float16)
        else: m = z['m']
        o, n0, n1, r = 0, 0, 0, []
        for p in s.pieces:
            f = p.mesh.f; q = np.nonzero(f[:, 2] != f[:, 3])[0]; a = m[o:o + len(f)].copy(); b = m[o + len(f):o + len(f) + len(q)]; o += len(f) + len(q); a[q] = np.maximum(a[q], b); k = a > thr; vk = np.zeros(len(p.mesh.v), bool)
            vk[np.unique(f[k])] = True; k = vk[f].any(1)   # 보이는 면에 붙은 한 겹은 남긴다
            if p.group == 'face' and p.mesh.morph or p.name in keep or p.tag in keep: k[:] = True
            n0 += len(f); n1 += k.sum()
            if k.all(): continue
            r.append((p.name, int((~k).sum()))); p.mesh = GM.take(p.mesh, np.nonzero(k)[0]) if k.any() else None
        s.pieces = [p for p in s.pieces if p.mesh is not None]; s.log('가려진 면 버리기', n0, '→', n1, sorted(r, key=lambda q: -q[1])[:12]); return s
    # ── 아틀라스 ──
    def winding(s):
        """이웃한 면끼리 감긴 방향이 어긋난 조각을 찾는다 (뒤집힌 면은 게임에서 구멍으로 보인다)"""
        r = []
        for p in s.pieces:
            f = p.mesh.f; _, i = np.unique(np.round(p.mesh.v * 2e4).astype(np.int64), axis=0, return_inverse=True); g = i.ravel()[f]; e = np.concatenate([np.stack([g[:, k], g[:, (k + 1) % 4]], 1) for k in range(4)]); e = e[e[:, 0] != e[:, 1]]; _, n = np.unique(e, axis=0, return_counts=True); b = int((n > 1).sum())
            if b: r.append((p.name, b))
        if r: s.log('감긴 방향이 어긋난 모서리', sorted(r, key=lambda q: -q[1])[:16])
        return s
    def atlas(s, ao=True, ao_size=1024, samples=40, pose=None, stand=()):
        """stand: 이 이름의 조각들은 그늘을 pose로 선 자세에서 굽는다. 나머지는 기준 자세(팔을 옆으로 든)에서 굽는데, 그때 어깨에서 접히는 숄은 접힌 자리가 새까맣게 남기 때문이다"""
        s.winding()
        for p in s.pieces:
            if p.mesh.n is None: p.mesh.n = p.mesh.normals()
        s.at = AT.Atlas(s.pieces, s.tex); s.log('아틀라스', sum(s.tri_count().values()), '삼각형, 1m에', round(s.at.scale), '화소'); c = [(p.name, round((b - a) / len(s.at.tid) * 100, 1)) for p, (a, b) in zip(s.pieces, s.at.rng)]; print('  몫(%)', sorted(c, key=lambda q: -q[1])[:24])
        s.ao = bake_ao(s.at, ao_size, s.dist, samples) if ao else np.ones((ao_size, ao_size), F4); s.ao = np.nan_to_num(s.ao, nan=1.0); s.stand = tuple(stand) if ao else ()
        if s.stand: V = s.at.V; s.at.V = s.posed(pose)[0]; s.ao2 = np.nan_to_num(bake_ao(s.at, ao_size, s.dist, samples), nan=1.0); s.at.V = V
        s.log('그늘')
        s.rgb = np.zeros((s.tex, s.tex, 3), F4); s.glow = np.zeros((s.tex, s.tex), F4); return s
    def texels(s, i): return Texels(s, i)
    # ── 바탕 칠 ──
    def base(s):
        for i, p in enumerate(s.pieces):
            T = Texels(s, i)
            if not len(T): continue
            c = p.mat(T) if callable(p.mat) else s.plain(T, **p.mat); s.put(T, c)
        s.base_rgb = s.rgb.copy(); s.log('바탕 칠'); return s
    def put(s, T, c): s.rgb[s.at.iy[T.t], s.at.ix[T.t]] = clamp(c)
    def plain(s, T, c='#888888', lo=None, hi=None, inner=None, k=.10, d=(0, -1.0, 0), f=1.0, ao=.75, seam=None, trim=None, seed=0, fn=None, cvk=1.0, top=.10):
        """바탕색 + 그늘 + 붓자국 + 모서리"""
        b = hexc(c); lo = hexc(lo) if lo else b * A((.42, .42, .52), F4); hi = hexc(hi) if hi else clamp(b * 1.35 + .04)
        if inner is not None: bi = hexc(inner); q = smooth(.3, .7, T.bk); col = b[None] * (1 - q)[:, None] + bi[None] * q[:, None]; L = lo[None] * (1 - q)[:, None] + (bi * A((.42, .40, .48), F4))[None] * q[:, None]; Hh = hi[None] * (1 - q)[:, None] + clamp(bi * 1.3 + .03)[None] * q[:, None]
        else: col, L, Hh = np.broadcast_to(b, (len(T), 3)), np.broadcast_to(lo, (len(T), 3)), np.broadcast_to(hi, (len(T), 3))
        m = lambda a, bb, t: a + (bb - a) * A(t, F4)[:, None]
        big = fbm(T.P, 5.0 * f, seed + 3, 2) - .5; st = strokes(T.P, T.N, d, f, seed)
        r = m(col, L, clamp(ao * smooth(.95, .25, T.AO) + clamp(-big) * .35 + clamp(-st) * k * 1.6)); r = m(r, Hh, clamp(top * smooth(.1, 1, T.N[:, 1]) + clamp(big) * .30 + clamp(st) * k * 1.6))
        r = m(r, Hh, clamp(smooth(25, 140, T.cv) * .35 * cvk)); r = m(r, L, clamp(smooth(-25, -140, T.cv) * .55 * cvk))
        if trim is not None: d0, d1, tc = trim; r = m(r, np.broadcast_to(hexc(tc), r.shape), line(T.ed - (d0 + d1) / 2, (d1 - d0) / 2, .0008) * (T.bk < .5))
        if seam is not None: r = m(r, L * .8, line(T.ed - seam, .0010) * .6 * (T.bk < .5))
        return fn(T, r) if fn else r
    # ── 안내 그림 ──
    def posed(s, rot=None, move=None):
        """자세를 잡은 모든 정점과 법선 (아틀라스의 정점 차례)"""
        if not s.rig: return s.at.V, s.at.N
        if isinstance(rot, str): rot, move = (apose(), None) if rot == 'A' else RG.clip_pose(rot, s.rig)
        W = s.rig.world(rot, move); V, N = [], []
        for p in s.pieces: v, n = s.rig.lbs(p.mesh, W, normals=p.mesh.n); V.append(v); N.append(n)
        return np.vstack(V), np.vstack(N)
    def view(s, V, w, W, H, ss=1, hide=(), only=None, full=False):
        """한 장면의 화소: (삼각형 번호, b0, b1, 깊이, 잘라낸 자리의 왼쪽 위). w: dict(yaw, cx, by, u, pitch=0, x0=0, y0=0, box)"""
        R = vrot(w); Q = V @ R; x = w['cx'] + (Q[:, 0] - w.get('x0', 0)) * w['u']; y = w['by'] - (Q[:, 1] - w.get('y0', 0)) * w['u']; T = s.at.T; ok = np.ones(len(T), bool); W, H = W * ss, H * ss
        for i, p in enumerate(s.pieces):
            if p.name in hide or p.tag in hide or (only and p.name not in only and p.tag not in only): ok &= s.at.own != i
        bx = [int(q * ss) for q in w['box']] if w.get('box') else [0, 0, W, H]; bx = [max(bx[0], 0), max(bx[1], 0), min(bx[2], W), min(bx[3], H)]
        ids = np.nonzero(ok)[0]; P2 = np.stack([x, y], 1)[T[ids]] * ss; k = (P2[..., 0].max(1) > bx[0]) & (P2[..., 0].min(1) < bx[2]) & (P2[..., 1].max(1) > bx[1]) & (P2[..., 1].min(1) < bx[3]); ids, P2 = ids[k], P2[k]
        if not len(ids): return np.full((1, 1), -1, np.int32), np.zeros((1, 1), F4), np.zeros((1, 1), F4), np.full((1, 1), -1e9, F4), (0, 0)
        x0, y0 = (max(int(np.floor(P2[..., i].min())) - 2, bx[i]) // ss * ss for i in (0, 1)); x1, y1 = (min(int(np.ceil(P2[..., i].max())) + 3, bx[i + 2]) for i in (0, 1)); w_, h_ = max(-(-(x1 - x0) // ss) * ss, ss), max(-(-(y1 - y0) // ss) * ss, ss)
        t, b0, b1, zb = raster(P2 - (x0, y0), w_, h_, Q[:, 2][T[ids]].astype(F4)); return np.where(t >= 0, ids[np.maximum(t, 0)], -1), b0, b1, zb, (x0, y0)
    def render(s, V, N, views, W, H, ss=2, tex=None, light=True, bg='#cdc9bd', key=(-.45, .75, .62)):
        """바탕 칠을 입혀 부드러운 빛으로 그린다. 결과 (H, W, 3), 줄 0이 위"""
        tex = s.rgb if tex is None else tex; tex = bleed(tex, s.at.ok, 3); B = hexc(bg); out = np.broadcast_to(B, (H, W, 3)).astype(F4).copy(); L = norm(A(key, float))
        for w in views:
            t, b0, b1, z, (x0, y0) = s.view(V, w, W, H, ss, w.get('hide', ()), w.get('only')); m = t >= 0
            if not m.any(): continue
            T = s.at.T[t[m]]; b = np.stack([b0[m], b1[m], 1 - b0[m] - b1[m]], 1); uv = (s.at.U[t[m]] * b[..., None]).sum(1); c = sample(tex, uv[:, 0], uv[:, 1]); n = norm((N[T] * b[..., None]).sum(1)); nv = n @ vrot(w)
            if light: d = clamp((nv @ L) * .5 + .5); e = .62 + .50 * d ** 1.3 - .16 * smooth(.35, .0, np.abs(nv[:, 2])); c = c * e[:, None]
            h, q = t.shape; h, q = h // ss, q // ss; X0, Y0 = x0 // ss, y0 // ss; h, q = min(h, H - Y0), min(q, W - X0); im = np.zeros((*t.shape, 4), F4); im[m] = np.c_[clamp(c), np.ones(len(c), F4)]; im = im[:h * ss, :q * ss].reshape(h, ss, q, ss, 4).mean((1, 3)); o = out[Y0:Y0 + h, X0:X0 + q]; out[Y0:Y0 + h, X0:X0 + q] = o * (1 - im[..., 3:]) + im[..., :3]
        return out
    def guide(s, name, views, W=2720, H=1530, pose='A', ss=2, light=True, bg='#cdc9bd'):
        rot = apose() if pose == 'A' else pose; V, N = s.posed(rot); im = s.render(V, N, views, W, H, ss, light=light, bg=bg); p = WORK + 'guide/' + name + '.png'; cv2.imwrite(p, (im[..., ::-1] * 255 + .5).astype(np.uint8)); ink = None
        json.dump(dict(views=views, W=W, H=H, pose=pose if isinstance(pose, str) else None), open(WORK + 'guide/' + name + '.json', 'w')); s.log('안내 그림', p); return p
    def place(s, art, views, pose='A', W=2720, H=1530, name=None, hide=(), du=.03, fixu=None, M=None):
        """그림 속 인물의 자리에 안내 화면을 맞춘다. views의 cx는 어림값이면 된다. 크기와 바닥선은 함께, 가운데는 화면마다. 견준 그림을 work/shots에 둔다"""
        I = load_art(art, W, H); M = fig_mask(I) if M is None else M; V, N = s.posed(apose() if pose == 'A' else pose); k = 4; Ms = cv2.resize(M.astype(np.uint8), (W // k, H // k), interpolation=cv2.INTER_AREA) > 0; cs = sorted(w['cx'] for w in views); bx = {}
        for w in views:
            i = cs.index(w['cx']); a = 0 if not i else (cs[i - 1] + cs[i]) // 2; b = (W if i == len(cs) - 1 else (cs[i + 1] + cs[i]) // 2); b = int(min(b, w.get('x1', W))); a = int(max(a, w.get('x0b', 0))); bx[w['name']] = (a, b)
        hs = []
        for w in views:
            if w.get('hide') and any(not q.get('hide') for q in views): continue   # 일부만 그린 화면(머리 따위)은 바닥선을 정하는 데 쓰지 않는다
            a, b = bx[w['name']]; ys = np.nonzero(M[:, a:b].sum(1) > 6)[0]; Q = V @ vrot(w); T = np.unique(np.concatenate([s.at.T[s.at.own == i].ravel() for i, p in enumerate(s.pieces) if p.name not in hide and p.tag not in hide])); hs.append((ys[0], ys[-1], Q[T, 1].min(), Q[T, 1].max()))
        u0 = np.median([(y1 - y0) / (b - a) for y0, y1, a, b in hs]) if fixu is None else fixu; best = None
        def score(u, by, w, cx):
            t = s.view(V, dict(w, cx=cx / k, by=by / k, u=u / k), W // k, H // k, 1, hide)[0::4]; return t
        out = []; tot = []
        for u in (np.linspace(u0 * (1 - du), u0 * (1 + du), 7) if fixu is None else [u0]):
            by = np.median([y1 + a * u for y0, y1, a, b in hs]); sc, cxs = 0, []
            for w in views:
                a, b = bx[w['name']]; t, _, _, _, (ox, oy) = s.view(V, dict(w, cx=W / 2 / k, by=by / k, u=u / k), W // k, H // k, 1, tuple(hide) + tuple(w.get('hide', ()))); g = np.zeros((H // k, W // k), np.uint8); hh, ww = min(t.shape[0], g.shape[0] - oy), min(t.shape[1], g.shape[1] - ox); g[oy:oy + hh, ox:ox + ww] = t[:hh, :ww] >= 0; A_ = np.zeros_like(g); A_[:, a // k:b // k] = Ms[:, a // k:b // k]
                c = ndi.correlate1d if False else None; fa, fg = np.fft.rfft(A_, axis=1), np.fft.rfft(g, axis=1); cc = np.fft.irfft((fa * np.conj(fg)).sum(0), g.shape[1]); d = int(np.argmax(cc)); d = d - g.shape[1] if d > g.shape[1] // 2 else d; inter = cc.max(); sc += inter / max(A_.sum() + g.sum() - inter, 1); cxs.append(W / 2 + d * k)
            tot.append((sc / len(views), u, by, cxs))
        sc, u, by, cxs = max(tot, key=lambda q: q[0]); r = [dict({k_: v for k_, v in w.items() if k_ not in ('x1', 'x0b')}, cx=float(c), by=float(by), u=float(u)) for w, c in zip(views, cxs)]; s.log('그림 속 자리: 겹침 %.3f, u %.1f, by %.1f, cx' % (sc, u, by), [round(c) for c in cxs])
        if name: s.compare(I, M, r, V, N, name, hide)
        return r
    def compare(s, I, M, views, V, N, name, hide=()):
        """위: 그림에 모델의 윤곽(붉은 선), 아래: 모델에 그림의 윤곽(푸른 선)"""
        H, W = I.shape[:2]; G = s.render(V, N, [dict(w, hide=list(hide)) for w in views], W, H, 1); g = np.zeros((H, W), bool); ed = np.zeros((H, W), np.uint8)
        for w in views:
            t, _, _, _, (ox, oy) = s.view(V, w, W, H, 1, hide); q = np.full((H, W), -1, np.int32); h, ww = min(t.shape[0], H - oy), min(t.shape[1], W - ox); q[oy:oy + h, ox:ox + ww] = np.where(t[:h, :ww] >= 0, s.at.own[t[:h, :ww]], -1); g |= q >= 0; ed |= cv2.morphologyEx((q + 1).astype(np.uint8), cv2.MORPH_GRADIENT, np.ones((3, 3), np.uint8)) > 0
        e = lambda m: cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_GRADIENT, np.ones((3, 3), np.uint8)) > 0; a = I.copy(); a[ed > 0] = a[ed > 0] * .4 + A((.0, .5, .55), F4); a[e(g)] = (1, .05, .05); b = G.copy(); b[e(M)] = (0, .2, 1); x = np.concatenate([a, b], 0); cv2.imwrite(WORK + 'shots/' + name + '.png', (x[..., ::-1] * 255).astype(np.uint8)); s.log('견준 그림', name)
    # ── 옮겨 칠하기 ──
    def project(s, art, guide, lo=.22, hi=.62, flow=True, eps=.012, power=2.0, pose=None, weight=1.0, only=None, skip=(), tone=None, inset=2, debug=True, sharp=1.0, maxd=26, moved=None):
        """그림 art(안내 그림을 다시 그린 것)의 색을 텍셀로 가져온다"""
        g = json.load(open(WORK + 'guide/' + guide + '.json')); W, H = g['W'], g['H']; G = cv2.imread(WORK + 'guide/' + guide + '.png')[..., ::-1]; I = cv2.imread(art if os.path.isabs(art) else ART + art + '.png')[..., ::-1]
        if I.shape[:2] != (H, W): I = cv2.resize(I, (W, H), interpolation=cv2.INTER_AREA if I.shape[1] > W else cv2.INTER_CUBIC)
        I = I.astype(F4) / 255; Gf = G.astype(F4) / 255; rot = apose() if g['pose'] == 'A' else pose; V, N = s.posed(rot)
        D = register(Gf, I, maxd) if flow else np.zeros((H, W, 2), F4)
        if moved is not None:
            for w in g['views']: d_ = A(moved, float) @ vrot(w); w['x0'] = w.get('x0', 0) + d_[0]; w['y0'] = w.get('y0', 0) + d_[1]
        if debug: warp = cv2.remap(I, *(np.stack(np.meshgrid(np.arange(W), np.arange(H)), -1).astype(F4) + D).transpose(2, 0, 1), cv2.INTER_LINEAR); cv2.imwrite(WORK + 'shots/%s_reg.png' % guide, (np.concatenate([Gf, warp, np.abs(Gf - warp)], 0)[::2, ::2, ::-1] * 255).astype(np.uint8))
        if not hasattr(s, 'C'): s.C = np.zeros((s.tex, s.tex, 3), F4); s.Wt = np.zeros((s.tex, s.tex), F4)
        for w in g['views']:
            t, _, _, zb, (ox, oy) = s.view(V, w, W, H, 1, w.get('hide', ()), w.get('only')); t = np.pad(t, inset + 3, constant_values=-1); zb = np.pad(zb, inset + 3, constant_values=-1e9); ox -= inset + 3; oy -= inset + 3; hh, ww_ = t.shape; R = vrot(w); sil = cv2.erode((t >= 0).astype(np.uint8), np.ones((2 * inset + 1,) * 2, np.uint8)).astype(F4); sil = cv2.GaussianBlur(sil, (0, 0), 1.0); zf = zb.copy(); zmx = ndi.maximum_filter(zf, 3)
            for i, p in enumerate(s.pieces):
                if not p.cover or p.name in w.get('hide', ()) or p.tag in w.get('hide', ()) or p.name in skip or p.tag in skip or (only and p.name not in only and p.tag not in only) or (p.views and w.get('name') not in p.views): continue
                if w.get('only') and p.name not in w['only'] and p.tag not in w['only']: continue
                sel = s.at.sel(i); P = s.at.vert(sel, V); n = norm(s.at.vert(sel, N)); q = P @ R; nz = (n @ R)[:, 2]; k = nz > lo; sel, q, nz = sel[k], q[k], nz[k]
                if not len(sel): continue
                x = w['cx'] + (q[:, 0] - w.get('x0', 0)) * w['u']; y = w['by'] - (q[:, 1] - w.get('y0', 0)) * w['u']; ix = np.clip(np.floor(x).astype(int) - ox, 0, ww_ - 1); iy = np.clip(np.floor(y).astype(int) - oy, 0, hh - 1)
                vis = q[:, 2] > zmx[iy, ix] - eps - .5 * np.sqrt(np.maximum(1 - nz * nz, 0)) / np.maximum(nz, .2) / w['u'] * 3; ww = smooth(lo, hi, nz) * vis * sil[iy, ix]; k = ww > .01; sel, x, y, ww = sel[k], x[k], y[k], ww[k]
                if not len(sel): continue
                dx = sample(D, x, y); c = sample(I, x + dx[:, 0], y + dx[:, 1]); ww = (ww ** power * weight * w.get('k', 1.0)).astype(F4); s.C[s.at.iy[sel], s.at.ix[sel]] += c * ww[:, None]; s.Wt[s.at.iy[sel], s.at.ix[sel]] += ww
        s.log('옮겨 칠하기', art); return s
    def sheet(s, art, views, pose='A', W=2720, H=1530, lo=.22, hi=.62, power=3.0, weight=1.0, only=None, skip=(), hide=(), maxd=26, pre=70, fixu=None, fit=True, eps=.012, inset=2, name=None, guard=(), gpx=22, erase=(), dbg=True, ban=None, own=(), side=(.85, .55), flow=1.0, nobg=0.0, still=(), soft=(), gap=0, clean=(), bend=None, feather=()):
        """설정화를 곧바로 모델에 옮긴다: 자리 맞춤(place) → 줄마다 윤곽 맞춤(runwarp) → 흐름 맞춤(register) → 옮겨 칠하기.
        erase: 그림에서 지울 자리(다각형, 화소), guard: 옆모습에서 다른 조각에 묻으면 안 되는 조각들(손 따위, 이름 앞부분), gpx: 그 둘레로 비울 너비(화소; {이름 앞부분: 화소, '': 나머지}도 된다), ban: 함수(조각 이름, 색, 안감인지) → 받아들일 정도 0..1,
        own: [(다각형, 이름 앞부분들)] 그림의 이 자리는 이 조각들만 받는다, side: 옆모습은 앞뒤에서 이만큼 보이는 면에서 물러난다, nobg: 바탕색과 이만큼(0..1) 가까운 색은 받지 않는다 (짙은 인물에), still: 흐름 맞춤 없이 윤곽만 맞출 조각들 (이름 앞부분; 매끈한 돌림체), soft: [(다각형, 번짐 화소, 이름 앞부분들)] 이 조각들은 그림의 이 자리를 부드럽게 비켜 간다, gap: 조각과 조각이 맞닿는 화면 속 경계에서 이만큼(화소) 안쪽만 칠한다 (윤곽선이 점선으로 묻는 것을 막는다; {이름 앞부분: 화소, '': 나머지}도 된다), clean: [(이름 앞부분들, 화소)] 이 조각들은 이 너비보다 가는 어두운 선을 지운 그림에서 옮긴다, bend: 함수(조각 이름, 화면, x, y) → (n, 2) 모델의 이 화소가 그림에서는 얼마나 옆·아래에 있는지 (모델과 그림에서 높이가 다른 옷깃 따위), feather: [(이름 앞부분들, 화소)] 이 조각들은 ban을 텍셀마다 따지지 않고, 그림에서 받을 자리를 먼저 정해 이만큼 물리고 부드럽게 흐린 뒤 쓴다 (걸러진 자리의 들쭉날쭉한 가장자리가 얼룩으로 남는 것을 막는다)"""
        I = load_art(art, W, H); Ma = fig_mask(I)
        if len(erase): I = I.copy(); bg_ = np.median(np.concatenate([I[:12].reshape(-1, 3), I[-12:].reshape(-1, 3), I[:, :12].reshape(-1, 3)]), 0)
        for g in erase: q = np.zeros((H, W), np.uint8); cv2.fillPoly(q, [np.int32(g)], 1); Ma &= q == 0; I[q > 0] = bg_
        views = s.place(art, views, pose, W, H, None, hide, fixu=fixu, M=Ma) if fit else views; V, N = s.posed(apose() if pose == 'A' else pose); G = s.render(V, N, [dict(w, hide=list(hide) + list(w.get('hide', ()))) for w in views], W, H, 1); D1 = np.zeros((H, W, 2), F4); Mg = np.zeros((H, W), bool)
        for w in views:
            t, _, _, _, (ox, oy) = s.view(V, w, W, H, 1, tuple(hide) + tuple(w.get('hide', ()))); h, q = min(t.shape[0], H - oy), min(t.shape[1], W - ox); m = t[:h, :q] >= 0; Mg[oy:oy + h, ox:ox + q] |= m; p = 60; bx = (max(ox - p, 0), max(oy - 10, 0), min(ox + q + p, W), min(oy + h + 10, H)); w['bx'] = bx
        for w in views:
            if pre: x0, y0, x1, y1 = w['bx']; one = np.zeros_like(Mg); t, _, _, _, (ox, oy) = s.view(V, w, W, H, 1, tuple(hide) + tuple(w.get('hide', ()))); h, q = min(t.shape[0], H - oy), min(t.shape[1], W - ox); one[oy:oy + h, ox:ox + q] = t[:h, :q] >= 0; D1[y0:y1, x0:x1, 0] = runwarp(one, Ma, w['bx'], pre)
        X = np.stack(np.meshgrid(np.arange(W), np.arange(H)), -1).astype(F4); I1 = cv2.remap(I, *(X + D1).transpose(2, 0, 1), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE); D2 = register(G, I1, maxd) * flow; D = D2 + cv2.remap(D1, *(X + D2).transpose(2, 0, 1), cv2.INTER_LINEAR)
        warp = cv2.remap(I, *(X + D).transpose(2, 0, 1), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE); nm = name or s.id; Me = cv2.GaussianBlur(cv2.erode(Ma.astype(np.uint8), np.ones((7, 7), np.uint8)).astype(F4), (0, 0), 1.2); e = cv2.morphologyEx(Mg.astype(np.uint8), cv2.MORPH_GRADIENT, np.ones((3, 3), np.uint8)) > 0; w2 = warp.copy(); w2[e] = (1, 0, 0); dbg and cv2.imwrite(WORK + 'shots/%s_reg.png' % nm, (np.concatenate([G, w2], 0)[:, :, ::-1] * 255).astype(np.uint8))
        s._put(V, N, views, I, D, W, H, lo, hi, power, weight, only, tuple(skip), tuple(hide), eps, inset, Me, tuple(guard), gpx, ban, own, side, nobg, D1, tuple(still), soft, gap, clean, bend, feather); s.log('설정화 옮기기', art); return views
    def _put(s, V, N, views, I, D, W, H, lo, hi, power, weight, only, skip, hide, eps, inset, Me=None, guard=(), gpx=22, ban=None, own=(), side=None, nobg=0.0, D1=None, still=(), soft=(), gap=0, clean=(), bend=None, feather=()):
        gap = gap if isinstance(gap, dict) else {'': gap}; gp = lambda n: gap[max((k for k in gap if n.startswith(k)), key=len, default='')] if any(n.startswith(k) for k in gap) else 0; Ic = {}; ck = lambda n: next((px for nm, px in clean if n.startswith(tuple(nm))), 0); Sf = []; nk = {}; gpx = gpx if isinstance(gpx, dict) else {'': gpx}; gq = lambda n: gpx[max((k for k in gpx if n.startswith(k)), key=len)]; gid = A([nk.setdefault('face' if p.group == 'face' else p.name[:-2] if p.name.endswith(('_l', '_r')) else p.name, len(nk)) for p in s.pieces])
        for g, r, nm in soft: q = np.zeros((H, W), np.uint8); cv2.fillPoly(q, [np.int32(g)], 1); Sf.append((cv2.GaussianBlur(cv2.dilate(q, np.ones((3, 3), np.uint8), iterations=max(int(r), 1)).astype(F4), (0, 0), max(r, .5)), tuple(nm)))
        bg = np.median(np.concatenate([I[:12].reshape(-1, 3), I[-12:].reshape(-1, 3), I[:, :12].reshape(-1, 3)]), 0)
        k_ = float(np.median([w['u'] for w in views])) / s.at.scale; I = cv2.GaussianBlur(I, (0, 0), .48 * math.sqrt(k_ * k_ - 1)) if k_ > 1.12 else I   # 텍셀보다 고운 그림은 미리 고르게 (계단·점박이 방지)
        for px in {px for _, px in clean}: Ic[px] = cv2.GaussianBlur(cv2.morphologyEx(I, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (px, px))), (0, 0), .8)
        Bk = {}; el = lambda q: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * q + 1,) * 2); fe = lambda n: next((px for nm, px in feather if n.startswith(tuple(nm))), 0)
        def okmap(n, px):
            if n not in Bk: q = np.asarray(ban(n, I.reshape(-1, 3), np.zeros(H * W, F4)), F4).reshape(H, W); Bk[n] = cv2.GaussianBlur(cv2.erode(cv2.morphologyEx(q, cv2.MORPH_CLOSE, el(3)), el(px)), (0, 0), px * .6)
            return Bk[n][..., None]
        Ow = np.zeros((H, W), np.uint8)
        for j, (g, _) in enumerate(own): cv2.fillPoly(Ow, [np.int32(g)], j + 1)
        if not hasattr(s, 'C'): s.C = np.zeros((s.tex, s.tex, 3), F4); s.Wt = np.zeros((s.tex, s.tex), F4)
        for w in views:
            hd = tuple(w.get('hide', ())) + hide; t, _, _, zb, (ox, oy) = s.view(V, w, W, H, 1, hd, w.get('only')); t = np.pad(t, inset + 3, constant_values=-1); zb = np.pad(zb, inset + 3, constant_values=-1e9); ox -= inset + 3; oy -= inset + 3; hh, ww_ = t.shape; R = vrot(w); sil = cv2.erode((t >= 0).astype(np.uint8), np.ones((2 * inset + 1,) * 2, np.uint8)).astype(F4); sil = cv2.GaussianBlur(sil, (0, 0), 1.0); zmx = ndi.maximum_filter(zb, 3); gm = None; ig = lambda n: any(n.startswith(g) for g in guard); Eg = {}; O_ = np.where(t >= 0, gid[s.at.own[np.maximum(t, 0)]], -1)
            for g_ in {gp(p.name) for p in s.pieces} - {0}: Eg[g_] = ndi.maximum_filter(O_, 2 * g_ + 1) != ndi.minimum_filter(O_, 2 * g_ + 1)
            if guard and abs(abs(w['yaw']) - 90) < 45: gi = [i for i, p in enumerate(s.pieces) if ig(p.name)]; g0 = ((t >= 0) & np.isin(s.at.own[np.maximum(t, 0)], gi)).astype(np.uint8); gm = {q: cv2.dilate(g0, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * q + 1,) * 2)) > 0 for q in set(gpx.values())}
            for i, p in enumerate(s.pieces):
                if not p.cover or p.name in hd or p.tag in hd or p.name in skip or p.tag in skip or (only and p.name not in only and p.tag not in only) or (p.views and w.get('name') not in p.views): continue
                sel = s.at.sel(i); P = s.at.vert(sel, V); n = norm(s.at.vert(sel, N)); q = P @ R; nz = (n @ R)[:, 2]; k_sel = k = nz > lo; sel, q, nz = sel[k], q[k], nz[k]
                if not len(sel): continue
                x = w['cx'] + (q[:, 0] - w.get('x0', 0)) * w['u']; y = w['by'] - (q[:, 1] - w.get('y0', 0)) * w['u']; ix = np.clip(np.floor(x).astype(int) - ox, 0, ww_ - 1); iy = np.clip(np.floor(y).astype(int) - oy, 0, hh - 1)
                vis = q[:, 2] > zmx[iy, ix] - eps - .5 * np.sqrt(np.maximum(1 - nz * nz, 0)) / np.maximum(nz, .2) / w['u'] * 3; ww = smooth(lo, hi, nz) * vis * sil[iy, ix]
                if gm is not None and not ig(p.name): ww = ww * ~gm[gq(p.name)][iy, ix]
                if gp(p.name): ww = ww * ~Eg[gp(p.name)][iy, ix]
                k = ww > .01; sel, x, y, ww = sel[k], x[k], y[k], ww[k]
                if not len(sel): continue
                dx = sample(D1 if still and p.name.startswith(still) else D, x, y); dx = dx if bend is None else dx + A(bend(p.name, w, x, y), F4); c = sample(Ic.get(ck(p.name), I), x + dx[:, 0], y + dx[:, 1]); ww = (ww * np.maximum(nz[k], 0) ** (2 * power) * weight * w.get('k', 1.0)).astype(F4)
                if side and abs(abs(w['yaw']) - 90) < 45: sd_ = s.sides.get(p.name, side); ww = ww * smooth(sd_[0], sd_[1], np.abs(n[k_sel][k][:, 2])).astype(F4)
                if len(own):
                    o = Ow[np.clip((y + dx[:, 1]).astype(int), 0, H - 1), np.clip((x + dx[:, 0]).astype(int), 0, W - 1)]
                    for j, (_, nm) in enumerate(own):
                        if not p.name.startswith(tuple(nm)): ww = ww * (o != j + 1)
                for q_, nm in Sf:
                    if p.name.startswith(nm): ww = ww * (1 - sample(q_[..., None], x + dx[:, 0], y + dx[:, 1])[:, 0])
                if ban: ww = ww * (sample(okmap(p.name, fe(p.name)), x + dx[:, 0], y + dx[:, 1])[:, 0] if fe(p.name) else A(ban(p.name, c, s.at.attr(i, sel, 'back')), F4))
                if nobg: ww = ww * smooth(nobg * .5, nobg, np.linalg.norm(c - bg, axis=1)).astype(F4)
                if Me is not None: ww = ww * sample(Me[..., None], x + dx[:, 0], y + dx[:, 1])[:, 0]
                s.C[s.at.iy[sel], s.at.ix[sel]] += c * ww[:, None]; s.Wt[s.at.iy[sel], s.at.ix[sel]] += ww
    def finish(s, keep=0.0, spread=1.0, gain=1.6, h=.016, tidy=None):
        """그림이 닿은 자리는 그림으로, 닿지 않은 자리는 둘레의 그림 색을 이어받은 바탕으로"""
        if not hasattr(s, 'C'): s.rgb = s.base_rgb.copy(); return s
        Q = s.C / np.maximum(s.Wt, 1e-6)[..., None]; K = smooth(0, .02, s.Wt)
        for i, p in enumerate(s.pieces):
            sel = s.at.sel(i); y, x = s.at.iy[sel], s.at.ix[sel]; b = s.base_rgb[y, x]; w = K[y, x]; q = Q[y, x]; cv_ = min(float(p.cover), 1.0)
            if w.sum() < 30: s.rgb[y, x] = b; continue
            P = s.at.vert(sel, s.at.V); bk = s.at.attr(i, sel, 'back'); f = b
            if spread:
                f = b.copy()
                for g in (bk < .5, bk >= .5):
                    if (w[g] > .4).sum() < 60: continue
                    r, ok = voxfill(P[g], q[g], w[g] * (w[g] > .4), h); fine = lum(b[g]) / np.maximum(lum(voxfill(P[g], b[g], np.ones(g.sum(), F4), h)[0]), .02); f[g] = np.where(ok[:, None], b[g] * (1 - spread) + clamp(r * clamp(fine, .72, 1.35)[:, None]) * spread, b[g])
            w = w * cv_; s.rgb[y, x] = clamp(f * (1 - w[:, None]) + q * w[:, None])
        if tidy: tidy(s)
        s.log('칠 합치기, 그림이 닿은 비율 %.0f%%' % (100 * (K[s.at.ok] > .5).mean())); return s
    def tint(s, *names):
        """색을 바꿔 쓸 재질(tint_a 따위): 그림은 밝은 무채색에 가깝게 나누고, 나눈 색은 재질의 색(baseColorFactor)으로 옮긴다. 보이는 색은 그대로다"""
        W = A((.2126, .7152, .0722))
        for g in names:
            y, x = (np.concatenate(q) if len(q) else np.zeros(0, int) for q in zip(*[(s.at.iy[t], s.at.ix[t]) for t in [s.at.sel(i) for i, p in enumerate(s.pieces) if p.glb == g]])); c = s.rgb[y, x]; lin = np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4); L = lin @ W
            h = np.median(lin[L > np.percentile(L, 30)], 0); h = h / (h @ W); d = np.linalg.norm(lin / np.maximum(L, 1e-4)[:, None] - h, axis=1); f = np.clip(h * np.percentile(L[d < .4] if (d < .4).sum() > 200 else L, 97), .02, 1)   # 천의 제 색. 옆 옷에서 묻은 색은 밝기만 남긴다
            o = smooth(.4, .8, d)[:, None]; q = clamp(lin / f * (1 - o) + (L / (f @ W))[:, None] * o); s.rgb[y, x] = np.where(q <= .0031308, q * 12.92, 1.055 * np.maximum(q, 1e-9) ** (1 / 2.4) - .055); h = np.where(f <= .0031308, f * 12.92, 1.055 * f ** (1 / 2.4) - .055); s.mats[g] = dict(s.mats.get(g, {}), color='#%02x%02x%02x' % tuple(int(round(float(v) * 255)) for v in clamp(h))); s.log('갈아입힐 색', g, s.mats[g]['color'], '다른 색이 묻은 자리 %.1f%%' % (100 * float((d > .6).mean())))
        return s
    # ── 살펴보기 ──
    def look(s, name, views=(0, 40, 90, 180), at=(0, .9, 0), size=1.95, w=620, h=780, pose=None, light=True, hide=(), ss=2, tex=None, only=None):
        ims = []; last = 0
        for v in views:
            v = v if isinstance(v, (tuple, list)) else (v, 0); yaw, pit = v[0], v[1]; q = v[2] if len(v) > 2 else pose
            if last is not q: V, N = s.posed(q); last = q
            u = h / size; vw = dict(yaw=yaw, pitch=pit, cx=w / 2, by=h / 2, u=u, hide=list(hide), only=only); c = A(at, float) @ vrot(vw); vw['x0'], vw['y0'] = c[0], c[1]; ims.append(s.render(V, N, [vw], w, h, ss, light=light, tex=tex, bg='#8f8f93'))
        im = np.concatenate(ims, 1); p = WORK + 'shots/' + name + '.png'; cv2.imwrite(p, (im[..., ::-1] * 255 + .5).astype(np.uint8)); s.log('그림', p); return p
    # ── 내보내기 ──
    def neck(s):
        """귀 아래 목덜미에 묻은 머리·옷깃 색을 걷어낸다 (neck.py). nape = dict(z1, top)을 준 사람만"""
        P = {p.name: (i, p) for i, p in enumerate(s.pieces)}
        if not s.nape or not hasattr(s, 'Wt') or not {'head', 'teeth'} <= set(P): return s
        T = Texels(s, P['head'][0]); y, x = s.at.iy[T.t], s.at.ix[T.t]; m = P['teeth'][1].mesh.v
        s.rgb[y, x] = NK.clean(T.P, T.N, s.rgb[y, x], T.AO, s.Wt[y, x], (m[:, 1].min() + m[:, 1].max()) / 2, log=s.log, **s.nape); return s
    def mouth(s, c='#22100f', tg='#5e2c28'):
        """입속을 어둡게: 다문 입(기준 자세)에서 입술 뒤에 숨은 살갗. 깊은 면과 혀는 텍스처의 어두운 한 점만 읽게 해서, 삼각형을 줄여도 남의 자리 색이 새지 않는다"""
        P = {p.name: (i, p) for i, p in enumerate(s.pieces)}
        if not {'head', 'teeth', 'tongue'} <= set(P): return s
        i, hp = P['head']; hd = hp.mesh; S = GM.Surface(Mesh(hd.v, hd.f)); m = P['teeth'][1].mesh.v; y0 = (m[:, 1].min() + m[:, 1].max()) / 2; hw = np.abs(m[:, 0]).max() + .012; nv = hd.n if hd.n is not None else hd.normals()
        def deep(Q, ny):
            w = np.zeros(len(Q), F4); g = np.nonzero((np.abs(Q[:, 0]) < hw) & (Q[:, 1] > y0 - .034) & (Q[:, 1] < y0 + .030) & ((Q[:, 1] > y0 - .020) | (ny > -.2)))[0]; d = S.front(Q[g, 0], Q[g, 1])[:, 2] - Q[g, 2]; w[g] = smooth(.003, .008, d) * (d < .130); return w
        # 같은 높이의 귀 뒤 목 옆면도 앞면에서 13cm 안쪽이라 함께 걸린다. 이어진 덩어리로 나눠, 입의 가운데 줄에 걸친 것(입속과 콧구멍)만 남긴다
        wv = deep(hd.v, nv[:, 1]); fk = np.nonzero((wv[hd.f] > .02).any(1))[0]; F = hd.f[fk]; e = np.concatenate([F[:, [a, (a + 1) % 4]] for a in range(4)]); lab = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(len(hd.v),) * 2), directed=False)[1][F[:, 0]]; cav = np.zeros((len(s.at.V), 1)); o = sum(len(p.mesh.v) for p in s.at.parts[:i]); out = 0
        for q in np.unique(lab):
            u = np.unique(F[lab == q])
            if abs(hd.v[u, 0].mean()) < .02: cav[o + u] = 1
            else: out += int((lab == q).sum())
        sel = s.at.sel(i); y, x = s.at.iy[sel], s.at.ix[sel]; w = deep(s.at.vert(sel, s.at.V), s.at.vert(sel, s.at.N)[:, 1]) * s.at.vert(sel, cav)[:, 0]; s.rgb[y, x] = mixc(s.rgb[y, x], hexc(c), w); wv = wv * cav[o:o + len(hd.v), 0]; f = (wv[hd.f] > .5).all(1)
        sel = s.at.sel(P['teeth'][0]); y, x = s.at.iy[sel], s.at.ix[sel]; s.rgb[y, x] = s.rgb[y, x] * .60 + hexc(c) * .40
        sel = s.at.sel(P['tongue'][0]); y, x = s.at.iy[sel], s.at.ix[sel]; M = np.zeros((s.tex + 2, s.tex + 2), np.uint8); M[y + 1, x + 1] = 1; s.rgb[y, x] = hexc(c); D = cv2.distanceTransform(M, cv2.DIST_L2, 5)[1:-1, 1:-1]; q1 = np.unravel_index(D.argmax(), D.shape); r = [float(D[q1])]
        Y, X = np.mgrid[:s.tex, :s.tex]; D2 = np.where(np.hypot(Y - q1[0], X - q1[1]) > r[0] + 6, D, 0); q2 = np.unravel_index(D2.argmax(), D.shape); r.append(float(D2[q2])); k = np.hypot(y - q2[0], x - q2[1]) <= 6; s.rgb[y[k], x[k]] = hexc(tg)
        hp.uvp = hp.uvp.copy(); hp.uvp[f] = (q1[1] + .5, q1[0] + .5); tp = P['tongue'][1]; tp.uvp = np.broadcast_to(np.array([q2[1] + .5, q2[0] + .5]), tp.uvp.shape).copy(); s.log('입속', round(float(y0), 3), '한 점으로 모은 면', int(f.sum()), '목이라서 뺀 면', out, '점의 둘레(화소)', np.round(r, 1).tolist()); return s
    def export(s, tris=45000, lod=.25, height=None, note='', pack=True, quality=88, info=None):
        s.neck(); s.mouth(); img = bleed(s.rgb, s.at.ok, 12); p = WORK + 'out/' + s.id
        cv2.imwrite(p + '_map.png', (img[::-1, :, ::-1] * 255 + .5).astype(np.uint8)); g = s.glow.max() > 0
        if g: cv2.imwrite(p + '_glow.png', (bleed(s.glow, s.at.ok, 8)[::-1] * 255 + .5).astype(np.uint8))
        RG.write(p, RG.merge(s.pieces, s.rig, s.tex), s.rig, dict(id=s.id, height=height, tris=tris, lod=lod, quality=quality, tex=s.tex, note=note, **(info or {})), s.mats); s.log('내보내기')
        if pack:
            r = subprocess.run(['node', BD.ROOT + '/tools/pack.mjs', s.id], capture_output=True, text=True, encoding='utf8'); print(r.stdout.strip(), r.stderr.strip()[-1500:])
            if r.returncode: raise SystemExit(1)
            s.log('묶기')

def vrot(w):
    """보는 방향의 틀 (열: 오른쪽, 위, 보는 이 쪽)"""
    y, p = math.radians(w['yaw']), math.radians(w.get('pitch', 0)); d = A([math.sin(y) * math.cos(p), math.sin(p), math.cos(y) * math.cos(p)]); x = A([math.cos(y), 0, -math.sin(y)]); return np.stack([x, np.cross(d, x), d], 1)

def load_art(art, W=None, H=None):
    I = cv2.imread(art if os.path.isabs(art) else ART + art + '.png')[..., ::-1]
    if W and I.shape[:2] != (H, W): I = cv2.resize(I, (W, H), interpolation=cv2.INTER_AREA if I.shape[1] > W else cv2.INTER_CUBIC)
    return I.astype(F4) / 255
MASK = dict(thr=.075, hole=900)   # 종이색 옷을 입은 인물은 hole을 크게 둔다: 닫힌 윤곽 안은 모두 인물로 본다
def fig_mask(I, thr=None, least=.0015, hole=None):
    """배경과 다른 자리 (그림 속 인물의 윤곽)"""
    thr = MASK['thr'] if thr is None else thr; hole = MASK['hole'] if hole is None else hole
    H, W = I.shape[:2]; b = np.concatenate([I[:12].reshape(-1, 3), I[-12:].reshape(-1, 3), I[:, :12].reshape(-1, 3), I[:, -12:].reshape(-1, 3)]); bg = np.median(b, 0); m = (np.linalg.norm(cv2.GaussianBlur(I, (0, 0), 1.0) - bg, axis=2) > thr).astype(np.uint8); m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8)); n, L, st, _ = cv2.connectedComponentsWithStats(m, connectivity=8); k = st[:, 4] > least * H * W; k[0] = False; m = k[L]
    n, L, st, _ = cv2.connectedComponentsWithStats((~m).astype(np.uint8), connectivity=4); k = st[:, 4] < hole; k[0] = False; return m | k[L]
def runs(r, least=6):
    d = np.diff(np.r_[0, r.astype(np.int8), 0]); a, b = np.nonzero(d == 1)[0], np.nonzero(d == -1)[0]; k = b - a >= least; return a[k], b[k]
def runwarp(Mg, Ma, box, maxd=70, sig=(9, 3)):
    """줄마다 윤곽의 토막(팔·몸통·다리)을 짝지어 안내 그림의 x가 그림의 어디인지 구한다. 결과: box 안의 가로 옮김 (화소)"""
    x0, y0, x1, y1 = box; h, w = y1 - y0, x1 - x0; D, K = np.zeros((h, w), F4), np.zeros((h, w), F4); X = np.arange(w)
    for y in range(h):
        (a, b), (c, d) = runs(Mg[y0 + y, x0:x1]), runs(Ma[y0 + y, x0:x1])
        if not len(a) or len(a) != len(c): continue
        for i in range(len(a)):
            if not .6 < (d[i] - c[i]) / (b[i] - a[i]) < 1.7: continue
            q = X[a[i]:b[i]]; t = (q - a[i]) / max(b[i] - a[i] - 1, 1); D[y, a[i]:b[i]] = np.clip(c[i] + t * (d[i] - 1 - c[i]) - q, -maxd, maxd); K[y, a[i]:b[i]] = 1
    g = lambda z, s: cv2.GaussianBlur(z, (0, 0), sigmaX=s[1], sigmaY=s[0]); o, k = g(D * K, sig), g(K, sig); O, KK = o.copy(), k.copy(); m = 1.0
    for f in (3, 9): m *= .02; O += g(D * K, (sig[0] * f, sig[1] * f * 1.5)) * m; KK += g(K, (sig[0] * f, sig[1] * f * 1.5)) * m
    return O / np.maximum(KK, 1e-6)

def register(G, I, maxd=26):
    """안내 그림 G의 화소가 그림 I의 어디로 갔는지 (H, W, 2). 윤곽과 밝기의 큰 모양을 맞춘다"""
    H, W = G.shape[:2]; s = 2; g, i = (cv2.resize(x, (W // s, H // s), interpolation=cv2.INTER_AREA) for x in (G, I))
    def feat(a):
        bg = np.median(np.concatenate([a[:8].reshape(-1, 3), a[-8:].reshape(-1, 3), a[:, :8].reshape(-1, 3)]), 0); m = clamp(np.linalg.norm(a - bg, axis=2) * 4); L = lum(a); L = cv2.GaussianBlur(L, (0, 0), 1.2); mu = cv2.GaussianBlur(L, (0, 0), 24); sd = np.sqrt(np.maximum(cv2.GaussianBlur((L - mu) ** 2, (0, 0), 24), 1e-4)); return clamp(.5 + .20 * (L - mu) / sd) * .62 + m * .38
    a, b = (np.uint8(feat(x) * 255) for x in (g, i)); dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); dis.setFinestScale(1); dis.setPatchSize(12); dis.setPatchStride(4); dis.setVariationalRefinementAlpha(40.0); dis.setVariationalRefinementIterations(12)
    f = dis.calc(a, b, None); f = np.stack([cv2.medianBlur(f[..., k].astype(F4), 5) for k in (0, 1)], -1); f = cv2.GaussianBlur(f, (0, 0), 5.0); n = np.linalg.norm(f, axis=2, keepdims=True); f = f * np.minimum(1, (maxd / s) / np.maximum(n, 1e-6)); print('  맞춤: 옮긴 거리 가운데값 %.1f, 95%% %.1f 화소' % (np.median(n) * s, np.percentile(n, 95) * s)); return cv2.resize(f, (W, H), interpolation=cv2.INTER_LINEAR) * s

def voxfill(P, q, w, h, bk=None):
    """색 q(무게 w)를 3차원 격자에서 번지게 해 모든 점에서 읽는다. 결과: 색, 읽은 값이 있는지"""
    lo = P.min(0) - h * 1.5; n = np.ceil((P.max(0) - lo) / h).astype(int) + 3
    while n.prod() > 6e6: h *= 1.3; lo = P.min(0) - h * 1.5; n = np.ceil((P.max(0) - lo) / h).astype(int) + 3
    u = (P - lo) / h; i = u.astype(int); f = u - i; at = lambda i: (i[:, 0] * n[1] + i[:, 1]) * n[2] + i[:, 2]; k = at((u + .5).astype(int)); G = np.stack([np.bincount(k, w * (q[:, a] if a < 3 else 1), n.prod()) for a in range(4)], -1).reshape(*n, 4); m0 = G[..., 3][G[..., 3] > 0]
    if not len(m0): return q, np.zeros(len(P), bool)
    G /= max(np.percentile(m0, 60), 1e-6); out = np.zeros_like(G); m = 1.0
    for r in (.7, 1.2, 2, 3.5, 6, 10, 16):
        out += np.stack([ndi.gaussian_filter(G[..., a], r, mode='constant', truncate=2.5) for a in range(4)], -1) * m; m *= .05
    O = out.reshape(-1, 4); v = np.zeros((len(u), 4))
    for a in range(8): b = A([a >> 2 & 1, a >> 1 & 1, a & 1]); v += O[at(i + b)] * np.prod(np.where(b, f, 1 - f), 1)[:, None]
    return (v[:, :3] / np.maximum(v[:, 3:], 1e-12)).astype(F4), v[:, 3] > 1e-9

def deci(m, n):
    """면을 n 삼각형쯤으로 줄인다 (Blender 데시메이트). 무게는 다시 입혀야 한다"""
    import bpy
    k = len(tris(m)[0])
    if k <= n: return m
    c = m.copy(); c.n = None; o = to_obj('deci', c); d = o.modifiers.new('d', 'DECIMATE'); d.ratio = n / k; d.use_collapse_triangulate = True; dg = bpy.context.evaluated_depsgraph_get(); e = o.evaluated_get(dg); me = e.to_mesh(); v = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', v); v = SC.from_b(v.reshape(-1, 3))
    ct = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get('loop_total', ct); st = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get('loop_start', st); li = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', li); f = np.stack([li[st + np.minimum(i, ct - 1)] for i in range(4)], 1); uv = None
    if m.uv is not None: u = np.empty(len(me.loops) * 2, np.float32); me.uv_layers.active.data.foreach_get('uv', u); u = u.reshape(-1, 2); uv = np.stack([u[st + np.minimum(i, ct - 1)] for i in range(4)], 1)
    e.to_mesh_clear(); me0 = o.data; bpy.data.objects.remove(o); bpy.data.meshes.remove(me0); return Mesh(v, f, uv)

def strips(art, parts, name, drop=(), W=2720, H=1530):
    """원화 오른쪽에 조각들을 덧붙인 새 그림. parts: [dict(x=(왼쪽, 오른쪽), flip=뒤집을지, keep=남길 다각형들(없으면 통째로))], drop: 원래 자리에서 지울 다각형들
    돌려주는 값: 그림 자리, 새 너비, 조각마다 원래 x → 새 x 함수"""
    I = cv2.imread(ART + art + '.png'); I = cv2.resize(I, (W, H), interpolation=cv2.INTER_AREA if I.shape[1] > W else cv2.INTER_CUBIC) if I.shape[:2] != (H, W) else I; bg = np.median(np.concatenate([I[:12].reshape(-1, 3), I[-12:].reshape(-1, 3)]), 0).astype(np.uint8); B = I.copy(); L, fs, w = [], [], W
    for g in drop: cv2.fillPoly(B, [np.int32(g)], bg.tolist())
    for p in parts:
        x0, x1 = p['x']; J = B
        if p.get('keep'): m = np.zeros((H, W), np.uint8); [cv2.fillPoly(m, [np.int32(g)], 1) for g in p['keep']]; J = np.where(m[..., None] > 0, I, bg)
        q = J[:, x0:x1]; L.append(q[:, ::-1] if p.get('flip') else q); fs.append((lambda x, w=w, x1=x1: w + x1 - x) if p.get('flip') else (lambda x, w=w, x0=x0: w + x - x0)); w += x1 - x0
    J = np.concatenate([B] + L, 1); os.makedirs(WORK + 'art', exist_ok=True); path = WORK + 'art/' + name + '.png'; cv2.imwrite(path, J); return path, J.shape[1], fs
def flip_view(art, x0, x1, name, clean=(), thr=.045, W=2720, H=1530):
    """옆모습(x0..x1)을 좌우로 뒤집어 그림 오른쪽에 덧붙인 새 그림을 만든다 (반대쪽 옆모습). clean: 원래 그림의 다각형들 — 그 안의 금빛 무늬는 지운다
    돌려주는 값: 그림 자리, 새 너비, 원래 cx → 뒤집힌 cx 함수"""
    I = cv2.imread(art if os.path.isabs(art) else ART + art + '.png')
    if I.shape[:2] != (H, W): I = cv2.resize(I, (W, H), interpolation=cv2.INTER_AREA if I.shape[1] > W else cv2.INTER_CUBIC)
    P = I.copy()
    if len(clean):
        m = np.zeros((H, W), np.uint8)
        for q in clean: cv2.fillPoly(m, [np.int32(q)], 1)
        g = P[..., 2].astype(F4) / 255 - P[..., 0].astype(F4) / 255; b = cv2.GaussianBlur(g, (0, 0), 9); k = ((g > thr) | (g - b > .03)) & (m > 0); k = cv2.dilate(k.astype(np.uint8), np.ones((5, 5), np.uint8)); P = cv2.inpaint(P, k, 5, cv2.INPAINT_TELEA)
    J = np.concatenate([I, P[:, x0:x1][:, ::-1]], 1); os.makedirs(WORK + 'art', exist_ok=True); p = WORK + 'art/' + name + '.png'; cv2.imwrite(p, J); return p, J.shape[1], lambda cx: W + x1 - cx
