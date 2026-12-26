/**
 * 질주를 사람처럼 달려 본다.
 *   node tools/test/chrome.mjs run tools/test/race.mjs roofs|arches|stars     (LOG=1 이면 음마다 걸린 시간도 적는다)
 */
import { all, check, clean, load, SHOTS, T6 } from './play.mjs';
export default async (p, [id = 'roofs']) => {
  await load(p, 'race-' + id, { step: 'three', towers: T6, seen: all, boss: ['troll'], pos: [372, 21, 98, 0], hour: 10 }); await p.sleep(600);
  await p.eval((id) => { void app.race.start(app.race.list.find((c) => c.id === id)); }, id); await p.until("app.race.phase==='run'", 14000);
  // 달리는 손: 다음 음표를 보고 달리고, 끝에서 뛰고, 벽 앞에서 오르고, 떨어지며 구른다
  await p.eval(() => {
    const inp = game.inp, pl = game.pl, S = game.world.build.sol, down = {}; window.LOG = []; window.ST = 0; window.DONE = false; const set = (k, v) => { if (!!down[k] === v) return; down[k] = v; inp.fake(k, v); }, tap = (k) => { inp.fake(k, true); setTimeout(() => inp.fake(k, false), 50); }; let lastJ = 0, stuck = 0, li = -1, lt = 0; window.BOT = setInterval(() => {
      const R = app.race; if (R.phase !== 'run') { if (R.phase === 'end') { set('KeyW', false); set('ShiftLeft', false); set('Space', false); clearInterval(window.BOT); } return; } const q = R.pts[R.i], P = pl.p, dx = q[0] - P.x, dz = q[2] - P.z, d = Math.hypot(dx, dz) || 1, yaw = Math.atan2(dx, dz), now = performance.now(); if (R.i !== li) { window.LOG.push([R.i, +R.t.toFixed(1), pl.state, Math.round(pl.hp)]); li = R.i; lt = now; }
      game.cam.yaw = yaw; set('KeyW', true); set('ShiftLeft', true); const s = Math.sin(yaw), c = Math.cos(yaw), dy = q[1] - 1 - P.y;
      if (pl.state === 'ground') { const f1 = S.floor(P.x + s * 0.9, P.z + c * 0.9, P.y + 0.6, 0).y, f2 = S.floor(P.x + s * 1.5, P.z + c * 1.5, P.y + 0.6, 0).y, wall = S.ray(P.x, P.y + 1.1, P.z, s, 0, c, 1.1).t < 1.1; if (now - lastJ > 260 && ((f1 < P.y - 1.4 && f2 < P.y - 1.4) || wall || (d < 1.6 && dy > 1.6))) { lastJ = now; tap('Space'); } }
      else if (pl.state === 'air' || pl.state === 'dive') { const f = S.floor(P.x + pl.v.x * 0.16, P.z + pl.v.z * 0.16, P.y + 0.5, 0).y; if (id0 === 'stars') { const can = d * 0.2, br = Math.max(0, -pl.v.y - 2) / 3, want = !(P.y - (q[1] - 1) > can + 1.5 + br && P.y > 3); if (now - lastJ > 200) { if (want && now - (window.gp ?? 0) > 260) { window.gp = now; inp.fake('Space', false); down.Space = false; setTimeout(() => { inp.fake('Space', true); down.Space = true; }, 40); } else if (!want) set('Space', false); } } else if (pl.v.y < -9 && P.y - f < 3.2) tap('KeyC'); }
      else if (pl.state === 'glide') { const can = d * 0.2; if (P.y - (q[1] - 1) > can + 5) set('Space', false); else set('Space', true); }
      else if (pl.state === 'climb') { if (now - lastJ > 420) { lastJ = now; tap('Space'); } }
      else if (pl.state === 'zip') { const z = pl.zip; if (z && pl.zk > 0.93 && now - lastJ > 600) { lastJ = now; tap('Space'); } }
      if (now - lt > 9000) { window.LOG.push(['막힘', R.i, pl.state, [P.x, P.y, P.z].map((v) => +v.toFixed(1)).join(','), q.map((v) => +v.toFixed(1)).join(',')]); lt = now; if (++window.ST > 1) window.DONE = true; }
    }, 16); const id0 = app.race.cur.id;
  });
  const t0 = Date.now(); let n = 0; while (Date.now() - t0 < 100000 && !await p.eval("app.race.phase!=='run'||window.DONE")) { if (process.env.SHOT && Date.now() - t0 > n * 8000) await p.shot(`${SHOTS}race_${id}_${n++}.jpg`); await p.sleep(100); }
  await p.sleep(3400); const r = await p.eval(() => ({ t: +app.race.t.toFixed(1), i: app.race.i, n: app.race.pts.length, miss: app.race.miss, hp: Math.round(game.pl.hp), rec: app.save.races })); check('질주 ' + id, r.rec[id] !== undefined && r.miss === 0, JSON.stringify(r)); if (r.rec[id] === undefined || process.env.LOG) console.log(await p.eval(() => window.LOG.map((l) => l.join('·')).join(' | '))); await clean(p);
};
