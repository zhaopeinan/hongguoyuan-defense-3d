// Records a short TapTap gameplay video from the packaged H5 build.
// Run: node scripts/capture-store-video.mjs
import http from 'node:http';
import { readFile, mkdir, rm, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';
import { chromium } from 'playwright';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SITE = join(ROOT, 'dist', 'h5');
const OUT = join(ROOT, 'dist', 'store');
const RAW = join(OUT, 'video-raw');
if (!existsSync(join(SITE, 'index.html'))) {
  console.error('missing dist/h5; run scripts/build-h5.sh first');
  process.exit(1);
}
await mkdir(OUT, { recursive: true });
await rm(RAW, { recursive: true, force: true });
await mkdir(RAW, { recursive: true });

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
  settings: { quality: 'high', showMinimap: true, showFps: false, showDamageNumbers: true },
  run: null,
  meta: {
    points: 1460, stars: 39,
    chapterStars: { autumn: 9, winter: 6, spring: 0, orchard: 0, hall: 0 },
    legendStars: { ginkgo: 3, fanghua: 2, yifu: 0, lab: 0, history: 0, sports: 0, finale: 0, duckfog: 0, bossrush: 0 },
    unlockedHeroes: { senior: true, lab: true, athlete: true, guide: false, chef: false },
    selectedHero: 'senior', tutorialDone: true,
    achievements: { first_win: true, no_leak: true },
    totals: {
      victories: 12, kills: 1860, noLeakWins: 5, maxHeroLevel: 5, bossPhases: 4, legendWins: 2,
      challenges: 4, weeklyChallenges: 1, maxWave: 21, endlessBest: 17, droneKills: 18, labKills: 11,
      bossRushWins: 0, medicKills: 6,
    },
    heroesUsed: { senior: true, lab: true, athlete: true },
    towersUsed: { ginkgo: true, signal: true, bell: true, library: true, canteen: true, stadium: true, lab: true },
    mapsPlayed: { autumn: true, winter: true, minghu: true, library: true, orchard: true, hall: true, ginkgo: true, fanghua: true },
    seenEnemies: {
      late: true, zombie: true, train: true, delivery: true, paper: true, smog: true, bike: true,
      check: true, drone: true, ambulance: true, lateboss: true, grad: true, final: true,
    },
    heroMastery: { senior: 2400, lab: 1800, athlete: 1200, guide: 0, chef: 0 },
    heroTalents: { senior: 'shield', lab: 'chain' },
    heroMilestones: { senior: 6, lab: 4, athlete: 3, guide: 1, chef: 1 },
    challenges: {},
    records: { autumn: { stars: 3, time: 302, kills: 168, date: '2026-12-15' } },
    runs: [{ kind: 'chapter', id: 'autumn', name: '第一章 · 开学季', stars: 3, kills: 168, leaks: 0, time: 302, date: '2026-12-15' }],
    perks: { startCoins: true, coreHp: true, ability: true },
  },
};

const browser = await chromium.launch(launchOptions);
const context = await browser.newContext({
  viewport: { width: 1280, height: 720 },
  recordVideo: { dir: RAW, size: { width: 1280, height: 720 } },
});
const page = await context.newPage();
const t0 = Date.now();
await page.addInitScript((data) => {
  localStorage.setItem('hongguoyuan-defense-3d-save-v2', JSON.stringify(data));
}, seed);

console.log('== recording gameplay ==');
await page.goto(`http://127.0.0.1:${port}/?debug=1`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => Boolean(window.__TD__), null, { timeout: 30000 });
await page.locator('#titleScreen').waitFor({ state: 'visible', timeout: 30000 });
await page.waitForTimeout(900);
await page.screenshot({ path: join(OUT, 'video-frame-before.png') });

await page.evaluate(() => { window.__TD__.start(); });
await page.waitForFunction(() => window.__TD__.state().phase === 'prep', null, { timeout: 20000 });
await page.waitForTimeout(900);
const towerCount = await page.evaluate(() => {
  const T = window.__TD__;
  T.addCoins(20000);
  const towers = ['ginkgo', 'signal', 'bell', 'library', 'canteen', 'stadium', 'lab', 'ginkgo', 'signal', 'bell', 'library', 'canteen'];
  for (let index = 0; index < towers.length; index += 1) T.build(index, towers[index]);
  T.setCamera({ yaw: 0.55, pitch: 0.95, zoom: 0.9 });
  // Skip the small opening waves so the recording shows a dense fight.
  for (let index = 0; index < 4; index += 1) {
    T.startWave();
    T.advance(45);
    T.game.hp = T.game.maxHp;
  }
  return T.state().towers.length;
});
if (towerCount < 10) {
  console.error(`only ${towerCount} towers built; aborting`);
  process.exit(1);
}
await page.waitForTimeout(700);
await page.evaluate(() => { window.__TD__.startWave(); });
await page.waitForFunction(() => window.__TD__.state().phase === 'wave', null, { timeout: 5000 });
await page.evaluate(() => {
  const T = window.__TD__;
  window.__TD_ORBIT__ = true;
  const step = () => {
    if (!window.__TD_ORBIT__) return;
    const camera = T.cameraState();
    if (camera.yaw < 1.0) T.setCamera({ yaw: Math.min(1.0, camera.yaw + 0.0011) });
    requestAnimationFrame(step);
  };
  step();
});
const battleStart = Date.now();
await page.waitForTimeout(2200);
if (await page.locator('#heroSkillBtn').isVisible().catch(() => false)) {
  await page.click('#heroSkillBtn').catch(() => {});
}
await page.waitForTimeout(3600);
if (await page.locator('#abilityBtn').isVisible().catch(() => false)) {
  await page.click('#abilityBtn').catch(() => {});
}
await page.waitForTimeout(3600);
await page.evaluate(() => { window.__TD__.setSpeed(2); });
await page.waitForTimeout(9000);
await page.screenshot({ path: join(OUT, 'video-frame-battle.png') });
const elapsed = (Date.now() - battleStart) / 1000;
const battleOffset = (battleStart - t0) / 1000;
console.log(`  battle segment: ${elapsed.toFixed(1)}s (video offset ≈ ${battleOffset.toFixed(1)}s)`);

await page.evaluate(() => { window.__TD_ORBIT__ = false; });
await page.close();
await context.close();
const recordings = (await readdir(RAW)).filter((name) => name.endsWith('.webm'));
if (!recordings.length) {
  console.error('no recording produced');
  process.exit(1);
}
const input = join(RAW, recordings[0]);
const mp4 = join(OUT, 'gameplay-1280x720.mp4');
// Trim the title/loading intro so the video opens on core gameplay.
const trimStart = Math.max(0, battleOffset + 2.4);
execFileSync('ffmpeg', [
  '-y', '-loglevel', 'error', '-ss', trimStart.toFixed(2), '-i', input, '-t', '18',
  '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p',
  '-r', '30', '-movflags', '+faststart', mp4,
]);
const probe = JSON.parse(execFileSync('ffprobe', [
  '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height,duration',
  '-show_entries', 'format=duration,size', '-of', 'json', mp4,
], { encoding: 'utf8' }));
console.log(`wrote ${mp4}`);
console.log(`  ${probe.streams[0].width}x${probe.streams[0].height}, ${Number(probe.format.duration).toFixed(1)}s, ${(Number(probe.format.size) / 1024 / 1024).toFixed(1)}MB`);
await browser.close();
server.close();
