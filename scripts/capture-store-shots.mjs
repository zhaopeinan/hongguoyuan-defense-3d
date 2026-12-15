// Captures TapTap store screenshots (1920x1080) from the packaged H5 build.
// Run after scripts/build-h5.sh: node scripts/capture-store-shots.mjs
import http from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';
import { chromium } from 'playwright';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SITE = join(ROOT, 'dist', 'h5');
const OUT = join(ROOT, 'dist', 'store', 'screenshots');
if (!existsSync(join(SITE, 'index.html'))) {
  console.error('missing dist/h5; run scripts/build-h5.sh first');
  process.exit(1);
}
await mkdir(OUT, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp',
  '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg',
};
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://127.0.0.1');
    let pathname = decodeURIComponent(url.pathname);
    if (pathname === '/') pathname = '/index.html';
    const filePath = normalize(join(SITE, pathname));
    if (!filePath.startsWith(SITE.endsWith(sep) ? SITE : SITE + sep)) {
      res.writeHead(403); res.end('forbidden'); return;
    }
    const data = await readFile(filePath);
    res.writeHead(200, { 'Content-Type': MIME[extname(filePath).toLowerCase()] || 'application/octet-stream' });
    res.end(data);
  } catch {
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

const seed = {
  version: 2,
  settings: { quality: 'high', showMinimap: true, showFps: false },
  run: null,
  meta: {
    points: 1460,
    stars: 39,
    chapterStars: { autumn: 9, winter: 6, spring: 0, orchard: 0, hall: 0 },
    legendStars: { ginkgo: 3, fanghua: 2, yifu: 0, lab: 0, history: 0, sports: 0, finale: 0, duckfog: 0, bossrush: 0 },
    unlockedHeroes: { senior: true, lab: true, athlete: true, guide: false, chef: false },
    selectedHero: 'senior',
    tutorialDone: true,
    achievements: { first_win: true, no_leak: true, legend_clear: true, boss_phase: true },
    totals: {
      victories: 12, kills: 1860, noLeakWins: 5, maxHeroLevel: 5, bossPhases: 4, legendWins: 2,
      challenges: 4, weeklyChallenges: 1, maxWave: 21, endlessBest: 17, droneKills: 18, labKills: 11,
      bossRushWins: 0, medicKills: 6,
    },
    heroesUsed: { senior: true, lab: true, athlete: true },
    towersUsed: { ginkgo: true, signal: true, bell: true, library: true, canteen: true, stadium: true, lab: true },
    mapsPlayed: { autumn: true, winter: true, spring: false, minghu: true, library: true, orchard: true, hall: true, ginkgo: true, fanghua: true },
    seenEnemies: {
      late: true, zombie: true, train: true, delivery: true, paper: true, smog: true, bike: true,
      check: true, drone: true, ambulance: true, lateboss: true, grad: true, final: true,
    },
    heroMastery: { senior: 2400, lab: 1800, athlete: 1200, guide: 0, chef: 0 },
    heroTalents: { senior: 'shield', lab: 'chain' },
    heroMilestones: { senior: 5, lab: 4, athlete: 3, guide: 1, chef: 1 },
    challenges: {},
    records: {
      autumn: { stars: 3, time: 302, kills: 168, date: '2026-12-15' },
      winter: { stars: 2, time: 356, kills: 154, date: '2026-12-14' },
      minghu: { stars: 3, time: 288, kills: 142, date: '2026-12-13' },
      ginkgo: { stars: 3, time: 245, kills: 132, date: '2026-12-12' },
    },
    runs: [
      { kind: 'chapter', id: 'autumn', name: '第一章 · 开学季', stars: 3, kills: 168, leaks: 0, time: 302, date: '2026-12-15' },
      { kind: 'chapter', id: 'winter', name: '第二章 · 银杏季', stars: 2, kills: 154, leaks: 2, time: 356, date: '2026-12-14' },
      { kind: 'legend', id: 'ginkgo', name: '银杏大道 · 落叶阵', stars: 3, kills: 132, leaks: 0, time: 245, date: '2026-12-12' },
    ],
    perks: { startCoins: true, coreHp: true, ability: false },
  },
};

const browser = await chromium.launch(launchOptions);
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
page.on('console', (msg) => { if (msg.type() === 'error') errors.push(`console: ${msg.text()}`); });
await page.addInitScript((data) => {
  localStorage.setItem('hongguoyuan-defense-3d-save-v2', JSON.stringify(data));
}, seed);

async function shot(name) {
  await page.screenshot({ path: join(OUT, `${name}.png`) });
  console.log(`  shot ${name}.png`);
}

console.log('== capturing store screenshots ==');
await page.goto(`http://127.0.0.1:${port}/?debug=1`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => Boolean(window.__TD__), null, { timeout: 30000 });
await page.waitForTimeout(2800);
await shot('01-title');

await page.click('#campaignBtn');
await page.waitForTimeout(700);
await shot('02-campaign');
await page.click('#campaignModal [data-close="campaignModal"]');
await page.waitForTimeout(400);

await page.evaluate(() => {
  const T = window.__TD__;
  T.start();
});
await page.waitForTimeout(2200);
await page.evaluate(() => {
  const T = window.__TD__;
  T.addCoins(20000);
  const towers = ['ginkgo', 'signal', 'bell', 'library', 'canteen', 'stadium', 'lab'];
  for (let index = 0; index < 12; index += 1) T.build(index, towers[index % towers.length]);
  T.setSpeed(2);
  T.startWave();
  T.advance(22);
  T.setCamera({ yaw: 0.55, pitch: 0.95, zoom: 0.92 });
});
await page.waitForTimeout(1200);
await page.evaluate(() => window.__TD__.startWave());
await page.waitForTimeout(6500);
await shot('03-battle');

// Jump to the final wave for a boss screenshot.
const jumped = await page.evaluate(() => {
  const T = window.__TD__;
  for (let index = 0; index < 8; index += 1) {
    if (T.state().phase === 'result') return false;
    T.startWave();
    T.advance(40);
    if (T.state().phase === 'result') return false;
    T.game.hp = T.game.maxHp;
  }
  if (T.state().phase === 'result') return false;
  T.startWave();
  T.setSpeed(1);
  T.setCamera({ yaw: 0.5, pitch: 0.92, zoom: 0.9 });
  return true;
});
if (jumped) {
  await page.waitForTimeout(14000);
  await shot('04-boss');
}

await page.evaluate(() => { window.__TD__.pause(true); });
await page.locator('#pauseModal').waitFor({ state: 'visible', timeout: 5000 }).catch(() => {});
if (await page.locator('#pauseExitBtn').isVisible().catch(() => false)) {
  await page.click('#pauseExitBtn');
  await page.waitForTimeout(900);
} else {
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => Boolean(window.__TD__), null, { timeout: 30000 });
  await page.waitForTimeout(2200);
}

if (await page.locator('#titleScreen').isVisible()) {
  await page.locator('#titleHeroRoster button[data-hero-roster]').first().click();
  await page.waitForTimeout(700);
  await shot('05-heroes');
  await page.click('#heroModal [data-close="heroModal"]');
  await page.waitForTimeout(400);

  await page.click('#campaignBtn');
  await page.waitForTimeout(500);
  await page.click('#archiveBtn');
  await page.waitForTimeout(600);
  await shot('06-archive-challenges');
  await page.click('[data-archive-tab="gallery"]');
  await page.waitForTimeout(500);
  await shot('07-gallery');
  await page.click('[data-archive-tab="achievements"]');
  await page.waitForTimeout(500);
  await shot('08-achievements');
  await page.click('#archiveModal [data-close="archiveModal"]');
  await page.waitForTimeout(400);
  await page.click('#legendsBtn');
  await page.waitForTimeout(700);
  await shot('09-legends');
}

console.log(`  browser errors: ${errors.length}`);
if (errors.length) console.error(errors.slice(0, 5).join('\n'));
await browser.close();
server.close();
if (errors.length) process.exit(1);
console.log(`screenshots written to ${OUT}`);
