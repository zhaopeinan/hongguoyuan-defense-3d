// Captures title/campaign screenshots at the three smoke-test viewports.
// Usage: node scripts/capture-ui-shots.mjs <prefix>
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';
import { chromium } from 'playwright';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
};

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://127.0.0.1');
    let pathname = decodeURIComponent(url.pathname);
    if (pathname === '/') pathname = '/index.html';
    const filePath = normalize(join(ROOT, pathname));
    if (!filePath.startsWith(ROOT.endsWith(sep) ? ROOT : ROOT + sep)) {
      res.writeHead(403);
      res.end('forbidden');
      return;
    }
    const data = await readFile(filePath);
    res.writeHead(200, {
      'Content-Type': MIME[extname(filePath).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-store',
    });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end('not found');
  }
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const port = server.address().port;

const candidates = [
  process.env.PLAYWRIGHT_CHROMIUM,
  `${homedir()}/Library/Caches/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-mac-arm64/chrome-headless-shell`,
  `${homedir()}/Library/Caches/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-mac-arm64/chrome-headless-shell`,
].filter(Boolean);
const executablePath = candidates.find((candidate) => existsSync(candidate));
const launchOptions = {
  headless: true,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'],
};
if (executablePath) launchOptions.executablePath = executablePath;
else launchOptions.channel = 'chrome';

const prefix = process.argv[2] || 'ui';
const browser = await chromium.launch(launchOptions);
for (const viewport of [{ width: 952, height: 426 }, { width: 844, height: 390 }, { width: 640, height: 360 }]) {
  const page = await browser.newPage({ viewport });
  page.on('pageerror', (err) => console.error('pageerror:', err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') console.error('console:', msg.text());
  });
  await page.goto(`http://127.0.0.1:${port}/?debug=1`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => Boolean(window.__TD__), null, { timeout: 30000 });
  await page.waitForTimeout(1600);
  await page.screenshot({ path: `/tmp/hgy-ui-${prefix}-${viewport.width}-title.png` });
  if (await page.locator('#titleDailyBtn').isVisible()) {
    await page.click('#titleDailyBtn');
    await page.waitForTimeout(350);
    await page.screenshot({ path: `/tmp/hgy-ui-${prefix}-${viewport.width}-challenge.png` });
    await page.click('#challengeCancel');
    await page.waitForTimeout(150);
  }
  if (await page.locator('#campaignBtn').isVisible()) {
    await page.click('#campaignBtn');
    await page.waitForTimeout(500);
    await page.screenshot({ path: `/tmp/hgy-ui-${prefix}-${viewport.width}-campaign.png` });
  }
  await page.close();
}
await browser.close();
server.close();
console.log(`saved /tmp/hgy-ui-${prefix}-*.png`);
