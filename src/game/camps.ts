import type { Foe } from '../combat/foe.ts';
import { COL } from '../gfx/vfx.ts';
import type { App } from './app.ts';
import type { LineId } from './lines.ts';

/** 무음병 진영. foes: [종류, dx, dz, 우두머리] · top이면 구조물 꼭대기에 선다 */
export type Camp = { id: string; x: number; z: number; top?: boolean; foes: [string, number, number, boolean?][]; /** 이 단계부터 */ from?: string };
export const CAMPS: Camp[] = [
  // 초원
  { id: 'm_fork', x: -14, z: 340, foes: [['husk', 0, 0], ['husk', 4, 3], ['crow', 2, -4]] }, { id: 'm_bridge', x: -196, z: 352, foes: [['lancer', 0, 0], ['husk', 5, 2], ['husk', 4, -4]] }, { id: 'm_farm', x: 74, z: 296, foes: [['husk', 0, 0], ['husk', -4, 3], ['husk', 3, 5]] },
  { id: 'm_road', x: 152, z: 262, foes: [['lancer', 0, 0], ['metronome', 5, 4], ['husk', -4, 2]] }, { id: 'm_mesa', x: 196, z: 520, top: true, foes: [['crow', 0, 0], ['crow', 4, 3], ['husk', -3, -2, true]] }, { id: 'm_west', x: -318, z: 330, foes: [['husk', 0, 0], ['husk', 5, -2], ['crow', -4, 2]] },
  // 도시
  { id: 't_south', x: 268, z: 150, foes: [['husk', 0, 0], ['husk', 3, 6], ['lancer', 0, -6]] }, { id: 't_low', x: 320, z: 62, foes: [['husk', 0, 0], ['husk', 0, 6], ['metronome', 0, -7]] }, { id: 't_square', x: 372, z: 104, foes: [['brute', 0, 0], ['husk', 6, 3], ['husk', -6, 3]] },
  { id: 't_upper', x: 414, z: 62, foes: [['lancer', 0, 0], ['lancer', 0, 7], ['crow', 0, -6]] }, { id: 't_north', x: 414, z: -58, foes: [['brute', 0, 0], ['crow', 4, 4], ['crow', -4, 4]] }, { id: 't_harbor', x: 262, z: -20, foes: [['husk', 0, 0, true], ['husk', 0, 5], ['crow', 0, -5]] },
  // 숲
  { id: 'f_gate', x: -424, z: 200, foes: [['husk', 0, 0], ['lancer', 5, 3], ['husk', -4, 4]] }, { id: 'f_path', x: -462, z: 66, foes: [['metronome', 0, 0], ['metronome', 6, 4], ['husk', -4, 3]] }, { id: 'f_camp', x: -500, z: -72, foes: [['brute', 0, 0], ['husk', 5, 5], ['husk', 5, -5]] }, { id: 'f_bridge', x: -372, z: -66, foes: [['crow', 0, 0], ['crow', 5, 2], ['lancer', 4, -3]] },
  // 북쪽 길과 빙하
  { id: 'n_gate', x: -256, z: -208, foes: [['lancer', 0, 0], ['lancer', 5, 4], ['husk', -4, 3]] }, { id: 'n_road', x: -40, z: -262, foes: [['brute', 0, 0], ['metronome', 6, 3]] }, { id: 'g_climb', x: -262, z: -400, foes: [['crow', 0, 0], ['crow', 5, 2], ['lancer', 2, -4]] }, { id: 'g_ice', x: 6, z: -582, foes: [['lancer', 0, 0], ['lancer', 6, 4], ['brute', 4, -6]] },
  // 섬과 성
  { id: 'i_shore', x: 36, z: 20, foes: [['husk', 0, 0], ['husk', -3, 6], ['crow', -5, -6]] }, { id: 'c_road', x: 486, z: -190, foes: [['husk', 0, 0], ['lancer', 4, 5], ['husk', -4, 5], ['metronome', 0, 9]] }, { id: 'c_turn', x: 474, z: -318, foes: [['brute', 0, 0], ['brute', 6, 6]] }, { id: 'c_gate', x: 420, z: -345, foes: [['lancer', 0, 4, true], ['lancer', 0, -4, true], ['metronome', 6, 0]] },
];
type Live = { c: Camp; foes: Foe[]; busy: boolean; hot: boolean };
/** 가까워지면 세우고 멀어지면 거둔다. 모두 풀어 주면 그 자리는 되찾은 땅이 된다 */
export class Camps {
  a: App; live = new Map<string, Live>(); private t = 0; off = true;
  constructor(a: App) { this.a = a; }
  cleared(id: string) { return this.a.save.camps.includes(id); }
  /** 둘레에서 설 수 있는 자리를 찾는다 */
  spot(x: number, z: number, y: number | null) { const w = this.a.game.world, S = w.build.sol; for (let r = 0; r < 9; r += 0.8) for (let i = 0; i < (r ? 9 : 1); i++) { const a = (i / 9) * 6.283 + r, X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r, g = y ?? w.ground.at(X, Z) + 2.4, f = S.floor(X, Z, g, 0); if (f.y < 0.1 || g - f.y > 3.6) continue; const p = { x: X, y: f.y, z: Z }; if (S.push(p, 0.7, 1.9, 0.5)) continue; if (Math.abs(S.floor(X + 0.9, Z, f.y + 1, 0).y - f.y) > 0.9 || Math.abs(S.floor(X, Z + 0.9, f.y + 1, 0).y - f.y) > 0.9) continue; return { x: X, y: f.y, z: Z }; } return null; }
  async rise(c: Camp) {
    const F = this.a.game.fight, L: Live = { c, foes: [], busy: true, hot: false }; this.live.set(c.id, L); const top = c.top ? this.a.game.world.build.sol.floor(c.x, c.z, 400, 0).y + 1 : null;
    for (const [id, dx, dz, el] of c.foes) { const s = this.spot(c.x + dx, c.z + dz, top); if (!s) continue; const f = await F.spawn(id, s.x, s.z, Math.random() * 6.28, { y: s.y + 1.2, elite: el }); if (!this.live.has(c.id)) { F.remove(f); return; } f.onDie = () => this.fell(L); L.foes.push(f); } for (const f of L.foes) f.group = L.foes; L.busy = false;
  }
  private fell(L: Live) { if (L.foes.some((f) => f.alive)) return; const a = this.a, g = a.game; if (!a.save.camps.includes(L.c.id)) a.save.camps.push(L.c.id); this.live.delete(L.c.id); g.sfx.fanfare(); g.vfx.ring(g.pl.p, 1, 16, 1.6, COL.gold, 1); g.fight.heal(30); a.pulse(g.pl.p.x, g.pl.p.z, 34); a.ui.toast('침묵을 걷어 냈습니다', `무음병 진영 ${a.save.camps.length} / ${CAMPS.length}`, a.ui.icon('b', 1)); a.barks.think('camp-' + L.c.id, [`camp_clear_${String(((a.save.camps.length - 1) % 8) + 1).padStart(2, '0')}` as LineId]); a.check(); a.commit(); }
  /** 조율한 소리가 닿은 진영은 싸우지 않고도 풀려난다 */
  wash(x: number, z: number, r: number) {
    const a = this.a; let n = 0; for (const c of CAMPS) { const d = Math.hypot(c.x - x, c.z - z); if (d > r || this.cleared(c.id) || (c.from && !a.story.past(c.from))) continue; n++; a.save.camps.push(c.id); const L = this.live.get(c.id); this.live.delete(c.id); if (L) for (const f of L.foes) { f.onDie = null; void a.wait(0.4 + Math.hypot(f.p.x - x, f.p.z - z) * 0.05).then(() => { if (f.alive && !f.gone) f.die(null, 0); }); } } return n;
  }
  clear() { for (const L of this.live.values()) for (const f of L.foes) if (!f.gone) this.a.game.fight.remove(f); this.live.clear(); }
  update(dt: number) {
    if (this.off || (this.t -= dt) > 0) return; this.t = 0.5; const p = this.a.game.pl.p; if (this.a.game.fight.boss) return;
    for (const c of CAMPS) { const d = Math.hypot(p.x - c.x, p.z - c.z), L = this.live.get(c.id); if (!L) { if (d < 115 && !this.cleared(c.id) && (!c.from || this.a.story.past(c.from))) void this.rise(c); } else if (!L.busy && d > 165) { for (const f of L.foes) if (!f.gone) this.a.game.fight.remove(f); this.live.delete(c.id); } }
  }
}
