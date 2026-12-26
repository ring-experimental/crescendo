/**
 * 온 세상의 지붕과 골목, 성, 산을 화면 없이 빠르게 달리고 뛰어 본다. 한 걸음에 말이 안 되게 멀리 옮겨지거나 속에 박히면 실패.
 *   node tools/test/chrome.mjs run tools/test/roofs.mjs [지붕마다 몇 번] [골목과 들에서 몇 번]
 */
import { all, check, clean, load, T6 } from './play.mjs';
export default async (p, [times = '6', walks = '2500']) => {
  await load(p, 'test-roofs', { step: 'three', towers: T6, seen: all, boss: ['troll'], pos: [372, 21, 98, 0], hour: 10 });
  const r = await p.eval((N, W) => {
    app.camps.off = true; app.camps.clear(); game.paused = true; const pl = game.pl, S = game.world.build.sol, inp = game.inp, cam = game.cam, dt = 1 / 60; let seed = 7; const R = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const top = S.constructor.topAt, L = S.list.filter((s) => s.top === 1 && !(s.f & 32) && s.y2 - s.y1 > 1), jumps = [], stuck = [], hops = []; let steps = 0, km = 0; const t0 = performance.now(), hurt = pl.hooks.hurt; pl.hooks.hurt = () => {};
    const go = [];
    // 지붕: 용마루 쪽을 가운데로 이리저리
    for (const s of L) for (let k = 0; k < N; k++) { const u = (R() < 0.5 ? -1 : 1) * s.w * (0.35 + R() * 0.6), v = (R() * 2 - 1) * s.d * 0.9, x = s.x + u * s.c + v * s.s, z = s.z - u * s.s + v * s.c, y = S.floor(x, z, 999, 0).y; if (y <= top(s, x, z) + 0.05) go.push([s, x, y, z, Math.atan2(-Math.sign(u) * s.c, Math.sign(u) * s.s) + (R() - 0.5) * 2.6]); }
    // 골목과 들: 부딪히는 덩어리 둘레 아무 데나, 바닥에서
    for (let k = 0; k < W; k++) { const s = S.list[Math.floor(R() * S.list.length)], a = R() * 6.283, d = Math.hypot(s.w, s.d) * Math.min(1, R() + 0.3) + 1 + R() * 3, x = s.x + Math.sin(a) * Math.min(d, 14), z = s.z + Math.cos(a) * Math.min(d, 14), y = S.floor(x, z, Math.max(S.ground.at(x, z), s.y0) + 1, 0).y, q = { x, y: y + 0.02, z }; if (y > 0.3 && Math.max(Math.abs(x), Math.abs(z)) < 740 && !S.push(q, 0.32, 1.72, 0.46)) go.push([s, x, y, z, a + Math.PI + (R() - 0.5) * 2]); }
    for (const [s, x, y, z, a] of go) {
      pl.place(x, y, z, a); cam.yaw = a; inp.down.clear(); inp.clear(); inp.fake('KeyW'); if (R() < 0.7) inp.fake('ShiftLeft'); let next = 8 + Math.floor(R() * 40), off = -1, air = 0, deep = 0;
      for (let i = 0; i < 150; i++) {
        if (i === next) { inp.fake('Space'); off = i + 4 + Math.floor(R() * 14); next = i + 20 + Math.floor(R() * 50); } if (i === off) { inp.fake('Space', false); inp.clear(); } if (i % 40 === 20) cam.yaw += (R() - 0.5) * 1.2;
        const X = pl.p.x, Y = pl.p.y, Z = pl.p.z, st = pl.state; pl.update(dt, inp, cam); steps++; const d = Math.hypot(pl.p.x - X, pl.p.z - Z), up = pl.p.y - Y; km += d / 1000;
        if (/climb|zip/.test(pl.state) ? d > 1.6 || Math.abs(up) > 4 : d > 0.75 || up > 0.8) jumps.push([s.id, st + '→' + pl.state, +d.toFixed(2), +up.toFixed(2), [X, Y, Z].map((n) => +n.toFixed(1)).join(',')]);
        const t = s.top === 1 ? top(s, pl.p.x, pl.p.z, -0.35) : -1e9, into = t - pl.p.y; if ((pl.state === 'air' || pl.state === 'ground') && into > 0.5 && pl.p.y > s.y1) { if (++deep === 3) stuck.push([s.id, pl.state, +into.toFixed(2), [pl.p.x, pl.p.y, pl.p.z].map((n) => +n.toFixed(1)).join(',')]); } else deep = 0;
        if (pl.state === 'air') air++; else { if (st === 'air' && air > 2) hops.push(air); air = 0; }
      }
    }
    inp.down.clear(); inp.clear(); pl.hooks.hurt = hurt; game.paused = false; const by = {}; for (const j of jumps) by[j[1]] = (by[j[1]] ?? 0) + 1; hops.sort((a, b) => a - b);
    return { roofs: L.length, runs: go.length, steps, km: +km.toFixed(1), ms: Math.round(performance.now() - t0), jumps: jumps.length, by, max: jumps.length ? Math.max(...jumps.map((j) => j[2])) : 0, stuck: stuck.length, hop: hops[hops.length >> 1] / 60, few: jumps.sort((a, b) => b[2] - a[2]).slice(0, 6), in: stuck.slice(0, 5) };
  }, +times, +walks);
  check('지붕과 골목 달리기', r.jumps === 0 && r.stuck === 0 && r.km > r.steps / 60 * 0.002, JSON.stringify(r)); await clean(p);
};
