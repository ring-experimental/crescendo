/**
 * itch.io에서 무료로 받을 수 있는(값을 매기지 않은) CC0 팩을 받는다. 로그인도 결제도 하지 않는다.
 *   node tools/fetch-itch.mjs <슬러그> [파일 이름의 일부] [--list]
 * 받은 것은 work/src/<슬러그>/ 에 둔다. 페이지의 라이선스 표기가 CC0가 아니면 멈춘다.
 */
import { createWriteStream, existsSync, mkdirSync, statSync } from 'node:fs';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

const [slug, pick, ...rest] = process.argv.slice(2);
const list = [pick, ...rest].includes('--list');
const want = pick && pick !== '--list' ? pick.toLowerCase() : 'standard';
const base = `https://quaternius.itch.io/${slug}`;
const jar = new Map();
async function go(url, o = {}) {
  const r = await fetch(url, { ...o, headers: { ...(o.headers ?? {}), cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; '), 'user-agent': 'Mozilla/5.0' } });
  for (const c of r.headers.getSetCookie?.() ?? []) { const [kv] = c.split(';'); const i = kv.indexOf('='); jar.set(kv.slice(0, i), kv.slice(i + 1)); }
  return r;
}
const page = await (await go(base)).text();
const lic = page.match(/<td>Asset license<\/td><td>(.*?)<\/td>/)?.[1]?.replace(/<[^>]+>/g, '') ?? '';
const text = page.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const said = text.match(/[^.!]{0,80}(CC0|Creative Commons Zero|public domain)[^.!]{0,80}/i)?.[0] ?? '';
console.log('라이선스 표기:', lic || '(표 없음)', '|', said.trim());
if (!/CC0|Zero/i.test(lic + said)) throw new Error('CC0 표기를 찾지 못했습니다. 받지 않습니다');
const csrf = page.match(/name="csrf_token" value="([^"]+)"/)?.[1] ?? page.match(/csrf_token" content="([^"]+)"/)?.[1];
const form = (o) => ({ method: 'POST', body: new URLSearchParams({ csrf_token: csrf, ...o }), headers: { 'content-type': 'application/x-www-form-urlencoded', 'x-requested-with': 'XMLHttpRequest' } });
const d = await (await go(`${base}/download_url`, form({}))).json();
if (!d.url) throw new Error('받는 주소가 없습니다: ' + JSON.stringify(d));
const dl = await (await go(d.url)).text();
const ups = [...dl.matchAll(/data-upload_id="(\d+)"[\s\S]*?<strong[^>]*title="([^"]+)"[\s\S]*?<span class="file_size"><span>([^<]+)/g)].map((m) => ({ id: m[1], name: m[2], size: m[3] }));
console.log(ups);
if (list) process.exit(0);
const dir = `work/src/${slug}`;
mkdirSync(dir, { recursive: true });
for (const u of ups.filter((u) => u.name.toLowerCase().includes(want))) {
  const f = `${dir}/${u.name}`;
  if (existsSync(f) && statSync(f).size > 1000) { console.log('이미 있음', f); continue; }
  const r = await (await go(`${base}/file/${u.id}?source=game_download`, form({}))).json();
  if (!r.url) throw new Error('파일 주소가 없습니다: ' + JSON.stringify(r));
  const s = await fetch(r.url);
  await pipeline(Readable.fromWeb(s.body), createWriteStream(f));
  console.log('받음', f, (statSync(f).size / 1048576).toFixed(1) + 'MB');
}
