// Full smoke test: serves the game, then checks title, campaign, archive,
// heroes, legends, modal stacking/return behavior and a short gameplay run
// at several landscape viewports. Run with: npm run smoke
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';
import { chromium } from 'playwright';
import { ACHIEVEMENTS, CHAPTERS, ENEMY_TYPES, FREE_MAP_IDS, HERO_ORDER, LEGENDS, MAPS, TOWER_TYPES } from '../src/tuning.js';

const MODEL_THUMBS = Object.keys(TOWER_TYPES).length + Object.keys(ENEMY_TYPES).length;
const GALLERY_TOTAL = MODEL_THUMBS + HERO_ORDER.length + Object.keys(MAPS).length;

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
  '.md': 'text/markdown; charset=utf-8',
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

let failures = 0;
let checks = 0;
function check(name, ok, detail = '') {
  checks += 1;
  if (ok) {
    console.log(`  ok ${name}`);
  } else {
    failures += 1;
    console.error(`  FAIL ${name}${detail ? ` (${detail})` : ''}`);
  }
}

const browser = await chromium.launch(launchOptions);
const viewports = [
  { width: 952, height: 426 },
  { width: 844, height: 390 },
  { width: 640, height: 360 },
];

for (const viewport of viewports) {
  console.log(`\n== ${viewport.width}x${viewport.height} ==`);
  const page = await browser.newPage({ viewport });
  const errors = [];
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`console: ${msg.text()}`);
  });

  await page.goto(`http://127.0.0.1:${port}/?debug=1`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => Boolean(window.__TD__), null, { timeout: 30000 });
  await page.waitForTimeout(2400);

  const visible = (selector) => page.locator(selector).isVisible();
  const panelVisibility = (selector) => page.locator(`${selector} .modal-panel`).evaluate((el) => getComputedStyle(el).visibility);
  const campaignUnder = () => page.locator('#campaignModal').evaluate((el) => el.classList.contains('modal-under'));

  check('title screen visible', await visible('#titleScreen'));
  check('play button visible', await visible('#playBtn'));
  check('title menu splits modes and collections', (await page.locator('.title-menu-label').count()) === 2);
  check('campaign card explains mainline', (await page.locator('#titleCampaignDesc').innerText()).includes('章主线'));
  check('daily card explains cadence', (await page.locator('#titleDailyName').innerText()).includes('每天 1 关'));
  check('weekly card explains cadence', (await page.locator('#titleWeeklyName').innerText()).includes('每周 1 章'));
  check('play CTA says what happens next', (await page.locator('#titleProgress').innerText()).includes('新手教学'));

  await page.click('#helpBtn');
  await page.waitForTimeout(300);
  check('help explains all six modes', (await page.locator('.help-mode-card').count()) === 6);
  const helpModes = await page.locator('.help-mode-grid').innerText();
  check('help mode glossary names every mode',
    ['校园战役', '每日挑战', '每周挑战', '校园传说', '自由守卫', '无尽晚自习'].every((name) => helpModes.includes(name)));
  check('help recommends starting with tutorial', (await page.locator('.help-modes .help-note').innerText()).includes('新手教学'));
  const helpEnemies = await page.locator('#helpEnemies').innerText();
  check('help bestiary uses neutral enemy names',
    ['赶课身影', '瞌睡幽灵', '医疗补给车', '迷雾怪'].every((name) => helpEnemies.includes(name))
    && !['迟到生', '僵尸', '救护车', '保洁', '雾霾'].some((word) => helpEnemies.includes(word)),
    helpEnemies.slice(0, 120));
  check('help bestiary has 3D thumbnails',
    (await page.locator('#helpTowers img.help-thumb').count()) === Object.keys(TOWER_TYPES).length
    && (await page.locator('#helpEnemies img.help-thumb').count()) === Object.keys(ENEMY_TYPES).length);
  check('help thumbnails loaded', await page.locator('#helpModal img.help-thumb').evaluateAll((imgs) => imgs.every((img) => img.complete && img.naturalWidth > 0)));
  await page.click('#helpModal [data-close="helpModal"]');
  await page.waitForTimeout(200);

  await page.click('#titleDailyBtn');
  await page.waitForTimeout(250);
  check('daily opens challenge preview', await visible('#challengeModal'));
  check('challenge preview names daily mode', (await page.locator('#challengeTitle').innerText()).includes('每日挑战'));
  const challengePreviewText = await page.locator('#challengeBody').innerText();
  check('challenge preview explains rule and reward',
    challengePreviewText.includes('特殊规则') && challengePreviewText.includes('贡献'), challengePreviewText.replace(/\n/g, ' ').slice(0, 100));
  check('challenge preview does not start the game', await page.evaluate(() => window.__TD__.game.phase === 'title'));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  check('escape closes challenge preview', !(await visible('#challengeModal')));
  await page.click('#titleWeeklyBtn');
  await page.waitForTimeout(250);
  check('weekly opens challenge preview', (await page.locator('#challengeTitle').innerText()).includes('每周挑战'));
  await page.click('#challengeCancel');
  await page.waitForTimeout(150);
  check('challenge preview returns to title', !(await visible('#challengeModal')) && (await visible('#titleScreen')));

  await page.click('#campaignBtn');
  await page.waitForTimeout(350);
  check('campaign opens', await visible('#campaignModal'));
  check('campaign has tutorial entry', await visible('#tutorialBtn'));
  check('campaign groups extra modes', (await page.locator('.campaign-mode-card').count()) === 4);
  const modeText = await page.locator('.campaign-mode-grid').innerText();
  check('campaign mode cards explain rules', ['独立机制', '无限波', '不计战绩', '练手'].every((word) => modeText.includes(word)), modeText.replace(/\n/g, ' '));
  check('campaign free maps collapsed by default', await page.locator('#freeMapsDetails').evaluate((el) => !el.open));
  await page.click('#freeMapsJump');
  await page.waitForTimeout(150);
  check('free map chooser expands', await page.locator('#freeMapsDetails').evaluate((el) => el.open));
  await page.locator('#freeMapsDetails summary').click();
  await page.waitForTimeout(150);
  check('campaign free maps show thumbnails', (await page.locator('#freeMapButtons .free-map-thumb .gallery-map').count()) === FREE_MAP_IDS.length);
  check('campaign threat thumbnails', await page.locator('#campaignDetail .threat-thumb').evaluateAll((imgs) => imgs.length > 0 && imgs.every((img) => img.complete && img.naturalWidth > 0)));
  check('campaign shows next chapter star hint', (await page.locator('#campaignDetail').innerText()).includes('解锁下一章'));
  const chapterOneThreats = await page.evaluate(() => window.__TD__.ui.threatTypes('autumn', 'boss'));
  check('chapter 1 threat preview matches its pool', chapterOneThreats.every((type) => ['late', 'early', 'train', 'paper', 'bike', 'boss'].includes(type)), chapterOneThreats.join(','));

  // Archive opened from campaign: one panel only, then back to campaign.
  await page.click('#archiveBtn');
  await page.waitForTimeout(350);
  check('archive opens', await visible('#archiveModal'));
  check('campaign panel hidden under archive', (await panelVisibility('#campaignModal')) === 'hidden');
  check('campaign marked under', await campaignUnder());
  check('challenge tab count', (await page.locator('#archiveChallengeCount').innerText()).trim() === '0/2');
  check('challenge modifier icons', (await page.locator('#archiveChallenges .challenge-modifier svg').count()) === 2);
  check('record tab count', (await page.locator('#archiveRecordCount').innerText()).trim() === '0');
  await page.screenshot({ path: `/tmp/hgy-smoke-${viewport.width}-archive.png` });
  for (const tab of ['achievements', 'records', 'gallery', 'challenges']) {
    await page.click(`[data-archive-tab="${tab}"]`);
    await page.waitForTimeout(120);
    check(`archive tab ${tab}`, await visible(`[data-archive-panel="${tab}"]`));
    if (tab === 'achievements') {
      check('achievement filters present', (await page.locator('#achievementFilters button').count()) === 3);
      check('all achievements listed', (await page.locator('#achievementList .achievement').count()) === ACHIEVEMENTS.length);
      check('achievement category icons', (await page.locator('#achievementList .achievement-check svg').count()) === ACHIEVEMENTS.length);
      await page.click('[data-achievement-filter="unlocked"]');
      await page.waitForTimeout(120);
      check('unlocked filter empty', (await page.locator('#achievementList .achievement').count()) === 0 && (await page.locator('.achievement-empty').count()) === 1);
      await page.click('[data-achievement-filter="locked"]');
      await page.waitForTimeout(120);
      check('locked filter shows all', (await page.locator('#achievementList .achievement').count()) === ACHIEVEMENTS.length);
      await page.click('[data-achievement-filter="all"]');
      await page.waitForTimeout(120);
    }
    if (tab === 'gallery') {
      const counts = await page.locator('.gallery-group-head span').allInnerTexts();
      const parsed = counts.map((text) => text.trim().split('/').map(Number));
      const tabCount = (await page.locator('#archiveGalleryCount').innerText()).trim().split('/').map(Number);
      const unlockedSum = parsed.reduce((sum, [unlocked]) => sum + unlocked, 0);
      const totalSum = parsed.reduce((sum, [, total]) => sum + total, 0);
      check('gallery category counts', parsed.length === 4 && parsed.every(([unlocked, total]) => unlocked <= total && total > 0), counts.join(','));
      check('gallery counts sum matches tab', unlockedSum === tabCount[0] && totalSum === tabCount[1], `${unlockedSum}/${totalSum} vs ${tabCount.join('/')}`);
      check('gallery has visual cards', (await page.locator('.gallery-card').count()) === GALLERY_TOTAL);
      check('gallery hero portraits', (await page.locator('.gallery-thumb img:not(.gallery-model)').count()) === 5);
      check('gallery 3D model thumbs', (await page.locator('.gallery-model').count()) === MODEL_THUMBS);
      check('gallery model images loaded', await page.locator('.gallery-model').evaluateAll((imgs) => imgs.every((img) => img.complete && img.naturalWidth > 0)));
      check('gallery map thumbnails', (await page.locator('#galleryList .gallery-map').count()) === Object.keys(MAPS).length);
      check('gallery locked overlays', (await page.locator('.gallery-lock').count()) === GALLERY_TOTAL);
    }
  }
  await page.click('#archiveModal [data-close="archiveModal"]');
  await page.waitForTimeout(250);
  check('archive closes', !(await visible('#archiveModal')));
  check('campaign restored after archive', (await panelVisibility('#campaignModal')) === 'visible');
  check('campaign no longer under', !(await campaignUnder()));

  // Escape closes the child dialog and returns to campaign.
  await page.click('#archiveBtn');
  await page.waitForTimeout(250);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(250);
  check('escape closes archive', !(await visible('#archiveModal')));
  check('campaign restored after escape', await visible('#campaignModal') && !(await campaignUnder()));

  // Heroes opened from campaign.
  await page.click('#heroesBtn');
  await page.waitForTimeout(350);
  check('hero modal opens', await visible('#heroModal'));
  check('campaign panel hidden under heroes', (await panelVisibility('#campaignModal')) === 'hidden');
  const rosterCount = await page.locator('#heroList button[data-hero-focus]').count();
  check('hero roster has 5 entries', rosterCount === HERO_ORDER.length, `count=${rosterCount}`);
  const lockedRoster = page.locator('#heroList button.locked .hero-roster-state').first();
  check('locked roster shows unlock cost', (await lockedRoster.innerText()).includes('贡献'));
  const talentCards = page.locator('#heroSpotlight .talent-row button');
  check('talent cards show descriptions', (await talentCards.count()) === 2 && (await talentCards.first().locator('small').innerText()).length > 0);
  check('talent icons', (await page.locator('#heroSpotlight .talent-row .talent-icon svg').count()) === 2);
  check('active talent highlighted', (await page.locator('#heroSpotlight .talent-row button.active').count()) === 1);
  const statsText = (await page.locator('#heroSpotlight .hero-detail-stats').innerText()).replace(/\s+/g, ' ');
  check('hero stats include armor', statsText.includes('护甲'));
  check('talent changes stats preview', statsText.includes('→') && statsText.includes('16%'), statsText);
  check('hero passive shown', (await page.locator('#heroSpotlight .hero-detail-passive').innerText()).includes('被动'));
  check('normal skill shows cooldown', (await page.locator('#heroSpotlight .hero-skill-heading').first().innerText()).includes('冷却'));
  check('ultimate shows unlock level', (await page.locator('#heroSpotlight .hero-detail-skill.ultimate .hero-skill-heading').innerText()).includes('Lv.6'));
  await page.locator('#heroList button[data-hero-focus]').nth(1).click();
  await page.waitForTimeout(200);
  check('hero preview switches', (await page.locator('#heroSpotlight').innerText()).includes('实验室学姐'));
  await page.click('#heroModal [data-close="heroModal"]');
  await page.waitForTimeout(250);
  check('campaign restored after heroes', (await panelVisibility('#campaignModal')) === 'visible' && !(await campaignUnder()));

  // Legends opened from campaign.
  await page.click('#legendsBtn');
  await page.waitForTimeout(350);
  check('legend modal opens', await visible('#legendModal'));
  check('campaign panel hidden under legends', (await panelVisibility('#campaignModal')) === 'hidden');
  const legendCards = await page.locator('#legendList button[data-legend]').count();
  check('legend list has 9 entries', legendCards === LEGENDS.length, `count=${legendCards}`);
  check('legend cards show map thumbnails', (await page.locator('#legendList .legend-card-map .gallery-map').count()) === LEGENDS.length);
  check('legend threat thumbnails', await page.locator('#legendList .legend-threat .threat-thumb').evaluateAll((imgs) => imgs.length > 0 && imgs.every((img) => img.complete && img.naturalWidth > 0)));
  await page.click('#legendModal [data-close="legendModal"]');
  await page.waitForTimeout(250);
  check('campaign restored after legends', (await panelVisibility('#campaignModal')) === 'visible' && !(await campaignUnder()));
  await page.click('#campaignModal [data-close="campaignModal"]');
  await page.waitForTimeout(200);

  // Title hero roster opens the same hero modal.
  await page.locator('#titleHeroRoster button[data-hero-roster]').first().click();
  await page.waitForTimeout(300);
  check('title roster opens heroes', await visible('#heroModal'));
  await page.click('#heroModal [data-close="heroModal"]');
  await page.waitForTimeout(200);

  // Campaign pacing: chapter 1 begins with the three starter towers.
  await page.evaluate((chapter) => {
    window.__TD__.game.startGame({ chapter });
    window.__TD__.ui.sync(true);
  }, CHAPTERS[0]);
  await page.waitForTimeout(150);
  check('campaign starts with three towers', await page.evaluate(() => window.__TD__.game.availableTowerIds.size) === 3);
  check('campaign shows four locked tower cards', (await page.locator('#towerCards .tower-card.locked').count()) === 4);
  check('locked campaign tower cannot be built', await page.evaluate(() => window.__TD__.game.buildAt(0, 'library')) === false);
  const chapterOneTypes = await page.evaluate(() => {
    const pool = new Set(['late', 'early', 'train', 'paper', 'bike', 'boss']);
    return window.__TD__.game.waves.flatMap((wave) => wave.groups.map((group) => group.type)).filter((type) => !pool.has(type));
  });
  check('chapter 1 uses the starter enemy pool', chapterOneTypes.length === 0, chapterOneTypes.join(','));

  // Short gameplay run: build three towers, clear wave 1.
  await page.evaluate(() => window.__TD__.start());
  await page.waitForTimeout(1600);
  check('game starts', !(await visible('#titleScreen')));
  await page.waitForFunction(() => window.__TD__.game.introBlend >= 0.999, null, { timeout: 5000 });
  const cameraBefore = await page.evaluate(() => window.__TD__.cameraState());
  const cameraViewport = page.viewportSize();
  const panX = cameraViewport.width * 0.5;
  const panY = cameraViewport.height * 0.45;
  await page.mouse.move(panX, panY);
  await page.mouse.down();
  await page.mouse.move(panX + 120, panY + 50, { steps: 6 });
  await page.mouse.up();
  await page.waitForTimeout(350);
  const cameraPanned = await page.evaluate(() => window.__TD__.cameraState());
  check('camera pan moves focus',
    Math.abs(cameraPanned.focusX - cameraBefore.focusX) + Math.abs(cameraPanned.focusZ - cameraBefore.focusZ) > 0.2,
    JSON.stringify({ before: cameraBefore, after: cameraPanned }));
  check('camera pan keeps fixed yaw and pitch',
    Math.abs(cameraPanned.yaw - cameraBefore.yaw) < 0.01 && Math.abs(cameraPanned.pitch - cameraBefore.pitch) < 0.01);
  await page.evaluate(() => window.__TD__.setCamera({ zoom: 5 }));
  const zoomMax = await page.evaluate(() => window.__TD__.cameraState().zoom);
  await page.evaluate(() => window.__TD__.setCamera({ zoom: 0.1 }));
  const zoomMin = await page.evaluate(() => window.__TD__.cameraState().zoom);
  check('camera zoom clamps', zoomMax <= 1.31 && zoomMin >= 0.84, `${zoomMin}-${zoomMax}`);
  await page.evaluate(() => window.__TD__.resetCamera());
  await page.waitForTimeout(300);
  const cameraReset = await page.evaluate(() => window.__TD__.cameraState());
  check('camera reset restores default zoom', Math.abs(cameraReset.zoom - 1) < 0.02);
  check('minimap toggle is available on compact HUD', await page.locator('#minimapBtn').isVisible());
  await page.click('#minimapBtn');
  await page.waitForTimeout(250);
  check('minimap opens on demand', await page.locator('#minimap').isVisible());
  const minimapBox = await page.locator('#minimap').boundingBox();
  const focusBeforeMinimap = await page.evaluate(() => window.__TD__.cameraState());
  await page.mouse.click(minimapBox.x + minimapBox.width * 0.22, minimapBox.y + minimapBox.height * 0.8);
  await page.waitForTimeout(300);
  const focusAfterMinimap = await page.evaluate(() => window.__TD__.cameraState());
  check('minimap click pans camera',
    Math.abs(focusAfterMinimap.focusX - focusBeforeMinimap.focusX) + Math.abs(focusAfterMinimap.focusZ - focusBeforeMinimap.focusZ) > 0.15);
  await page.click('#minimapBtn');
  await page.waitForTimeout(200);
  check('minimap closes on demand', !(await page.locator('#minimap').isVisible()));

  const chipType = await page.locator('#nextEnemies .enemy-chip').first().getAttribute('data-enemy-type');
  await page.locator('#nextEnemies .enemy-chip').first().click();
  await page.waitForTimeout(180);
  check('enemy chip opens bestiary hint',
    (await page.locator('#toasts').innerText()).includes(ENEMY_TYPES[chipType].name), chipType);

  await page.evaluate(() => window.__TD__.choosePad(0));
  await page.waitForTimeout(200);
  await page.locator('#towerCards [data-type="ginkgo"]').dispatchEvent('pointerdown');
  await page.waitForTimeout(150);
  check('tower card press previews range', await page.evaluate(() => Boolean(window.__TD__.game.buildGhost?.group.visible) && window.__TD__.game.rangeRing.visible));
  await page.click('#buildClose');
  await page.waitForTimeout(150);
  check('build card preview clears on close', !(await page.evaluate(() => Boolean(window.__TD__.game.buildGhost?.group.visible))));
  check('tower cards use 3D thumbs', (await page.locator('#towerCards img.tc-thumb').count()) === Object.keys(TOWER_TYPES).length);
  check('tower card thumbs loaded', await page.locator('#towerCards img.tc-thumb').evaluateAll((imgs) => imgs.every((img) => img.complete && img.naturalWidth > 0)));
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
  check('three towers built', state.towers.length === 3, `towers=${state.towers.length}`);
  check('wave advanced', state.waveIndex >= 1, `waveIndex=${state.waveIndex}`);
  check('enemies killed', state.stats.kills > 0, `kills=${state.stats.kills}`);
  check('no leaks', state.stats.leaked === 0, `leaked=${state.stats.leaked}`);
  check('core alive', state.hp > 0 && state.hp <= state.maxHp, `hp=${state.hp}/${state.maxHp}`);
  const doubleTap = await page.evaluate(() => {
    const T = window.__TD__;
    const tower = T.game.towers[0];
    const point = T.screenProject(tower.pad.x, 0.2, tower.pad.z);
    const ndcX = (point.x / window.innerWidth) * 2 - 1;
    const ndcY = -((point.y / window.innerHeight) * 2 - 1);
    const before = tower.level;
    T.game.hitAt(ndcX, ndcY);
    T.game.hitAt(ndcX, ndcY);
    return { before, after: tower.level };
  });
  check('double tap tower upgrades', doubleTap.after > doubleTap.before, JSON.stringify(doubleTap));
  await page.evaluate(() => {
    const T = window.__TD__;
    if (T.game.phase === 'prep') {
      T.startWave();
      T.advance(1);
    }
  });
  await page.waitForTimeout(150);
  await page.evaluate(() => {
    const T = window.__TD__;
    T.ui.showTowerPanel(T.game.towers[0]);
  });
  await page.waitForTimeout(250);
  check('tower sheet pauses an active wave', await page.evaluate(() => window.__TD__.game.paused === true));
  check('tower panel shows 3D thumb', await page.locator('#towerThumb').evaluate((img) => img.complete && img.naturalWidth > 0 && img.getAttribute('src').includes('tower-ginkgo')));
  await page.click('#towerClose');
  await page.waitForTimeout(150);
  check('closing tower sheet resumes the wave', await page.evaluate(() => window.__TD__.game.paused === false));
  check('no browser errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  if (viewport.width === 952) await page.screenshot({ path: '/tmp/hgy-smoke-952-game.png' });

  await page.close();
}

console.log('\n== archive records with seeded runs ==');
{
  const page = await browser.newPage({ viewport: { width: 952, height: 426 } });
  const errors = [];
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(`console: ${msg.text()}`); });
  await page.addInitScript(() => {
    localStorage.setItem('hongguoyuan-defense-3d-save-v2', JSON.stringify({
      version: 2,
      settings: {},
      run: null,
      meta: {
        runs: [
          { kind: 'chapter', id: 'autumn', name: '第一章 · 开学季', stars: 3, kills: 42, leaks: 0, time: 65, date: '2026-12-15' },
          { kind: 'legend', id: 'ginkgo', name: '银杏大道 · 落叶阵', stars: 1, kills: 30, leaks: 2, time: 80, date: '2026-12-14' },
        ],
        records: {
          autumn: { stars: 3, time: 65, kills: 42, date: '2026-12-15' },
          ginkgo: { stars: 1, time: 80, kills: 30, date: '2026-12-14' },
        },
        achievements: { first_win: true },
        towersUsed: { ginkgo: true, signal: true },
        heroesUsed: { senior: true },
        seenEnemies: { late: true, early: true },
        mapsPlayed: { siyuan: true },
      },
    }));
  });
  await page.goto(`http://127.0.0.1:${port}/?debug=1`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => Boolean(window.__TD__), null, { timeout: 30000 });
  await page.waitForTimeout(2400);
  await page.click('#campaignBtn');
  await page.waitForTimeout(300);
  await page.click('#archiveBtn');
  await page.waitForTimeout(350);
  await page.click('[data-archive-tab="records"]');
  await page.waitForTimeout(250);
  const kinds = await page.locator('#recentRuns .record-kind').allInnerTexts();
  const counts = await page.locator('.record-count').allInnerTexts();
  const stars = await page.locator('.record-row .record-stars').count();
  check('recent runs show mode badges', kinds.includes('战役') && kinds.includes('传说'), kinds.join(','));
  check('record section counts', counts.every((text) => text.trim() === '2 条'), counts.join(','));
  check('record rows show star glyphs', stars === 4, `stars=${stars}`);
  check('record tab count after seeds', (await page.locator('#archiveRecordCount').innerText()).trim() === '2');
  await page.click('[data-archive-tab="achievements"]');
  await page.waitForTimeout(200);
  await page.click('[data-achievement-filter="unlocked"]');
  await page.waitForTimeout(150);
  check('seeded unlocked achievement shown', (await page.locator('#achievementList .achievement').count()) === 1);
  check('unlocked achievement badge', (await page.locator('#achievementList .achievement.on .achievement-badge').count()) === 1);
  check('unlocked filter count', (await page.locator('#achievementFilterUnlocked').innerText()).trim() === '1');
  await page.click('[data-archive-tab="gallery"]');
  await page.waitForTimeout(200);
  check('seeded gallery unlocks cards', (await page.locator('.gallery-card:not(.locked)').count()) === 6);
  const seededGalleryText = await page.locator('#galleryList').innerText();
  check('seeded gallery shows names', ['银杏塔', '红果园学长', '赶课身影', '思源楼广场'].every((name) => seededGalleryText.includes(name)), seededGalleryText.slice(0, 120));
  check('no browser errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await page.screenshot({ path: '/tmp/hgy-smoke-952-records.png' });
  await page.close();
}

console.log('\n== first-run tutorial ==');
{
  const page = await browser.newPage({ viewport: { width: 952, height: 426 } });
  const errors = [];
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(`console: ${msg.text()}`); });
  await page.goto(`http://127.0.0.1:${port}/?debug=1`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => Boolean(window.__TD__), null, { timeout: 30000 });
  await page.waitForTimeout(2200);
  check('first-run CTA says tutorial', (await page.locator('#playBtnText').innerText()).trim() === '新手教学');
  await page.click('#playBtn');
  await page.waitForTimeout(500);
  const tutorialState = await page.evaluate(() => ({
    tutorial: window.__TD__.game.tutorial,
    waves: window.__TD__.game.waves.length,
  }));
  check('tutorial starts with 2 waves', tutorialState.tutorial === true && tutorialState.waves === 2, JSON.stringify(tutorialState));
  check('tutorial wave label shows 2 waves', (await page.locator('#waveLabel').innerText()).includes('/ 2 波'));
  check('tutorial intro modal visible', await page.locator('#tutorialModal').isVisible());
  check('tutorial pauses for intro', await page.evaluate(() => window.__TD__.game.paused === true));
  await page.click('#tutorialModal .tutorial-start');
  await page.waitForTimeout(300);
  check('tutorial intro closes', !(await page.locator('#tutorialModal').isVisible()));
  check('tutorial resumes after intro', await page.evaluate(() => window.__TD__.game.paused === false));
  check('tutorial coach visible', await page.locator('#tutorialCoach').isVisible());
  check('tutorial coach first step', (await page.locator('#tutorialCoachStep').innerText()).trim() === '1 / 6');
  check('tutorial coach has 6 dots', (await page.locator('#tutorialCoachDots i').count()) === 6);
  await page.evaluate(() => window.__TD__.choosePad(0));
  await page.waitForTimeout(300);
  check('tutorial highlights ginkgo card', await page.locator('#towerCards [data-type="ginkgo"]').evaluate((el) => el.classList.contains('tutorial-focus')));
  await page.evaluate(() => window.__TD__.build(0, 'ginkgo'));
  await page.waitForTimeout(300);
  check('tutorial coach advances after building', (await page.locator('#tutorialCoachText').innerText()).includes('开始第 1 波'));
  check('tutorial highlights start wave', await page.locator('#startWaveBtn').evaluate((el) => el.classList.contains('tutorial-focus')));
  await page.evaluate(() => window.__TD__.game.victory());
  await page.waitForTimeout(400);
  check('tutorial result title', (await page.locator('#resultTitle').innerText()).includes('新手教学完成'));
  const tutorialSaved = await page.evaluate(() => {
    const raw = localStorage.getItem('hongguoyuan-defense-3d-save-v2');
    return raw ? JSON.parse(raw).meta.tutorialLevelDone : null;
  });
  check('tutorial completion saved', tutorialSaved === true);
  await page.click('#resultHomeBtn');
  await page.waitForTimeout(400);
  check('title CTA after tutorial', (await page.locator('#playBtnText').innerText()).trim() === '开始守卫');
  await page.click('#campaignBtn');
  await page.waitForTimeout(300);
  await page.click('#tutorialBtn');
  await page.waitForTimeout(400);
  check('tutorial can be replayed from campaign', await page.evaluate(() => window.__TD__.game.tutorial === true));
  check('replay shows tutorial coach', await page.locator('#tutorialCoach').isVisible());
  check('no browser errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await page.close();
}

console.log('\n== tutorial skip and returning saves ==');
{
  const page = await browser.newPage({ viewport: { width: 952, height: 426 } });
  const errors = [];
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(`console: ${msg.text()}`); });
  await page.goto(`http://127.0.0.1:${port}/?debug=1`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => Boolean(window.__TD__), null, { timeout: 30000 });
  await page.waitForTimeout(2200);
  await page.click('#playBtn');
  await page.waitForTimeout(300);
  await page.click('#tutorialModal .tutorial-start');
  await page.waitForTimeout(300);
  await page.click('#tutorialCoachSkip');
  await page.waitForTimeout(400);
  check('skip returns to title', await page.locator('#titleScreen').isVisible());
  check('skip keeps tutorial CTA', (await page.locator('#playBtnText').innerText()).trim() === '新手教学');
  const skipMeta = await page.evaluate(() => {
    const raw = localStorage.getItem('hongguoyuan-defense-3d-save-v2');
    const meta = raw ? JSON.parse(raw).meta : {};
    return { done: meta.tutorialDone, levelDone: meta.tutorialLevelDone };
  });
  check('skip does not mark tutorial level complete', skipMeta.done === true && skipMeta.levelDone !== true, JSON.stringify(skipMeta));
  check('skip no browser errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await page.close();

  const oldPage = await browser.newPage({ viewport: { width: 952, height: 426 } });
  await oldPage.addInitScript(() => {
    localStorage.setItem('hongguoyuan-defense-3d-save-v2', JSON.stringify({
      version: 2,
      settings: {},
      run: null,
      meta: { stars: 5, points: 3, tutorialDone: false },
    }));
  });
  await oldPage.goto(`http://127.0.0.1:${port}/?debug=1`, { waitUntil: 'domcontentloaded' });
  await oldPage.waitForFunction(() => Boolean(window.__TD__), null, { timeout: 30000 });
  await oldPage.waitForTimeout(2200);
  check('returning save skips tutorial CTA', (await oldPage.locator('#playBtnText').innerText()).trim() === '开始守卫');
  await oldPage.click('#campaignBtn');
  await oldPage.waitForTimeout(300);
  check('returning save sees tutorial replay entry', (await oldPage.locator('#tutorialBtn').innerText()).includes('1 分钟'));
  await oldPage.close();
}

console.log('\n== difficulty selection ==');
{
  const page = await browser.newPage({ viewport: { width: 952, height: 426 } });
  const errors = [];
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(`console: ${msg.text()}`); });
  await page.goto(`http://127.0.0.1:${port}/?debug=1`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => Boolean(window.__TD__), null, { timeout: 30000 });
  await page.waitForTimeout(2200);
  await page.click('#titleSettingsBtn');
  await page.waitForTimeout(300);
  check('four difficulties listed', (await page.locator('#difficultyGroup button[data-difficulty]').count()) === 4);
  await page.click('#difficultyGroup button[data-difficulty="nightmare"]');
  await page.waitForTimeout(300);
  const savedDifficulty = await page.evaluate(() => {
    const raw = localStorage.getItem('hongguoyuan-defense-3d-save-v2');
    return raw ? JSON.parse(raw).settings.difficulty : null;
  });
  check('nightmare difficulty saves', savedDifficulty === 'nightmare', String(savedDifficulty));
  check('difficulty no browser errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await page.close();
}

console.log('\n== TapTap bridge ==');
{
  const page = await browser.newPage({ viewport: { width: 952, height: 426 } });
  const errors = [];
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(`console: ${msg.text()}`); });
  await page.addInitScript(() => {
    window.__TAP_TEST_CALLS__ = [];
    const status = {
      available: true, configured: true, consent: true, initialized: true,
      loggingIn: false, loggedIn: false, openId: '', name: '', pending: 0, initError: '',
    };
    window.TapTapBridge = {
      getStatus() { return JSON.stringify(status); },
      login() {
        window.__TAP_TEST_CALLS__.push({ method: 'login' });
        status.loggedIn = true;
        status.openId = 'test-openid';
        status.name = '测试同学';
        window.__TD_TAP__?.onEvent(JSON.stringify({ ...status, type: 'login', ok: true }));
      },
      logout() {
        window.__TAP_TEST_CALLS__.push({ method: 'logout' });
        status.loggedIn = false;
        status.openId = '';
        status.name = '';
        window.__TD_TAP__?.onEvent(JSON.stringify({ ...status, type: 'status', ok: true }));
      },
      showAchievements() { window.__TAP_TEST_CALLS__.push({ method: 'showAchievements' }); },
      flush() {},
      acceptPrivacy() {},
      report(tapId, unlock, steps) {
        window.__TAP_TEST_CALLS__.push({ method: 'report', tapId, unlock, steps });
      },
    };
  });
  await page.goto(`http://127.0.0.1:${port}/?debug=1`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => Boolean(window.__TD__), null, { timeout: 30000 });
  await page.waitForTimeout(2200);

  check('tap chip appears when bridge is available', await page.locator('#tapStatusChip').isVisible());
  check('tap chip starts signed out', (await page.locator('#tapStatusChip').innerText()).includes('TapTap 登录'));
  await page.click('#titleSettingsBtn');
  await page.waitForTimeout(250);
  check('tap settings explain local-only mode', (await page.locator('#tapSettingsStatus').innerText()).includes('未登录'));
  await page.click('#tapPrivacyBtn');
  await page.waitForTimeout(200);
  check('privacy policy opens from settings', await page.locator('#privacyModal').isVisible());
  const privacyText = await page.locator('.privacy-scroll').innerText();
  check('privacy policy covers TapTap data', privacyText.includes('TapTap openId') && privacyText.includes('成就'));
  await page.click('#privacyModal [data-close="privacyModal"]');
  await page.waitForTimeout(150);
  await page.click('#settingsModal [data-close="settingsModal"]');
  await page.waitForTimeout(150);

  await page.click('#tapStatusChip');
  await page.waitForTimeout(250);
  check('tap chip logs in through the bridge', (await page.locator('#tapStatusChip').innerText()).includes('测试同学'));
  check('login call reached the bridge', (await page.evaluate(() => window.__TAP_TEST_CALLS__)).some((call) => call.method === 'login'));

  const syncResult = await page.evaluate(() => {
    const meta = {
      achievements: { first_win: true },
      totals: { victories: 3, kills: 120 },
      heroesUsed: {}, towersUsed: {}, mapsPlayed: {}, legendStars: {}, stars: 0, challenges: {},
    };
    const first = window.__TD__.tap.syncAchievements(meta);
    const second = window.__TD__.tap.syncAchievements(meta);
    return {
      first,
      second,
      calls: window.__TAP_TEST_CALLS__.filter((call) => call.method === 'report'),
    };
  });
  check('tap reports achievement progress', syncResult.first === 4, JSON.stringify(syncResult));
  check('tap report mode matches configured achievements',
    syncResult.calls.some((call) => call.tapId === 'first_win' && call.unlock === true)
      && syncResult.calls.some((call) => call.tapId === 'hundred_kills' && call.unlock === false && call.steps === 100));
  check('tap sync is idempotent', syncResult.second === 0, JSON.stringify(syncResult));

  await page.click('#titleSettingsBtn');
  await page.waitForTimeout(200);
  check('tap settings show signed-in state', (await page.locator('#tapSettingsStatus').innerText()).includes('测试同学'));
  await page.click('#tapLogoutBtn');
  await page.waitForTimeout(200);
  check('tap logout updates the chip', (await page.locator('#tapStatusChip').innerText()).includes('TapTap 登录'));
  check('tap no browser errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await page.close();
}

await browser.close();
await new Promise((resolve) => server.close(resolve));

console.log(`\n${checks - failures}/${checks} checks passed`);
if (failures > 0) {
  console.error(`Smoke tests FAILED: ${failures}`);
  process.exit(1);
}
console.log('Smoke tests OK');
