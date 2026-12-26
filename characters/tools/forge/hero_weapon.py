"""주인공의 무기 — 지휘봉이 자라난 가는 세검. 원점은 쥐는 자리, 칼날은 +Y, 손가락을 지키는 고리는 +X"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from char import *

def GOLD(T):
    """오래된 금: 위를 보는 면은 밝고, 옆은 붓으로 눌러 어둡다"""
    r = T.ch.plain(T, '#a67c36', lo='#3f2a14', hi='#f0d592', k=.20, ao=1.0, cvk=1.4, top=.0, f=1.6); a = n3(T.N * A((1.0, 1.0, 1.0)) + T.P * 9, 2.3, 5); s = strokes(T.P, T.N, (0, 1, 0), 2.0, 8, 6.0, 120)
    r = mixc(r, hexc('#4b3218'), smooth(.56, .30, a + s * .10) * .62); return mixc(r, hexc('#fbe9b4'), smooth(.62, .80, a + s * .12) * .75)
def build():
    ch = Char('hero_weapon', None, tex=1024, dist=.03); add = ch.add
    # ── 칼날: 둥근 지휘봉이 납작한 칼날로 바뀐다 ──
    y0, y1 = .118, .943; n = 16; t = np.linspace(0, 1, n); t = np.r_[t[:-1] * .965, [.985, 1.0]]; y = lerp(y0, y1, t); r = np.interp(t, [0, .45, .965, 1], [.0112, .0088, .0050, .0004]); k = smooth(.40, .56, t); flat = lerp(1.0, .42, k); wide = lerp(1.0, 1.28, k)
    a = np.linspace(0, TAU, 13)[:-1] + math.pi / 12 * 0; sec = np.stack([np.cos(a), np.sin(a)], 1); dia = sec / (np.abs(sec).sum(1, keepdims=True)); S = lerp(sec[None], dia[None] * 1.12, k[:, None, None]); P = np.stack([0 * y, y, 0 * y], 1)
    m = sweep(P, r * wide, r * flat, sec=S, up=(0, 0, 1), cap=(False, True)); m.attr['t'] = lin01(m.v[:, 1], y0, y1); add('blade', m, blade, dens=1.5, glb='glow_blade')
    # ── 코르크 손잡이 ──
    prof = [(.0095, -.078), (.0150, -.072), (.0178, -.060), (.0186, -.046), (.0178, -.028), (.0158, -.006), (.0138, .016), (.0126, .040), (.0124, .066), (.0122, .084)]; add('grip', lathe(prof, 18), cork, dens=1.1)
    add('pommel', join([ball((0, -.0935, 0), .0118, 14), ring(-.0805, .0118, .0042), ring(.0855, .0138, .0036), ring(.0925, .0128, .0028), ring(.1155, .0136, .0036)]), GOLD, dens=1.0)
    # ── 진홍 끈 ──
    a = np.linspace(0, TAU * 4.5, 80); h = sweep(np.stack([np.cos(a) * .0128, lerp(.0965, .1115, a / a[-1]) + .0016 * np.sin(a * .5 + 1), np.sin(a) * .0128], 1), .0024, n=6); e = sweep(spline([(.012, .108, .004), (.020, .112, .006), (.034, .116, .004), (.050, .122, .007), (.066, .120, .004)], 12), np.linspace(.0024, .0019, 12), n=6); add('cord', join([h, e]), dict(c='#7f2429', lo='#3d1018', hi='#c04a42', k=.2), dens=.9)
    # ── 높은음자리표 날밑: 한 줄의 납작한 금띠 ──
    px = [(598, 1096), (572, 1068), (561, 1030), (580, 996), (622, 984), (668, 1000), (695, 1046), (688, 1100), (650, 1140), (600, 1148), (545, 1122), (505, 1070), (488, 1008), (500, 950), (540, 892), (600, 846), (662, 802), (697, 752), (700, 712), (676, 700), (644, 724), (620, 778), (611, 850), (613, 940), (620, 1050), (628, 1150), (631, 1216), (616, 1262), (582, 1282), (548, 1268), (533, 1236)]
    G = A([[(yy - 1000) / 2285 * .84, (xx - 604) / 2285 * .84 + .0925] for xx, yy in px]); z = np.interp(np.arange(len(G)), [0, 4, 8, 12, 16, 20, 24, 30], [.004, .015, .017, .016, .005, -.004, -.0165, -.006]); P = spline(np.c_[G, z], 78); T = norm(np.gradient(P, axis=0)); w = np.interp(np.linspace(0, 1, 78), [0, .08, .30, .42, .55, .72, .95, 1], [.0024, .0050, .0078, .0088, .0070, .0044, .0040, .0036]); X = norm(np.cross((0, 0, 1.0), T)); clef = sweep(P, w, .0032, sec=ellipse(8, 2.4), fr=(T, X, np.cross(T, X)))
    dot = ball((*((A((1226, 553)) - (1000, 604)) / 2285 * .84 + (0, .0925)), -.005), .0085, 10)
    # 손가락을 지키는 활: 자루 끝에서 음자리표의 왼쪽 배로
    bow = spline([(.0105, -.0805, .0), (.030, -.074, .001), (.050, -.050, .003), (.0585, -.016, .006), (.0560, .018, .011), (.041, .043, .015), (.022, .0515, .016)], 26); q = norm(np.gradient(bow, axis=0)); X = norm(np.cross((0, 0, 1.0), q)); bw = sweep(bow, np.interp(np.linspace(0, 1, 26), [0, .5, 1], [.0040, .0074, .0066]), .0030, sec=ellipse(8, 2.4), fr=(q, X, np.cross(q, X)))
    # 손등 쪽을 도는 고리
    a = np.linspace(0, TAU, 33)[:-1]; R = np.stack([np.cos(a) * .040 + .004, .084 + .012 * np.cos(a), np.sin(a) * .046], 1); rg = sweep(R, .0032, .0024, n=7, closed=True, up=(0, 1, 0)); br = join([sweep(A([(0, .0855, s * .011), (0, .0850, s * .046)]), .0024, n=6) for s in (1, -1)])
    add('guard', join([clef, dot, bw]), GOLD, dens=1.15); add('ring', join([rg, br]), GOLD, dens=.9, lod=.6)
    ch.mats['glow_blade'] = dict(emissive='#a98f5e', rough=.5); return ch

def lin01(x, a, b): return clamp((x - a) / (b - a))
def ball(c, r, n=12):
    a = np.linspace(-math.pi / 2, math.pi / 2, max(n // 2 + 1, 5)); m = lathe([(max(math.cos(x) * r, 1e-5), math.sin(x) * r) for x in a], n); m.v = m.v + A(c, float); return m
def ring(y, r, h): return lathe([(r * .8, y - h), (r, y - h * .7), (r * 1.06, y), (r, y + h * .7), (r * .8, y + h)], 18)
def blade(T):
    """상아색 봉 → 빛나는 옅은 금빛 칼날"""
    t = T.a('t'); st = strokes(T.P, T.N, (0, 1, 0), 1.3, 3, 9.0, 120); a = np.arctan2(T.P[:, 2], T.P[:, 0]); e = smooth(.46, .60, t + .055 * np.cos(a) + .02 * st); iv = mixc(np.broadcast_to(hexc('#e9dfc6'), (len(t), 3)), hexc('#b9a684'), clamp(-st * .55 + .12 + .35 * smooth(.2, -.8, T.N[:, 0]))); iv = mixc(iv, hexc('#fffaf0'), clamp(st * .6)); g = mixc(np.broadcast_to(hexc('#f2d48c'), (len(t), 3)), hexc('#c79a45'), clamp(-st * .5 + .2 * (T.N[:, 0] < 0))); g = mixc(g, hexc('#fff4cf'), clamp(st * .6 + smooth(.004, .0, np.abs(T.P[:, 2]) * 0 + .002) * 0)); c = iv * (1 - e)[:, None] + g * e[:, None]; return mixc(c, hexc('#fff8e2'), smooth(.80, 1.0, t) * .6)
def cork(T):
    r = T.ch.plain(T, '#a9713f', lo='#5d3519', hi='#dba873', k=.12, d=(0, 1, 0), ao=.8); g = fbm(T.P * A((1.0, .38, 1.0)), 230, 4, 2); q = fbm(T.P * A((.6, 2.2, .6)), 120, 9, 2); r = mixc(r, hexc('#4a2a16'), smooth(.64, .74, g) * .75); return mixc(r, hexc('#c99058'), smooth(.60, .75, q) * .35)

if __name__ == '__main__':
    mode = (sys.argv[sys.argv.index('--') + 1:] or ['look'])[0]; reset(); ch = build(); ch.log('면', sum(ch.tri_count().values()), ch.tri_count()); ch.cull(dist=.05); ch.atlas(ao_size=1024); ch.base()
    if mode == 'look':
        ims = []
        for nm, at, size, w, h, vs in (('weapon1', (0, .42, 0), 1.12, 420, 900, (0, 90)), ('weapon2', (0, .05, 0), .34, 700, 900, (0, 90, 35, 180))): ch.look(nm, vs, at=at, size=size, w=w, h=h)
    else: ch.export(tris=3600, lod=.3, height=1.05, note='지휘봉 세검')
