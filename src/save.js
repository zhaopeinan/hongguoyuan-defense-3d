// Versioned local persistence: settings and a pre-wave run checkpoint.
import { HERO_MASTERY_XP, HERO_ORDER, HERO_TALENTS } from './tuning.js';
const STORAGE_KEY = 'hongguoyuan-defense-3d-save-v2';
const SAVE_VERSION = 2;

export const DEFAULT_SETTINGS = Object.freeze({
  masterVolume: 90,
  musicVolume: 70,
  sfxVolume: 95,
  quality: 'auto', // auto | high | balanced | low
  cameraSensitivity: 100, // 50..200
  invertCameraY: false,
  showFps: false,
  showDamageNumbers: false,
  autoWave: false,
  showMinimap: true,
  reduceMotion: false,
  highContrast: false,
  largeText: false,
  difficulty: 'normal',
});

const QUALITY_VALUES = new Set(['auto', 'high', 'balanced', 'low']);
const DIFFICULTY_VALUES = new Set(['easy', 'normal', 'hard', 'nightmare']);

export function defaultMeta() {
  return {
    points: 0,
    stars: 0,
    chapterStars: { autumn: 0, winter: 0, spring: 0, orchard: 0, hall: 0 },
    legendStars: { ginkgo: 0, fanghua: 0, yifu: 0, lab: 0, history: 0, sports: 0, finale: 0, duckfog: 0, bossrush: 0, xueyuan: 0, southgate: 0, eastgate: 0, westgate: 0, dormnight: 0, hillnight: 0, gymnight: 0, fieldday: 0, studyallnight: 0, teachingfinal: 0, leafseason: 0, westfieldnight: 0, northsnow: 0, labweek: 0, clubsfair: 0, graduationseason: 0 },
    unlockedHeroes: { senior: true, lab: false, athlete: false, guide: false, chef: false },
    selectedHero: 'senior',
    tutorialDone: false,
    tutorialLevelDone: false,
    achievements: {},
    totals: {
      victories: 0,
      kills: 0,
      noLeakWins: 0,
      maxHeroLevel: 0,
      bossPhases: 0,
      legendWins: 0,
      challenges: 0,
      weeklyChallenges: 0,
      maxWave: 0,
      endlessBest: 0,
      droneKills: 0,
      labKills: 0,
      bossRushWins: 0,
      medicKills: 0,
      jammerKills: 0,
      speakerKills: 0,
      cardKills: 0,
      nightmareWins: 0,
    },
    heroesUsed: {},
    towersUsed: {},
    mapsPlayed: {},
    seenEnemies: {},
    heroMastery: { senior: 0, lab: 0, athlete: 0, guide: 0, chef: 0 },
    heroTalents: {},
    heroMilestones: {},
    challenges: {},
    records: {},
    runs: [],
    perks: { startCoins: false, coreHp: false, ability: false },
  };
}

function normalizeMeta(raw = {}) {
  const source = raw && typeof raw === 'object' ? raw : {};
  const chapterStars = source.chapterStars && typeof source.chapterStars === 'object' ? source.chapterStars : {};
  const legendStars = source.legendStars && typeof source.legendStars === 'object' ? source.legendStars : {};
  const perks = source.perks && typeof source.perks === 'object' ? source.perks : {};
  const unlockedSource = source.unlockedHeroes && typeof source.unlockedHeroes === 'object'
    ? source.unlockedHeroes
    : {};
  const totalsSource = source.totals && typeof source.totals === 'object' ? source.totals : {};
  const achievementsSource = source.achievements && typeof source.achievements === 'object' ? source.achievements : {};
  const heroesUsedSource = source.heroesUsed && typeof source.heroesUsed === 'object' ? source.heroesUsed : {};
  const towersUsedSource = source.towersUsed && typeof source.towersUsed === 'object' ? source.towersUsed : {};
  const mapsPlayedSource = source.mapsPlayed && typeof source.mapsPlayed === 'object' ? source.mapsPlayed : {};
  const seenEnemiesSource = source.seenEnemies && typeof source.seenEnemies === 'object' ? source.seenEnemies : {};
  const heroMasterySource = source.heroMastery && typeof source.heroMastery === 'object' ? source.heroMastery : {};
  const challengesSource = source.challenges && typeof source.challenges === 'object' ? source.challenges : {};
  const achievements = {};
  for (const [key, value] of Object.entries(achievementsSource)) achievements[key] = Boolean(value);
  const heroesUsed = {};
  for (const [key, value] of Object.entries(heroesUsedSource)) heroesUsed[key] = Boolean(value);
  const towersUsed = {};
  for (const [key, value] of Object.entries(towersUsedSource)) towersUsed[key] = Boolean(value);
  const mapsPlayed = {};
  for (const [key, value] of Object.entries(mapsPlayedSource)) mapsPlayed[key] = Boolean(value);
  const seenEnemies = {};
  for (const [key, value] of Object.entries(seenEnemiesSource)) seenEnemies[key] = Boolean(value);
  const heroMastery = {};
  const heroTalents = {};
  const heroMilestones = {};
  const milestonesSource = source.heroMilestones && typeof source.heroMilestones === 'object' ? source.heroMilestones : {};
  for (const id of HERO_ORDER) {
    const xp = Math.max(0, Math.floor(numberOr(heroMasterySource[id], 0)));
    heroMastery[id] = xp;
    let level = 1;
    for (let index = 1; index < HERO_MASTERY_XP.length; index++) {
      if (xp >= HERO_MASTERY_XP[index]) level = index + 1;
    }
    heroMilestones[id] = Math.max(1, Math.min(6, Math.floor(numberOr(milestonesSource[id], level))));
    const selectedTalent = source.heroTalents?.[id];
    heroTalents[id] = (HERO_TALENTS[id] || []).some((talent) => talent.id === selectedTalent)
      ? selectedTalent
      : '';
  }
  const challenges = {};
  for (const [key, value] of Object.entries(challengesSource)) challenges[key] = Boolean(value);
  const recordsSource = source.records && typeof source.records === 'object' ? source.records : {};
  const records = {};
  for (const [key, value] of Object.entries(recordsSource)) {
    if (!value || typeof value !== 'object') continue;
    records[key] = {
      stars: Math.max(0, Math.min(3, Math.floor(numberOr(value.stars, 0)))),
      time: Math.max(0, Number(value.time) || 0),
      kills: Math.max(0, Math.floor(numberOr(value.kills, 0))),
      date: typeof value.date === 'string' ? value.date : '',
    };
  }
  const runs = Array.isArray(source.runs)
    ? source.runs.filter((run) => run && typeof run === 'object').slice(0, 5).map((run) => ({
      kind: typeof run.kind === 'string' ? run.kind : 'run',
      id: typeof run.id === 'string' ? run.id : '',
      name: typeof run.name === 'string' ? run.name : '校园守卫',
      stars: Math.max(0, Math.min(3, Math.floor(numberOr(run.stars, 0)))),
      kills: Math.max(0, Math.floor(numberOr(run.kills, 0))),
      leaks: Math.max(0, Math.floor(numberOr(run.leaks, 0))),
      time: Math.max(0, Number(run.time) || 0),
      date: typeof run.date === 'string' ? run.date : '',
    }))
    : [];
  const unlockedHeroes = {};
  for (const id of HERO_ORDER) {
    unlockedHeroes[id] = id === 'senior' ? true : Boolean(unlockedSource[id]);
  }
  const tutorialLevelDone = source.tutorialLevelDone === undefined
    ? Boolean(source.tutorialDone)
      || Math.max(0, Math.floor(numberOr(source.stars, 0))) > 0
      || Math.max(0, Math.floor(numberOr(source.points, 0))) > 0
    : Boolean(source.tutorialLevelDone);
  const selectedHero = HERO_ORDER.includes(source.selectedHero) && unlockedHeroes[source.selectedHero]
    ? source.selectedHero
    : 'senior';
  return {
    points: Math.max(0, Math.floor(numberOr(source.points, 0))),
    stars: Math.max(0, Math.floor(numberOr(source.stars, 0))),
    chapterStars: {
      autumn: Math.max(0, Math.min(3, Math.floor(numberOr(chapterStars.autumn, 0)))),
      winter: Math.max(0, Math.min(3, Math.floor(numberOr(chapterStars.winter, 0)))),
      spring: Math.max(0, Math.min(3, Math.floor(numberOr(chapterStars.spring, 0)))),
      orchard: Math.max(0, Math.min(3, Math.floor(numberOr(chapterStars.orchard, 0)))),
      hall: Math.max(0, Math.min(3, Math.floor(numberOr(chapterStars.hall, 0)))),
    },
    legendStars: {
      ginkgo: Math.max(0, Math.min(3, Math.floor(numberOr(legendStars.ginkgo, 0)))),
      fanghua: Math.max(0, Math.min(3, Math.floor(numberOr(legendStars.fanghua, 0)))),
      yifu: Math.max(0, Math.min(3, Math.floor(numberOr(legendStars.yifu, 0)))),
      lab: Math.max(0, Math.min(3, Math.floor(numberOr(legendStars.lab, 0)))),
      history: Math.max(0, Math.min(3, Math.floor(numberOr(legendStars.history, 0)))),
      sports: Math.max(0, Math.min(3, Math.floor(numberOr(legendStars.sports, 0)))),
      finale: Math.max(0, Math.min(3, Math.floor(numberOr(legendStars.finale, 0)))),
      duckfog: Math.max(0, Math.min(3, Math.floor(numberOr(legendStars.duckfog, 0)))),
      bossrush: Math.max(0, Math.min(3, Math.floor(numberOr(legendStars.bossrush, 0)))),
      xueyuan: Math.max(0, Math.min(3, Math.floor(numberOr(legendStars.xueyuan, 0)))),
      southgate: Math.max(0, Math.min(3, Math.floor(numberOr(legendStars.southgate, 0)))),
      eastgate: Math.max(0, Math.min(3, Math.floor(numberOr(legendStars.eastgate, 0)))),
      westgate: Math.max(0, Math.min(3, Math.floor(numberOr(legendStars.westgate, 0)))),
      dormnight: Math.max(0, Math.min(3, Math.floor(numberOr(legendStars.dormnight, 0)))),
      hillnight: Math.max(0, Math.min(3, Math.floor(numberOr(legendStars.hillnight, 0)))),
      gymnight: Math.max(0, Math.min(3, Math.floor(numberOr(legendStars.gymnight, 0)))),
      fieldday: Math.max(0, Math.min(3, Math.floor(numberOr(legendStars.fieldday, 0)))),
      studyallnight: Math.max(0, Math.min(3, Math.floor(numberOr(legendStars.studyallnight, 0)))),
      teachingfinal: Math.max(0, Math.min(3, Math.floor(numberOr(legendStars.teachingfinal, 0)))),
      leafseason: Math.max(0, Math.min(3, Math.floor(numberOr(legendStars.leafseason, 0)))),
      westfieldnight: Math.max(0, Math.min(3, Math.floor(numberOr(legendStars.westfieldnight, 0)))),
      northsnow: Math.max(0, Math.min(3, Math.floor(numberOr(legendStars.northsnow, 0)))),
      labweek: Math.max(0, Math.min(3, Math.floor(numberOr(legendStars.labweek, 0)))),
      clubsfair: Math.max(0, Math.min(3, Math.floor(numberOr(legendStars.clubsfair, 0)))),
      graduationseason: Math.max(0, Math.min(3, Math.floor(numberOr(legendStars.graduationseason, 0)))),
    },
    unlockedHeroes,
    selectedHero,
    tutorialDone: Boolean(source.tutorialDone),
    tutorialLevelDone,
    achievements,
    totals: {
      victories: Math.max(0, Math.floor(numberOr(totalsSource.victories, 0))),
      kills: Math.max(0, Math.floor(numberOr(totalsSource.kills, 0))),
      noLeakWins: Math.max(0, Math.floor(numberOr(totalsSource.noLeakWins, 0))),
      maxHeroLevel: Math.max(0, Math.min(6, Math.floor(numberOr(totalsSource.maxHeroLevel, 0)))),
      bossPhases: Math.max(0, Math.floor(numberOr(totalsSource.bossPhases, 0))),
      legendWins: Math.max(0, Math.floor(numberOr(totalsSource.legendWins, 0))),
      challenges: Math.max(0, Math.floor(numberOr(totalsSource.challenges, 0))),
      weeklyChallenges: Math.max(0, Math.floor(numberOr(totalsSource.weeklyChallenges, 0))),
      maxWave: Math.max(0, Math.floor(numberOr(totalsSource.maxWave, 0))),
      endlessBest: Math.max(0, Math.floor(numberOr(totalsSource.endlessBest, 0))),
      droneKills: Math.max(0, Math.floor(numberOr(totalsSource.droneKills, 0))),
      labKills: Math.max(0, Math.floor(numberOr(totalsSource.labKills, 0))),
      bossRushWins: Math.max(0, Math.floor(numberOr(totalsSource.bossRushWins, 0))),
      medicKills: Math.max(0, Math.floor(numberOr(totalsSource.medicKills, 0))),
      jammerKills: Math.max(0, Math.floor(numberOr(totalsSource.jammerKills, 0))),
      speakerKills: Math.max(0, Math.floor(numberOr(totalsSource.speakerKills, 0))),
      cardKills: Math.max(0, Math.floor(numberOr(totalsSource.cardKills, 0))),
      nightmareWins: Math.max(0, Math.floor(numberOr(totalsSource.nightmareWins, 0))),
    },
    heroesUsed,
    towersUsed,
    mapsPlayed,
    seenEnemies,
    heroMastery,
    heroTalents,
    heroMilestones,
    challenges,
    records,
    runs,
    perks: {
      startCoins: Boolean(perks.startCoins),
      coreHp: Boolean(perks.coreHp),
      ability: Boolean(perks.ability),
    },
  };
}

function defaults() {
  return {
    version: SAVE_VERSION,
    settings: { ...DEFAULT_SETTINGS },
    run: null,
    meta: defaultMeta(),
  };
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function numberOr(value, fallback) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function normalizeSettings(raw = {}) {
  const source = raw && typeof raw === 'object' ? raw : {};
  return {
    masterVolume: clamp(numberOr(source.masterVolume, DEFAULT_SETTINGS.masterVolume), 0, 100),
    musicVolume: clamp(numberOr(source.musicVolume, DEFAULT_SETTINGS.musicVolume), 0, 100),
    sfxVolume: clamp(numberOr(source.sfxVolume, DEFAULT_SETTINGS.sfxVolume), 0, 100),
    quality: QUALITY_VALUES.has(source.quality) ? source.quality : DEFAULT_SETTINGS.quality,
    cameraSensitivity: clamp(numberOr(source.cameraSensitivity, DEFAULT_SETTINGS.cameraSensitivity), 50, 200),
    invertCameraY: Boolean(source.invertCameraY),
    showFps: Boolean(source.showFps),
    showDamageNumbers: Boolean(source.showDamageNumbers),
    autoWave: Boolean(source.autoWave),
    showMinimap: source.showMinimap !== false,
    reduceMotion: Boolean(source.reduceMotion),
    highContrast: Boolean(source.highContrast),
    largeText: Boolean(source.largeText),
    difficulty: DIFFICULTY_VALUES.has(source.difficulty) ? source.difficulty : DEFAULT_SETTINGS.difficulty,
  };
}

function readRaw() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch (error) {
    return null;
  }
}

function writeRaw(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch (error) {
    return false;
  }
}

export function loadSave() {
  const raw = readRaw();
  if (!raw || typeof raw !== 'object') return defaults();
  const settings = normalizeSettings(raw.settings);
  // v2.1.0 and earlier shipped a very quiet audio mix. Upgrade the exact old
  // defaults once so existing installs hear the new music without resetting.
  if (settings.masterVolume === 80 && settings.musicVolume === 45 && settings.sfxVolume === 90) {
    settings.masterVolume = 90;
    settings.musicVolume = 70;
    settings.sfxVolume = 95;
  }
  return {
    version: SAVE_VERSION,
    settings,
    run: raw.run && typeof raw.run === 'object' ? raw.run : null,
    meta: normalizeMeta(raw.meta),
  };
}

export function saveSettings(settings) {
  const data = loadSave();
  data.settings = normalizeSettings(settings);
  writeRaw(data);
  return data.settings;
}

export function resetSettings() {
  const data = loadSave();
  data.settings = { ...DEFAULT_SETTINGS };
  writeRaw(data);
  return data.settings;
}

export function loadSavedRun() {
  const data = loadSave();
  const run = data.run;
  if (!run || typeof run !== 'object') return null;
  if (!Number.isInteger(run.waveIndex) || run.waveIndex < 0) return null;
  if (!Number.isFinite(run.coins) || !Number.isFinite(run.hp)) return null;
  if (!Array.isArray(run.towers)) return null;
  return run;
}

export function saveMeta(meta) {
  const data = loadSave();
  data.meta = normalizeMeta(meta);
  writeRaw(data);
  return data.meta;
}

export function loadMeta() {
  return loadSave().meta;
}

export function saveRun(run) {
  const data = loadSave();
  data.run = run;
  writeRaw(data);
}

export function clearSavedRun() {
  const data = loadSave();
  data.run = null;
  writeRaw(data);
}

export function clearAllProgress() {
  const data = defaults();
  writeRaw(data);
}


export function exportSaveText() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return raw;
  } catch (error) {
    // Fall through to a fresh snapshot.
  }
  return JSON.stringify(loadSave());
}

export function importSaveText(text) {
  if (typeof text !== 'string' || !text.trim() || text.length > 2000000) return false;
  let data;
  try {
    data = JSON.parse(text);
  } catch (error) {
    return false;
  }
  if (!data || typeof data !== 'object' || !data.meta || typeof data.meta !== 'object') return false;
  if (data.version && Number(data.version) > SAVE_VERSION) return false;
  const normalized = {
    version: SAVE_VERSION,
    settings: normalizeSettings(data.settings),
    run: data.run && typeof data.run === 'object' ? data.run : null,
    meta: normalizeMeta(data.meta),
  };
  return writeRaw(normalized);
}


export function clearSave() {
  try {
    localStorage.removeItem(STORAGE_KEY);
    return true;
  } catch (error) {
    return false;
  }
}


export function clearProgress() {
  try {
    const current = loadSave();
    return writeRaw({
      version: SAVE_VERSION,
      settings: current.settings,
      run: null,
      meta: defaultMeta(),
    });
  } catch (error) {
    return false;
  }
}
