/**
 * 가짜 패드를 꽂아, 단추 안내가 그 패드의 이름으로 나오는지 본다.
 *   PAD=1 node tools/test/chrome.mjs run tools/test/pads.mjs
 */
import { check, clean, load, SHOTS } from './play.mjs';
const IDS = { ds5: 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)', edge: '054c-0df2-DualSense Edge Wireless Controller', ds4: 'Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 09cc)', xbox: 'Xbox 360 Controller (XInput STANDARD GAMEPAD)' };
export default async (p) => {
  await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `window.PADID = ''; window.PADB = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })); Navigator.prototype.getGamepads = () => window.PADID ? [{ id: window.PADID, connected: true, mapping: 'standard', buttons: window.PADB, axes: [0, 0, 0, 0] }] : [];` });
  await load(p, 'pads', {});
  const seen = async (id) => { await p.eval((id) => { PADID = id; PADB[10] = { pressed: true, value: 1 }; }, id); await p.sleep(200); await p.eval(() => { PADB[10] = { pressed: false, value: 0 }; }); await p.sleep(200); return p.eval(() => { const e = document.createElement('div'), h = app.ui.tx('{jump}{roll}{attack}{use}{shoot}{guard}{sprint}{map}{menu}'); e.innerHTML = h; return { pad: game.inp.pad, same: e.innerHTML === h, k: [...e.querySelectorAll('kbd')].map((x) => x.textContent || x.querySelector('path').getAttribute('d')) }; }); };
  await p.eval(() => app.ui.hint('before', '{jump} 먼저 떠 있던 안내')); const cap = () => p.eval(() => [...document.querySelectorAll('.hint key-cap[data-k=jump]')].map((e) => e.textContent || '도형')); const K0 = await cap(); const R = {}; for (const k in IDS) { R[k] = await seen(IDS[k]); if (k === 'ds5') { await p.eval(() => { for (const [i, t] of ['{jump} 뛰기 {roll} 구르기', '{attack} 공격 {use} 살펴보기', '{shoot} {guard} {sprint}', '{map} 지도 {menu} 메뉴'].entries()) app.ui.hint('pads' + i, t); }); await p.sleep(700); const c = await p.eval(() => { const r = document.querySelector('.hint').getBoundingClientRect(); return { x: r.x - 20, y: r.y - 20, width: r.width + 40, height: r.height + 40 }; }); await p.shot(SHOTS + 'pads.jpg', { clip: c, scale: 2 }); } }
  const tail = (r) => r.k.slice(4).join(' '), shapes = (r) => new Set(r.k.slice(0, 4).filter((x) => x.startsWith('M'))).size;
  check('듀얼센스', shapes(R.ds5) === 4 && tail(R.ds5) === 'L1 R1 R2 Create Options' && R.ds5.pad && R.ds5.same, tail(R.ds5)); check('듀얼센스 엣지', R.edge.k.join() === R.ds5.k.join()); check('듀얼쇼크 4', shapes(R.ds4) === 4 && tail(R.ds4) === 'L1 R1 R2 Share Options', tail(R.ds4)); check('엑스박스', R.xbox.k.join(' ') === 'A B X Y LB RB RT View Menu', R.xbox.k.join(' '));
  const K1 = await cap(); await p.press('KeyL'); await p.sleep(200); const K2 = await cap(); check('떠 있는 안내도 바뀜', [[K0, 'Space'], [K1, 'A'], [K2, 'Space']].every(([k, t]) => k.length && k.every((x) => x === t)), JSON.stringify([K0, K1, K2]));
  await clean(p);
};
