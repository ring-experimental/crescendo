/**
 * 대본의 말이 제때 뜨는지 본다: 외침, 속말, 새 장면, 성으로 오르는 오선줄, 악보첩.
 *   node tools/test/chrome.mjs run tools/test/voices.mjs barks [수호자]    싸움 중 외침
 *   node tools/test/chrome.mjs run tools/test/voices.mjs ending   결말을 끝까지
 *   node tools/test/chrome.mjs run tools/test/voices.mjs world    속말·대화·지휘대·오선줄·악보첩     (SHOT=1 이면 그림도 남긴다)
 */
import { all, bot, check, clean, load, SHOTS, T3 } from './play.mjs';
const B3 = ['troll', 'odile', 'valkyrie'], shot = async (p, n) => { if (process.env.SHOT) await p.shot(`${SHOTS}voices_${n}.jpg`); };
const text = (p, s) => p.eval((s) => { const e = document.querySelector(s); return e?.classList.contains('on') ? e.innerText.replace(/\s+/g, ' ').trim() : ''; }, s);
const key = (p, n, ok) => (async () => { const seen = new Set(); for (let i = 0; i < n; i++) { if (await p.eval(ok)) return seen; const c = await text(p, '.cap') || await text(p, '.talk'); if (c) seen.add(c); await p.press('KeyE'); await p.sleep(240); } return seen; })();
export default async (p, [w = 'world', only]) => {
  if (w === 'ending') { // 결말을 끝까지 넘겨 보고, 되찾은 세상으로 돌아오는지
    await load(p, 'voices-e', { step: 'castle', towers: [...T3, 'pavilion'], boss: B3, seen: all, pos: [385, 92.5, -345, -1.57], hour: 18 }); await p.eval(() => { app.save.boss.push('silence'); void app.story.finale({ ...game.pl.p, x: game.pl.p.x - 7, clone() { return this; } }); }); await p.until('app.inScene', 9000); const seen = new Set(); let back = false;
    for (let i = 0; i < 150 && !back; i++) { const c = await text(p, '.cap') || await text(p, '.talk') || (await p.eval(() => app.ui.telling)); if (c) seen.add(String(c).slice(0, 22)); if (process.env.SHOT && i % 25 === 24) await shot(p, 'ending_' + i); if (i % 2) await p.press('KeyE'); await p.sleep(380); back = await p.eval(() => app.save.step === 'free' && !app.inScene && !app.ui.telling && !app.ui.talking); }
    check('결말 뒤의 세상', back, [...seen].join(' / ')); check('주탑의 색이 남아 있다', await p.eval(() => app.save.towers.includes('keep') && game.stage.zones.some((z) => z.x === 318 && z.y === -376 && z.z === 280))); await p.sleep(800); await shot(p, 'free'); await clean(p); return;
  }
  if (w === 'barks') {
    for (const [id, pos, step] of [['troll', [-586, 47, -70, -1.57], 'three'], ['odile', [231, 1.5, -78, -1.57], 'three'], ['valkyrie', [-121, 153, -580, -1.57], 'three'], ['silence', [385, 92.5, -345, -1.57], 'castle']].filter((x) => !only || x[0] === only)) {
      await load(p, 'voices-' + id, { step, towers: [...T3, 'pavilion'], boss: step === 'castle' ? B3 : [], seen: all, pos, hour: 12 }); await p.eval(() => game.inp.fake('KeyW')); await p.until('app.inScene', 9000); await p.eval(() => game.inp.fake('KeyW', false)); const pre = await key(p, 60, '!app.inScene'); check(`${id} 만남의 말`, pre.size >= (id === 'silence' ? 1 : 2), [...pre].map((s) => s.slice(0, 16)).join(' / '));
      // 말이 뜰 때마다 적는다. 기술마다 부르는 열쇠를 바로 울려 본다
      await p.eval(() => { window.SAID = []; const u = app.ui.bark.bind(app.ui); app.ui.bark = (s, n, l) => { if (s) SAID.push((n ? n + ': ' : '') + s); u(s, n, l); }; }); await bot(p); await p.until('SAID.length > 0', 26000).catch(() => {}); await p.sleep(300); await shot(p, 'bark_' + id); const n = await p.eval(() => { const b = game.fight.boss; if (b) b.hp = b.maxHp * 0.5; game.pl.hp = game.pl.maxHp; return SAID.length; }); await p.until(`SAID.length > ${n}`, 20000).catch(() => {}); await p.sleep(300); await shot(p, 'bark_' + id + '_2'); const s = await p.eval(() => SAID); check(`${id} 외침`, n > 0 && s.length > n, s.join(' | '));
      if (id === 'troll') { await p.eval(() => { window.BOT = false; game.pl.inv = 0; game.pl.hp = 1; game.fight.die(); }); await p.sleep(900); await shot(p, 'down'); check('산왕 앞에서 쓰러짐', (await text(p, '.bark')).includes('행진이')); await p.sleep(2600); await shot(p, 'dead'); check('다 카포의 말', (await p.eval(() => document.querySelector('.dead p')?.innerText ?? '')).includes('숨부터')); }
    }
    await clean(p); return;
  }
  // 걷는 동안의 속말
  await load(p, 'voices-w', { step: 'three', towers: ['mill', 'belfry'], seen: all, talked: ['rosa', 'rosa:0'], boss: [], pos: [372, 20.4, 98, 0.6], hour: 10 }); await p.sleep(1500); const t1 = await text(p, '.bark'); await shot(p, 'think'); check('세 갈래의 박 속말', t1.includes('호수 너머'), t1);
  // 로자: 깨운 수호자 수에 따라, 옛 저장(rosa:0)과도 맞는지
  for (const n of [0, 1, 2, 3]) { const r = await p.eval((n) => { app.save.boss = ['troll', 'odile', 'valkyrie'].slice(0, n); const L = app.folk.list.find((l) => l.d.id === 'rosa').d.lines.find((x) => !x.when || x.when(app)); return L.key; }, n); check(`로자 ${n}`, r === ['2', 'b1', 'b2', '1'][n], r); }
  // 빈 지휘대 → 조율 → 성으로
  await load(p, 'voices-p', { step: 'pavilion', towers: T3, seen: all, talked: ['rosa', 'rosa:0'], boss: B3, pages: [0, 3, 10], boxes: ['box_silent'], pos: [10, 6, 22, 3.14], hour: 10 });
  check('지휘대 앞에 서기 전에는 잠겨 있다', await p.eval(() => app.story.sealed('pavilion').includes('지휘대') && game.pl.zips.at(-1).off)); await p.eval(() => { const g = game, f = g.world.build.sol.floor(10, 8.5, 8, 0).y; g.pl.place(10, f, 8.5, 3.14); }); await p.until('app.inScene', 5000); await p.sleep(1200); await shot(p, 'podium'); const c = await key(p, 40, '!app.inScene'); check('지휘대의 일곱 줄', c.size >= 6, String(c.size)); await p.sleep(400);
  await p.eval(() => { const T = app.forks.get('pavilion'), g = game; g.pl.place(T.x + 1.2, T.y, T.z + 0.8, -2.3); }); await p.sleep(500); await p.press('KeyE'); await p.sleep(7400); for (let i = 0; i < 2; i++) { await p.press('KeyE'); await p.sleep(700); } await p.sleep(1700); await shot(p, 'rise'); await key(p, 50, '!app.inScene'); await p.sleep(300); check('성으로 오르는 줄이 걸렸다', await p.eval(() => !game.pl.zips.at(-1).off && app.save.step === 'castle'));
  await p.eval(() => { const z = game.pl.zips.at(-1); const w = Math.atan2(z.b[0] - z.a[0], z.b[2] - z.a[2]); game.pl.place(z.a[0], app.forks.get('pavilion').y, z.a[2], w); game.cam.snap(game.pl.p, w); game.pl.mountZip(z); }); await p.sleep(7000); await shot(p, 'ride'); await p.until("game.pl.state==='ground'", 25000).catch(() => {}); const at = await p.eval(() => [game.pl.p.x, game.pl.p.y, game.pl.p.z].map((v) => +v.toFixed(1)).concat(Math.round(game.pl.hp), game.pl.state)); check('성벽 위에 내린다', at[1] > 99 && Math.hypot(at[0] - 330, at[2] + 298.7) < 4, at.join(' ')); await p.sleep(1200); await shot(p, 'wall');
  await p.eval(() => { app.menus.open('book'); app.menus.tab = 2; app.menus.b_book(app.menus.box.book); }); await p.sleep(500); await shot(p, 'leaves'); check('악보첩의 낱장', await p.eval(() => document.querySelectorAll('.leaves section:not(.no)').length === 3)); await p.eval(() => { app.menus.tab = 1; app.menus.who = 'silence'; app.save.met.push('silence'); app.menus.b_book(app.menus.box.book); }); await p.sleep(500); await shot(p, 'cast'); await p.eval(() => app.menus.close());
  // 질주를 마친 한마디
  await p.eval(() => { const r = app.race; r.cur = r.list[0]; r.phase = 'end'; void r.word(r.cur, 'best'); }); await p.sleep(1600); check('질주의 한마디', (await text(p, '.talk')).startsWith('오토'), await text(p, '.talk')); await clean(p);
};
