// Records dynamic combat footage for the OpenMontage promo from the H5 build.
// Real in-engine gameplay at 1920x1080. Run: node scripts/capture-promo-footage.mjs
import http from 'node:http';
import { readFile, mkdir, readdir, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';
import { chromium } from 'playwright';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SITE = join(ROOT, 'dist', 'h5');
const OUT = join(ROOT, 'dist', 'store', 'promo', 'footage');
const RAW = join(OUT, 'raw');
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
  settings: { quality: 'high', showMinimap: true, showFps: false, showDamageNumbers: true, difficulty: 'nightmare', reduceMotion: true },
  run: null,
  meta: {
    points: 5000, stars: 90,
    chapterStars: { autumn: 9, winter: 9, spring: 9, orchard: 9, hall: 9 },
    legendStars: { ginkgo: 3, fanghua: 3, yifu: 3, lab: 3, history: 3, sports: 3, finale: 3, duckfog: 3, bossrush: 3 },
    unlockedHeroes: { senior: true, lab: true, athlete: true, guide: true, chef: true },
    selectedHero: 'lab', tutorialDone: true,
    achievements: { first_win: true, no_leak: true, legend_clear: true, boss_phase: true },
    totals: { victories: 30, kills: 5000, noLeakWins: 10, maxHeroLevel: 6, bossPhases: 12, legendWins: 9, challenges: 9, weeklyChallenges: 4, maxWave: 30, endlessBest: 25, droneKills: 50, labKills: 50, bossRushWins: 1, medicKills: 20 },
    heroesUsed: { senior: true, lab: true, athlete: true, guide: true, chef: true },
    towersUsed: { ginkgo: true, signal: true, bell: true, library: true, canteen: true, stadium: true, lab: true },
    mapsPlayed: { siyuan: true, minghu: true, library: true, lab: true, orchard: true, hall: true, ginkgo: true, fanghua: true },
    seenEnemies: { late: true, zombie: true, train: true, delivery: true, paper: true, smog: true, bike: true, check: true, drone: true, ambulance: true, lateboss: true, grad: true, final: true },
    heroMastery: { senior: 5000, lab: 5000, athlete: 5000, guide: 5000, chef: 5000 },
    heroTalents: {}, heroMilestones: { senior: 6, lab: 6, athlete: 6, guide: 6, chef: 6 },
    challenges: {}, records: {}, runs: [],
    perks: { startCoins: true, coreHp: true, ability: true },
  },
};

const browser = await chromium.launch(launchOptions);
const context = await browser.newContext({
  viewport: { width: 1920, height: 1080 },
  recordVideo: { dir: RAW, size: { width: 1920, height: 1080 } },
});
const page = await context.newPage();
await page.addInitScript((data) => {
  localStorage.setItem('hongguoyuan-defense-3d-save-v2', JSON.stringify(data));
}, seed);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const evalGame = (fn, arg) => page.evaluate(fn, arg);

console.log('== recording dynamic promo footage ==');
await page.goto(`http://127.0.0.1:${port}/?debug=1`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => Boolean(window.__TD__), null, { timeout: 30000 });
await page.waitForTimeout(1200);
await page.evaluate(() => {
  window.__TD_SHAKE_OFF__ = setInterval(() => {
    const T = window.__TD__;
    if (T?.game) T.game.shake = 0;
  }, 8);
});

const maps = [
  { id: 'siyuan', wave: 9, camera: { yaw: 0.82, pitch: 0.78, zoom: 0.58 }, move: [-4, 2] },
  { id: 'minghu', wave: 9, camera: { yaw: 0.32, pitch: 0.84, zoom: 0.6 }, move: [2, 3] },
  { id: 'library', wave: 9, camera: { yaw: 1.05, pitch: 0.8, zoom: 0.56 }, move: [-2, -1] },
  { id: 'lab', wave: 9, camera: { yaw: 0.55, pitch: 0.9, zoom: 0.62 }, move: [-1, 4] },
];
const towerTypes = ['ginkgo', 'signal', 'bell', 'library', 'canteen'];

for (const [mapIndex, map] of maps.entries()) {
  console.log(`  map ${map.id}`);
  await evalGame(({ map, towerTypes }) => {
    const T = window.__TD__;
    T.game.startMap(map.id);
    T.addCoins(200000);
    for (let i = 0; i < 3; i += 1) T.build(i, towerTypes[i % towerTypes.length]);
    if (T.game.hero) {
      T.game.hero.level = 6;
      T.game.hero.xp = 0;
      T.game.hero.ultimateCooldown = 0;
      T.game.hero.commandTo(map.move[0], map.move[1]);
    }
    T.game.waveIndex = map.wave;
    T.game.startWave();
    T.game.debugAdvance(4);
    const g = T.game;
    const len = g.world.curveLength;
    const hordeTypes = ['late','early','train','paper','delivery','bike','smog'];
    for (let i = 0; i < 28; i += 1) {
      const e = g.spawnEnemy(hordeTypes[i % hordeTypes.length]);
      e.progress = len * (0.06 + (i / 28) * 0.82);
      e.syncPosition();
      e.hp = e.maxHp;
    }
    g.enemies.forEach((e) => { e.hp = e.maxHp; });
    T.game.hp = T.game.maxHp;
    T.game.abilityCooldown = 0;
    T.setSpeed(1);
    T.setCamera(map.camera);
  }, { map, towerTypes });
  await page.waitForTimeout(1600);
  // Skill + ability at different moments for variety.
  await evalGame(() => { const g = window.__TD__.game; g.abilityCooldown = 0; g.useAbility(); });
  await page.waitForTimeout(900);
  await evalGame(() => window.__TD__.game.useHeroUltimate());
  await page.waitForTimeout(1200);
  await evalGame(() => window.__TD__.game.useHeroSkill());
  await page.waitForTimeout(1400);
  await evalGame(() => { const T = window.__TD__; T.setCamera({ yaw: T.cameraState().yaw + 0.28, pitch: 0.86, zoom: 0.52 }); });
  await page.waitForTimeout(1200);
  await evalGame(() => window.__TD__.game.useHeroSkill());
  await page.waitForTimeout(1800);
  await evalGame(() => { const T = window.__TD__; T.setCamera({ yaw: T.cameraState().yaw - 0.18, pitch: 0.74, zoom: 0.66 }); T.game.hp = T.game.maxHp; });
  await page.waitForTimeout(1800);
  await page.waitForTimeout(2200);
  await evalGame(() => { const T = window.__TD__; T.setCamera({ yaw: T.cameraState().yaw + 0.35, pitch: 0.72, zoom: 0.6 }); T.game.hp = T.game.maxHp; });
  await page.waitForTimeout(800);
  await evalGame(() => {
    const T = window.__TD__; const g = T.game; const len = g.world.curveLength;
    const hordeTypes = ['late','early','train','paper','delivery','bike','smog'];
    for (let i = 0; i < 18; i += 1) {
      const e = g.spawnEnemy(hordeTypes[i % hordeTypes.length]);
      e.progress = len * (0.1 + (i / 18) * 0.75);
      e.syncPosition();
      e.hp = e.maxHp;
    }
    g.hp = g.maxHp;
  });
  await page.waitForTimeout(2600);
  if (mapIndex < maps.length - 1) await page.waitForTimeout(400);
}

await page.waitForTimeout(800);
await page.close();
await context.close();
const recordings = (await readdir(RAW)).filter((name) => name.endsWith('.webm'));
if (!recordings.length) {
  console.error('no recording produced');
  process.exit(1);
}
const input = join(RAW, recordings[0]);
const mp4 = join(OUT, 'dynamic-combat-1080p.mp4');
execFileSync('ffmpeg', [
  '-y', '-loglevel', 'error', '-i', input,
  '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-pix_fmt', 'yuv420p',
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
