import * as THREE from 'three';
import { clamp, damp, sat } from '../core/math.ts';
import { overBlend, U } from '../gfx/paint.ts';
import { COL, P as DOT } from '../gfx/vfx.ts';
import { ZIPS } from '../world/landmarks.ts';
import { TOPS } from '../world/perch.ts';
import type { Mark } from '../ui/hud.ts';
import type { App } from './app.ts';
import { PEOPLE } from './folk.ts';
import { ids, T } from './lines.ts';

type P3 = [number, number, number];
export type Course = { id: string; host: string; name: string; sub: string; piece: string; text: string; /** 출발점. 높이는 그 자리의 꼭대기 */ at: [number, number]; pts: P3[]; /** 금, 은 (초) */ par: [number, number]; lim: number; /** 음표에 닿았다고 치는 거리 */ r?: number; need?: (a: App) => string | null };
/** 세 갈래 질주. 음표의 자리는 실제 이동 능력으로 찾은 길 위에 있다 (tools/world/route.mjs) */
export const COURSES: Course[] = [
  { id: 'roofs', host: 'otto', name: '지붕 위의 행진', sub: 'Allegro vivace', piece: 'tell', text: '윗동네에서 성벽과 문루를 지나 시청 앞 광장까지. 땅은 거의 밟지 않습니다.', at: [458, -62], par: [78, 100], lim: 220, pts: [[455.8, 54.1, -65.8], [449.3, 49.4, -72.3], [442.3, 48.5, -79.8], [433.3, 55.1, -79.3], [423.8, 46.2, -79.3], [414.3, 45.2, -79.3], [402.3, 37.5, -79.8], [400.3, 37.9, -72.8], [394.3, 38.3, -61.8], [389.3, 31.1, -53.8], [384.3, 28.8, -45.8], [371.5, 21.1, -36.9], [360.3, 21.1, -35.8], [346.3, 21.1, -34.8], [342.3, 21.1, -43.3], [338.3, 21.1, -49.8], [335.3, 21.1, -58.8], [332.8, 18.1, -67.8], [332.3, 18.7, -72.8], [328.3, 18.5, -79.8], [313.8, 18.5, -79.8], [307.8, 18.5, -79.3], [305.8, 18.1, -71.8], [306.3, 18.1, -65.8], [311.8, 18.3, -60.3], [316.3, 21.7, -51.8], [316.3, 21.6, -43.8], [316.3, 21.7, -32.3], [312.3, 21.3, -23.8], [312.3, 24.7, -15.3], [314.8, 23.3, -6.8], [315.3, 23.7, -1.3], [317.3, 24.1, 5.8], [317.3, 23, 16.3], [317.3, 24.2, 26.8], [313.8, 22.7, 35.3], [305.8, 21.6, 30.8], [297.8, 22, 30.3], [289.8, 13.2, 34.8], [283.3, 14, 35.8], [275.8, 14.2, 35.8], [267, 5, 46.6]] },
  { id: 'arches', host: 'peter', name: '수도교 질주', sub: 'Vivace', piece: 'spring', text: '무너진 수도교를 달려 망루에 오르고, 오선줄을 타고 성문 안까지.', at: [63, 552], par: [61, 78], lim: 190, pts: [[75.8, 32.1, 536.3], [84.8, 32.1, 523.8], [94.8, 32.1, 511.3], [104.8, 32.1, 499.3], [114.8, 32.1, 486.8], [124.8, 32.1, 474.8], [136.3, 32.1, 463.3], [142.3, 32.1, 456.3], [146.3, 31.8, 449.3], [157.3, 32.1, 437.3], [167.3, 32.1, 424.8], [177.8, 32.1, 412.8], [184.3, 32.1, 405.8], [188.3, 31.8, 398.8], [198.3, 32.1, 386.3], [208.3, 32.1, 373.8], [217.3, 32.1, 361.3], [228.3, 32.1, 349.3], [232.6, 32.1, 344.4], [237.3, 33.6, 341], [237.3, 38.8, 341], [238.6, 45.3, 337], [0, 0.4, 0], [0, 0.8, 0], [252.5, 4.8, 184]] },
  { id: 'stars', host: 'elsa', name: '별에서 호수까지', sub: 'Alla volta del cielo', piece: 'valkyries', text: '천문대에서 뛰어내려 깃발천 망토로 빙벽을 넘고, 호수로 내리꽂힙니다.', at: [73.4, -598.2], par: [62, 72], lim: 170, r: 5, need: (a) => (a.game.pl.canGlide ? null : '대성당의 로자가 깃발천 망토를 줍니다. 망토가 생기면 다시 오세요'), pts: [[70, 186.5, -575], [58, 181.5, -552], [40, 176.5, -534], [30, 171.5, -511], [38, 166.5, -489], [38, 150, -477], [37, 126, -468], [35, 112, -452], [30, 107.4, -430], [14, 102.3, -410], [24, 97.3, -387], [8, 92.2, -367], [-8, 87.1, -347], [-14, 82.1, -323], [0, 77.2, -303], [-10, 72.2, -280], [4, 67.1, -259], [16, 62.1, -237], [6, 57.2, -215], [16, 52.2, -192], [28, 47.3, -171], [18, 42.4, -149], [8, 37.5, -127], [18, 32.6, -105], [10, 28, -84], [8, 13, -72], [6, 0.5, -64]] },
];
export const clock = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
const MEDAL = ['완주', '동 · p', '은 · f', '금 · fff'];
/** 질주: 공중에 걸린 오선을 따라 음표를 잇는다 */
export class Race {
  a: App; readonly list = COURSES; cur: Course | null = null; phase: '' | 'load' | 'count' | 'run' | 'end' = ''; i = 0; t = 0; miss = 0; private pts: P3[] = []; private arc: number[] = []; private grp = new THREE.Group(); private notes: THREE.Mesh[] = []; private strip: THREE.Mesh | null = null; private sm: THREE.ShaderMaterial; private fb = 0; private nb = 0; private s = 0; private trail = 0; private pop = 0;
  constructor(a: App) {
    this.a = a; const tex = noteTex(), geo = new THREE.PlaneGeometry(1, 1); for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(geo, noteMat(tex)); m.renderOrder = 18; m.frustumCulled = false; this.notes.push(m); this.grp.add(m); }
    this.sm = staffMat(); this.grp.visible = false; this.grp.name = 'race'; a.game.world.scene.add(this.grp);
  }
  get on() { return this.phase !== ''; }
  best(c: Course): number | undefined { return this.a.save.races[c.id]; }
  medal(c: Course, t: number) { return t <= c.par[0] ? 3 : t <= c.par[1] ? 2 : 1; }
  private table(c: Course) { const b = this.best(c); return `<p>${c.text}</p><ul><li><i>fff</i>금 ${clock(c.par[0])}</li><li><i>f</i>은 ${clock(c.par[1])}</li><li><i>♪</i>${b === undefined ? '첫 도전' : `최고 ${clock(b)}`}</li></ul>`; }
  /** 이야기를 마친 사람이 질주를 권한다 */
  async offer(host: string) {
    const a = this.a, c = COURSES.find((x) => x.host === host); if (!c || this.on || a.inScene || a.game.fight.inCombat || a.game.fight.boss) return; const no = c.need?.(a); if (no) { a.ui.toast(c.name, no, a.ui.icon('b', 4)); return; }
    if (await a.ui.ask(c.name, c.sub, this.table(c), '달린다', '다음에')) await this.start(c);
  }
  async start(c: Course) {
    const a = this.a, g = a.game; this.phase = 'load'; this.cur = c; a.scene(true); a.music.hold = 'race'; g.k.stop(0.6); await a.ui.fade(true, 0.45); if (this.phase !== 'load') return; a.camps.off = true; a.camps.clear(); g.fight.clear();
    this.pts = c.pts.map((q) => { if (q[0] || q[2]) return q; const z = ZIPS[1], k = q[1], L = Math.hypot(z.b[0] - z.a[0], z.b[1] - z.a[1], z.b[2] - z.a[2]); return [z.a[0] + (z.b[0] - z.a[0]) * k, z.a[1] + (z.b[1] - z.a[1]) * k - 1.2 - 4 * k * (1 - k) * L * 0.02, z.a[2] + (z.b[2] - z.a[2]) * k]; });
    const S = g.world.build.sol, T = c.id === 'stars' ? TOPS.observatory : null, y = T ? T.y : S.floor(c.at[0], c.at[1], 400, 0).y, x = c.at[0], z = c.at[1], q = this.pts[0], yaw = Math.atan2(q[0] - x, q[2] - z); a.stand(x, y, z, yaw); a.mark(); g.pl.hp = g.pl.maxHp; g.pl.sceneClip = 'Sword_Idle'; this.build([x, y + 1.2, z]); this.i = this.t = this.miss = this.nb = this.s = 0; this.fb = -99; this.pop = 0; this.grp.visible = true; this.draw(0);
    await a.wait(0.25); a.scene(false); g.inp.on = false; await a.ui.fade(false, 0.5); if (this.phase !== 'load') return; await g.k.play(c.piece, { level: 0.34, when: 'now', quiet: true }); if (this.phase !== 'load') return; this.phase = 'count'; a.ui.quest(c.name, '금빛 음표를 차례로 잇는다 · 큰 낙차는 {roll} 낙법');
  }
  /** 음표를 잇는 오선 띠 */
  private build(from: P3) {
    this.strip?.geometry.dispose(); this.strip?.removeFromParent(); const V = [from, ...this.pts].map((q) => new THREE.Vector3(...q)), cv = new THREE.CatmullRomCurve3(V, false, 'centripetal'), n = V.length - 1; const p: number[] = [], u: number[] = [], ix: number[] = []; this.arc = [0]; let s = 0; const prev = V[0].clone(), c = new THREE.Vector3(), d = new THREE.Vector3(), w = new THREE.Vector3(1, 0, 0), r = new THREE.Vector3();
    for (let i = 0; i < n; i++) { const L = V[i].distanceTo(V[i + 1]), m = Math.max(2, Math.ceil(L / 0.9)); for (let j = i ? 1 : 0; j <= m; j++) { cv.getPoint((i + j / m) / n, c); s += c.distanceTo(prev); prev.copy(c); cv.getTangent(Math.min(0.9999, (i + j / m) / n), d); r.set(d.z, 0, -d.x); if (r.lengthSq() > 0.02) w.lerp(r.normalize(), 0.5).normalize(); const y = c.y - 0.55; p.push(c.x + w.x * 0.62, y, c.z + w.z * 0.62, c.x - w.x * 0.62, y, c.z - w.z * 0.62); u.push(0, s, 1, s); } this.arc.push(s); }
    for (let i = 0; i + 3 < p.length / 3; i += 2) ix.push(i, i + 1, i + 2, i + 1, i + 3, i + 2); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); this.strip = new THREE.Mesh(g, this.sm); this.strip.frustumCulled = false; this.strip.renderOrder = 17; this.grp.add(this.strip);
  }
  update(dt: number) { this.a.game.pl.cone = this.on ? 0.94 : 0.72;
    if (!this.on || this.phase === 'load') return; const a = this.a, g = a.game, F = g.fight, c = this.cur!, P = g.pl.p; if (g.pl.hp <= 0) { this.stop(); return; }
    if (this.phase === 'count') { const b = Math.floor(F.beat); if (b !== this.fb) { this.fb = b; const st = F.spb < 0.5 ? 2 : 1; if (this.nb++ % st === 0) { const k = this.nb > st ? Math.floor((this.nb - 1) / st) : 0; if (k < 3) { a.hud.word(String(3 - k), '#f0c465', 2.4); g.sfx.race(this.nb); } else { a.hud.word('출발!', '#f0c465', 2.4); this.phase = 'run'; g.inp.clear(); g.inp.on = true; g.inp.lock(); } } } }
    else if (this.phase === 'run') {
      this.t += dt; const R = c.r ?? 2.7; for (let k = this.i; k < Math.min(this.pts.length, this.i + 4); k++) { const q = this.pts[k]; if (Math.hypot(P.x - q[0], P.y + 1 - q[1], P.z - q[2]) < R + (k === this.pts.length - 1 ? 0.8 : 0)) { this.miss += k - this.i; this.take(k); break; } }
      if (this.phase === 'run' && this.t > c.lim) void this.lost();
    }
    if (this.on) this.draw(dt);
  }
  private take(k: number) {
    const a = this.a, g = a.game, F = g.fight, q = this.pts[k], n = this.pts.length; this.i = k + 1; this.pop = 1; const at = { x: q[0], y: q[1], z: q[2] }; g.sfx.race(k); g.vfx.notes(at, 9, [COL.gold, COL.white], 0.36); g.vfx.ring({ x: q[0], y: q[1] - 0.9, z: q[2] }, 0.4, 4.4, 0.6, COL.gold); F.cres = Math.min(6, F.cres + 0.55); g.k.level = clamp(0.36 + (0.7 * this.i) / n, 0, 1); if (this.i >= n) void this.finish();
  }
  private draw(dt: number) {
    this.a.hud.run = this.phase === 'run' || this.phase === 'end' || this.phase === 'count' ? { t: this.t, i: this.i, n: this.pts.length, miss: this.miss, gold: this.cur!.par[0], on: true } : null; const g = this.a.game, b = g.k.inBar, beat = sat(1 - b.f * 2.4); this.pop = Math.max(0, this.pop - dt * 3); this.notes.forEach((m, j) => { const k = this.i + j, q = this.pts[k]; m.visible = !!q; if (!q) return; m.position.set(q[0], q[1] + Math.sin(U.uTime.value * 2 + k) * 0.06, q[2]); const u = (m.material as THREE.ShaderMaterial).uniforms, last = k === this.pts.length - 1; u.uS.value = (this.cur!.r ? 3.4 : 1.9) * [1, 0.8, 0.66, 0.54][j] * (last ? 1.35 : 1) * (1 + (j ? 0 : 0.16 * beat)); u.uA.value = [1, 0.62, 0.36, 0.2][j]; });
    this.s = damp(this.s, this.arc[Math.min(this.i, this.arc.length - 1)] ?? 0, 5, dt); this.sm.uniforms.uS.value = this.s; this.sm.uniforms.uInk.value = this.a.music.silent; this.sm.uniforms.uK.value = beat;
    if (this.phase === 'run' && (this.trail -= dt) < 0) { this.trail = 0.09; const q = this.pts[this.i], P = g.pl.p; if (q) { const k = Math.random(); g.vfx.emit({ x: P.x + (q[0] - P.x) * k, y: P.y + 1 + (q[1] - P.y - 1) * k, z: P.z + (q[2] - P.z) * k }, { n: 1, kind: DOT.dot, col: COL.gold, sp: 0.3, size: 0.12, life: 0.6, box: 0.2 }); } }
  }
  marks(): Mark[] { const q = this.pts[this.i]; return q && this.phase !== 'load' ? [{ x: q[0], y: q[1], z: q[2], kind: 'note', far: true }] : []; }
  private async finish() {
    const a = this.a, g = a.game, c = this.cur!, s = a.save, T = this.t + this.miss * 2, m = this.medal(c, T), old = this.best(c), top = old === undefined || T < old; this.phase = 'end'; g.pl.rig.smile = 1; g.inp.on = false; g.k.level = 1; if (top) s.races[c.id] = +T.toFixed(2); g.sfx.fanfare(m === 3); g.vfx.pillar(g.pl.p, 1.8, 12, 1.8, COL.gold); g.vfx.notes({ x: g.pl.p.x, y: g.pl.p.y + 1.4, z: g.pl.p.z }, 36, [COL.gold, COL.white, COL.rose], 0.5); a.pulse(g.pl.p.x, g.pl.p.z, 60, 2.6); a.hud.word(MEDAL[m], '#f0c465', 2.2);
    if (old === undefined) { g.pl.maxHp = a.maxHp(); g.pl.hp = g.pl.maxHp; } a.commit(); await a.wait(2.2); if (this.phase !== 'end') return; g.k.stop(2.4); await this.word(c, (top && old !== undefined) || m === 3 ? 'best' : 'win'); if (this.phase !== 'end') return; const gain = old === undefined ? '<li><i>♥</i>최대 체력 +10</li>' : top ? '<li><i>♪</i>새 기록</li>' : ''; const again = await a.ui.ask(`${c.name} · ${clock(T)}`, MEDAL[m], `<p>${this.miss ? `놓친 음 ${this.miss}개 (+${this.miss * 2}초)` : '한 음도 놓치지 않았습니다.'}</p><ul><li><i>fff</i>금 ${clock(c.par[0])}</li><li><i>♪</i>최고 ${clock(this.best(c)!)}</li>${gain}</ul>`, '다시 달린다', '그만한다'); if (this.phase !== 'end') return; if (again) { this.phase = ''; void this.start(c); } else this.stop();
  }
  /** 질주를 권한 이가 한마디 한다 */
  private async word(c: Course, how: 'win' | 'best' | 'fail') { const h = PEOPLE.find((x) => x.id === c.host)!; this.a.hud.hidden = true; await this.a.ui.say(h.name, h.role, ids(`race_${c.id}_${how}_`, 1, 2).map(T), h.voice); this.a.hud.hidden = this.a.inScene; this.a.game.inp.on = false; }
  private async lost() { const a = this.a, c = this.cur!; this.phase = 'end'; a.game.inp.on = false; a.game.k.stop(1.5); await this.word(c, 'fail'); if (this.phase !== 'end') return; const again = await a.ui.ask(c.name, 'morendo', '<p>행진이 먼저 지나가 버렸습니다.</p>', '다시 달린다', '그만한다'); if (this.phase !== 'end') return; if (again) { this.phase = ''; void this.start(c); } else this.stop(); }
  /** 질주를 접는다 */
  stop() { if (!this.on) return; const a = this.a, g = a.game; this.phase = ''; this.cur = null; this.grp.visible = false; g.pl.rig.smile = a.glad(); a.hud.run = null; a.camps.off = false; a.ui.unask(); g.k.stop(1.4); a.music.release(2); if (!a.inScene) g.inp.on = true; a.story.show(); }
}
function noteTex() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d')!; g.translate(128, 128); g.lineCap = g.lineJoin = 'round'; const ring = (w: number, s: string) => { g.lineWidth = w; g.strokeStyle = s; g.beginPath(); g.arc(0, 0, 108, 0, 6.2832); g.stroke(); }, note = (o: number, s: string) => { g.fillStyle = g.strokeStyle = s; g.lineWidth = 12 + o; g.beginPath(); g.ellipse(-20, 46, 27, 19, -0.42, 0, 6.2832); g.fill(); if (o) { g.lineWidth = o; g.stroke(); } g.lineWidth = 11 + o; g.beginPath(); g.moveTo(3, 40); g.lineTo(3, -62); g.stroke(); g.lineWidth = 13 + o; g.beginPath(); g.moveTo(4, -60); g.bezierCurveTo(12, -34, 52, -32, 36, 12); g.stroke(); };
  ring(22, 'rgba(44,26,10,.85)'); ring(11, '#ffdb84'); note(13, 'rgba(44,26,10,.9)'); note(0, '#ffedb8'); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const noteMat = (t: THREE.Texture) => new THREE.ShaderMaterial({ ...overBlend, uniforms: { tA: { value: t }, uS: { value: 1 }, uA: { value: 1 } }, vertexShader: 'uniform float uS;varying vec2 vU;void main(){vU=uv;vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.);float k=max(1.,-c.z*.026);c.xy+=position.xy*uS*k;gl_Position=projectionMatrix*c;}', fragmentShader: 'uniform sampler2D tA;uniform float uA;varying vec2 vU;void main(){vec4 c=texture2D(tA,vU);if(c.a*uA<.01)discard;gl_FragColor=vec4(c.rgb*1.5,c.a*uA);}' });
const staffMat = () => new THREE.ShaderMaterial({ ...overBlend, side: THREE.DoubleSide, uniforms: { uS: { value: 0 }, uInk: { value: 0 }, uK: { value: 0 }, uTime: U.uTime }, vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform float uS,uInk,uK,uTime;varying vec2 vU;void main(){float s=vU.y-uS;if(s<-14.||s>70.)discard;float f=fract(vU.x*4.+.5)-.5,w=max(fwidth(vU.x*4.),.02),l=1.-smoothstep(.05,.05+w*1.4,abs(f)),a=l*smoothstep(-14.,-2.,s)*(1.-smoothstep(38.,70.,s));float p=exp(-pow((fract(vU.y*.035-uTime*.55)-.5)*7.,2.));vec3 c=mix(vec3(1.5,1.02,.42),vec3(.42,.24,.06),uInk)*(1.+p*(1.1-.8*uInk)+uK*.25);gl_FragColor=vec4(c,a*(.62+.38*p));}` });
