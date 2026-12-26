/**
 * 웹의 Gemini로 그림을 만든다 (ego-browser, 작업 공간 crescendo-characters). 여러 장이면 쪽을 나눠 동시에 받는다.
 *   node tools/gem.mjs <일> [<일> ...]
 *   일 = 이름[@비율][:첨부,첨부...]      예) hero_turn@16:9:hero_turn_v1   husk_turn:hero_turn
 * prompts/<이름>.txt → art-src/<이름>.png. 프롬프트 안의 {{조각}}은 prompts/_조각.txt로 바꾼다.
 * 첨부는 art-src 기준 경로(.png 생략 가능)이고, work/로 시작하면 characters 기준이다. 첨부가 없으면 만들어질 때까지 기다리지 않고 멈춘다.
 * 로그인·사람 확인·한도가 나오면 그 말을 그대로 알린다. 잠깐의 오류는 세 번까지 다시 부탁한다. 진행은 work/gem/log.txt에 남는다.
 * 여러 번 동시에 불러도 된다 (쪽과 보내는 차례를 work/gem/*.lock으로 나눈다).
 *   --save 이름 쪽   그 쪽(p1 따위)에 열린 대화의 마지막 그림을 다시 저장한다
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..').replaceAll('\\', '/');
const argv = process.argv.slice(2), save = argv[0] === '--save';
mkdirSync(`${root}/work/gem`, { recursive: true });
if (save) argv.shift();
const inc = (t) => t.replace(/\{\{(\w+)\}\}/g, (_, k) => inc(readFileSync(`${root}/prompts/_${k}.txt`, 'utf8').trim()));
const jobs = (save ? argv.slice(0, 1) : argv).map((a) => {
  const m = a.match(/^([\w/-]+)(?:@(\d+:\d+))?(?::(.+))?$/);
  if (!m) throw new Error('일의 꼴이 다릅니다: ' + a);
  const files = (m[3] ?? '').split(',').filter(Boolean).map((r) => `${root}/${r.startsWith('work/') ? '' : 'art-src/'}${r}${/\.\w+$/.test(r) ? '' : '.png'}`);
  for (const f of files) if (!existsSync(f)) throw new Error('첨부할 그림이 없습니다: ' + f);
  const out = `${root}/art-src/${m[1]}.png`;
  mkdirSync(dirname(out), { recursive: true });
  return { name: m[1], ratio: m[2] ?? '16:9', files, out, prompt: save ? '' : inc(readFileSync(`${root}/prompts/${m[1]}.txt`, 'utf8').trim()) };
});
const code = `
const fs = await import('node:fs');
const JOBS = ${JSON.stringify(jobs)}, SAVE = ${JSON.stringify(save ? argv[1] ?? 'p1' : '')}, DIR = ${JSON.stringify(root + '/work/gem/')};
const NAME = 'crescendo-characters', ME = process.pid + '-' + Date.now();
const say = (...a) => { const s = a.join(' '); console.log(s); fs.appendFileSync(DIR + 'log.txt', new Date().toTimeString().slice(0, 8) + ' ' + s + '\\n'); };
const nap = (ms) => new Promise((r) => setTimeout(r, ms));
// 잠금: 오래된 것은 버려진 것으로 본다
const lock = (k, stale) => { const f = DIR + k + '.lock'; try { if (Date.now() - fs.statSync(f).mtimeMs > stale) fs.unlinkSync(f); } catch {} try { fs.writeFileSync(f, ME, { flag: 'wx' }); return true; } catch { return false; } };
const unlock = (k) => { try { if (fs.readFileSync(DIR + k + '.lock', 'utf8') === ME) fs.unlinkSync(DIR + k + '.lock'); } catch {} };
const beat = (k) => { try { fs.utimesSync(DIR + k + '.lock', new Date(), new Date()); } catch {} };
const hold = async (k, stale, f) => { while (!lock(k, stale)) await nap(400); const t = setInterval(() => beat(k), 5000); try { return await f(); } finally { clearInterval(t); unlock(k); } };
const task = await hold('space', 30000, async () => { const entry = (await listTaskSpaces()).find((s) => s.name === NAME); return !entry ? await createTaskSpace(NAME) : entry.ownership === 'user' ? await claimTaskSpace(NAME) : await useTaskSpace(NAME); });
const take = async () => {
  for (;;) {
    const tabs = (await task.tabs()).filter((t) => t.label && t.openedBy !== 'unknown');
    for (const t of tabs) if (lock('page-' + t.label, 40000)) return t.label;
    if (tabs.length < 5) { const l = await hold('space', 30000, async () => { const p = await task.newPage(); lock('page-' + p.label, 40000); return p.label; }); return l; }
    await nap(1500);
  }
};
const pick = async (page, label, v) => {
  await page.click("loc=css:button[aria-label='" + label + "']");
  await page.waitForFunction(() => document.querySelectorAll('.cdk-overlay-pane button, .cdk-overlay-pane [role=menuitemradio], .cdk-overlay-pane [role=option]').length > 1, undefined, { timeout: 6000 });
  const ok = await page.evaluate((v) => { const b = [...document.querySelectorAll('.cdk-overlay-pane button, .cdk-overlay-pane [role=menuitemradio], .cdk-overlay-pane [role=option]')].find((b) => b.textContent.trim() === v || b.getAttribute('aria-label') === v); b?.click(); return !!b; }, v);
  await page.waitForTimeout(350);
  if (!ok) await page.keyboard.press('Escape');
  return ok;
};
const store = async (page, j) => {
  await page.waitForTimeout(1500);
  const r = await page.evaluate(() => { const i = [...document.querySelectorAll('generated-image img, single-image img')].filter((i) => i.naturalWidth > 500).pop(); const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; c.getContext('2d').drawImage(i, 0, 0); window.__png = c.toDataURL('image/png').split(',')[1]; return [window.__png.length, c.width, c.height]; });
  let s = '';
  for (let k = 0; k < r[0]; k += 4e6) s += await page.evaluate((k) => window.__png.slice(k, k + 4e6), k);
  fs.writeFileSync(j.out, Buffer.from(s, 'base64'));
  return r[1] + 'x' + r[2];
};
const open = async (page) => { await page.goto('https://gemini.google.com/image'); await page.waitForSelector('css=.ql-editor', { timeout: 25000 }); await page.waitForTimeout(900); };
// 파일 창은 한 번에 한 쪽에서만 열린다. 올리고 보내는 데까지는 차례로 하고, 그림을 기다리는 것만 함께 한다
const send = async (page, j) => {
  if (j.files.length) {
    // 파일 창 대신 붙여넣기 사건으로 넣는다 (뒤에 있는 쪽에서는 파일 창이 잘 열리지 않는다)
    for (const f of j.files) {
      const b64 = fs.readFileSync(f).toString('base64'), n0 = await page.evaluate(() => document.querySelectorAll('uploader-file-preview, [data-test-id=image-preview]').length);
      await page.evaluate(() => { window.__b = []; });
      for (let k = 0; k < b64.length; k += 3e6) await page.evaluate((s) => { window.__b.push(s); }, b64.slice(k, k + 3e6));
      await page.evaluate((name) => {
        const raw = atob(window.__b.join('')), u = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) u[i] = raw.charCodeAt(i);
        const dt = new DataTransfer(); dt.items.add(new File([u], name, { type: 'image/png' }));
        const ed = document.querySelector('.ql-editor'); ed.focus(); ed.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); window.__b = null;
      }, f.split('/').pop());
      await page.waitForFunction((n) => document.querySelectorAll('uploader-file-preview, [data-test-id=image-preview]').length > n, n0, { timeout: 15000 });
    }
    // 미리보기가 다 뜰 때까지
    await page.waitForFunction((n) => { const p = document.querySelectorAll('uploader-file-preview, [data-test-id=image-preview]'); return p.length >= n && !document.querySelector('uploader-file-preview mat-progress-spinner, uploader-file-preview mat-spinner, uploader-file-preview .loading'); }, j.files.length, { timeout: 40000 }).catch(() => say(j.name, '미리보기 확인 못함'));
    await page.waitForTimeout(2000);
  }
  await page.click('css=.ql-editor');
  await page.keyboard.insertText(j.prompt);
  await page.waitForTimeout(400);
  const res = await pick(page, '해상도', '2K').catch(() => false), rat = await pick(page, '가로세로 비율', j.ratio).catch(() => false);
  await page.click("loc=css:button[aria-label='메시지 보내기']");
  await page.waitForTimeout(1200);
  return (res ? '2K ' : '해상도 기본 ') + (rat ? j.ratio : '비율 기본');
};
const look = () => { const im = [...document.querySelectorAll('generated-image img, single-image img')]; return { busy: !!document.querySelector("button[aria-label*='중지']"), done: im.some((i) => i.naturalWidth > 500), any: im.length > 0 || !!document.querySelector('generated-image, single-image'), text: (document.querySelector('model-response')?.textContent ?? '').trim().slice(0, 400) }; };
const one = async (page, j) => {
  await open(page);
  const how = await hold('send', 30000, () => send(page, j).catch(async (e) => { say(j.name, '다시 올린다:', String(e.message).slice(0, 120)); await page.keyboard.press('Escape').catch(() => {}); await open(page); return send(page, j); }));
  const t0 = Date.now(); let quiet = 0;
  for (;;) {
    await nap(1500);
    const s = await page.evaluate(look);
    if (s.done && !s.busy) break;
    if (!s.busy && !s.any && s.text.length > 12) { if (++quiet > 4) throw new Error('그림 없음: ' + s.text); } else quiet = 0;
    if (Date.now() - t0 > 200000) throw new Error('오래 걸림: ' + s.text);
  }
  return how + ' ' + (await store(page, j));
};
if (SAVE) say(JOBS[0].name, await store(task.page(SAVE), JOBS[0]));
else await Promise.all(JOBS.map(async (j) => {
  const label = await take(), page = task.page(label), hb = setInterval(() => beat('page-' + label), 8000);
  try {
    for (let k = 1; k <= 5; k++) {
      const t = Date.now();
      try { say('됨', j.name, await one(page, j), ((Date.now() - t) / 1000).toFixed(0) + '초'); break; }
      catch (e) {
        const m = String(e.message).slice(0, 400); say('실패', k, j.name, label, m);
        await page.screenshot({ path: DIR + j.name.replaceAll('/', '_') + '.fail.png' }).catch(() => {});
        if (/한도|limit resets|limit|내일|tomorrow|로그인|sign in/i.test(m) && !/for this turn|tool call|tool limit/i.test(m)) break;
      }
    }
  } finally { clearInterval(hb); unlock('page-' + label); }
}));
`;
const f = `${process.env.TEMP}/gem-${process.pid}-${Date.now()}.mjs`.replaceAll('\\', '/');
writeFileSync(f, code);
const p = spawn('ego-browser', ['nodejs', '-e', `await import('file:///${f}')`], { stdio: 'inherit' });
p.on('exit', (c) => process.exit(c ?? 1));
