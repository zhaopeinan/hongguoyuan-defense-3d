import { chromium } from 'playwright';

const errors = [];
const browser = await chromium.launch({
  headless: true,
  executablePath: '/Users/peinan/Library/Caches/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-mac-arm64/chrome-headless-shell',
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(`console: ${msg.text()}`);
  console.log('CONSOLE', msg.type(), msg.text().slice(0, 300));
});
page.on('pageerror', (err) => { errors.push(`pageerror: ${err.message}`); console.log('PAGEERROR', err.message); });
page.on('requestfailed', (req) => console.log('REQFAIL', req.url(), req.failure()?.errorText));

await page.goto('http://127.0.0.1:8143/', { waitUntil: 'domcontentloaded' });
try {
  await page.waitForFunction(() => window.__TD__, null, { timeout: 30000 });
} catch (error) {
  console.log('BODY', (await page.locator('body').innerText().catch(() => '')).slice(0, 800));
  await page.screenshot({ path: '/tmp/hgy_music_test.png' });
  throw error;
}
await page.waitForTimeout(1200);
const state = () => page.evaluate(() => window.__TD__.audioState());

console.log('initial', await state());
await page.mouse.click(24, 24);
await page.waitForTimeout(2800);
console.log('title (after gesture)', await state());

await page.click('#playBtn');
await page.waitForTimeout(2200);
console.log('after play', await state());

await page.evaluate(() => {
  const g = window.__TD__.game;
  window.__TD__.pause(false);
  g.phase = 'prep';
  g.wave = null;
});
await page.evaluate(() => window.__TD__.startWave());
await page.waitForTimeout(800);
console.log('after wave', await state());

await page.evaluate(() => {
  const g = window.__TD__.game;
  const index = g.waves.findIndex((wave) => wave.boss);
  g.phase = 'prep';
  g.wave = null;
  g.waveIndex = index >= 0 ? index : g.waves.length - 1;
});
await page.evaluate(() => window.__TD__.startWave());
await page.waitForTimeout(800);
console.log('after boss wave', await state());

await page.evaluate(() => window.__TD__.game.victory());
await page.waitForTimeout(800);
console.log('after victory', await state());

await page.evaluate(() => window.__TD__.ui.showTitle());
await page.waitForTimeout(800);
console.log('after title', await state());

await page.evaluate(() => window.__TD__.start());
await page.waitForTimeout(500);
await page.evaluate(() => window.__TD__.game.defeat());
await page.waitForTimeout(800);
console.log('after defeat', await state());
console.log('defeat loop flag', await page.evaluate(() => Boolean(window.__TD__.sfx.musicSource?.source?.loop)));
const battleLoop = await page.evaluate(() => {
  window.__TD__.sfx.setMusicMode('battle');
  return Boolean(window.__TD__.sfx.musicSource?.source?.loop);
});
console.log('battle loop flag', battleLoop);

const volume = await page.evaluate(async () => {
  window.__TD__.sfx.setVolumes({ musicVolume: 0 });
  await new Promise((resolve) => setTimeout(resolve, 250));
  const zero = window.__TD__.audioState().musicGain;
  window.__TD__.sfx.setVolumes({ musicVolume: 70 });
  await new Promise((resolve) => setTimeout(resolve, 250));
  const restored = window.__TD__.audioState().musicGain;
  return { zero, restored };
});
console.log('volume test', volume);

const pause = await page.evaluate(async () => {
  window.__TD__.sfx.suspend();
  await new Promise((resolve) => setTimeout(resolve, 350));
  const suspended = window.__TD__.audioState().context;
  window.__TD__.sfx.resume();
  await new Promise((resolve) => setTimeout(resolve, 350));
  const resumed = window.__TD__.audioState().context;
  return { suspended, resumed };
});
console.log('pause test', pause);

const mute = await page.evaluate(() => {
  window.__TD__.sfx.setMuted(true);
  const muted = window.__TD__.audioState();
  window.__TD__.sfx.setMuted(false);
  const unmuted = window.__TD__.audioState();
  return { muted, unmuted };
});
console.log('mute test', mute);
console.log('errors', errors);
await browser.close();
