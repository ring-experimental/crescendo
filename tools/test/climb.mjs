/**
 * 앞으로 가기와 뛰기만으로 오를 수 있는가: 망루의 사다리(안팎), 전망대로 가는 길, 도시의 아무 벽 60곳. 화면 없이 빠르게.
 *   node tools/test/chrome.mjs run tools/test/climb.mjs
 */
import { check, clean, GAME } from './play.mjs';
export default async (p) => {
  await p.goto(`${GAME}/?test&q=0`); await p.until('window.READY===true', 60000);
  await p.eval(() => {
    game.run = false; app.camps.off = true; app.camps.clear(); game.sfx.move = () => {}; const pl = game.pl, S = game.world.build.sol, inp = game.inp, dt = 1 / 60;
    /** (x, z)에서 출발해 점들을 차례로 찾아간다. 벽에 막혀 서 있으면 뛴다 */
    window.walk = (x, y, z, pts, lim = 30) => { pl.place(x, S.floor(x, z, y, 0.1).y, z, 0); pl.hp = 100; inp.down.clear(); inp.clear(); let all = 0; for (const [tx, tz, ty] of pts) { let t = 0; for (; t < lim; t += dt) { const dx = tx - pl.p.x, dz = tz - pl.p.z; if (pl.state !== 'climb' && pl.state !== 'move') game.cam.yaw = Math.atan2(dx, dz); inp.fake('KeyW'); if (pl.state === 'ground' && pl.speed < 1.4 && Math.round(t / dt) % 24 === 20) inp.fake('Space'); else inp.fake('Space', false); pl.update(dt, inp, game.cam); if (Math.hypot(dx, dz) < 0.9 && Math.abs(pl.p.y - ty) < 0.7 && pl.state === 'ground') break; } all += t; if (t >= lim) { inp.down.clear(); return '막힘 ' + pl.state + ' ' + [pl.p.x, pl.p.y, pl.p.z].map((n) => n.toFixed(1)).join(','); } } inp.down.clear(); return +all.toFixed(1); };
  });
  const L = await p.eval(() => { const T = game.world.build.towers.lookout, b = T.y - 22.4, o = {}; for (const [n, x, z, f, tx, tz] of [['1층 바깥', 7, 0, 0, 4.4, 0], ['1층 안쪽', 2, 0, 0, 5.5, 0], ['2층 바깥', 0, -4.74, 7.4, 0, -3.7], ['2층 안쪽', 0, -2, 7.4, 0, -4.9], ['3층 바깥', -4.1, 0, 14.8, -3, 0], ['3층 안쪽', -2, 0, 14.8, -4.2, 0]]) o[n] = walk(T.x + x, b + f + 1, T.z + z, [[T.x + tx, T.z + tz, b + [7.4, 14.8, 22.4][Math.round(f / 7.4)]]], 14); return o; });
  check('망루 사다리', Object.values(L).every((v) => typeof v === 'number'), JSON.stringify(L));
  const W = await p.eval(() => { const T = game.world.build.towers, a = T.belfry, m = T.pavilion, q = T.aqueduct, s = Math.sin(Math.atan2(274, -335.6)), c = Math.cos(Math.atan2(274, -335.6)), k = (0.5 / 12) * Math.PI * 2; return { '성당 옆벽에서 종루까지': walk(a.x + 4.7, 999, a.z + 16, [[a.x, a.z + 1, a.y - 9]], 60), '종루 사다리': walk(a.x - 1.8, a.y - 3, a.z + 0.2, [[a.x + 0.9, a.z - 1.8, a.y - 9], [a.x + 2.6, a.z - 1.8, a.y]]), '음악당 기둥': walk(m.x + Math.sin(k) * 14, 999, m.z + Math.cos(k) * 14, [[m.x, m.z, m.y]], 50), '수도교 갑판에서 탑 밑으로': walk(q.x - s * 10, 32, q.z - c * 10, [[q.x, q.z, 31], [q.x + s * 5, q.z + c * 5, 31]], 20), '수도교 난간에서 꼭대기': walk(q.x - s * 10 + c * 1.1, 32, q.z - c * 10 - s * 1.1, [[q.x - s * 7 + c * 1.52, q.z - c * 7 - s * 1.52, 31.8], [q.x - s * 2.6 + c * 1.5, q.z - c * 2.6 - s * 1.5, 44]], 20) }; });
  check('전망대로 가는 길', Object.values(W).every((v) => typeof v === 'number'), JSON.stringify(W));
  const C = await p.eval((n) => {
    const S = game.world.build.sol; let seed = 7, ok = 0, all = 0; const R = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), no = [], t0 = performance.now();
    while (all < n && performance.now() - t0 < 40000) { const x = 250 + R() * 230, z = -90 + R() * 290, y = S.floor(x, z, 400, 0).y; if (S.push({ x, y: y + 0.05, z }, 0.5, 1.7, 0.5) || S.ceil(x, z, y + 0.3) < y + 30) continue; let b = null; for (let i = 0; i < 16; i++) { const A = (i / 16) * 6.2832, h = S.ray(x, y + 1.2, z, Math.sin(A), 0, Math.cos(A), 7); if (h.t < (b?.t ?? 7) && h.s && h.s.f & 1 && Math.max(h.s.y1, h.s.y2) > y + 5) b = { t: h.t, x: x + Math.sin(A) * h.t - h.nx * 2, z: z + Math.cos(A) * h.t - h.nz * 2 }; } if (!b) continue; all++; const pl = game.pl; pl.place(x, y, z, 0); let t = 0; game.inp.down.clear(); for (; t < 16; t += 1 / 60) { if (pl.state !== 'climb' && pl.state !== 'move') game.cam.yaw = Math.atan2(b.x - pl.p.x, b.z - pl.p.z); game.inp.fake('KeyW'); if (pl.state === 'ground' && pl.speed < 1.4 && Math.round(t * 60) % 24 === 20) game.inp.fake('Space'); else game.inp.fake('Space', false); pl.update(1 / 60, game.inp, game.cam); if (pl.p.y > y + 4.5 && pl.state === 'ground') break; } if (t < 16) ok++; else no.push([x, y, z].map((v) => v.toFixed(0)).join(',')); } game.inp.down.clear(); return { ok, all, no };
  }, 60);
  check('도시의 벽', C.ok >= C.all * 0.95 && C.all === 60, JSON.stringify(C)); await clean(p);
};
