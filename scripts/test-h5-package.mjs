// Verifies the packaged H5 zip boots and plays from an empty directory.
// Run after scripts/build-h5.sh: node scripts/test-h5-package.mjs
import http from 'node:http';
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { extname, join, normalize, sep } from 'node:path';
import { tmpdir } from 'node:os';
import { homedir } from 'node:os';
import { chromium } from 'playwright';

const ROOT = fileURLToPathUrl(new URL('..', import.meta.url));
function fileURLToPathUrl(url) {
  return decodeURIComponent(url.pathname);
}

const version = JSON.parse(execFileSync('node', ['-e', `
  import('${ROOT}src/tuning.js').then(m => console.log(JSON.stringify({ version: m.GAME.version })));
`], { encoding: 'utf8' }));
const ZIP = join(ROOT, 'dist', `HongguoyuanDefense-H5-${version.version}.zip`);
if (!existsSync(ZIP)) {
  console.error(`missing ${ZIP}; run scripts/build-h5.sh first`);
  process.exit(1);
}

const WORK = await mkdtemp(join(tmpdir(), 'hgy-h5-'));
execFileSync('unzip', ['-q', ZIP, '-d', WORK]);
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp',
  '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg',
};
const missing = [];
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://127.0.0.1');
    let pathname = decodeURIComponent(url.pathname);
    if (pathname === '/') pathname = '/index.html';
    const filePath = normalize(join(WORK, pathname));
    if (!filePath.startsWith(WORK.endsWith(sep) ? WORK : WORK + sep)) {
      res.writeHead(403); res.end('forbidden'); return;
    }
    const data = await readFile(filePath);
    res.writeHead(200, { 'Content-Type': MIME[extname(filePath).toLowerCase()] || 'application/octet-stream' });
    res.end(data);
  } catch {
    missing.push(req.url);
    res.writeHead(404); res.end('not found');
  }
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const port = server.address().port;

const candidates = [
  process.env.PLAYWRIGHT_CHROMIUM,
  `${homedir()}/Library/Caches/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-mac-arm64/chrome-headless-shell`,
  `${homedir()}/Library/Caches/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-mac-arm64/chrome-headless-shell`,
].filter(Boolean);
const launchOptions = {
  headless: true,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'],
};
const executablePath = candidates.find((candidate) => existsSync(candidate));
if (executablePath) launchOptions.executablePath = executablePath;
else launchOptions.channel = 'chrome';

let failures = 0;
function check(name, ok, detail = '') {
  if (ok) console.log(`  ok ${name}`);
  else { failures += 1; console.error(`  FAIL ${name}${detail ? ` (${detail})` : ''}`); }
}

const browser = await chromium.launch(launchOptions);
const page = await browser.newPage({ viewport: { width: 952, height: 426 } });
const errors = [];
page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
page.on('console', (msg) => { if (msg.type() === 'error') errors.push(`console: ${msg.text()}`); });

console.log('\n== H5 package smoke ==');
await page.goto(`http://127.0.0.1:${port}/?debug=1`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => Boolean(window.__TD__), null, { timeout: 30000 });
await page.waitForTimeout(2400);
check('title screen visible', await page.locator('#titleScreen').isVisible());
const runtimeVersion = await page.evaluate(() => window.__TD__.version);
check('version matches package', runtimeVersion === version.version, `runtime=${runtimeVersion}`);
check('no missing files', missing.length === 0, missing.slice(0, 4).join(', '));

await page.evaluate(() => window.__TD__.start());
await page.waitForTimeout(1500);
await page.evaluate(() => {
  const T = window.__TD__;
  T.addCoins(2000);
  T.build(0, 'ginkgo');
  T.build(1, 'signal');
  T.build(2, 'bell');
  T.startWave();
  T.advance(25);
});
await page.waitForTimeout(700);
const state = await page.evaluate(() => window.__TD__.state());
check('towers built', state.towers.length === 3, `towers=${state.towers.length}`);
check('wave advanced', state.waveIndex >= 1, `waveIndex=${state.waveIndex}`);
check('enemies killed', state.stats.kills > 0, `kills=${state.stats.kills}`);
check('no browser errors', errors.length === 0, errors.slice(0, 3).join(' | '));

await browser.close();
server.close();
await rm(WORK, { recursive: true, force: true });
if (failures > 0) {
  console.error(`\n${failures} check(s) failed`);
  process.exit(1);
}
console.log('\nH5 package OK');
