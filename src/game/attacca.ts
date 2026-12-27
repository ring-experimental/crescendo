import type { Zip } from '../world/landmarks.ts';
import { ZIPS } from '../world/landmarks.ts';
import { ZipLines } from '../gfx/zips.ts';
import type { Mark } from '../ui/hud.ts';
import type { App } from './app.ts';
import { ids } from './lines.ts';

type G = 'troll' | 'odile' | 'valkyrie';
/** 줄이 걸리는 자리: 수호자의 터에서 두 곳, 그리고 악장마다의 어귀 */
const FROM: Record<G, [number, number][]> = { troll: [[-576, -52], [-576, -88]], odile: [[242, -62], [235, -107]], valkyrie: [[-116, -566], [-120, -598]] };
const TO: Record<G | 'isle', [number, number, string]> = { troll: [-478, 118, '서쪽 숲길'], odile: [250, -52, '젤론도 부두'], valkyrie: [-264, -312, '협곡 산장'], isle: [246, 50, '카를의 나루'] };
type Way = { from: G; to: G | 'isle'; z: Zip };
/** 아타카: 한 악장이 끝나면 쉬지 않고 다음 악장의 어귀로 이어지는 하늘의 오선줄 */
export class Attacca {
  private a: App; ways: Way[] = []; private lines: ZipLines; private t = 0;
  constructor(a: App) {
    this.a = a; const w = a.game.world, at = (x: number, z: number, up: number): [number, number, number] => { const s = a.camps.spot(x, z, null) ?? { x, y: w.ground.at(x, z), z }; return [s.x, s.y + up, s.z]; };
    for (const from of Object.keys(FROM) as G[]) { const L = (Object.keys(FROM) as G[]).filter((x) => x !== from), add = (to: G | 'isle', k: number) => { const p = at(...FROM[from][k], 3.25), q = at(TO[to][0], TO[to][1], 3.6); this.ways.push({ from, to, z: { a: p, b: q, off: true, arc: Math.hypot(q[0] - p[0], q[2] - p[2]) * 0.12, to: TO[to][2] } }); }; L.forEach(add); add('isle', 0); }
    this.lines = new ZipLines(this.ways.map((x) => x.z)); w.scene.add(this.lines.group); a.game.pl.zips = [...this.ways.map((x) => x.z), ...ZIPS];
  }
  /** 깨운 터에서 아직 잠든 악장의 어귀로. 셋을 다 깨우면 섬으로 가는 나루로, 모든 것이 끝나면 다시 서로에게 */
  private sync() { const s = this.a.save, b = s.boss, all = b.filter((x) => x !== 'silence').length >= 3, end = b.includes('silence'); for (const w of this.ways) w.z.off = !b.includes(w.from) || (w.to === 'isle' ? !all || end : end ? false : b.includes(w.to)); }
  restore() { this.sync(); }
  /** 수호자를 깨운 뒤 줄이 걸린다 */
  open(from: G) { this.sync(); const a = this.a, all = a.save.boss.filter((x) => x !== 'silence').length >= 3; a.game.sfx.discover(); a.barks.think('atta-' + (all ? 'isle' : from), ids(`atta_${all ? 'isle' : from}_`, 1, 1)); }
  update(dt: number) { if ((this.t -= dt) < 0) { this.t = 0.5; this.sync(); } const g = this.a.game; this.lines.update(dt, g.stage.h, g.pl.state === 'zip' ? g.pl.zip : null); }
  marks(): Mark[] { const P = this.a.game.pl.p; if (this.a.game.pl.state === 'zip') return []; return this.ways.filter((w) => !w.z.off && Math.hypot(P.x - w.z.a[0], P.z - w.z.a[2]) < 95).map((w) => ({ x: w.z.a[0], y: w.z.a[1] + 0.8, z: w.z.a[2], kind: 'note' as const, label: `${w.z.to} 쪽` })); }
}
