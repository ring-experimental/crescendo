import * as THREE from 'three';
import { Anims } from '../actors/anim.ts';
import { Feet } from '../actors/feet.ts';
import { Cast, Rig } from '../actors/rig.ts';
import { Conductor } from '../audio/conductor.ts';
import { Engine } from '../audio/engine.ts';
import { PIECES } from '../audio/scores/index.ts';
import { Sfx } from '../audio/sfx.ts';
import { Fight } from '../combat/fight.ts';
import { Input } from '../core/input.ts';
import { U } from '../gfx/paint.ts';
import { type Quality, Stage } from '../gfx/stage.ts';
import { Vfx } from '../gfx/vfx.ts';
import { Relief } from '../world/relief.ts';
import { World } from '../world/world.ts';
import { Cam } from './camera.ts';
import { Player } from './player.ts';

/** 게임의 뼈대: 세계·몸·소리·싸움을 한 고리로 돌린다 */
export class Game {
  stage: Stage; world: World; inp: Input; cam!: Cam; rig!: Rig; pl!: Player; vfx!: Vfx; db!: Anims; cast!: Cast; ctx!: AudioContext; eng!: Engine; k!: Conductor; sfx!: Sfx; fight!: Fight; run = true; free = false; frame = 0; dt = 0; private last = 0; /** 화면마다 부르는 것들 */ ticks: ((dt: number, body: number) => void)[] = []; paused = false; /** 3D를 그리지 않는다 */ blind = false; fps = 60; cpu = 0;
  constructor(canvas: HTMLCanvasElement, q: Quality) { this.stage = new Stage(canvas); this.stage.setQuality(q); this.world = new World(this.stage); this.inp = new Input(canvas); }
  async load(step: (k: number, s: string) => void) {
    this.ctx = new AudioContext({ latencyHint: 'interactive' }); this.eng = new Engine(this.ctx); this.k = new Conductor(this.eng); this.k.add(...PIECES); this.sfx = new Sfx(this.eng, this.k);
    const snd = this.eng.open(), [db, cast] = await Promise.all([Anims.load(), Cast.load(), this.world.load((k, s) => step(k * 0.9, s), snd), snd]); this.db = db; this.cast = cast; const w = this.world, sol = w.build.sol; Feet.stand(sol); await db.extra(cast); this.cam = new Cam(sol); this.rig = await Rig.make(cast, 'hero', db, this.stage); w.scene.add(this.rig.root); this.vfx = new Vfx(sol); w.scene.add(this.vfx.group);
    const sfx = this.sfx, vfx = this.vfx; this.pl = new Player(this.rig, sol, { judge: (t) => this.k.judge(t), onBeat: (k, q, p) => this.fight.moved(k, q, p), sound: (n, k, p) => sfx.move(n, k, p), dust: (p, n, k) => vfx.dust(p, n, k), hurt: (n) => this.fight.damage(n, false, true), land: () => {}, splash: (p, k) => vfx.splash(p, k) }); this.pl.hay = w.build.hay; this.pl.cling.relief = new Relief(w.build);
    this.fight = new Fight({ pl: this.pl, sol, cam: this.cam, vfx, sfx, k: this.k, st: this.stage, scene: w.scene, db, cast }); await this.k.prepare('battle'); step(1, '');
    this.aspect(); addEventListener('resize', () => { this.stage.resize(true); w.applyQuality(); this.aspect(); });
  }
  aspect() { this.cam.c.aspect = innerWidth / innerHeight; this.cam.c.updateProjectionMatrix(); }
  /** 첫 손짓에 소리를 연다 */
  wake() { if (this.ctx.state !== 'running') void this.ctx.resume(); this.sfx.amb.start(); }
  setQuality(q: Quality) { this.stage.setQuality(q); this.world.applyQuality(); }
  start() { this.last = performance.now(); const loop = (t: number) => { requestAnimationFrame(loop); const dt = Math.min(0.1, Math.max(0, (t - this.last) / 1000)); this.last = t; if (this.run && dt > 0) this.tick(dt); }; requestAnimationFrame(loop); }
  tick(dt: number) { const t0 = performance.now(); this.dt = dt; this.frame++; this.fps += (1 / dt - this.fps) * 0.05; this.step(dt); if (!this.blind) this.draw(dt); this.cpu += (performance.now() - t0 - this.cpu) * 0.05; }
  step(dt: number) {
    this.inp.poll(); this.k.update(dt); this.sfx.update(dt); let d = 0; if (!this.paused) {
      d = dt * this.fight.begin(dt); this.fight.input(dt, this.inp); const n = Math.max(1, Math.ceil(d / 0.02)); for (let i = 0; i < n; i++) this.pl.update(d / n, this.inp, this.cam); this.rig.update(d, 1); this.fight.update(d, dt); this.fight.post(); this.vfx.update(d);
      const s = this.pl.state; if (!this.free) this.cam.update(dt, this.pl.p, this.inp, { climb: s === 'climb', speed: this.pl.speed, air: s === 'air' || s === 'dive' || s === 'move' || s === 'glide', combat: this.fight.inCombat, aim: this.fight.aim, head: s === 'swim' ? 1.9 : 1.5, hay: s === 'hay' });
    }
    for (const f of this.ticks) f(dt, d); const c = this.cam.c.position, e = this.sfx.ear; e.x = c.x; e.y = c.y; e.z = c.z; const m = this.cam.c.matrixWorld.elements; e.rx = m[0]; e.rz = m[2]; U.uHero.value.copy(this.pl.p);
  }
  draw(dt: number) { this.world.update(this.paused ? 0 : dt, this.cam.c, this.pl.p); this.world.zips.update(dt, this.stage.h, this.pl.state === 'zip' ? this.pl.zip : null); this.world.render(dt, this.cam.c, this.pl.p); }
}
