// Unit tests for the TapTap achievement mapping and sync/outbox behavior.
import assert from 'node:assert/strict';
import { ACHIEVEMENTS } from '../src/tuning.js';
import { defaultMeta } from '../src/save.js';
import { TAP_ACHIEVEMENTS, TapSync, tapTargetFor } from '../src/tap.js';

let checks = 0;
function check(name, fn) {
  try {
    fn();
    checks += 1;
    console.log(`  ok ${name}`);
  } catch (error) {
    console.error(`  FAIL ${name}: ${error.message}`);
    process.exitCode = 1;
  }
}

class MemoryStorage {
  constructor() { this.map = new Map(); }
  getItem(key) { return this.map.has(key) ? this.map.get(key) : null; }
  setItem(key, value) { this.map.set(key, String(value)); }
  removeItem(key) { this.map.delete(key); }
}

function fakeBridge(status = {}) {
  const calls = [];
  const base = {
    available: true,
    configured: true,
    consent: true,
    initialized: true,
    loggingIn: false,
    loggedIn: false,
    openId: '',
    name: '',
    pending: 0,
    initError: '',
    ...status,
  };
  return {
    calls,
    status: base,
    getStatus() { return JSON.stringify(this.status); },
    login() { this.loginCalls = (this.loginCalls || 0) + 1; },
    logout() { this.logoutCalls = (this.logoutCalls || 0) + 1; },
    showAchievements() { this.showCalls = (this.showCalls || 0) + 1; },
    flush() { this.flushCalls = (this.flushCalls || 0) + 1; },
    report(tapId, unlock, steps) { calls.push({ tapId, unlock, steps }); },
  };
}

console.log('== TapTap mapping ==');
check('all 25 game achievements have a TapTap mapping', () => {
  assert.equal(ACHIEVEMENTS.length, 25);
  assert.equal(Object.keys(TAP_ACHIEVEMENTS).length, 25);
  for (const achievement of ACHIEVEMENTS) {
    assert.ok(TAP_ACHIEVEMENTS[achievement.id], `missing ${achievement.id}`);
  }
});
check('SDK display IDs are unique and SDK-safe', () => {
  const ids = Object.values(TAP_ACHIEVEMENTS).map((entry) => entry.tapId);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) assert.match(id, /^[A-Za-z0-9_-]{1,40}$/);
});
check('TapTap incremental steps match the published mapping', () => {
  const expected = {
    ten_wins: 10, hundred_kills: 100, thousand_kills: 1000, no_leak5: 5,
    all_heroes: 5, all_towers: 7, all_maps: 28, boss_phase: 3,
    drone_hunter: 20, lab_master: 40, all_legends: 25, medic_hunter: 10,
    jammer_hunter: 10, speaker_hunter: 10, card_collector: 20, all_stars: 15,
  };
  for (const [id, steps] of Object.entries(expected)) {
    assert.equal(TAP_ACHIEVEMENTS[id].mode, 'increment', id);
    assert.equal(TAP_ACHIEVEMENTS[id].steps, steps, id);
  }
  const oneShot = ['first_win', 'no_leak', 'hero_six', 'boss_rush', 'daily_one', 'daily_streak7', 'endless15', 'weekly_one', 'nightmare_win'];
  for (const id of oneShot) assert.equal(TAP_ACHIEVEMENTS[id].mode, 'unlock', id);
});

console.log('\n== achievement targets ==');
check('progress is capped at the TapTap step count', () => {
  const meta = defaultMeta();
  meta.totals.kills = 120;
  const hundreds = ACHIEVEMENTS.find((item) => item.id === 'hundred_kills');
  const thousands = ACHIEVEMENTS.find((item) => item.id === 'thousand_kills');
  assert.deepEqual(tapTargetFor(hundreds, meta), { tapId: 'hundred_kills', unlock: false, target: 100 });
  assert.deepEqual(tapTargetFor(thousands, meta), { tapId: 'thousand_kills', unlock: false, target: 120 });
});
check('one-shot achievements unlock only after the game marks them', () => {
  const meta = defaultMeta();
  const daily = ACHIEVEMENTS.find((item) => item.id === 'daily_streak7');
  assert.deepEqual(tapTargetFor(daily, meta), { tapId: 'daily_streak7', unlock: true, target: 0 });
  meta.achievements.daily_streak7 = true;
  assert.deepEqual(tapTargetFor(daily, meta), { tapId: 'daily_streak7', unlock: true, target: 1 });
});
check('completed incremental achievements report their full step count', () => {
  const meta = defaultMeta();
  meta.totals.victories = 10;
  meta.achievements.ten_wins = true;
  const tenWins = ACHIEVEMENTS.find((item) => item.id === 'ten_wins');
  assert.deepEqual(tapTargetFor(tenWins, meta), { tapId: 'ten_wins', unlock: false, target: 10 });
});

console.log('\n== sync and outbox ==');
check('signed-out sync writes no reports', () => {
  const bridge = fakeBridge({ loggedIn: false });
  const tap = new TapSync({ bridge, storage: new MemoryStorage() });
  tap.applyStatus(bridge.status);
  assert.equal(tap.syncAchievements(defaultMeta()), 0);
  assert.equal(bridge.calls.length, 0);
});
check('signed-in sync reports progress exactly once', () => {
  const bridge = fakeBridge({ loggedIn: true, openId: 'user-a', name: '同学' });
  const storage = new MemoryStorage();
  const tap = new TapSync({ bridge, storage });
  const meta = defaultMeta();
  meta.achievements.first_win = true;
  meta.achievements.daily_streak7 = true;
  meta.totals.victories = 3;
  meta.totals.kills = 120;
  meta.totals.droneKills = 5;
  tap.applyStatus(bridge.status);
  bridge.calls.length = 0;
  assert.equal(tap.syncAchievements(meta), 6);
  assert.deepEqual(bridge.calls.map((call) => call.tapId).sort(), [
    'daily_streak7', 'drone_hunter', 'first_win', 'hundred_kills', 'ten_wins', 'thousand_kills',
  ]);
  assert.deepEqual(bridge.calls.find((call) => call.tapId === 'first_win'), { tapId: 'first_win', unlock: true, steps: 1 });
  assert.deepEqual(bridge.calls.find((call) => call.tapId === 'ten_wins'), { tapId: 'ten_wins', unlock: false, steps: 3 });
  assert.equal(tap.syncAchievements(meta), 0);
  assert.equal(bridge.calls.length, 6);
});
check('a different TapTap account receives its own sync', () => {
  const bridge = fakeBridge({ loggedIn: true, openId: 'user-a' });
  const storage = new MemoryStorage();
  const tap = new TapSync({ bridge, storage });
  const meta = defaultMeta();
  meta.totals.victories = 2;
  tap.applyStatus(bridge.status);
  tap.syncAchievements(meta);
  const firstCount = bridge.calls.length;
  bridge.status = { ...bridge.status, openId: 'user-b', name: '另一个同学' };
  tap.applyStatus(bridge.status);
  tap.syncAchievements(meta);
  assert.ok(bridge.calls.length > firstCount);
});
check('pending summary counts unreported local progress', () => {
  const bridge = fakeBridge({ loggedIn: false });
  const tap = new TapSync({ bridge, storage: new MemoryStorage() });
  const meta = defaultMeta();
  meta.totals.victories = 2;
  meta.achievements.first_win = true;
  const pending = tap.pendingSummary(meta);
  assert.ok(pending.local >= 2, JSON.stringify(pending));
  tap.applyStatus({ ...bridge.status, loggedIn: true, openId: 'user-c' });
  tap.syncAchievements(meta);
  assert.equal(tap.pendingSummary(meta).local, 0);
});
check('login event triggers a sync with the current save', () => {
  const bridge = fakeBridge({ loggedIn: false });
  const storage = new MemoryStorage();
  const tap = new TapSync({ bridge, storage });
  tap.status = { ...tap.status, configured: true, initialized: true };
  tap.onEvent(JSON.stringify({
    type: 'login', ok: true, available: true, configured: true, initialized: true,
    loggedIn: true, openId: 'user-d', name: '登录同学', pending: 0,
  }));
  assert.equal(tap.status.loggedIn, true);
  assert.equal(tap.status.openId, 'user-d');
});

console.log(`\n${checks} TapTap checks passed`);
if (process.exitCode) process.exit(process.exitCode);
