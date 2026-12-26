import { KIT } from '../gfx/layers.ts';
import { type Build, Frame } from './build.ts';
import { beam, GOLD, STONE, TIMBER, WARM } from './parts.ts';
import { F, TOP } from './solids.ts';

export type Tower = { id: string; x: number; y: number; z: number; /** 도약대 끝 */ perch?: { x: number; y: number; z: number; yaw: number; hay: { x: number; y: number; z: number } } };
export const TOPS: Record<string, Tower> = {};
/** 전망대 꼭대기마다 소리굽쇠 받침과, 가장 가까운 건초를 향한 도약대를 놓는다 */
export function buildPerches(b: Build) {
  for (const id in b.towers) {
    const t = b.towers[id], T: Tower = (TOPS[id] = { id, x: t.x, y: t.y, z: t.z }), g = b.s(t.x, t.z); g.cyl(t.x, t.y, t.z, 0.62, 0.5, 0.5, 10, KIT.ashlar, STONE, 2, 1); g.cyl(t.x, t.y + 0.5, t.z, 0.56, 0.56, 0.1, 10, KIT.metal, GOLD, 2, 1); b.sol.cyl(t.x, t.z, 0.56, t.y, t.y + 0.6, 0);
    let best = 1e9; const near = b.hay.filter((h) => t.y - h.y > 6).map((h) => ({ h, d: Math.hypot(h.x - t.x, h.z - t.z) })).filter((q) => q.d < 27).sort((p, q) => p.d - q.d); void best;
    for (const { h, d } of near) {
      const ux = (h.x - t.x) / d, uz = (h.z - t.z) / d; let e = 0, top = t.y; for (let s = 0.8; s < 9; s += 0.1) { const f = b.sol.floor(t.x + ux * s, t.z + uz * s, t.y + 3, 0.02); if (f.y < t.y - 3) break; e = s; top = Math.max(top, f.y); } if (e > 7 || top - t.y > 2.4) continue;
      const H = Math.max(0.2, top - t.y + 0.06), yaw = Math.atan2(ux, uz), f = new Frame(t.x, t.y, t.z, yaw), end = e + 1.9, r1 = e - 0.55, r0 = Math.max(0.75, r1 - H * 1.45), G2 = b.s(t.x + ux * e, t.z + uz * e); if (e - 0.55 < 0.9) continue;
      // 오르막 판자, 허공으로 뻗은 널
      const P = (a: number, h2: number, q: number) => f.p(a, h2, q); G2.quad(P(-0.42, 0.02, r0), P(0.42, 0.02, r0), P(0.42, H, r1), P(-0.42, H, r1), KIT.wood, WARM, 0, 0, 0.8, 2); G2.quad(P(0.42, 0.02, r0), P(0.42, 0.02, r1), P(0.42, H, r1), P(0.42, H, r1), KIT.wood, TIMBER, 0, 0, 1, 1); G2.quad(P(-0.42, 0.02, r1), P(-0.42, 0.02, r0), P(-0.42, H, r1), P(-0.42, H, r1), KIT.wood, TIMBER, 0, 0, 1, 1);
      f.box(G2, 0, H - 0.12, (r1 + end) / 2, 0.84, 0.12, end - r1, KIT.wood, WARM); for (const s of [-0.32, 0.32]) beam(G2, P(s, H - 0.2, r1 - 0.1), P(s, H - 0.2, end - 0.1), 0.12, 0.14, KIT.wood, TIMBER); beam(G2, P(0, H - 0.25, end - 0.5), P(0, H - 1.7, e + 0.05), 0.14, 0.14, KIT.wood, TIMBER); f.box(G2, 0, H - 0.16, end + 0.02, 0.92, 0.2, 0.08, KIT.metal, GOLD);
      // 끝에 앉은 금빛 새 두 마리
      for (const s of [-0.34, 0.34]) { beam(G2, P(s, H + 0.12, end - 0.24), P(s, H + 0.2, end + 0.02), 0.12, 0.14, KIT.metal, GOLD); beam(G2, P(s, H + 0.2, end), P(s, H + 0.34, end + 0.08), 0.08, 0.08, KIT.metal, GOLD); beam(G2, P(s, H + 0.12, end - 0.24), P(s, H + 0.06, end - 0.46), 0.09, 0.04, KIT.metal, GOLD); }
      const m = P(0, 0, (r0 + r1) / 2); b.sol.box(m[0], m[2], 0.9, r1 - r0, t.y - 0.05, t.y, yaw, 0, TOP.ramp, t.y + H); const n = P(0, 0, (r1 + end) / 2); b.sol.box(n[0], n[2], 0.84, end - r1, t.y + H - 0.2, t.y + H, yaw, F.thin); const q = P(0, H, end - 0.42); T.perch = { x: q[0], y: q[1], z: q[2], yaw, hay: h }; best = d; break;
    }
  }
}
