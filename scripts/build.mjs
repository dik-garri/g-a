// Сборка для GitHub Pages: копирует файлы игры в _site и проставляет версию
// в sw.js и js/version.js, а также полный список файлов для офлайн-кэша.
// Запуск: node scripts/build.mjs   (версию можно задать через BUILD_VERSION)
import { cpSync, rmSync, mkdirSync, readdirSync, statSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, '_site');
const INCLUDE = ['index.html', 'style.css', 'manifest.webmanifest', 'sw.js', '.nojekyll', 'js', 'icons'];

let sha = process.env.GITHUB_SHA || '';
if (!sha) { try { sha = execSync('git rev-parse HEAD', { cwd: root }).toString().trim(); } catch { sha = 'local'; } }
const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 12);
const version = process.env.BUILD_VERSION || `${stamp}-${sha.slice(0, 7)}`;

rmSync(out, { recursive: true, force: true });
mkdirSync(out);
for (const item of INCLUDE) cpSync(join(root, item), join(out, item), { recursive: true });

const files = [];
(function walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else files.push(relative(out, p).split('\\').join('/'));
  }
})(out);
const assets = files.filter(f => f !== 'sw.js' && f !== '.nojekyll').sort().map(f => './' + f);

const sw = join(out, 'sw.js');
let swText = readFileSync(sw, 'utf8');
if (!swText.includes("= '__BUILD__'") || !swText.includes('/*__ASSETS__*/')) throw new Error('sw.js: нет плейсхолдеров');
swText = swText.replace(/= '__BUILD__'/g, `= '${version}'`).replace('/*__ASSETS__*/', assets.map(a => JSON.stringify(a)).join(', '));
writeFileSync(sw, swText);

const ver = join(out, 'js', 'version.js');
writeFileSync(ver, readFileSync(ver, 'utf8').replace(/= '__BUILD__'/g, `= '${version}'`));

console.log(`Сборка ${version}: ${assets.length} файлов в кэше → _site/`);
