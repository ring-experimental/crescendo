/**
 * 게임을 되풀이해 열어 매번 제때 열리는지 본다.
 *   node tools/test/chrome.mjs run tools/test/open.mjs 12
 * 큰 파일을 받는 도중 화면이 오래 멎으면 받기가 느림보가 되어 "불러오는 중"에서 못 벗어나던 일이 있었다. 열 번에 한 번꼴이라 여러 번 열어야 보인다.
 */
import { check, clean, GAME } from './play.mjs';
export default async (p, [n = '12']) => {
  const T = [];
  for (let i = 0; i < +n; i++) { const t = Date.now(); await p.goto(`${GAME}/?go=n&slot=open&q=2`); const ok = await p.until('window.app && window.app.play', 20000).then(() => true, () => false); T.push(ok ? +((Date.now() - t) / 1000).toFixed(1) : 99); }
  check(`되풀이해 열기 ${n}번`, Math.max(...T) < 9, JSON.stringify({ 초: T })); await clean(p);
};
