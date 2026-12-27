import * as THREE from 'three';
import type { FightEvent } from '../combat/fight.ts';
import { clamp, damp, sat } from '../core/math.ts';
import { Jets } from '../gfx/fountain.ts';
import { COL, P as DOT } from '../gfx/vfx.ts';
import { START, TOWERS, type TowerId } from '../world/layout.ts';
import { TOPS } from '../world/perch.ts';
import { FOUNTAINS } from '../world/town.ts';
import { Hud, type Mark } from '../ui/hud.ts';
import { Menus } from '../ui/menus.ts';
import { UI } from '../ui/ui.ts';
import { Attacca } from './attacca.ts';
import { Barks } from './barks.ts';
import { Camps } from './camps.ts';
import { Fermatas, FERMATAS } from './fermatas.ts';
import { Ferry } from './ferry.ts';
import { Folk } from './folk.ts';
import { Forks } from './forks.ts';
import { Game } from './game.ts';
import { Items } from './items.ts';
import { by, type LineId, readT, T } from './lines.ts';
import { Music } from './music.ts';
import { Phrase } from './phrase.ts';
import { Quests } from './quests.ts';
import { Race } from './race.ts';
import { dropSave, fresh, loadSave, loadSettings, type Save, type Settings, writeSave, writeSettings } from './save.ts';
import { Story } from './story.ts';

type Timer = { t: number; d: number; f: ((k: number) => void) | null; r: () => void };
/** 게임과 화면과 이야기를 한데 묶는다 */
export class App {
  game: Game; ui: UI; hud!: Hud; menus: Menus; save: Save = fresh(); set: Settings = loadSettings(); music!: Music; forks!: Forks; camps!: Camps; items!: Items; folk!: Folk; story!: Story; race!: Race; barks!: Barks; quests!: Quests; phrase!: Phrase; fermatas!: Fermatas; ferry!: Ferry; attacca!: Attacca; /** 타이틀이 아니라 놀이 중 */ play = false; inScene = false; private timers: Timer[] = []; private autoT = 20; private heroR = 4; private dying = false; private gen = 0;
  constructor(canvas: HTMLCanvasElement) { this.game = new Game(canvas, this.set.q); this.ui = new UI(this.game.inp); this.menus = new Menus(this); }
  async boot() {
    this.menus.open('load'); const g = this.game; await g.load((k, s) => this.menus.progress(k, s)); this.ui.sfx = g.sfx; this.hud = new Hud(this.ui.hudC, g); this.music = new Music(this); this.camps = new Camps(this); this.forks = new Forks(this); this.items = new Items(this); this.folk = new Folk(this); this.barks = new Barks(this); this.story = new Story(this); this.race = new Race(this); this.phrase = new Phrase(this); this.quests = new Quests(this); this.fermatas = new Fermatas(this); this.ferry = new Ferry(this); this.attacca = new Attacca(this);
    g.fight.on = (e) => this.event(e); g.inp.onUnlock = () => { if (this.play && !this.menus.cur && !this.ui.talking && !this.ui.telling && document.hasFocus()) this.menus.open('pause'); }; const wake = () => g.wake(); addEventListener('pointerdown', wake); addEventListener('keydown', wake); addEventListener('blur', () => { if (this.play && !this.menus.cur && !this.ui.talking && !this.ui.telling && !(window as unknown as { TEST?: boolean }).TEST) this.menus.open('pause'); }); document.addEventListener('visibilitychange', () => { if (document.hidden) { this.commit(); if (g.ctx.state === 'running') void g.ctx.suspend(); } else void g.ctx.resume(); }); addEventListener('pagehide', () => this.commit());
    this.apply(); this.stand(START.x, null, START.z, START.yaw); g.ticks.push((dt, body) => this.update(dt, body)); g.start();
  }
  /** 이어하기 자료가 있나 */
  get old() { return loadSave(); }
  /** 설정을 게임에 옮긴다 */
  apply(write = false) { const s = this.set, g = this.game; g.eng.volume({ all: s.all, music: s.music, sfx: s.sfx, amb: s.amb }); g.inp.sens = s.sens; g.inp.invert = s.invert; g.k.ease = s.ease; g.k.offset = s.offset / 1000; g.fight.hard = s.hard; g.cam.shakeK = s.shake; g.stage.paintStrength = s.paint; this.hud.showBeat = s.beat; if (g.stage.q !== s.q) g.setQuality(s.q); if (write) writeSettings(s); }
  /** 그 자리에 세운다. y가 없으면 땅 위에 */
  stand(x: number, y: number | null, z: number, yaw: number) { const g = this.game, S = g.world.build.sol, Y = S.floor(x, z, y === null ? g.world.ground.at(x, z) + 2 : y + 1, 0).y; g.pl.place(x, Y, z, yaw); g.cam.stop(); g.cam.snap(g.pl.p, yaw); g.cam.c.position.set(x - Math.sin(yaw) * 5, Y + 2.6, z - Math.cos(yaw) * 5); }
  // ── 시작 ──
  async begin(cont: boolean) {
    const g = this.game; this.gen++; await this.ui.fade(true, 0.7); this.clean(); if (cont) this.save = this.old ?? fresh(); else { dropSave(); this.save = fresh(); const y = g.world.ground.at(START.x, START.z); this.save.cp = [START.x, y, START.z, START.yaw]; this.save.pos = [...this.save.cp]; } const s = this.save; g.blind = false; this.menus.shut(); g.paused = false; g.stage.sil = s.boss.includes('silence') ? 0 : 1; g.world.sky.hour = s.hour; g.pl.rig.smile = this.glad(); g.pl.maxHp = this.maxHp(); g.pl.hp = cont ? clamp(s.hp, 30, g.pl.maxHp) : g.pl.maxHp; g.fight.cres = 0; g.fight.best = s.best; g.stage.zones[9].set(START.x, START.z, 14, 0); for (const i of [8, 10, 11, 12, 13]) g.stage.zones[i].set(0, 0, 0, 0); this.forks.restore(s.towers); this.items.restore(); this.fermatas.restore(); this.attacca.restore(); this.power(); this.stand(s.pos[0], s.pos[1], s.pos[2], s.pos[3]); this.camps.off = false; this.play = true; g.k.stop(1.2); this.music.release(0.5); g.inp.clear(); g.inp.on = true; this.hud.hidden = false; this.story.begin(s.step, cont); if (cont) { g.inp.lock(); await this.ui.fade(false, 1.2); }
  }
  private clean() { const g = this.game; this.ui.unask(); this.phrase.stop(); this.ferry.stop(); this.quests.reset(); this.barks.clear(true); this.ui.caption(); this.skippable(false); this.race.stop(); this.timers = []; this.dying = false; this.inScene = false; this.story.reset(); this.camps.off = true; this.camps.clear(); g.fight.clear(); g.fight.busy = false; this.ui.scene(false); this.ui.dead(false); this.ui.unhint(); this.ui.prompt(null); this.forks.busy = false; g.world.sky.storm = 0; g.stage.wave.w = 0; }
  /** 타이틀로 돌아간다 */
  async quit() { this.commit(); this.gen++; await this.ui.fade(true, 0.6); this.play = false; this.clean(); this.game.k.stop(0.8); this.ui.quest('', ''); this.game.paused = true; this.menus.open('title'); await this.ui.fade(false, 0.8); }
  // ── 시간 ──
  /** 놀이의 시간으로 기다린다 (멈춤 화면에서는 흐르지 않는다). 그 사이 놀이가 바뀌면 영영 돌아오지 않는다 */
  wait(sec: number) { return this.tween(sec, null); }
  tween(sec: number, f: ((k: number) => void) | null) { return new Promise<void>((r) => this.timers.push({ t: 0, d: sec, f, r })); }
  /** 건너뛸 수 있는 연출 (0 아니다, 1 누르면 건너뛴다, 2 건너뛰었다) */
  private skip = 0; private skipT = 0; private cut: (() => void) | null = null;
  skippable(on: boolean, next = false) { this.skip = on ? 1 : 0; this.skipT = performance.now() + (next ? 350 : 700); this.cut = null; this.ui.skip(on, next ? '다음' : undefined); }
  hold(sec: number) { return this.skip === 2 ? Promise.resolve() : Promise.race([this.wait(sec), new Promise<void>((r) => (this.cut = r))]); }
  /** 연출 위에 대본을 한 줄씩 띄운다. 누르면 다음 줄로. each는 그 줄이 뜰 때 */
  async lines(list: LineId[], each?: (i: number) => void) { for (let i = 0; i < list.length; i++) { const s = T(list[i]), t = readT(s) + 0.5; each?.(i); this.skippable(true, true); this.ui.caption(s, t + 1, by(list[i])); await this.hold(t); } this.skippable(false); this.ui.caption(); }
  /** 되찾은 만큼 번지는 미소 */
  glad() { const s = this.save; return Math.min(0.6, 0.045 * s.towers.length + 0.07 * s.boss.length); }
  /** 연출: 위아래 띠, 손을 뗀다 */
  scene(on: boolean) { const g = this.game; this.inScene = on; this.ui.scene(on); this.hud.hidden = on; g.inp.clear(); g.inp.on = !on; g.fight.busy = on; if (on) { g.fight.setLock(null); this.ui.prompt(null); } }
  /** 색의 물결 한 번 */
  pulse(x: number, z: number, r: number, sec = 2.4) { const w = this.game.stage.wave; w.set(x, z, 0, 1); void this.tween(sec, (k) => { w.z = r * (1 - (1 - k) ** 3); w.w = 1 - k; }); }
  // ── 힘과 저장 ──
  /** 전망대, 깨운 수호자, 완주한 질주마다 10씩. 늘임표를 모두 놓아 주어도 10 */
  maxHp() { const s = this.save; return 100 + 10 * (s.towers.length + s.boss.length + Object.keys(s.races).length + (s.fers.length >= FERMATAS.length ? 1 : 0)); }
  power() { const F = this.game.fight, s = this.save, b = s.boss; F.power = 1 + 0.08 * Math.floor(s.pages.length / 3); F.stomp = b.includes('troll'); F.triple = b.includes('odile'); F.meteor = b.includes('valkyrie'); F.tutAt = F.meteor ? 5 : 6; const pl = this.game.pl, Q = this.quests, M = Q.mates; pl.canGlide = s.seen.includes('glide'); F.mates = new Set(M); F.linger = 1.2 * M.length; pl.rollKeep = Q.done('greta') ? 0.55 : 0.4; F.mend = Q.done('mina') ? 2 : 1; F.parryUp = Q.done('anton') ? 0.4 : 0; F.dodgeUp = Q.done('liesl') ? 0.4 : 0; pl.swimK = Q.done('karl') ? 1.4 : 1; if (M.length) void this.game.eng.load(['hn', 'ob']); }
  check() { this.story.check(); }
  /** 처음 한 번만 알려 준다 */
  tip(id: string, text: string, sec = 8) { if (this.save.seen.includes('t-' + id)) return; this.save.seen.push('t-' + id); this.ui.hint(id, text, sec); }
  commit() { if (!this.play || this.dying) return; const g = this.game, s = this.save, p = g.pl; if (p.state === 'ground' && !g.fight.inCombat && !g.fight.boss && !this.inScene) s.pos = [p.p.x, p.p.y, p.p.z, p.yaw]; s.hp = Math.max(1, p.hp); s.hour = g.world.sky.hour; s.best = Math.max(s.best, g.fight.best); writeSave(s); }
  /** 여기서 되살아난다 */
  mark(p: { x: number; y: number; z: number } = this.game.pl.p, yaw = this.game.pl.yaw) { this.save.cp = [p.x, p.y, p.z, yaw]; }
  // ── 싸움의 소식 ──
  /** 악보첩의 인물 쪽에 올린다 */
  meet(id: string) { const m = this.save.met; if (!m.includes(id)) m.push(id); }
  private event(e: FightEvent) { this.hud.event(e); this.story.event(e); this.barks.event(e); this.quests.event(e); if (e.k === 'spot' && !e.foe.boss) this.meet(e.foe.s.id); if (e.k === 'kill') { this.save.kills++; if (!e.foe.boss) this.meet(e.foe.s.id); } else if (e.k === 'judge' && e.j === 2) this.save.perfects++; else if (e.k === 'dead') void this.die(); }
  private async die() {
    if (this.dying) return; this.race.stop(); this.dying = true; const g = this.game, G = this.gen, foe = (g.fight.boss as { id?: string } | null)?.id, n = this.save.deaths++; this.barks.clear(); if (foe) this.barks.cue(foe, 'down', 1); this.ui.scene(true); this.hud.hidden = true; this.ui.prompt(null); g.inp.on = false; g.k.stop(1.4); g.sfx.collapse(); await this.wait(1.7); if (G !== this.gen) return; this.barks.clear(); this.ui.dead(true, foe === 'troll' ? T('ch2_troll_02_18') : T(`dacapo_${String((n % 10) + 1).padStart(2, '0')}` as LineId), TIPS[this.save.deaths % TIPS.length]); await this.wait(3); if (G !== this.gen) return; this.camps.clear(); g.fight.clear(); this.story.fallen(); this.quests.fallen(); g.fight.cres = 0; g.pl.hp = g.pl.maxHp; const c = this.save.cp; this.stand(c[0], c[1], c[2], c[3]); g.stage.hurt = 0; this.music.release(0.5); await this.wait(0.5); this.ui.dead(false); this.ui.scene(false); this.hud.hidden = false; g.inp.clear(); g.inp.on = true; this.inScene = false; g.fight.busy = false; this.dying = false; this.commit();
  }
  /** 조율한 전망대로 */
  async travel(id: TowerId) { const g = this.game, T = TOPS[id]; if (g.fight.inCombat || g.fight.boss || this.inScene) return; this.race.stop(); this.menus.close(); g.inp.on = false; this.ui.post(id, TOWERS[id].name, 'Rubato'); await this.ui.fade(true, 0.5); this.camps.clear(); g.fight.clear(); const q = T.perch, yaw = q?.yaw ?? 0; this.stand(T.x + Math.sin(yaw + 2.6) * 1.5, T.y, T.z + Math.cos(yaw + 2.6) * 1.5, yaw); this.mark(); g.sfx.discover(); await new Promise((r) => setTimeout(r, 850)); g.inp.on = true; await this.ui.fade(false, 0.7); this.ui.post(); this.commit(); }
  async back() { const g = this.game, c = this.save.cp; if (this.inScene) return; this.race.stop(); this.menus.close(); await this.ui.fade(true, 0.5); this.camps.clear(); this.story.fallen(); this.quests.fallen(); g.fight.clear(); this.stand(c[0], c[1], c[2], c[3]); await this.ui.fade(false, 0.7); }
  // ── 한 화면마다 ──
  update(dt: number, _body: number) {
    this.ui.update(dt); this.menus.update(dt); if (!this.play) return; const g = this.game, F = g.fight, P = g.pl.p, st = g.stage; if (!g.paused) {
      for (const t of [...this.timers]) { t.t += dt; const k = t.d > 0 ? Math.min(1, t.t / t.d) : 1; t.f?.(k); if (k >= 1) { const i = this.timers.indexOf(t); if (i >= 0) this.timers.splice(i, 1); t.r(); } }
      if (this.skip === 1 && performance.now() > this.skipT && (g.inp.hit('use') || g.inp.hit('jump'))) { this.skip = 2; this.ui.skip(false); this.cut?.(); }
      this.save.playT += dt; this.forks.update(dt); this.camps.update(dt); this.items.update(dt); this.folk.update(dt); this.story.update(dt); this.barks.update(dt); this.music.update(dt); this.race.update(dt); this.phrase.update(dt); this.quests.update(dt); this.fermatas.update(dt); this.ferry.update(dt); this.attacca.update(dt); this.jets(dt);
      // 주인공 둘레에는 늘 색이 남아 있고, 세게 연주할수록 넓어진다
      const want = this.music.silent > 0.02 || st.sil > 0.02 ? 3.6 + 24 * F.lv + (F.tutAt <= F.cres ? 4 : 0) : 0; this.heroR = damp(this.heroR, want, want > this.heroR ? 3 : 0.8, dt); st.zones[8].set(P.x, P.z, this.heroR, 0); const br = F.inCombat || F.boss ? sat(1 - (F.beat - Math.floor(F.beat)) * 3) * F.lv : 0; st.beatF = damp(st.beatF, br * 0.5, 20, dt); F.floorLv = 1 - this.music.silent;
      this.use(); this.keys(); if ((this.autoT -= dt) < 0) { this.autoT = 15; this.commit(); }
    }
    const ink = this.music.silent > (this.hud.ink ? 0.35 : 0.6); if (ink !== this.hud.ink) { this.hud.ink = ink; this.ui.root.classList.toggle('ink', ink); } this.ui.root.classList.toggle('war', !!F.boss); this.hud.marks = this.marks(); this.hud.draw(dt);
  }
  /** 되찾은 도시의 분수는 다시 물을 뿜고, 곡이 흐르면 박에 맞춰 솟는다 */
  private jet: Jets[] | null = null; private jetT = 0;
  private jets(dt: number) {
    const g = this.game, P = g.pl.p; if (!this.jet) this.jet = FOUNTAINS.map((f) => { const j = new Jets(f); g.world.scene.add(j.mesh); return j; }); const b = g.k.inBar, on = g.k.playing ? sat(1 - b.f * 2.2) * (b.i === 0 ? 1 : 0.45) : 0.25;
    FOUNTAINS.forEach((f, i) => { const d = Math.hypot(f.x - P.x, f.z - P.z), go = this.music.at(f.x, f.z) < 0.35; this.jet![i].update(dt, go, on); if (!go || d > 60) return; g.sfx.amb.v.water = Math.max(g.sfx.amb.v.water, sat(1 - d / 26) * 0.8); if ((this.jetT -= dt) > 0) return; this.jetT = 0.05; const a = Math.random() * Math.PI * 2, s = Math.sin(a), c = Math.cos(a); g.vfx.emit({ x: f.x + s * 1.95, y: f.y - 2.7, z: f.z + c * 1.95 }, { n: 2, kind: DOT.dab, col: COL.water, sp: 0.7, up: 1.3, size: 0.16, life: 0.4, g: 8, drag: 0.4, box: 0.12, a: 0.7 }, true); });
  }
  private marks(): Mark[] { if (this.race.on) return this.race.marks(); const L: Mark[] = this.story.marks(), P = this.game.pl.p; for (const f of this.forks.list) { const d = Math.hypot(f.x - P.x, f.z - P.z); if (d < (f.on ? 260 : 520) && !L.some((m) => Math.hypot(m.x - f.x, m.z - f.z) < 3)) L.push({ x: f.x, y: f.y + 3.4, z: f.z, kind: f.on ? 'done' : 'tower' }); } if (!this.game.fight.boss) for (const m of [...this.quests.marks(), ...this.ferry.marks(), ...this.attacca.marks(), ...this.fermatas.marks()]) if (!L.some((o) => Math.hypot(o.x - m.x, o.z - m.z) < 2.5)) L.push(m); return L; }
  private use() {
    const g = this.game, inp = g.inp, pl = g.pl, war = g.fight.inCombat || !!g.fight.boss; if (!inp.on || this.race.on || this.ui.talking || this.forks.busy || pl.state !== 'ground') { this.ui.prompt(null); return; } const f = this.forks.near(), n = this.folk.near(), b = this.items.near(), q = this.quests.near(), h = this.fermatas.near(), d = this.ferry.near(); let s: string | null = null, go: (() => unknown) | null = null;
    if (f && !f.on) { const no = this.story.sealed(f.id); if (war) s = '싸움이 끝나야 조율할 수 있습니다'; else if (no) s = no; else { s = '{use} 소리굽쇠를 울린다'; go = () => this.forks.tune(f); } } else if (n && !war) { s = this.folk.frozen(n) ? '{use} 살펴본다' : `{use} ${n.d.name}에게 말을 건다`; go = () => this.folk.talk(n).then(() => (this.story.spoke(n.d.id), this.folk.frozen(n) ? undefined : this.race.offer(n.d.id))); } else if (b && !war) { s = b.got ? '{use} 오르골을 다시 돌린다' : '{use} 오르골을 연다'; go = () => this.items.play(b); } else if (q && !war) { s = '{use} 귀를 기울인다'; go = () => this.quests.listen(q); } else if (h && !war) { s = `{use} 늘임표를 놓아 준다 — ${h.s.name}`; go = () => this.fermatas.release(h); } else if (d && !war) { s = '{use} 나루의 종을 울린다'; go = () => this.ferry.call(d.d.id); } else { const z = war ? null : pl.zipAhead(0, 0, -1); if (z) { s = `{use} 오선줄을 탄다${z.to ? ` — ${z.to}` : ''}`; go = () => pl.mountZip(z); } }
    this.ui.prompt(s); if (go && inp.hit('use')) { this.ui.prompt(null); if (go && n && !f) { this.hud.hidden = true; void Promise.resolve(go()).then(() => (this.hud.hidden = this.inScene)); } else void go(); }
  }
  private keys() { const i = this.game.inp; if (i.hit('menu')) { if (!this.ui.talking && !this.ui.telling) this.menus.open('pause'); return; } if (!i.on || this.inScene) return; if (i.hit('map')) this.menus.open('map'); else if (i.hit('book')) this.menus.open('book'); }
}
const TIPS = ['막대가 가운데서 만나는 순간에 치면, 같은 칼도 1.6배로 울립니다.', '금빛 고리는 받아넘길 수 있고, 붉은 고리는 피해야 합니다.', '높은 곳에서 적을 내려다보며 공격하면 단숨에 덮칩니다.', '오래 쉬면 셈여림이 여려집니다. 도약과 낙법도 박에 맞으면 음악을 키웁니다.', '설정에서 박자 판정을 여유롭게, 적을 순하게 바꿀 수 있습니다.', '오르골을 열면 체력이 모두 돌아옵니다.'];
void THREE;
