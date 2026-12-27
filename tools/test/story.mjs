/**
 * 이야기를 끝까지 달려 본다. 길 찾기는 건너뛰고(목적지 옆에 세운다) 대화·조율·싸움·장면 전환은 진짜로 한다.
 *   node tools/test/chrome.mjs run tools/test/story.mjs a     새 게임 → 세 수호자 앞
 *   node tools/test/chrome.mjs run tools/test/story.mjs b     세 수호자 → 음악당 → 성
 *   node tools/test/chrome.mjs run tools/test/story.mjs end   대침묵 네 국면 → 결말
 */
import { all, bot, check, clean, fresh, load, SHOTS, st, T3 } from './play.mjs';
export default async (p, [w = 'a']) => {
  const end = w === 'b' ? 'castle' : 'three', t0 = Date.now(), T = () => ((Date.now() - t0) / 1000).toFixed(1); let n = 0;
  if (w === 'end') {
    await load(p, 'story-end', { step: 'castle', towers: [...T3, 'pavilion'], boss: ['troll', 'odile', 'valkyrie'], seen: all, pos: [385, 92.5, -345, -1.57], hour: 18.5 }); await p.eval(() => game.inp.fake('KeyW')); await p.until('app.inScene', 8000); await p.eval(() => game.inp.fake('KeyW', false));
    for (let i = 0; i < 60 && await p.eval(() => app.inScene); i++) { await p.press('KeyE'); await p.sleep(350); } check('대침묵 등장', await p.eval(() => !!game.fight.boss)); await bot(p);
    for (const k of [0.8, 0.5, 0.27, 0.1]) { await p.sleep(3500); await p.press('KeyE'); await p.eval((k) => { const b = game.fight.boss; if (b) b.hp = Math.min(b.hp, b.maxHp * k); game.pl.hp = game.pl.maxHp; }, k); console.log('국면', await p.eval(() => JSON.stringify({ ph: game.fight.boss?.phase, song: game.k.id, foes: game.fight.foes.length }))); if (process.env.SHOT) await p.shot(`${SHOTS}story_end_${n++}.jpg`); }
    check('마지막 국면은 환희의 송가', await (async () => { for (let i = 0; i < 60; i++) { if (await p.eval("game.fight.boss?.phase===4 && game.k.id==='ode' && !app.inScene")) return true; if (await p.eval('app.inScene')) { if (process.env.SHOT && i % 2) await p.shot(`${SHOTS}breath_${i}.jpg`); await p.press('KeyE'); } await p.sleep(420); } return false; })()); await p.sleep(1500); await p.eval(() => { const b = game.fight.boss; if (b) b.hp = 1; }); await p.until('app.inScene', 20000); check('결말 장면', await p.eval(() => app.save.boss.includes('silence')), T() + '초'); for (let i = 0; i < 60 && !await p.eval("app.save.towers.includes('keep')"); i++) { if (process.env.SHOT && i % 2) await p.shot(`${SHOTS}farewell_${i}.jpg`); await p.press('KeyE'); await p.sleep(420); } if (process.env.SHOT) { await p.sleep(1500); await p.shot(`${SHOTS}farewell_keep.jpg`); } check('주탑이 스스로 운다', await p.eval("app.save.towers.includes('keep')"), T() + '초'); await clean(p); return;
  }
  if (w === 'a') await fresh(p, 'story-a'); else await load(p, 'story-b', { step: 'three', towers: ['mill', 'belfry'], seen: all, talked: ['rosa', 'rosa:0'], pos: [372, 20.4, 98, 0.6], hour: 10 });
  await p.eval(() => { const g = game; window.put = (x, z, y = 400, yaw = null) => { const f = g.world.build.sol.floor(x, z, y, 0).y; g.pl.place(x, f, z, yaw ?? g.pl.yaw); g.cam.snap(g.pl.p, yaw ?? g.pl.yaw); return f; }; window.aim = (x, z) => { g.cam.yaw = Math.atan2(x - g.pl.p.x, z - g.pl.p.z); }; window.did = {}; });
  let last = '', stuck = 0;
  while (Date.now() - t0 < 74000) {
    const s = await p.eval(() => ({ step: app.save.step, scene: app.inScene, tell: app.ui.telling, talk: !!document.querySelector('.talk.on'), boss: app.save.boss.length, on: game.inp.on, foes: game.fight.foes.filter((f) => f.alive).length, st: game.pl.state }));
    if (s.step !== last) { console.log(T() + 's', last, '→', s.step, await st(p)); last = s.step; stuck = Date.now(); if (process.env.SHOT) await p.shot(`${SHOTS}story_${w}_${n++}.jpg`); if (s.step === end) break; }
    if (s.tell) { await p.press('Escape'); await p.sleep(250); await p.press('KeyE'); await p.sleep(250); continue; }
    if (s.scene || s.talk || !s.on) { await p.press('KeyE'); await p.sleep(260); continue; }
    if (Date.now() - stuck > 40000) { console.log('막힘', await st(p)); await p.shot(`${SHOTS}story_${w}_stuck.jpg`); break; }
    await p.eval(async (step) => {
      const g = game, P = g.pl.p, D = window.did, hold = (k, on = true) => g.inp.fake(k, on), M = app.story.marks()[0];
      if (step === 'look') put(-19, 528); else if (step === 'roof') put(4, 524, 400, -1.8);
      else if (step === 'hay' || step === 'faith') { if (g.pl.state === 'ground' && M) { if (step === 'faith' && !D.f) { D.f = 1; } aim(M.x, M.z); hold('KeyW'); tap('Space'); } }
      else if (step === 'road') { hold('KeyW', false); put(-60, 470, 400, -2.6); }
      else if (step === 'mill' || step === 'belfry' || step === 'pavilion') { window.BOT = false; hold('KeyW', false); const F = app.forks.list?.find?.((f) => f.id === step); const K = step + (step === 'pavilion' && app.barks.done('podium') ? '2' : ''); if (step === 'pavilion' && K === step) { if (game.fight.inCombat) { window.BOT = true; return; } put(M.x, M.z + 0.6, M.y, 3.14); return; } if (game.fight.inCombat) { window.BOT = true; return; } /* 지붕까지 따라온 까마귀는 먼저 물리친다 */ if (!D[K]) { D[K] = 1; const T = M; put(T.x + 1.1, T.z + 0.9, T.y + 0.5, -2.3); } tap('KeyE'); }
      else if (step === 'town') put(300, 100, 60); else if (step === 'rosa' || step === 'rosa2') { if (!D[step]) { D[step] = 1; const l = app.folk.where('rosa'); g.pl.place(l.x - 1.2, l.y - 2, l.z + 1.4, 2.4); g.cam.snap(P, 2.4); } else tap('KeyE'); }
      else if (step === 'three') { const id = ['troll', 'odile', 'valkyrie'].find((b) => !app.save.boss.includes(b)); const b = g.fight.boss; if (!D[id]) { D[id] = 1; window.BOT = false; const A = { troll: [-586, 47, -70, -1.57], odile: [231, 1.5, -78, -1.57], valkyrie: [-121, 153, -580, -1.57] }[id]; put(A[0], A[2], A[1] + 6, A[3]); hold('KeyW'); } else if (b) { hold('KeyW', false); D.go = (D.go ?? 0) + 1; if (D.go > 8) { D.go = 0; b.hp = Math.min(b.hp, 20); b.hurt(500, 2, null, {}); } } }
    }, s.step);
    if (s.step === 'ambush') { await bot(p); await p.eval(() => { for (const f of game.fight.foes) f.hp = Math.min(f.hp, 8); }); } if (s.step === 'three') await bot(p); await p.sleep(s.step === 'hay' || s.step === 'faith' ? 500 : 320);
  }
  check('이야기 ' + w, await p.eval((e) => app.save.step === e, end), `${T()}초 ${await st(p)}`); await clean(p);
};
