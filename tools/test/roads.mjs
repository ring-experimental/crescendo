/**
 * 모든 길을 양쪽으로, 뛰어오르거나 매달리지 않고 앞으로 가기만으로 끝까지 걸을 수 있는가. 길이 끊겨 떨어지거나 막히면 실패.
 *   node tools/test/chrome.mjs run tools/test/roads.mjs [길 이름]
 */
import { all, check, clean, load, T6 } from './play.mjs';
export default async (p, [only = '']) => {
  await load(p, 'test-roads', { step: 'three', towers: T6, seen: all, boss: ['troll'], pos: [372, 21, 98, 0], hour: 10 });
  const r = await p.eval((only) => {
    app.camps.off = true; app.camps.clear(); game.paused = true; const pl = game.pl, S = game.world.build.sol, inp = game.inp, cam = game.cam, dt = 1 / 60, out = [], hurt = pl.hooks.hurt, f1 = (n) => +n.toFixed(1); pl.hooks.hurt = () => {};
    for (const [id, pts] of Object.entries(game.world.ground.roads)) { if (only && id !== only) continue;
      // 길을 1m마다 나눈다
      const q = []; for (let i = 0; i < pts.length - 1; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = Math.hypot(bx - ax, bz - az); for (let k = 0; k < Math.max(1, Math.round(L)); k++) { const t = k / Math.max(1, Math.round(L)); q.push([ax + (bx - ax) * t, az + (bz - az) * t]); } } q.push(pts.at(-1).slice(0, 2));
      for (const back of [false, true]) for (const run of [false, true]) {
        const w = back ? [...q].reverse() : q, bad = [], y0 = S.floor(w[0][0], w[0][1], S.ground.at(w[0][0], w[0][1]) + 1.5, 0).y; let at = 0, wait = 0, off = 0, air = 0, s = 0; pl.place(w[0][0], y0, w[0][1], 0); inp.down.clear(); inp.clear(); inp.fake('KeyW'); if (run) inp.fake('ShiftLeft');
        const note = (why) => { const c = [why, f1(pl.p.x), f1(pl.p.y), f1(pl.p.z)]; if (!bad.length || Math.hypot(bad.at(-1)[1] - c[1], bad.at(-1)[3] - c[3]) > 12) bad.push(c); };
        for (; s < q.length * 60 && at < w.length - 2; s++) {
          // 몸에서 가장 가까운 자리로 나아가고, 그보다 조금 앞을 본다
          let b = 1e9, n = at; for (let k = at; k < Math.min(w.length, at + 12); k++) { const d = Math.hypot(w[k][0] - pl.p.x, w[k][1] - pl.p.z); if (d < b) { b = d; n = k; } } if (n > at) { at = n; wait = 0; } else if (++wait > 240) { note('막힘'); at += 14; if (at >= w.length - 2) break; const x = w[at][0], z = w[at][1]; pl.place(x, S.floor(x, z, Math.max(S.ground.at(x, z), pl.p.y) + 3, 0).y, z, 0); wait = 0; continue; }
          const g = w[Math.min(w.length - 1, at + 4)]; cam.yaw = Math.atan2(g[0] - pl.p.x, g[1] - pl.p.z); const y = pl.p.y; pl.update(dt, inp, cam); off = Math.max(off, b);
          if (pl.state === 'air') { if (++air === 24) note('떨어짐'); } else { air = 0; if (/climb|hang|zip|swim/.test(pl.state)) note(pl.state); } if (pl.p.y - y > 0.5) note('솟음');
        }
        out.push({ id: id + (back ? '←' : '→') + (run ? ' 달리기' : ' 걷기'), m: q.length, sec: f1(s * dt), off: f1(off), bad });
      }
    }
    inp.down.clear(); inp.clear(); pl.hooks.hurt = hurt; game.paused = false; return out;
  }, only);
  for (const id of [...new Set(r.map((x) => x.id.split(/[←→]/)[0]))]) { const L = r.filter((x) => x.id.startsWith(id)), B = L.flatMap((x) => x.bad.map((b) => x.id + ' ' + b.join(' '))); check('길 ' + id, !B.length, JSON.stringify({ m: L[0].m, sec: L.map((x) => x.sec), off: Math.max(...L.map((x) => x.off)), bad: B.slice(0, 8) })); }
  await clean(p);
};
