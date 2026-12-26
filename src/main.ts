import * as THREE from 'three';
import { App } from './game/app.ts';
import { BASE } from './core/pack.ts';
import { TOPS } from './world/perch.ts';

const q = new URLSearchParams(location.search), canvas = document.getElementById('c') as HTMLCanvasElement;
const sorry = (t: string) => { document.getElementById('ui')!.innerHTML = `<div class="menu load on"><p style="max-width:36rem;text-align:center;font-size:1.3rem">${t}</p></div>`; };
/** 손가락만 있는 기기에는 50 MB를 받기 전에 먼저 알린다 */
const finger = !q.has('test') && !q.has('go') && matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches;
const tell = () => { const ui = document.getElementById('ui')!; ui.innerHTML = `<div class="menu load only on"><img src="${BASE}art/ui_logo.webp" alt="CRESCENDO"><p>키보드와 마우스, 또는 게임패드로 하는 게임입니다.<br>컴퓨터의 크롬이나 엣지에서 열어 주세요.</p><button class="btn">게임패드가 있어요, 계속하기</button></div>`; ui.querySelector('button')!.onclick = () => { ui.innerHTML = ''; start(); }; };
if (!document.createElement('canvas').getContext('webgl2')) sorry('이 브라우저에서는 3D 그림(WebGL 2)을 그릴 수 없습니다.<br>최신 크롬, 엣지, 파이어폭스에서 열어 주세요.');
else if (finger) tell();
else start();

function start() {
  const app = new App(canvas), game = app.game; if (q.has('q')) app.set.q = +q.get('q')! as 0 | 1 | 2 | 3; if (q.has('test')) { (window as unknown as { TEST: boolean }).TEST = true; game.stage.auto = false; }
  Object.assign(window, { app, game, G: { get game() { return game; }, get world() { return game.world; }, get stage() { return game.stage; }, get cam() { return game.cam.c; }, get rcam() { return game.cam; }, get pl() { return game.pl; }, get inp() { return game.inp; }, get rig() { return game.rig; }, get db() { return game.db; }, look: (x: number, y: number, z: number, tx: number, ty: number, tz: number) => { const c = game.cam.c; c.position.set(x, y, z); c.lookAt(tx, ty, tz); c.updateMatrixWorld(); }, frame: (dt: number) => game.draw(dt), step: (dt: number) => game.step(dt), THREE, TOPS, set run(v: boolean) { game.run = v; }, set free(v: boolean) { game.free = v; } } });
  app.boot().then(async () => {
    // 첫 화면이 끊기지 않게 붓을 미리 적신다
    const wait = () => new Promise((r) => requestAnimationFrame(r)); for (let i = 0; i < 4; i++) { game.draw(1 / 60); await wait(); } if (q.has('test')) { game.paused = false; app.menus.shut(); game.stage.sil = +(q.get('sil') ?? 0); game.inp.on = true; Object.assign(window, { READY: true }); return; }
    if (q.has('go')) { app.menus.shut(); await app.begin(q.get('go') === 'c'); Object.assign(window, { READY: true }); return; } app.menus.open('title'); Object.assign(window, { READY: true });
  }).catch((e: Error) => { console.error(e); sorry(`세계를 불러오지 못했습니다.<br><small>${String(e?.message ?? e).replace(/</g, '&lt;')}</small><br>새로고침해 보세요. 파일을 직접 연 것이라면 README의 실행 방법을 확인해 주세요.`); });
}
