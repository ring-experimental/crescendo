/** 처음 내려받은 저장소에는 큰 데이터(public)가 없다. 배포본(gh-pages)에서 되받아 채운다: npm run assets */
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(fileURLToPath(new URL('.', import.meta.url)), '..'), git = (...a) => execFileSync('git', a, { cwd: root, stdio: 'inherit' });
mkdirSync(join(root, 'public'), { recursive: true }); git('fetch', '--depth=1', 'origin', 'gh-pages'); git('archive', '--format=tar', '-o', 'public/_.tar', 'FETCH_HEAD', 'art', 'audio', 'fonts', 'map', 'models', 'world');
execFileSync('tar', ['-xf', '_.tar'], { cwd: join(root, 'public'), stdio: 'inherit' }); rmSync(join(root, 'public', '_.tar')); console.log('public을 채웠습니다');
