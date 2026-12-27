import type { Piece } from '../audio/score.ts';
import { clamp, damp, sat, smooth } from '../core/math.ts';
import { REGIONS, type RegionId } from '../world/layout.ts';
import type { App } from './app.ts';

/** 지역과 때에 따라 흐르는 곡. 앞의 것부터 번갈아 나온다 */
const LIST: Record<RegionId, Record<'dawn' | 'day' | 'dusk' | 'night', string[]>> = {
  meadow: { dawn: ['morning'], day: ['spring', 'morning'], dusk: ['swan', 'largo'], night: ['nocturne', 'gymnopedie'] },
  town: { dawn: ['serenade'], day: ['danube', 'serenade'], dusk: ['danube', 'gymnopedie'], night: ['gymnopedie', 'nocturne'] },
  lake: { dawn: ['swan'], day: ['swan', 'danube'], dusk: ['swan'], night: ['moonlight', 'swan'] },
  forest: { dawn: ['sugarplum'], day: ['sugarplum', 'largo'], dusk: ['sugarplum'], night: ['sugarplum', 'nocturne'] },
  glacier: { dawn: ['largo'], day: ['largo', 'spring'], dusk: ['largo'], night: ['moonlight', 'largo'] },
  castle: { dawn: ['moonlight'], day: ['moonlight', 'largo'], dusk: ['moonlight'], night: ['moonlight'] },
};
/** 지금 무엇이 흘러야 하는지 정한다. 침묵의 땅에는 곡이 없고, 싸우면 주인공의 연주로 곡이 태어난다 */
export class Music {
  a: App; /** 연출이나 수호자전이 곡을 쥐고 있을 때 */ hold = ''; private rest = 0; private t = 0; private turn = 0; private was = false; silent = 1; region: RegionId = 'meadow'; private lv = 0.4; private box = 0; private windT = 0;
  constructor(a: App) { this.a = a; a.game.k.onPiece = (p: Piece) => this.heard(p); }
  private heard(p: Piece) { this.a.ui.now(p); const s = this.a.save; if (!s.heard.includes(p.id)) s.heard.push(p.id); }
  /** 그 자리의 침묵: 0 되찾음, 1 침묵 */
  at(x: number, z: number) { const st = this.a.game.stage; let s = 1; for (let i = 0; i < st.zones.length; i++) { const q = st.zones[i]; if (q.z <= 0 || i === 8 || i === 9 || i === 13) continue; const k = Math.min(1, q.z / 70); s = Math.min(s, smooth(q.z - 9 * k, q.z + 3 * k, Math.hypot(x - q.x, z - q.y))); } return s * st.sil; }
  regionAt(x: number, z: number): RegionId { let b: RegionId = 'meadow', bs = 1e9; for (const id in REGIONS) { const r = REGIONS[id as RegionId], d = Math.hypot(x - r.x, z - r.z) / r.r; if (d < bs) { bs = d; b = id as RegionId; } } return b; }
  private hourKey(h: number) { return h < 4.8 || h > 20.4 ? 'night' : h < 9.4 ? 'dawn' : h < 16.6 ? 'day' : 'dusk'; }
  /** 오르골처럼 한 번만 */
  async once(id: string) { this.box = 60; this.a.game.k.stop(0.8); await this.a.game.k.play(id, { once: true, level: 1, when: 'now', gain: 1.25 }); }
  release(rest = 0) { this.hold = ''; this.rest = rest; this.was = false; }
  update(dt: number) {
    const g = this.a.game, k = g.k, F = g.fight, P = g.pl.p; const s = this.at(P.x, P.z); this.silent = damp(this.silent, s, 2, dt); this.region = this.regionAt(P.x, P.z); this.air(dt); if (this.hold) { if (F.boss) k.level = 0.12 + 0.88 * F.lv; return; }
    if (F.inCombat && F.foes.length) { const id = this.region === 'town' ? 'turkish' : 'battle'; if (k.id !== id) void k.play(id, { level: 0.08, when: this.was ? 'beat' : 'now', out: 0.7 }); this.was = true; this.rest = 1.2; this.box = 0; k.level = 0.06 + 0.94 * F.lv; return; }
    if (this.box > 0) { this.box -= dt; if (k.playing || this.box > 57) return; this.box = 0; this.rest = 4; }
    if (this.was) { this.was = false; this.rest = s > 0.5 ? 0 : 5; k.stop(s > 0.5 ? 3.2 : 2.2); } this.rest -= dt; if (s > 0.6) { if (k.playing) k.stop(3); this.t = 0; return; } if (this.rest > 0) return;
    const L = LIST[this.region][this.hourKey(g.world.sky.hour)], id = L[this.turn % L.length], sp = g.pl.speed, hi = sat((P.y - g.world.ground.at(P.x, P.z)) / 26), want = clamp(0.34 + (sp > 6 ? 0.24 : sp > 2 ? 0.1 : 0) + hi * 0.3, 0.3, 0.92); this.lv = damp(this.lv, want, 0.5, dt);
    if (!k.playing || (k.id !== id && this.t > 20)) { this.t = 0; void k.play(id, { level: this.lv, when: k.playing ? 'bar' : 'now', fade: 1.6, out: 3 }); } else { this.t += dt; k.level = this.lv; if (this.t > 210) { this.t = 0; this.turn++; this.rest = 26; k.stop(6); } }
  }
  /** 바람과 물과 새 */
  private air(dt: number) { this.windT += dt; const g = this.a.game, P = g.pl.p, v = g.sfx.amb.v, h = g.world.sky.hour, up = sat((P.y - 20) / 120), night = h < 5 || h > 20.3 ? 1 : 0, s = this.silent, water = sat(1 - (P.y - 1) / 26) * smooth(3, -6, g.world.ground.at(P.x, P.z) - 0.0) + (Math.hypot(P.x, P.z) < 260 ? 0.25 : 0) * sat(1 - P.y / 40); v.wind = 0.22 + up * 0.55 + s * 0.16 + (g.pl.state === 'dive' || g.pl.state === 'glide' ? 0.5 : 0); v.howl = up * 0.3 + s * 0.24; v.water = sat(water) * (1 - s * 0.55); v.birds = (1 - s) * (1 - night) * (this.region === 'glacier' || this.region === 'castle' ? 0.12 : this.region === 'forest' ? 1 : 0.7); v.crickets = (1 - s) * night * (this.region === 'glacier' ? 0 : 0.8); v.hum = s * 0.8; }
}
