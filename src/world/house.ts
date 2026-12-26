import { rng } from '../core/math.ts';
import { Geo, type Tint, WHITE } from '../gfx/geo.ts';
import { KIT, LEAF } from '../gfx/layers.ts';
import { type Build, Frame } from './build.ts';
import { F, TOP } from './solids.ts';

export type House = { x: number; z: number; y: number; /** 앞면(+z)이 보는 방향 */ yaw: number; w: number; d: number; fl: number; roof: 'gable' | 'eave' | 'flat'; tint: Tint; rt: Tint; stone: boolean; seed: number; /** 옆집에 붙은 쪽 */ blindL?: boolean; blindR?: boolean; blindB?: boolean };
export const PASTEL: Tint[] = [[250, 242, 226], [247, 230, 196], [238, 208, 158], [240, 200, 178], [226, 232, 212], [212, 226, 236], [246, 216, 204], [240, 222, 168], [226, 186, 146], [252, 246, 236], [222, 206, 226]];
const RY = 0.62, FH = 3;
export const ridgeOf = (h: House) => (h.roof === 'flat' ? 0 : ((h.roof === 'gable' ? h.w : h.d) <= 4 ? 3.73 : (h.roof === 'gable' ? h.w : h.d) <= 6 ? 4.89 : 6) * RY);
const overOf = (W: number) => (W <= 4 ? 0.72 : W <= 6 ? 1.08 : 0.95), dropOf = (W: number) => (W <= 4 ? 0.42 : 0.62) * RY;
/** 지붕 기와는 있는 크기 가운데서 고른다 */
const roofLen = (W: number, L: number) => { const o = W <= 4 ? [4, 6, 8] : W <= 6 ? [6, 8, 10, 12, 14] : [8, 10, 12, 14]; return o.reduce((a, b) => (Math.abs(b - L) < Math.abs(a - L) ? b : a)); };

export function houseSolids(b: Build, h: House) {
  const top = h.y + h.fl * FH; b.sol.box(h.x, h.z, h.w, h.d, h.y - 4, top, h.yaw, F.climb);
  if (h.roof === 'flat') { const f = new Frame(h.x, top, h.z, h.yaw); for (const [x, z, w, d] of [[0, h.d / 2 - 0.15, h.w, 0.3], [0, -h.d / 2 + 0.15, h.w, 0.3], [h.w / 2 - 0.15, 0, 0.3, h.d], [-h.w / 2 + 0.15, 0, 0.3, h.d]]) { const p = f.p(x, 0, z); b.sol.box(p[0], p[2], w, d, top, top + 0.55, h.yaw, F.thin); } return; }
  const g = h.roof === 'gable', W = g ? h.w : h.d, L = g ? h.d : h.w; const ry = h.yaw + (g ? 0 : Math.PI / 2), y0 = top - dropOf(W), y2 = top + ridgeOf(h) + 0.05, w = W + overOf(W) * 2; b.sol.box(h.x, h.z, w, L, y0 - 0.1, y0 + 0.12, ry, F.climb, TOP.gable, y2);
  // 박공 벽 밖으로 나온 지붕 끝은 위에서만 디딘다. 밑에서는 벽을 타고 그대로 오른다
  for (const s of [-1, 1]) b.sol.box(h.x + Math.sin(ry) * s * (L / 2 + 0.23), h.z + Math.cos(ry) * s * (L / 2 + 0.23), w, 0.46, y0 - 0.1, y0 + 0.12, ry, F.over | F.ghost, TOP.gable, y2);
  const c = chimney(h); if (c) { const p = new Frame(h.x, 0, h.z, h.yaw).p(c[0], 0, c[1]); b.sol.box(p[0], p[2], 0.95, 0.95, top, top + c[2] + 1.5, h.yaw, 0); }
}
function chimney(h: House): [number, number, number] | null { if (h.roof === 'flat') return null; const r = rng(h.seed + 5); if (r() < 0.3) return null; const g = h.roof === 'gable', W = (g ? h.w : h.d) / 2, L = (g ? h.d : h.w) / 2, a = W * (0.35 + r() * 0.2) * (r() < 0.5 ? -1 : 1), q = (L - 1.4) * (r() * 1.6 - 0.8), y = ridgeOf(h) * (1 - Math.abs(a) / W) - 0.3; return g ? [a, q, y] : [q, a, y]; }

/** 가까이서 보는 집: 키트 부품 조립 */
export function houseNear(b: Build, h: House, g0: Geo, g1: Geo) {
  const k = b.k, r = rng(h.seed), f = new Frame(h.x, h.y, h.z, h.yaw), wood = h.tint, door = Math.floor(r() * (h.w / 2)), style = r(), thin = r() < 0.45, shut = r() < 0.75, st: Tint = [[196, 214, 190], [168, 190, 214], [226, 180, 160], [255, 255, 255]][Math.floor(r() * 4)] as Tint, sh = thin ? 'Thin' : 'Wide', rd = r() < 0.4 && !thin ? 'Round' : thin ? 'Round' : 'Flat';
  const side = (n: number, half: number, ry: number, blind: boolean, front: boolean, back: boolean) => {
    if (blind) { const c = Math.cos(ry), s = Math.sin(ry), P = (a: number, y: number) => f.p(a * c + half * s, y, -a * s + half * c), H = h.fl * FH; g0.quad(P(-n, 0), P(n, 0), P(n, H), P(-n, H), KIT.plaster, h.tint, 0, 0, n, H / 2); return; }
    for (let e = 0; e < h.fl; e++) for (let i = 0; i < n; i++) {
      const o = (i - (n - 1) / 2) * 2, c = Math.cos(ry), s = Math.sin(ry), m = f.at(o * c + half * s, e * FH, -o * s + half * c, ry), stone = h.stone && e === 0, base = stone ? 'Wall_UnevenBrick_' : 'Wall_Plaster_', isDoor = e === 0 && ((front && i === door) || (back && i === n - 1 - door)), q = r(), win = isDoor ? false : front || back ? q < 0.86 : q < 0.42;
      const T = stone ? WHITE : h.tint; const put = (name: string, t: Tint, set = 0) => g0.kit(k, name, m, t, set);
      if (isDoor) {
        // 벽의 구멍은 문짝보다 크다. 둘레는 문틀이 메우고, 창살 사이는 문 뒤에 댄 판이 막는다
        const D = (a: number, y: number, q: number) => [(o + a) * c + (half + q) * s, y, -(o + a) * s + (half + q) * c] as const, P = (a: number, y: number) => f.p(...D(a, y, -0.25));
        put(base + 'Door_Round', T); put(stone ? 'DoorFrame_Round_Brick' : 'DoorFrame_Round_WoodDark', WHITE); g0.kit(k, ['Door_1_Round', 'Door_4_Round', 'Door_8_Round'][Math.floor(style * 3)], f.at(...D(-0.515, 0, -0.12), ry), st); g0.quad(P(-0.72, 0), P(0.72, 0), P(0.72, 2.56), P(-0.72, 2.56), KIT.wood, [44, 34, 30]);
      }
      else if (win) { put(base + `Window_${sh}_${thin ? 'Round' : rd}`, T); put(`Window_${sh}_${thin ? 'Round1' : rd + '1'}`, WHITE); if (shut && (e > 0 || q > 0.4)) put(`WindowShutters_${sh}_${thin ? 'Round' : rd}_${q < 0.08 ? 'Closed' : 'Open'}`, st); if (front && e > 0 && q > 0.45) flowers(g0, g1, f, o, e * FH + 0.86, half + 0.17, ry, r() * 1e6); }
      else put(!stone && style > 0.55 && e > 0 ? 'Wall_Plaster_WoodGrid' : base + 'Straight', T);
    }
  };
  side(h.w / 2, h.d / 2, 0, false, true, false); side(h.w / 2, h.d / 2, Math.PI, !!h.blindB, false, true); side(h.d / 2, h.w / 2, Math.PI / 2, !!h.blindR, false, false); side(h.d / 2, h.w / 2, -Math.PI / 2, !!h.blindL, false, false); void wood;
  for (let e = 0; e < h.fl; e++) for (const [a, c] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) g0.kit(k, 'Corner_Exterior_Wood', f.at((a * h.w) / 2, e * FH, (c * h.d) / 2, 0, 1.35, 1, 1.35), WHITE);
  const top = h.fl * FH;
  if (h.roof === 'flat') flatRoof(b, h, g0, g1, f, top, r);
  else {
    const g = h.roof === 'gable', W = g ? h.w : h.d, L = g ? h.d : h.w, K = roofLen(W, L), ry = g ? 0 : Math.PI / 2, z = K === 6 && W === 4 ? 0 : 0; g0.kit(k, `Roof_RoundTiles_${W}x${K}`, f.at(0, top, z, ry, 1, RY, L / K), h.rt); for (const s of [0, Math.PI]) { const o = L / 2; g0.kit(k, `Roof_Front_Brick${W}`, f.at(Math.sin(ry + s) * o, top, Math.cos(ry + s) * o, ry + s, 1, RY, 1), h.tint); }
    const c = chimney(h); if (c) g0.kit(k, r() < 0.5 ? 'Prop_Chimney' : 'Prop_Chimney2', f.at(c[0], top + c[2] - 1.35, c[1], 0, 0.95, 0.95, 0.95), WHITE);
    if (W === 8 && !g && r() < 0.6) for (const o of L >= 12 ? [-L / 4, L / 4] : [0]) { const y = top + ridgeOf(h) * (1 - 2.9 / 4.98) - 0.18; g0.kit(k, 'Roof_Dormer_RoundTile', f.at(o, y, 2.9 - 0.4, -Math.PI / 2, 1, 0.86, 0.9), h.rt); }
  }
  // 발코니
  if (h.fl > 1 && r() < 0.42) { const e = 1 + Math.floor(r() * (h.fl - 1)), n = Math.max(1, Math.floor(h.w / 2) - 1 - Math.floor(r() * 2)), y = e * FH; f.box(g0, 0, y - 0.14, h.d / 2 + 0.55, n * 2, 0.14, 1.1, KIT.wood, [150, 120, 96], 2, 0, 63); for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * 2; g0.kit(k, 'Balcony_Cross_Straight', f.at(o, y, h.d / 2), WHITE); } for (const s of [-1, 1]) f.box(g0, s * (n - 0.06), y - 0.05, h.d / 2 + 0.52, 0.09, 1.02, 1.04, KIT.wood, [170, 136, 110], 2); }
  // 담쟁이
  if (r() < 0.3) { const v = ['Prop_Vine1', 'Prop_Vine2', 'Prop_Vine5'][Math.floor(r() * 3)], q = Math.abs(Math.sin(h.x * 12.9 + h.z * 78.2) * 437.5) % 1, ivy: Tint = q < 0.3 ? [132, 34, 16] : q < 0.5 ? [120, 84, 18] : [30 + Math.round(q * 30), 62 + Math.round(q * 26), 18]; for (let i = 0; i < 3; i++) g1.kit(k, v, f.at((r() - 0.5) * (h.w - 2), top - 1.5 - i * 1.4, h.d / 2 + 0.1, 0, 1.3, 1.2, 1), ivy, 1); }
  // 문 앞의 살림
  if (r() < 0.5) { const n = ['Barrel', 'Bench', 'Crate_Wooden', 'FarmCrate_Apple', 'Bucket_Wooden_1', 'Vase_2'][Math.floor(r() * 6)]; const kk = b.k.pieces.has(n) ? n : 'Barrel'; g0.kit(k, kk, f.at((door > h.w / 4 ? -1 : 1) * (h.w / 2 - 1.1), 0, h.d / 2 + 0.55, kk === 'Bench' ? 0 : r() * 6), WHITE); }
}
function flatRoof(b: Build, h: House, g0: Geo, g1: Geo, f: Frame, top: number, r: ReturnType<typeof rng>) {
  f.box(g0, 0, top - 0.02, 0, h.w, 0.06, h.d, KIT.cobble, [214, 190, 170], 2.4, 0, 16); const t: Tint = h.tint; for (const [x, z, w, d] of [[0, h.d / 2 - 0.13, h.w + 0.2, 0.34], [0, -h.d / 2 + 0.13, h.w + 0.2, 0.34], [h.w / 2 - 0.13, 0, 0.34, h.d], [-h.w / 2 + 0.13, 0, 0.34, h.d]]) { f.box(g0, x, top, z, w, 0.46, d, KIT.plaster, t); f.box(g0, x, top + 0.46, z, w + 0.1, 0.09, d + 0.1, KIT.ashlar, [226, 214, 196]); }
  const put = (n: string, x: number, z: number, y = 0, s = 1) => g0.kit(b.k, n, f.at(x, top + 0.04 + y, z, r() * 6, s, s, s), WHITE); if (r() < 0.8) put('Barrel', h.w / 2 - 1, h.d / 2 - 1); if (r() < 0.7) put('Crate_Wooden', -h.w / 2 + 1, -h.d / 2 + 1.1); if (r() < 0.5) put('Bench', 0, -h.d / 2 + 0.9);
  for (let i = 0; i < 3; i++) { const x = (r() - 0.5) * (h.w - 1.6), z = h.d / 2 - 0.75; f.box(g0, x, top, z, 0.7, 0.42, 0.42, KIT.brick, [226, 160, 126], 1); g1.kit(b.k, 'Clover_1', f.at(x, top + 0.4, z, r() * 6, 0.62, 0.62, 0.62), WHITE, 1); }
}
/** 창가의 꽃 상자 */
function flowers(g0: Geo, g1: Geo, f: Frame, o: number, y: number, half: number, ry: number, seed: number) {
  const r = rng(seed), c = Math.cos(ry), s = Math.sin(ry), P = (a: number, h: number, q: number) => f.p(o * c + a * c + (half + q) * s, y + h, -(o * s + a * s) + (half + q) * c), p = P(0, 0, 0.12); g0.box(p[0], p[1], p[2], 1.3, 0.2, 0.24, f.yaw + ry, KIT.wood, [176, 130, 100], 2, 31); const kind = Math.floor(r() * 3);
  for (let i = 0; i < 9; i++) { const a = (i / 8 - 0.5) * 1.2, h = 0.2 + r() * 0.16, q = 0.05 + r() * 0.16, e = 0.1 + r() * 0.05, uv = [[0, 0.5, 0.5, 1], [0.5, 0.52, 1, 1], [0, 0, 0.5, 0.45]][kind]; g1.quad(P(a - e, h - e, q + 0.03), P(a + e, h - e, q + 0.03), P(a + e, h + e, q), P(a - e, h + e, q), LEAF.flowers, WHITE, uv[0], uv[3], uv[2], uv[1]); }
  for (let i = 0; i < 6; i++) { const a = (r() - 0.5) * 1.2, e = 0.16; g1.quad(P(a - e, 0.06, 0.2), P(a + e, 0.06, 0.2), P(a + e, 0.36, 0.12), P(a - e, 0.36, 0.12), LEAF.plants, WHITE, 0.02, 0.98, 0.32, 0.56); }
}
const TB: Tint = [206, 168, 138];
/** 멀리서 보는 집: 상자와 비탈, 창은 네모 하나씩 */
export function houseFar(h: House, g: Geo) {
  const f = new Frame(h.x, h.y, h.z, h.yaw), H = h.fl * FH, r = rng(h.seed), W2 = h.w / 2, D2 = h.d / 2, shut: Tint = [[150, 170, 140], [120, 146, 176], [186, 130, 104], [150, 110, 84]][Math.floor(r() * 4)] as Tint; f.box(g, 0, -1, 0, h.w, H + 1, h.d, KIT.plaster, [h.tint[0] * 0.95, h.tint[1] * 0.94, h.tint[2] * 0.92], 2, 0, 15); if (h.stone) f.box(g, 0, 0, 0, h.w + 0.06, FH, h.d + 0.06, KIT.uneven, WHITE, 2, 0, 15);
  const face = (n: number, half: number, ry: number, dens: number) => { const c = Math.cos(ry), s = Math.sin(ry), P = (a: number, y: number, q: number) => f.p(a * c + (half + q) * s, y, -a * s + (half + q) * c); for (let e = 0; e < h.fl; e++) for (let i = 0; i < n; i++) { if (r() > dens) continue; const o = (i - (n - 1) / 2) * 2, y = e * FH; g.quad(P(o - 0.45, y + 1, 0.05), P(o + 0.45, y + 1, 0.05), P(o + 0.45, y + 2.5, 0.05), P(o - 0.45, y + 2.5, 0.05), KIT.glass, WHITE); if (dens > 0.6) for (const q of [-1, 1]) g.quad(P(o + q * 0.68 - 0.22, y + 1, 0.07), P(o + q * 0.68 + 0.22, y + 1, 0.07), P(o + q * 0.68 + 0.22, y + 2.5, 0.07), P(o + q * 0.68 - 0.22, y + 2.5, 0.07), KIT.wood, shut, 0, 0, 0.2, 0.2); } for (let e = 1; e <= h.fl; e++) g.quad(P(-n, e * FH - 0.24, 0.06), P(n, e * FH - 0.24, 0.06), P(n, e * FH + 0.16, 0.06), P(-n, e * FH + 0.16, 0.06), KIT.wood, TB, 0, 0.02, n, 0.2); const y0 = h.stone ? FH : 0; for (let i = 0; i <= n; i++) { const o = (i - n / 2) * 2, e = i === 0 || i === n ? 0.16 : 0.1; g.quad(P(o - e, y0, 0.055), P(o + e, y0, 0.055), P(o + e, H, 0.055), P(o - e, H, 0.055), KIT.wood, TB, 0, 0.02, 0.1, 0.2); } };
  face(h.w / 2, D2, 0, 0.88); if (!h.blindB) face(h.w / 2, D2, Math.PI, 0.8); if (!h.blindR) face(h.d / 2, W2, Math.PI / 2, 0.4); if (!h.blindL) face(h.d / 2, W2, -Math.PI / 2, 0.4);
  if (h.roof === 'flat') { f.box(g, 0, H - 0.1, 0, h.w + 0.1, 0.6, h.d + 0.1, KIT.plaster, h.tint, 2, 0, 15); f.box(g, 0, H - 0.02, 0, h.w, 0.04, h.d, KIT.cobble, [214, 190, 170], 2.4, 0, 16); return; }
  const G = h.roof === 'gable', W = G ? h.w : h.d, L = (G ? h.d : h.w) / 2 + 0.5, o = W / 2 + overOf(W), d = dropOf(W), R = ridgeOf(h), P = (a: number, y: number, z: number) => (G ? f.p(a, H + y, z) : f.p(z, H + y, -a)), sl = Math.hypot(o, R + d) / 4.17; for (const s of [1, -1]) { g.quad(P(s * o, -d, s * L), P(s * o, -d, -s * L), P(0, R, -s * L), P(0, R, s * L), KIT.tiles, h.rt, 0, 0, (L * 2) / 4.17, -sl); g.quad(P(s * o, -d - 0.12, -s * L), P(s * o, -d - 0.12, s * L), P(0, R - 0.2, s * L), P(0, R - 0.2, -s * L), KIT.wood, [150, 116, 92], 0, 0.1, 2, 0.2); }
  for (const s of [1, -1]) { const a = P(-s * W / 2, 0, s * (L - 0.5)), c = P(s * W / 2, 0, s * (L - 0.5)), e = P(0, R - 0.1, s * (L - 0.5)); g.poly([a, c, e], KIT.plaster, h.tint, (q) => [q[0] + q[2], q[1] / 2]); }
  const c = chimney(h); if (c) f.box(g, c[0], H + c[2] - 0.2, c[1], 0.8, 1.6, 0.8, KIT.brick, WHITE, 3);
}
/** 그림자용: 벽과 지붕을 조금 안쪽으로 */
function houseShade(h: House, g: Geo) {
  const f = new Frame(h.x, h.y, h.z, h.yaw), H = h.fl * FH, G = h.roof === 'gable', W = G ? h.w : h.d, L = (G ? h.d : h.w) / 2; f.box(g, 0, -0.5, 0, h.w - 0.24, H + (h.roof === 'flat' ? 0.86 : 0.4), h.d - 0.24, KIT.plaster, WHITE, 2, 0, 31); if (h.roof === 'flat') return;
  const o = W / 2 + overOf(W) - 0.06, d = dropOf(W) + 0.2, R = ridgeOf(h) - 0.26, P = (a: number, y: number, z: number) => (G ? f.p(a, H + y, z) : f.p(z, H + y, -a)); for (const s of [1, -1]) g.quad(P(s * o, -d, s * (L + 0.4)), P(s * o, -d, -s * (L + 0.4)), P(0, R, -s * (L + 0.4)), P(0, R, s * (L + 0.4)), 0, WHITE); for (const s of [1, -1]) g.poly([P(-s * W / 2, 0, s * (L - 0.14)), P(s * W / 2, 0, s * (L - 0.14)), P(0, R - 0.1, s * (L - 0.14))], 0, WHITE, () => [0, 0]);
  const c = chimney(h); if (c) f.box(g, c[0], H + c[2] - 0.2, c[1], 0.7, 1.6, 0.7, 0, WHITE, 3);
}
/** 충돌, 먼 모습, 가까운 모습을 한꺼번에 등록 */
export function addHouse(b: Build, h: House, chunk: string) { houseSolids(b, h); const c = b.chunk(chunk, h.x, h.z, Math.max(h.w, h.d) / 2 + 1); houseFar(h, c.far); houseShade(h, c.shade); c.items.push((g0, g1) => houseNear(b, h, g0, g1)); }
