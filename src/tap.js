// Optional TapTap achievement sync.
//
// The game is fully playable offline. On Android a TapTapBridge JavaScript
// interface is injected by MainActivity; this module turns local achievement
// progress into idempotent unlock/increment reports. Reports made while the
// player is signed in are persisted by the native outbox, so a failed network
// call, app restart or re-login never loses progress. Signed-out progress stays
// in the normal local save and is replayed as soon as the player signs in.
import { ACHIEVEMENTS, achievementValue } from './tuning.js';
import { loadMeta } from './save.js';

const STATE_KEY = 'hongguoyuan-defense-3d-tap-sync-v1';

// TapSDK reports the developer-defined display_id (for example first_win),
// not the numeric achievement_id returned by the TapTap OpenAPI. The numeric
// IDs stay in docs/TAPTAP-ACHIEVEMENTS.md for server-side/console reference.
export const TAP_ACHIEVEMENTS = Object.freeze({
  first_win: { tapId: 'first_win', mode: 'unlock' },
  ten_wins: { tapId: 'ten_wins', mode: 'increment', steps: 10 },
  hundred_kills: { tapId: 'hundred_kills', mode: 'increment', steps: 100 },
  thousand_kills: { tapId: 'thousand_kills', mode: 'increment', steps: 1000 },
  no_leak: { tapId: 'no_leak', mode: 'unlock' },
  no_leak5: { tapId: 'no_leak5', mode: 'increment', steps: 5 },
  all_heroes: { tapId: 'all_heroes', mode: 'increment', steps: 5 },
  all_towers: { tapId: 'all_towers', mode: 'increment', steps: 7 },
  all_maps: { tapId: 'all_maps', mode: 'increment', steps: 28 },
  hero_six: { tapId: 'hero_six', mode: 'unlock' },
  boss_phase: { tapId: 'boss_phase', mode: 'increment', steps: 3 },
  drone_hunter: { tapId: 'drone_hunter', mode: 'increment', steps: 20 },
  lab_master: { tapId: 'lab_master', mode: 'increment', steps: 40 },
  all_legends: { tapId: 'all_legends', mode: 'increment', steps: 25 },
  boss_rush: { tapId: 'boss_rush', mode: 'unlock' },
  medic_hunter: { tapId: 'medic_hunter', mode: 'increment', steps: 10 },
  daily_one: { tapId: 'daily_one', mode: 'unlock' },
  daily_streak7: { tapId: 'daily_streak7', mode: 'unlock' },
  endless15: { tapId: 'endless15', mode: 'unlock' },
  weekly_one: { tapId: 'weekly_one', mode: 'unlock' },
  jammer_hunter: { tapId: 'jammer_hunter', mode: 'increment', steps: 10 },
  speaker_hunter: { tapId: 'speaker_hunter', mode: 'increment', steps: 10 },
  card_collector: { tapId: 'card_collector', mode: 'increment', steps: 20 },
  nightmare_win: { tapId: 'nightmare_win', mode: 'unlock' },
  all_stars: { tapId: 'all_stars', mode: 'increment', steps: 15 },
});

/** What should TapTap know about this achievement for the current save? */
export function tapTargetFor(achievement, meta) {
  const mapping = TAP_ACHIEVEMENTS[achievement.id];
  if (!mapping) return null;
  const unlocked = Boolean(meta?.achievements?.[achievement.id]);
  const current = Math.max(0, Math.floor(Number(achievementValue(achievement.kind, meta)) || 0));
  if (mapping.mode === 'unlock') {
    return {
      tapId: mapping.tapId,
      unlock: true,
      target: unlocked || current >= achievement.threshold ? 1 : 0,
    };
  }
  return {
    tapId: mapping.tapId,
    unlock: false,
    target: Math.min(mapping.steps, unlocked ? mapping.steps : current),
  };
}

function storageOrNull() {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch (error) {
    return null;
  }
}

function readState(storage) {
  if (!storage) return { users: {} };
  try {
    const raw = storage.getItem(STATE_KEY);
    if (!raw) return { users: {} };
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && parsed.users ? parsed : { users: {} };
  } catch (error) {
    return { users: {} };
  }
}

export class TapSync {
  constructor({ bridge, onChange, toast, storage } = {}) {
    this.bridge = bridge
      || (typeof window !== 'undefined' ? window.TapTapBridge : null)
      || null;
    this.onChange = onChange || null;
    this.toast = toast || null;
    this.storage = storage === undefined ? storageOrNull() : storage;
    this.status = {
      available: Boolean(this.bridge),
      configured: false,
      consent: false,
      initialized: false,
      loggingIn: false,
      loggedIn: false,
      openId: '',
      name: '',
      pending: 0,
      complianceRequired: false,
      compliancePassed: false,
      complianceInFlight: false,
      complianceMessage: '',
      remainingSeconds: 0,
      initError: '',
    };
    this.syncing = false;
    this.lastSyncAt = 0;
    this.lastAchievementWarningAt = 0;
    this.onlineBound = false;
  }

  init() {
    if (!this.bridge) {
      this.emitChange();
      return false;
    }
    if (!this.onlineBound && typeof window !== 'undefined') {
      window.addEventListener('online', () => this.refreshStatus());
      this.onlineBound = true;
    }
    this.refreshStatus();
    return true;
  }

  refreshStatus() {
    if (!this.bridge) return this.status;
    try {
      const raw = this.bridge.getStatus();
      const status = typeof raw === 'string' ? JSON.parse(raw) : raw;
      this.applyStatus(status);
    } catch (error) {
      this.status = { ...this.status, available: false, initError: 'TapTap 桥接不可用' };
      this.emitChange();
    }
    return this.status;
  }

  applyStatus(status, { allowSync = true } = {}) {
    if (!status || typeof status !== 'object') return this.status;
    const wasLoggedIn = this.status.loggedIn;
    this.status = {
      ...this.status,
      ...status,
      available: Boolean(this.bridge),
    };
    this.emitChange();
    if (allowSync && this.status.loggedIn && this.status.initialized && !this.syncing) {
      const justLoggedIn = !wasLoggedIn;
      if (justLoggedIn || Date.now() - this.lastSyncAt > 1000) {
        this.syncAchievements();
      }
    }
    return this.status;
  }

  onEvent(raw) {
    let event = raw;
    if (typeof raw === 'string') {
      try {
        event = JSON.parse(raw);
      } catch (error) {
        return;
      }
    }
    if (!event || typeof event !== 'object') return;
    const type = event.type || 'status';
    this.applyStatus(event, { allowSync: type === 'status' || type === 'login' });
    if (!event.message) return;
    if (type === 'login') {
      if (event.ok) this.toast?.('TapTap 登录成功 · 成就开始同步', 'good');
      else if (event.message.includes('取消')) this.toast?.(event.message, 'info');
      else this.toast?.(event.message, 'warn');
    } else if (type === 'init' && !event.ok) {
      this.toast?.(event.message, 'warn');
    } else if (type === 'compliance') {
      if (event.ok) this.toast?.('实名认证完成', 'good');
      else if (event.message) this.toast?.(event.message, 'warn');
    } else if (type === 'achievementPage' && !event.ok) {
      this.toast?.(event.message, 'warn');
    } else if (type === 'achievement' && !event.ok) {
      if (Date.now() - this.lastAchievementWarningAt > 8000) {
        this.lastAchievementWarningAt = Date.now();
        this.toast?.(event.message, 'warn');
      }
    }
  }

  login() {
    try {
      this.bridge?.login?.();
    } catch (error) {
      this.toast?.('TapTap 登录暂不可用', 'warn');
    }
  }

  logout() {
    try {
      this.bridge?.logout?.();
    } catch (error) {
      // Logout is best-effort.
    }
  }

  showAchievements() {
    try {
      this.bridge?.showAchievements?.();
    } catch (error) {
      this.toast?.('TapTap 成就页暂不可用', 'warn');
    }
  }

  startCompliance() {
    try {
      this.bridge?.startCompliance?.();
    } catch (error) {
      this.toast?.('实名认证暂不可用', 'warn');
    }
  }

  flush() {
    try {
      this.bridge?.flush?.();
    } catch (error) {
      // The native queue retries on resume.
    }
  }

  reportedState() {
    const state = readState(this.storage);
    const userId = this.status.openId || 'local';
    return { state, userId, reported: state.users[userId] || {} };
  }

  syncAchievements(meta = loadMeta()) {
    if (!this.bridge || !this.status.available || !this.status.configured
        || !this.status.initialized || !this.status.loggedIn || this.syncing) {
      return 0;
    }
    this.syncing = true;
    this.lastSyncAt = Date.now();
    const { state, userId, reported } = this.reportedState();
    let sent = 0;
    try {
      for (const achievement of ACHIEVEMENTS) {
        const target = tapTargetFor(achievement, meta);
        if (!target || target.target <= 0) continue;
        const already = Math.max(0, Math.floor(Number(reported[target.tapId]) || 0));
        if (target.target <= already) continue;
        const steps = target.target - already;
        this.bridge.report(target.tapId, target.unlock, steps);
        reported[target.tapId] = target.target;
        sent += 1;
      }
    } finally {
      state.users[userId] = reported;
      try {
        this.storage?.setItem(STATE_KEY, JSON.stringify(state));
      } catch (error) {
        // Private browsing or a full quota can make this fail; the native
        // outbox still owns reports that were already handed to MainActivity.
      }
      this.syncing = false;
    }
    if (sent > 0) this.emitChange();
    return sent;
  }

  pendingSummary(meta = loadMeta()) {
    const { reported } = this.reportedState();
    let local = 0;
    for (const achievement of ACHIEVEMENTS) {
      const target = tapTargetFor(achievement, meta);
      if (!target || target.target <= 0) continue;
      const already = Math.max(0, Math.floor(Number(reported[target.tapId]) || 0));
      if (target.target > already) local += 1;
    }
    const queued = Math.max(0, Number(this.status.pending) || 0);
    return { local, queued, total: local + queued };
  }

  emitChange() {
    this.onChange?.(this.status);
  }
}
