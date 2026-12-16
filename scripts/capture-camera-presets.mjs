// Captures in-game camera presets at the three landscape smoke viewports.
// Usage: node scripts/capture-camera-presets.mjs <prefix>
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';
import { chromium } from 'playwright';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.wav': 'audio/wav',
};
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://127.0.0.1');
    let pathname = decodeURIComponent(url.pathname);
    if (pathname === '/') pathname = '/index.html';
    const filePath = normalize(join(ROOT, pathname));
    if (!filePath.startsWith(ROOT.endsWith(sep) ? ROOT : ROOT + sep)) { res.writeHead(403); res.end('forbidden'); return; }
    const data = await readFile(filePath);
    res.writeHead(200, { 'Content-Type': MIME[extname(filePath).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(data);
  } catch { res.writeHead(404); res.end('not found'); }
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const port = server.address().port;
const candidates = [
  process.env.PLAYWRIGHT_CHROMIUM,
  `${homedir()}/Library/Caches/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-mac-arm64/chrome-headless-shell`,
  `${homedir()}/Library/Caches/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-mac-arm64/chrome-headless-shell`,
].filter(Boolean);
const executablePath = candidates.find((candidate) => existsSync(candidate));
const launchOptions = { headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] };
if (executablePath) launchOptions.executablePath = executablePath; else launchOptions.channel = 'chrome';
const prefix = process.argv[2] || 'cam';
const browser = await chromium.launch(launchOptions);
const presets = [
  ['current', null],
  ['locked', { pitch: 0.95, zoom: 1 }],
  ['locked-flat', { pitch: 0.78, zoom: 1 }],
  ['topdown', { pitch: 1.18, zoom: 1 }],
  ['yaw-left', { yaw: -1.0, pitch: 0.95, zoom: 1 }],
  ['yaw-right', { yaw: 1.3, pitch: 0.95, zoom: 1 }],
];
for (const viewport of [{ width: 952, height: 426 }, { width: 844, height: 390 }, { width: 640, height: 360 }]) {
  const page = await browser.newPage({ viewport });
  page.on('pageerror', (err) => console.error('pageerror:', err.message));
  await page.goto(`http://127.0.0.1:${port}/?debug=1`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => Boolean(window.__TD__), null, { timeout: 30000 });
  await page.waitForTimeout(1200);
  await page.evaluate(() => { window.__TD__.game.startGame({ mapId: 'siyuan' }); window.__TD__.ui.sync(true); });
  await page.waitForFunction(() => window.__TD__.game.introBlend >= 0.999, null, { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(500);
  for (const [name, state] of presets) {
    if (state) {
      await page.evaluate((s) => window.__TD__.setCamera(s), state);
      await page.waitForTimeout(500);
    }
    await page.screenshot({ path: `/tmp/hgy-${prefix}-${viewport.width}-${name}.png` });
  }
  await page.evaluate(() => window.__TD__.choosePad(0));
  await page.waitForTimeout(350);
  await page.screenshot({ path: `/tmp/hgy-${prefix}-${viewport.width}-build.png` });
  await page.click('#buildClose');
  await page.waitForTimeout(200);
  if (await page.locator('#minimapBtn').isVisible()) {
    await page.click('#minimapBtn');
    await page.waitForTimeout(300);
    await page.screenshot({ path: `/tmp/hgy-${prefix}-${viewport.width}-minimap.png` });
  }
  await page.close();
}
await browser.close();
server.close();
console.log(`saved /tmp/hgy-${prefix}-*.png`);
