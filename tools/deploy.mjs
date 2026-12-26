/**
 * 빌드해서 GitHub Pages(gh-pages 브랜치)에 올린다: npm run deploy
 * 배포본은 47MB쯤이라 저장소가 불어나지 않도록 gh-pages에는 늘 마지막 것 하나만 남긴다. main은 건드리지 않는다
 */
import { execFileSync } from 'node:child_process';
import { rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(fileURLToPath(new URL('.', import.meta.url)), '..'), dist = join(root, 'dist'), store = join(root, 'node_modules', '.pages.git'), out = (...a) => execFileSync('git', a, { cwd: root, encoding: 'utf8' }).trim();
const url = out('remote', 'get-url', 'origin'), who = ['user.name', 'user.email'].flatMap((k) => ['-c', `${k}=${out('config', k)}`]), rev = out('rev-parse', '--short', 'HEAD') + (out('status', '--porcelain') ? '+' : '');
execFileSync('npm', ['run', 'build'], { cwd: root, stdio: 'inherit', shell: true }); writeFileSync(join(dist, '.nojekyll'), '');
rmSync(store, { recursive: true, force: true }); const git = (...a) => execFileSync('git', [`--git-dir=${store}`, `--work-tree=${dist}`, '-c', 'core.autocrlf=false', '-c', 'core.safecrlf=false', ...who, ...a], { cwd: dist, stdio: 'inherit' });
git('init', '-q', '-b', 'gh-pages'); git('add', '-A', '-f'); git('commit', '-q', '-m', `배포 ${rev}`); git('push', '--force', url, 'gh-pages:gh-pages'); rmSync(store, { recursive: true, force: true }); console.log('올렸습니다. 1~2분 뒤 페이지가 바뀝니다');
