/**
 * ego-browser 안에서 돌린다. prompts.mjs의 그림 가운데 art-src에 없는 것을 Gemini로 그려 받는다.
 *   ego-browser nodejs -e "globalThis.ONLY=null; await import('file:///D:/fable-effect/classic-world/tools/art/gemini.mjs?t=1')"
 * ONLY에 id 배열을 넣으면 그것만 그린다.
 */
const fs = await import('node:fs');
const ROOT = 'D:/fable-effect/classic-world';
const { PROMPTS } = await import(`file:///${ROOT}/tools/art/prompts.mjs?t=${Date.now()}`);
const SPACE = globalThis.SPACE ?? 'crescendo-world-art';
const only = globalThis.ONLY;
const jobs = PROMPTS.filter((j) => (!only || only.includes(j.id)) && !fs.existsSync(`${ROOT}/art-src/${j.id}.png`));
console.log('그릴 그림', jobs.length, jobs.map((j) => j.id).join(' '));

const entry = (await listTaskSpaces()).find((s) => s.name === SPACE);
const task = !entry ? await createTaskSpace(SPACE) : entry.ownership === 'user' ? await claimTaskSpace(SPACE) : await useTaskSpace(SPACE);

const BOX = "loc=role:textbox[name='Gemini 프롬프트 입력']";
async function pick(page, menu, value) {
  await page.click(`loc=css:button[aria-label='${menu}']`);
  await page.waitForFunction(() => document.querySelectorAll('.cdk-overlay-pane button, .cdk-overlay-pane [role=menuitemradio], .cdk-overlay-pane [role=option]').length > 1, undefined, { timeout: 6000 });
  const ok = await page.evaluate((v) => { const b = [...document.querySelectorAll('.cdk-overlay-pane button, .cdk-overlay-pane [role=menuitemradio], .cdk-overlay-pane [role=option]')].find((b) => b.textContent.trim() === v || b.getAttribute('aria-label') === v); b?.click(); return !!b; }, value);
  await page.waitForTimeout(350);
  if (!ok) await page.keyboard.press('Escape');
  return ok;
}

async function one(page, j) {
  await page.goto('https://gemini.google.com/image');
  await page.waitForSelector(BOX, { timeout: 30000 });
  await page.waitForTimeout(900);
  if (j.ref?.length) {
    // 첨부: 업로드 메뉴 → 파일 업로드
    await page.click("loc=css:button[aria-label='업로드 및 도구']");
    await page.waitForFunction(() => [...document.querySelectorAll('.cdk-overlay-container button, .cdk-overlay-container [role=menuitem]')].some((b) => /파일 업로드|Upload/i.test(b.textContent + (b.getAttribute('aria-label') ?? ''))), undefined, { timeout: 8000 });
    await page.waitForTimeout(900);
    const chooser = page.waitForFileChooser({ timeout: 12000 });
    await page.evaluate(() => { const b = [...document.querySelectorAll('.cdk-overlay-container button, .cdk-overlay-container [role=menuitem]')].find((b) => /파일 업로드|파일|Upload/i.test(b.textContent + (b.getAttribute('aria-label') ?? ''))); b?.click(); });
    await (await chooser).setFiles(j.ref.map((r) => (r.includes('/') ? r : `${ROOT}/art-src/${r}.png`)));
    await page.waitForTimeout(3500);
  }
  await page.click(BOX);
  await page.keyboard.insertText(j.p);
  await page.waitForTimeout(400);
  const res = await pick(page, '해상도', '2K').catch(() => false);
  const rat = j.ratio ? await pick(page, '가로세로 비율', j.ratio).catch(() => false) : true;
  await page.click("loc=css:button[aria-label='메시지 보내기']");
  await page.waitForFunction(() => {
    const im = document.querySelector('generated-image img.loaded, single-image img.loaded');
    if (im && im.naturalWidth > 500) return true;
    const t = document.querySelector('model-response')?.textContent ?? '';
    return /한도|limit|만들 수 없|생성할 수 없|can't|unable|encountered an error|오류|try again/i.test(t) && !document.querySelector("button[aria-label*='중지']");
  }, undefined, { timeout: 170000 });
  const has = await page.evaluate(() => !!document.querySelector('generated-image img.loaded, single-image img.loaded'));
  if (!has) throw new Error('그림 없음: ' + (await page.evaluate(() => document.querySelector('model-response')?.textContent.trim().slice(0, 200))));
  // 화면의 그림이 원본 크기다. 캔버스에 옮겨 PNG로 꺼낸다
  await page.waitForTimeout(1500);
  const n = await page.evaluate(() => { const i = [...document.querySelectorAll('generated-image img.loaded, single-image img.loaded')].pop(); const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; c.getContext('2d').drawImage(i, 0, 0); window.__png = c.toDataURL('image/png').split(',')[1]; return window.__png.length; });
  let s = '';
  for (let k = 0; k < n; k += 4e6) s += await page.evaluate((k) => window.__png.slice(k, k + 4e6), k);
  fs.writeFileSync(`${ROOT}/art-src/${j.id}.png`, Buffer.from(s, 'base64'));
  return `${res ? '2K' : '기본'} ${rat ? j.ratio ?? '' : '비율 기본'} ${(fs.statSync(`${ROOT}/art-src/${j.id}.png`).size / 1e6).toFixed(1)}MB`;
}

fs.mkdirSync(`${ROOT}/art-src`, { recursive: true });
const N = Math.min(globalThis.PAGES ?? 2, jobs.length);
const pages = [task.page('p1')];
while (pages.length < N) pages.push(await task.newPage());
let k = 0, fails = 0, stop = false;
await Promise.all(pages.slice(0, N).map(async (page) => {
  while (k < jobs.length && fails < 4 && !stop) {
    const j = jobs[k++];
    for (let t = 1; t <= 4; t++) {
      const t0 = Date.now();
      try { console.log(j.id, await one(page, j), ((Date.now() - t0) / 1000).toFixed(0) + '초'); break; }
      catch (e) { console.log('실패', t + '번째', j.id, String(e.message).slice(0, 200)); if (/limit resets|한도/i.test(e.message)) { stop = true; console.log('사용 한도에 닿았다. 나중에 다시'); break; } if (t === 4) fails++; else await page.waitForTimeout(/error|오류|try again/i.test(e.message) ? 45000 * t : 5000); }
    }
  }
}));
for (const p of pages.slice(1)) await p.close().catch(() => {});
console.log('끝. 남은 것:', PROMPTS.filter((j) => (!only || only.includes(j.id)) && !fs.existsSync(`${ROOT}/art-src/${j.id}.png`)).map((j) => j.id).join(' ') || '없음');
