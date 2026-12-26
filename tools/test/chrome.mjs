/**
 * 시험용 크롬(화면 없음)을 조종한다. 임시 프로필만 쓰고 사용자의 크롬은 건드리지 않는다.
 *   node tools/test/chrome.mjs start            켜기 (백그라운드로 실행해 둘 것)
 *   node tools/test/chrome.mjs run 스크립트.mjs   스크립트에 page를 넘겨 실행 (TAB=1.. 이면 따로 연 탭에서)
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
const PORT = +(process.env.CDP_PORT ?? 9377), EXE = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync);
/** 탭마다 창을 따로 연다. 같은 창의 뒤쪽 탭은 화면을 그리지 않기 때문 */
async function open(n) {
  const v = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json(), ws = new WebSocket(v.webSocketDebuggerUrl); await new Promise((r) => { ws.onopen = r; }); const id = await new Promise((r) => { ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id === 1) r(m.result.targetId); }; ws.send(JSON.stringify({ id: 1, method: 'Target.createTarget', params: { url: 'about:blank' + (n ? '#tab' + n : ''), newWindow: true, width: 1600, height: 900 } })); }); ws.close();
  return (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).find((x) => x.id === id);
}
export async function connect(w = 1600, h = 900) {
  const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(), n = +(process.env.TAB ?? 0), pages = list.filter((x) => x.type === 'page' && (n ? x.url.includes('#tab' + n) || x.url.includes('tab=' + n) : !/tab=?\d/.test(x.url))), t = n && !process.env.KEEP ? await open(n) : pages[0] ?? (await open(n)); /* 앞 시험의 닫히는 창을 잡지 않게, 창 번호가 있으면 늘 새로 연다 */ for (const x of pages) if (x.id !== t.id) await fetch(`http://127.0.0.1:${PORT}/json/close/${x.id}`).catch(() => {});
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; }); let id = 0; const wait = new Map(), logs = []; ws.onclose = () => { for (const [, j] of wait.values()) j(new Error('창이 닫혔습니다')); wait.clear(); };
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id) { const p = wait.get(m.id); wait.delete(m.id); m.error ? p[1](new Error(m.error.message)) : p[0](m.result); } else if (m.method === 'Runtime.consoleAPICalled') logs.push(`[${m.params.type}] ` + m.params.args.map((a) => a.value ?? a.description ?? JSON.stringify(a.preview?.properties?.map((p) => p.value))).join(' ')); else if (m.method === 'Runtime.exceptionThrown') logs.push('[예외] ' + (m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text)); };
  const send = (method, params = {}) => new Promise((r, j) => { const k = ++id; wait.set(k, [r, j]); ws.send(JSON.stringify({ id: k, method, params })); });
  // 컴퓨터에 꽂힌 진짜 게임패드가 자동 조종을 흔들지 않게 한다 (패드를 시험할 때는 PAD=1)
  if (!process.env.PAD) await send('Page.addScriptToEvaluateOnNewDocument', { source: 'Navigator.prototype.getGamepads = () => [];' });
  await send('Page.enable'); await send('Runtime.enable'); await send('Emulation.setFocusEmulationEnabled', { enabled: true }); await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
  const page = {
    send, logs, sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
    async goto(u) { const n = +(process.env.TAB ?? 0); if (n) u += (u.includes('?') ? '&' : '?') + 'tab=' + n; await send('Page.navigate', { url: u }); await page.sleep(250); },
    async eval(f, ...a) { const r = await send('Runtime.evaluate', { expression: typeof f === 'string' ? f : `(${f})(${a.map((x) => JSON.stringify(x)).join(',')})`, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result.value; },
    async until(f, ms = 30000) { const t = Date.now(); while (Date.now() - t < ms) { if (await page.eval(f).catch(() => false)) return true; await page.sleep(120); } throw new Error('기다리다 끝남: ' + f); },
    async shot(file, o = {}) { const r = await send('Page.captureScreenshot', { format: 'jpeg', quality: o.q ?? 86, ...(o.clip ? { clip: { ...o.clip, scale: o.scale ?? 1 } } : {}) }); writeFileSync(file, Buffer.from(r.data, 'base64')); },
    async key(code, down = true, key = code.replace(/^Key|^Digit/, '')) { const vk = { Space: 32, ShiftLeft: 16, ControlLeft: 17, Escape: 27, Tab: 9, Enter: 13, ArrowUp: 38, ArrowDown: 40, ArrowLeft: 37, ArrowRight: 39 }[code] ?? key.toUpperCase().charCodeAt(0); await send('Input.dispatchKeyEvent', { type: down ? 'keyDown' : 'keyUp', code, key: code === 'Space' ? ' ' : key.length === 1 ? key.toLowerCase() : key, windowsVirtualKeyCode: vk }); },
    async press(code, ms = 60) { await page.key(code, true); await page.sleep(ms); await page.key(code, false); },
    async click(x, y, b = 'left') { await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: b, clickCount: 1 }); await page.sleep(30); await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: b, clickCount: 1 }); },
    close: () => ws.close(),
  };
  return page;
}
const [cmd, file, ...rest] = process.argv.slice(2);
if (cmd === 'start') {
  const dir = join(tmpdir(), 'crescendo-test-chrome'); mkdirSync(dir, { recursive: true });
  const c = spawn(EXE, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${dir}`, '--window-size=1600,900', '--force_high_performance_gpu', '--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--no-first-run', '--no-default-browser-check', '--autoplay-policy=no-user-gesture-required', '--mute-audio', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-features=CalculateNativeWinOcclusion', 'about:blank'], { stdio: 'ignore' });
  console.log('시험용 크롬', c.pid); process.on('SIGTERM', () => c.kill()); await new Promise((r) => c.on('exit', r));
} else if (cmd === 'run') { const p = await connect(+(process.env.W ?? 1600), +(process.env.H ?? 900)); try { await (await import(pathToFileURL(file).href)).default(p, rest); } catch (e) { console.log('실패:', e.message); } if (p.logs.length) console.log('콘솔:', [...new Set(p.logs)].slice(-14).join('\n').slice(0, 2400)); if (+(process.env.TAB ?? 0) && !process.env.KEEP) await Promise.race([p.send('Page.close').catch(() => {}), p.sleep(800)]); p.close(); process.exit(0); }
