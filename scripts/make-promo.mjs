// Builds the 16:9 TapTap promo image from the key art plus the game title.
// Run: node scripts/make-promo.mjs
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';
import { chromium } from 'playwright';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const OUT = join(ROOT, 'dist', 'store');
await mkdir(OUT, { recursive: true });

const keyart = (await readFile(join(ROOT, 'assets/image/keyart.webp'))).toString('base64');
const html = `<!doctype html>
<html><head><meta charset="utf-8"><style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  html, body { width: 1920px; height: 1080px; overflow: hidden; background: #061927; }
  .stage { position: relative; width: 1920px; height: 1080px; }
  .stage img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .stage::after {
    content: ""; position: absolute; inset: 0;
    background:
      linear-gradient(90deg, rgba(4, 17, 28, 0.93) 0%, rgba(4, 17, 28, 0.78) 22%, rgba(4, 17, 28, 0.35) 45%, rgba(4, 17, 28, 0.02) 66%, rgba(4, 17, 28, 0) 100%),
      linear-gradient(0deg, rgba(4, 17, 28, 0.5), transparent 30%);
  }
  .copy { position: absolute; left: 130px; top: 300px; z-index: 2; }
  .rule { width: 92px; height: 2px; background: linear-gradient(90deg, rgba(232,182,76,0), #e8b64c); margin-bottom: 34px; }
  h1 {
    font-family: "Songti SC", "STSong", "Noto Serif SC", serif;
    font-weight: 700; font-size: 182px; line-height: 1.04; letter-spacing: 0.06em;
    color: #f7ecd8; text-shadow: 0 6px 40px rgba(0, 0, 0, 0.65);
  }
  h1 span { display: block; }
  h1 .gold {
    background: linear-gradient(180deg, #fbe9b4, #e8b64c 56%, #c58d2c);
    -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent;
    filter: drop-shadow(0 6px 24px rgba(232, 182, 76, 0.2));
  }
  .leaf { position: absolute; z-index: 1; width: 120px; height: 120px; opacity: 0.75; }
  .leaf svg { width: 100%; height: 100%; }
</style></head>
<body>
  <div class="stage">
    <img src="data:image/webp;base64,${keyart}" alt="">
    <div class="leaf" style="left: 540px; top: 150px; transform: rotate(-18deg);">
      <svg viewBox="0 0 100 100"><path fill="#e8b64c" d="M50 86 L50 61 C31 61 13 53 7 37 C25 39 41 46 50 57 C59 46 75 39 93 37 C87 53 69 61 50 61 Z"/></svg>
    </div>
    <div class="leaf" style="left: 610px; top: 760px; width: 86px; height: 86px; transform: rotate(24deg); opacity: 0.55;">
      <svg viewBox="0 0 100 100"><path fill="#f5d98b" d="M50 86 L50 61 C31 61 13 53 7 37 C25 39 41 46 50 57 C59 46 75 39 93 37 C87 53 69 61 50 61 Z"/></svg>
    </div>
    <div class="copy">
      <div class="rule"></div>
      <h1><span>红果园</span><span class="gold">保卫战</span></h1>
    </div>
  </div>
</body></html>`;

const candidates = [
  process.env.PLAYWRIGHT_CHROMIUM,
  `${homedir()}/Library/Caches/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-mac-arm64/chrome-headless-shell`,
  `${homedir()}/Library/Caches/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-mac-arm64/chrome-headless-shell`,
].filter(Boolean);
const launchOptions = { headless: true };
const executablePath = candidates.find((candidate) => existsSync(candidate));
if (executablePath) launchOptions.executablePath = executablePath;
else launchOptions.channel = 'chrome';

const browser = await chromium.launch(launchOptions);
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
await page.setContent(html, { waitUntil: 'load' });
await page.waitForTimeout(600);
const file = join(OUT, 'promo-16x9.png');
await page.screenshot({ path: file, type: 'png' });
await browser.close();
console.log(`wrote ${file}`);
