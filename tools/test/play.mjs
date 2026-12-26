/** 자동 플레이 시험의 공통 손: 저장을 심어 원하는 대목에서 시작하고, 상태를 읽고, 박에 맞춰 싸운다 */
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
/** 시험할 주소. 빌드한 게임을 볼 때는 GAME=http://localhost:5190 처럼 바꾼다 */
export const GAME = process.env.GAME ?? 'http://localhost:5180';
export const SHOTS = fileURLToPath(new URL('./shots/', import.meta.url)); mkdirSync(SHOTS, { recursive: true });
export const base = { v: 1, step: 'look', towers: [], camps: [], boss: [], boxes: [], pages: [], heard: [], seen: [], talked: [], hour: 8, pos: [0, 0, 0, 0], cp: [-26, 20.9, 540, 3.14], hp: 100, playT: 600, at: 1, deaths: 0, best: 0, kills: 0, perfects: 0, races: {}, met: [] };
export const T3 = ['mill', 'belfry', 'aqueduct', 'lookout'], all = ['t-fall', 't-leap', 't-zip', 't-plunge', 't-glide', 'L-attack', 'L-parry', 'L-dodge', 'glide'];
/** 호수 섬과 성을 뺀 전망대 여섯 곳 */
export const T6 = ['mill', 'aqueduct', 'townhall', 'belfry', 'observatory', 'lookout'];
export const st = (p) => p.eval(() => JSON.stringify({ step: app.save.step, st: game.pl.state, p: [game.pl.p.x, game.pl.p.y, game.pl.p.z].map((v) => +v.toFixed(1)), hp: game.pl.hp | 0, scene: app.inScene, foes: game.fight.foes.length, k: game.k.id, lv: +game.k.level.toFixed(2), sil: +app.music.silent.toFixed(2), fps: game.fps | 0 }));
const hands = (p) => p.eval(() => { window.TEST = true; window.tap = (c, ms = 60) => { game.inp.fake(c); setTimeout(() => game.inp.fake(c, false), ms); }; });
/** FPS=30 처럼 주면 느린 컴퓨터인 듯 화면을 그만큼만 그린다. 움직임의 버그는 느릴 때 더 잘 드러난다 */
const slow = async (p) => { const n = +(process.env.FPS ?? 0); if (n) await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `if (!window.CAP) { window.CAP = ${n}; const raf = window.requestAnimationFrame.bind(window); let last = 0; window.requestAnimationFrame = (f) => raf(function g(t) { if (t !== last && t - last < ${1000 / n - 2}) return raf(g); last = t; f(t); }); }` }); };
/** 새 게임으로 */
export const fresh = async (p, slot, q = 2) => { await slow(p); await p.goto(`${GAME}/?go=n&slot=${slot}&q=${q}`); await p.until('window.app && window.app.play', 60000); await hands(p); };
/** 저장 자료 o를 심고 이어하기로 */
export const load = async (p, slot, o, q = 2) => { await slow(p); await p.goto(`${GAME}/art/ui_logo.webp`); await p.eval((k, s) => localStorage.setItem(k, JSON.stringify(s)), 'crescendo.save.v1.' + slot, { ...base, ...o }); await p.goto(`${GAME}/?go=c&slot=${slot}&q=${q}`); await p.until('window.app && window.app.play', 60000); await hands(p); await p.sleep(900); };
/** 가까운 적에게 다가가 박마다 치고, 예고된 박에 막거나 구른다 */
export const bot = (p, on = true) => p.eval((on) => { if (!on) { window.BOT = false; return; } if (window.BOT) return; window.BOT = true; let lb = -1; game.ticks.push(() => { if (!window.BOT || !game.inp.on) return; const F = game.fight, P = game.pl, f = F.foes.filter((x) => x.alive && !x.hidden).sort((a, b) => a.dist - b.dist)[0]; if (!f) return; const b = Math.floor(F.beat + 0.04); game.cam.yaw = Math.atan2(f.p.x - P.p.x, f.p.z - P.p.z); const far = f.dist > 3.2; if (far) game.inp.down.add('KeyW'); else game.inp.down.delete('KeyW'); if (b !== lb) { lb = b; const w = F.foes.find((x) => x.alive && x.state === 'wind' && x.atk && Math.abs(F.until(x.hitBeat)) < 0.16); if (w) { if (w.atk.kind === 'unblock') window.tap('KeyC'); else window.tap('Mouse2', 90); } else if (F.cres >= F.tutAt && b % 4 === 0) window.tap('KeyR'); else if (!far) window.tap('Mouse0'); else if (b % 2) window.tap('KeyQ'); } }); }, on);
/** 게임이 남긴 오류 */
export const errors = (p) => p.logs.filter((l) => /예외|error|Uncaught/i.test(l) && !/vite|AudioContext|adguard/i.test(l));
export const check = (name, ok, more = '') => { console.log(ok ? 'PASS' : 'FAIL', name, more); if (!ok) process.exitCode = 1; return ok; };
/** 시험을 맺으며: 남긴 오류가 없고, 그림자에 드는 것은 모두 그림자용 재질을 갖추었고, 그래픽 오류 없이 그려지는가 */
export const clean = async (p) => {
  const E = errors(p), g = await p.eval(() => { const s = game.stage, gl = s.r.getContext(), C = new Set(s.casters.map((c) => c.mesh)), L = [], e = []; game.world.scene.traverse((o) => { if (o.isMesh && (o.layers.mask & 3) === 3 && !C.has(o)) L.push(o.name || o.geometry.type); }); for (let i = 0; i < 9 && gl.getError(); i++); for (let i = 0; i < 4; i++) { game.draw(1 / 60); e.push(gl.getError()); } return { shade: L.slice(0, 6), gl: e.filter(Boolean) }; });
  return check('오류 없음', !E.length && !g.shade.length && !g.gl.length, [...E.slice(0, 3), g.shade.length ? '그림자용 재질 없음: ' + g.shade.join(', ') : '', g.gl.length ? '그래픽 오류 ' + g.gl.join(', ') : ''].filter(Boolean).join(' | ').slice(0, 600));
};
