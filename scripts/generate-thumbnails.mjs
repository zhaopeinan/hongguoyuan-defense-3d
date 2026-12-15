// Renders the tower and enemy models to transparent PNG thumbnails.
// Run with: npm run thumbs
import http from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const OUT = join(ROOT, 'assets', 'image', 'thumbs');
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.webp': 'image/webp',
};

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://127.0.0.1');
    let pathname = decodeURIComponent(url.pathname);
    if (pathname === '/favicon.ico') {
      res.writeHead(204);
      res.end();
      return;
    }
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

const browser = await chromium.launch({
  headless: true,
  channel: process.env.PLAYWRIGHT_CHANNEL || 'chrome',
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 900, height: 900 }, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
page.on('console', (message) => {
  if (message.type() === 'error') errors.push(message.text());
});

await page.goto(`http://127.0.0.1:${port}/tools/thumbnails.html`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__THUMBS_READY__ === true, null, { timeout: 30000 });
const thumbs = await page.evaluate(() => window.renderThumbs());

await mkdir(OUT, { recursive: true });
let total = 0;
for (const [key, dataUrl] of Object.entries(thumbs)) {
  const base64 = dataUrl.split(',')[1];
  const buffer = Buffer.from(base64, 'base64');
  await writeFile(join(OUT, `${key}.png`), buffer);
  total += buffer.length;
  console.log(`${key}.png ${(buffer.length / 1024).toFixed(1)} KB`);
}
await browser.close();
await new Promise((resolve) => server.close(resolve));

if (errors.length) {
  console.error(`Browser errors:\n${errors.join('\n')}`);
  process.exit(1);
}
console.log(`Generated ${Object.keys(thumbs).length} thumbnails (${(total / 1024).toFixed(0)} KB) in assets/image/thumbs`);
