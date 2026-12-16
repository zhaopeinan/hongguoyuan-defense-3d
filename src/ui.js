import { TOWER_TYPES, HERO_TYPES, HERO_ORDER, HERO_TALENTS, HERO_ULTIMATES, HERO_STORIES, ENEMY_TYPES, WAVES, GAME, DIFFICULTIES, CHAPTERS, CHAPTER_ENEMY_POOLS, ENEMY_PACING_FALLBACK, MAPS, FREE_MAP_IDS, LEGENDS, LEVEL_OBJECTIVES, LEVEL_WAVE_PROFILES, LEVEL_ELITES, ACHIEVEMENTS, HERO_MASTERY_XP } from './tuning.js';
import { DEFAULT_SETTINGS, clearProgress, exportSaveText, importSaveText, loadMeta, loadSavedRun, saveMeta, saveSettings } from './save.js';
import { pickNextCampaignChapter } from './progress.js';

const THREAT_PRIORITY = ['medic', 'jammer', 'bell', 'ward', 'bus', 'powerbank', 'wind', 'speaker', 'umbrella', 'card', 'parcel', 'plagiarism', 'graduation', 'delayTrain', 'drone', 'smog', 'paper', 'bike', 'delivery', 'train', 'early', 'late'];

const ACHIEVEMENT_ICONS = {
  victories: 'special',
  kills: 'damage',
  noLeakWins: 'target-close',
  heroesUsed: 'users',
  towersUsed: 'building',
  mapsPlayed: 'map',
  maxHeroLevel: 'skill-senior',
  bossPhases: 'enemy-boss',
  droneKills: 'enemy-drone',
  labKills: 'tower-lab',
  legendStars: 'special',
  bossRushWins: 'enemy-boss',
  medicKills: 'enemy-medic',
  challenges: 'calendar',
  dailyStreak: 'calendar',
  endlessBest: 'rate',
  weeklyChallenges: 'calendar',
  jammerKills: 'enemy-jammer',
  speakerKills: 'enemy-speaker',
  cardKills: 'enemy-card',
  nightmareWins: 'special',
  totalStars: 'special',
};

const MODIFIER_ICONS = {
  rush: 'rate',
  frugal: 'leaf',
  elite: 'special',
  fog: 'fog',
  jam: 'enemy-jammer',
  broadcast: 'enemy-speaker',
  noHero: 'solo',
};

const TALENT_ICONS = {
  bulwark: 'skill-senior',
  guardian: 'ultimate-senior',
  chain: 'branch-chain',
  cryo: 'branch-static',
  stamina: 'heart',
  burst: 'branch-crit',
  scholar: 'branch-boost',
  lecture: 'rate',
  bigpot: 'branch-bigpot',
  night: 'branch-night',
};

const svgWrap = (inner, extra = '') => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" ${extra}>${inner}</svg>`;

const ICONS = {
  leaf: svgWrap('<path d="M12 21v-6.6M12 14.4C8.5 14.4 5.2 12.3 4.1 8.9c3.5.2 6.3 1.6 7.9 4.3 1.7-2.7 4.4-4.1 7.9-4.3-1.1 3.4-4.4 5.5-7.9 5.5Z"/>'),
  building: svgWrap('<path d="M4 21h16M6.5 21V7.4L12 4.5l5.5 2.9V21M9.5 21v-4.2h5V21M9.3 10h.01M14.7 10h.01M9.3 13.5h.01M14.7 13.5h.01"/>'),
  calendar: svgWrap('<rect x="4" y="5.5" width="16" height="15" rx="2.5"/><path d="M8 3.5v4M16 3.5v4M4 10h16M8 14h.01M12 14h.01M16 14h.01M8 17h.01M12 17h.01"/>'),
  users: svgWrap('<circle cx="9" cy="8" r="3"/><path d="M3.5 20c.4-3.4 2.3-5.4 5.5-5.4s5.1 2 5.5 5.4M16 5.5a3 3 0 0 1 0 5.8M16.5 14.8c2.3.5 3.7 2.2 4 5.2"/>'),
  archive: svgWrap('<path d="M4 7.5h16v13H4zM3 4h18v3.5H3zM9 12h6"/>'),
  lock: svgWrap('<rect x="5" y="10.5" width="14" height="9.5" rx="2.2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>'),
  map: svgWrap('<path d="m3.5 6 5-2 7 2 5-2v14l-5 2-7-2-5 2Z"/><path d="M8.5 4v14M15.5 6v14"/>'),
  fog: svgWrap('<path d="M4 14.5h10.5a3.5 3.5 0 0 0 .3-7A5 5 0 0 0 5.2 9.6 3 3 0 0 0 4 14.5Z"/><path d="M3.5 18.5h11M7 21.5h9M17 4l4 16"/>'),
  solo: svgWrap('<circle cx="12" cy="7" r="3"/><path d="M5.5 20c.4-3.6 2.6-5.6 6.5-5.6s6.1 2 6.5 5.6"/>'),
  heart: svgWrap('<path d="M12 20s-7-4.4-7-9.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 7 3.5C19 15.6 12 20 12 20Z"/>'),
  pause: svgWrap('<rect x="7" y="5" width="3.4" height="14" rx="1.2"/><rect x="13.6" y="5" width="3.4" height="14" rx="1.2"/>'),
  arrow: svgWrap('<path d="M5 12h14M13 6l6 6-6 6"/>'),
  sound: svgWrap('<path d="M5 9.5v5h3l4 3.2V6.3L8 9.5Z"/><path d="M15.5 9a4.4 4.4 0 0 1 0 6M18 6.6a7.8 7.8 0 0 1 0 10.8"/>'),
  muted: svgWrap('<path d="M5 9.5v5h3l4 3.2V6.3L8 9.5Z"/><path d="M16 10l4 4M20 10l-4 4"/>'),
  reset: svgWrap('<path d="M20 11a8 8 0 1 1-2.35-5.66M20 4v6h-6"/>'),
  'ability-bell': svgWrap('<path d="M6.5 17h11M7.8 17c0-4.2 1.1-7.2 4.2-7.2s4.2 3 4.2 7.2M12 9.8V7M9.2 20h5.6"/><path d="M4 4.5 6 3M20 4.5 18 3"/>'),
  'skill-senior': svgWrap('<path d="M12 3 4.5 6v5c0 4.3 3.2 7.6 7.5 9 4.3-1.4 7.5-4.7 7.5-9V6Z"/><path d="M12 7v7M8.5 10.5h7"/>'),
  'skill-lab': svgWrap('<path d="M9 3h6M12 3v4M8 12h8M9 7h6l3.5 11a1.5 1.5 0 0 1-1.4 2H6.9A1.5 1.5 0 0 1 5.5 18Z"/><path d="M10 14h4M12 12v4"/>'),
  'skill-athlete': svgWrap('<path d="m13 2-8 12h6l-1 8 9-13h-6Z"/>'),
  'skill-guide': svgWrap('<path d="M4 5h7a3 3 0 0 1 3 3v11H7a3 3 0 0 1-3-3ZM20 5h-3a3 3 0 0 0-3 3v11h4a2 2 0 0 0 2-2Z"/><path d="M7 9h4M7 12h4"/>'),
  'skill-chef': svgWrap('<path d="M4 11h16c0 5-3.5 8-8 8s-8-3-8-8ZM7 8c0-2 1.5-2 1.5-4M12 8c0-2 1.5-2 1.5-4M17 8c0-2 1.5-2 1.5-4M8 22h8"/>'),
  'ultimate-senior': svgWrap('<path d="M12 2.5 4 6v5.5c0 4.7 3.4 8.3 8 10 4.6-1.7 8-5.3 8-10V6Z"/><path d="M12 7.5 9 10l2 2-1.5 2.5L12 17l2.5-2.5L13 12l2-2Z"/>'),
  'ultimate-lab': svgWrap('<circle cx="12" cy="12" r="2.2"/><ellipse cx="12" cy="12" rx="9" ry="3.6" transform="rotate(30 12 12)"/><ellipse cx="12" cy="12" rx="9" ry="3.6" transform="rotate(-30 12 12)"/><path d="M12 2v4M12 18v4"/>'),
  'ultimate-athlete': svgWrap('<path d="M5 21V4M5 4h11l-2 4 2 4H5M8 12l3-3 2 2 3-3"/>'),
  'ultimate-guide': svgWrap('<path d="M4 5h7a3 3 0 0 1 3 3v11H7a3 3 0 0 1-3-3ZM20 5h-3a3 3 0 0 0-3 3v11h4a2 2 0 0 0 2-2Z"/><path d="M7 9h4M7 12h4M16 9h2M16 12h2"/>'),
  'ultimate-chef': svgWrap('<path d="M3 12h18c0 6-4 10-9 10S3 18 3 12ZM6 8c0-2 2-2 2-4M12 8c0-2 2-2 2-4M18 8c0-2 2-2 2-4M7 22h10"/>'),
  settings: svgWrap('<circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v3M12 18.5v3M4.6 4.6l2.1 2.1M17.3 17.3l2.1 2.1M2.5 12h3M18.5 12h3M4.6 19.4l2.1-2.1M17.3 6.7l2.1-2.1"/>'),
  home: svgWrap('<path d="m3.5 11 8.5-7 8.5 7"/><path d="M5.5 9.5V20h5v-5.5h3V20h5V9.5"/>'),
  damage: svgWrap('<path d="M6 18 18 6M14 4l6 6M4 20l3-3M8 12l4 4"/>'),
  range: svgWrap('<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>'),
  rate: svgWrap('<circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2M9 2h6"/>'),
  special: svgWrap('<path d="m12 3 2.5 6 6.5.7-4.8 4.2 1.4 6.1-5.6-3.3-5.6 3.3 1.4-6.1L3 10.7 9.5 10Z"/>'),
  'target-first': svgWrap('<path d="M5 5v14M19 12H9M13 8l-4 4 4 4"/>'),
  'target-last': svgWrap('<path d="M19 5v14M5 12h10M11 8l4 4-4 4"/>'),
  'target-strong': svgWrap('<path d="M6 20h12M8 20v-3c0-1.3 1.8-2 4-2s4 .7 4 2v3M12 4l1.4 3.2 3.4.3-2.6 2.2.8 3.3-3-1.9-3 1.9.8-3.3-2.6-2.2 3.4-.3Z"/>'),
  'target-close': svgWrap('<circle cx="12" cy="12" r="7"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/><circle cx="12" cy="12" r="1.6"/>'),
  sell: svgWrap('<path d="M4 12V5h7l9 9-7 7-9-9Z"/><circle cx="8" cy="8" r="1.5"/>'),
  'tower-ginkgo': svgWrap('<path d="M12 21v-5M12 16c-3.7 0-6.4-2-7.2-5.2 2.9.1 5.2 1.3 7.2 3.6 2-2.3 4.3-3.5 7.2-3.6C18.4 14 15.7 16 12 16Z"/><path d="M8.5 21h7"/>'),
  'tower-lab': svgWrap('<path d="M9 3h6M12 3v5M7 13a5 5 0 1 1 10 0c0 2.2-1.2 3.5-2.5 4.8L12 21l-2.5-3.2C8.2 16.5 7 15.2 7 13Z"/><path d="M12 10l-1.5 3h3L12 16"/>'),
  'tower-signal': svgWrap('<path d="M12 21V6M8 21h8M12 6V3M7.2 8.2h9.6"/><circle cx="9.2" cy="11" r="1.3"/><circle cx="14.8" cy="11" r="1.3"/><path d="M7.8 4.2 6.2 5.8M16.2 4.2 17.8 5.8"/>'),
  'tower-bell': svgWrap('<path d="M6.5 17h11M7.8 17c0-4.2 1.1-7.2 4.2-7.2s4.2 3 4.2 7.2M12 9.8V7M9.2 20h5.6M5 6.5h14"/><path d="M6 6.5 4.5 4M18 6.5 19.5 4"/>'),
  'tower-library': svgWrap('<path d="M4 21h16M6.5 21V7.5L12 5l5.5 2.5V21M9.3 10.5h5.4M9.3 13.7h5.4M9.3 16.9h3.6M12 5v3.8"/>'),
  'tower-canteen': svgWrap('<path d="M4.2 12h15.6c0 4.6-3.3 7.4-7.8 7.4S4.2 16.6 4.2 12ZM7 9.5c0-1.6 1.7-1.8 1.7-3.4M12 9.5c0-1.6 1.7-1.8 1.7-3.4M17 9.5c0-1.6 1.7-1.8 1.7-3.4"/>'),
  'tower-stadium': svgWrap('<path d="M4 19c2.6-4 5.2-6 8-6s5.4 2 8 6M4 19v-3c0-1.2 3.6-2 8-2s8 .8 8 2v3M8 19v-4M12 19v-5M16 19v-4"/>'),
  'branch-storm': svgWrap('<path d="M19 8c-2-4-8-5-11-1s-1 9 3 10c4 1 7-3 5-6-1.5-2.5-5-2-5.6.8"/><path d="m5 16 3-2M17 7l2-2"/>'),
  'branch-ancient': svgWrap('<path d="M12 21v-6M12 15c-4 0-6.5-2.3-7.4-5.5C8 9.8 10.4 11 12 13c1.6-2 4-3.2 7.4-3.5C18.5 12.7 16 15 12 15ZM7 21h10M5 18c-2-1-3-3-3-5"/>'),
  'branch-chain': svgWrap('<path d="M9 15 15 9M7 12l-2 2a3 3 0 0 0 4 4l2-2M17 12l2-2a3 3 0 0 0-4-4l-2 2"/><path d="m13 3-2 5h3l-2 4"/>'),
  'branch-crit': svgWrap('<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3"/>'),
  'branch-long': svgWrap('<path d="M7 16h10M8 16c0-4 1-7 4-7s4 3 4 7M12 9V6M9 19h6"/><path d="M3 6c0 4 1 6 2 8M21 6c0 4-1 6-2 8"/>'),
  'branch-morning': svgWrap('<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.5 4.5 6.6 6.6M17.4 17.4l2.1 2.1M4.5 19.5l2.1-2.1M17.4 6.6l2.1-2.1"/>'),
  'branch-bigpot': svgWrap('<path d="M4 11h16c0 5-3.5 8-8 8s-8-3-8-8ZM7 8c0-2 1.5-2 1.5-4M12 8c0-2 1.5-2 1.5-4M17 8c0-2 1.5-2 1.5-4M8 22h8"/>'),
  'branch-night': svgWrap('<path d="M15 4a8 8 0 1 0 5 12 7 7 0 0 1-8-9"/><path d="M6 18h8M8 21h4"/>'),
  'branch-push': svgWrap('<path d="M3 12h9M8 7l7 5-7 5M17 4v16M21 8v8"/>'),
  'branch-stun': svgWrap('<path d="m12 3 1.5 4.5L18 9l-4.5 1.5L12 15l-1.5-4.5L6 9l4.5-1.5Z"/><path d="m5 17 .7 2.3 2.3.7-2.3.7L5 23l-.7-2.3L2 20l2.3-.7ZM19 3l.5 1.5L21 5l-1.5.5L19 7l-.5-1.5L17 5l1.5-.5Z"/>'),
  'branch-arc': svgWrap('<path d="m13 2-8 12h6l-1 8 9-13h-6Z"/><path d="M4 4 2.5 6M20 18l1.5 2"/>'),
  'branch-static': svgWrap('<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><path d="M12 4v2M12 18v2M4 12h2M18 12h2"/><path d="m9 13 2 2 4-5"/>'),
  'branch-boost': svgWrap('<path d="M4 5h7a3 3 0 0 1 3 3v11H7a3 3 0 0 1-3-3ZM20 5h-4a3 3 0 0 0-3 3v11h4a3 3 0 0 0 3-3Z"/><path d="M12 7v8M9 10l3-3 3 3"/>'),
  'branch-focus': svgWrap('<circle cx="12" cy="12" r="7"/><path d="M12 9v6M9 12h6"/><path d="M5 8 3 6M19 8l2-2M5 16l-2 2M19 16l2 2"/>'),
  'enemy-late': svgWrap('<circle cx="12" cy="5.7" r="2.4"/><path d="M12 8.6v6.2M12 10.8l-3.2 2M12 10.8l3.2 2M12 14.8l-2.8 4.4M12 14.8l2.8 4.4"/>'),
  'enemy-delivery': svgWrap('<circle cx="7" cy="17" r="2.4"/><circle cx="17" cy="17" r="2.4"/><path d="M9.4 17h5.2l2-6h-3M7 14.6l3-4h4l1.2 2.5M16 8h3M12 6h1.4"/>'),
  'enemy-powerbank': svgWrap('<rect x="7" y="5" width="10" height="15" rx="2"/><path d="M10 5V3h4v2M12 9v3h2l-3 4v-3H9l3-4Z"/>'),
  'enemy-bus': svgWrap('<rect x="3" y="7" width="18" height="9" rx="2"/><path d="M3 13h18M7 7V5h8v2M7 16v2M17 16v2M6 10h4M13 10h5"/><circle cx="7.5" cy="18" r="1.5"/><circle cx="16.5" cy="18" r="1.5"/>'),
  'enemy-ward': svgWrap('<rect x="5" y="4" width="14" height="16" rx="2"/><path d="M8 8h8M8 11h8M8 14h5M8 20v2M16 20v2"/><circle cx="16" cy="17" r="1"/>'),
  'enemy-wind': svgWrap('<path d="M4 9c3-5 10-5 13 0M3 14c4-6 13-6 18 0M5 19c3-4 9-4 12 0M8 11l-2 3M16 11l2 3"/>'),
  'enemy-bell': svgWrap('<path d="M6.5 17h11M7.8 17c0-4.2 1.1-7.2 4.2-7.2s4.2 3 4.2 7.2M12 9.8V7M9.2 20h5.6M5 6.5h14M12 3v2"/>'),
  'enemy-parcel': svgWrap('<path d="m4 9 8-4 8 4-8 4-8-4Z"/><path d="M4 9v5l8 4 8-4V9M12 13v5M7 6.5 15 10.5M17 6.5 9 10.5"/>'),
  'enemy-umbrella': svgWrap('<path d="M4 13a8 8 0 0 1 16 0M4 13c1.5 1.5 3 1.5 4.5 0 1.5 1.5 3 1.5 4.5 0 1.5 1.5 3 1.5 4.5 0 1.5 1.5 3 1.5 4.5 0M12 13v7a2 2 0 0 0 4 0M12 5V3"/>'),
  'enemy-card': svgWrap('<rect x="7" y="4" width="10" height="16" rx="2"/><path d="M9.5 7h5M9.5 10h5M9.5 16h3"/><circle cx="12" cy="13" r="1"/>'),
  'enemy-speaker': svgWrap('<path d="M12 21V11M8 21h8M12 11 7.5 7.5h9L12 11Z"/><path d="M7 4.5 9 7M17 4.5 15 7M12 3v3"/>'),
  'enemy-jammer': svgWrap('<rect x="5.5" y="12" width="13" height="6" rx="1.6"/><path d="M8.5 12V8.5M15.5 12V8.5M8.5 8.5a3.5 3.5 0 0 1 7 0M8 18v2M16 18v2M10 14.8h.01M14 14.8h.01"/>'),
  'enemy-early': svgWrap('<circle cx="12" cy="5.6" r="2.2"/><path d="M12 8.4v5.7M12 10.3 8.6 12.2M12 10.3l3.4 1.9M12 14.1l-2.6 4.6M12 14.1l2.6 4.6"/>'),
  'enemy-bike': svgWrap('<circle cx="6" cy="17" r="3.2"/><circle cx="18" cy="17" r="3.2"/><path d="M6 17l4-7h5l3 7M10 10l3 7M15 10l-2 7M14 7h3"/>'),
  'enemy-plagiarism': svgWrap('<rect x="5" y="6" width="14" height="12" rx="2"/><circle cx="12" cy="12" r="3"/><path d="M8 18v2M16 18v2M9 4l3 2 3-2"/>'),
  'enemy-medic': svgWrap('<rect x="5" y="8" width="14" height="8" rx="2"/><path d="M9 4h4v4H9zM8 20h8M6 16v4M18 16v4"/><path d="M10 10h4M12 8v4"/>'),
  'enemy-drone': svgWrap('<circle cx="6" cy="7" r="2.2"/><circle cx="18" cy="7" r="2.2"/><circle cx="6" cy="17" r="2.2"/><circle cx="18" cy="17" r="2.2"/><rect x="9" y="9" width="6" height="6" rx="1.5"/><path d="M8 8.5 10.5 11M16 8.5 13.5 11M8 15.5 10.5 13M16 15.5 13.5 13"/>'),
  'enemy-delayTrain': svgWrap('<rect x="4.8" y="7.5" width="14.4" height="10" rx="3"/><path d="M4.8 13.6h14.4M8.2 20.5 9.8 17.4M15.8 20.5 14.2 17.4M7.5 5.5 9 7.5h6l1.5-2M9.4 10.6h.01M14.6 10.6h.01"/>'),
  'enemy-train': svgWrap('<rect x="4.8" y="5.5" width="14.4" height="11.4" rx="3"/><path d="M4.8 12.2h14.4M8.2 20.5 9.8 17M15.8 20.5 14.2 17M9.4 8.8h.01M14.6 8.8h.01"/>'),
  'enemy-paper': svgWrap('<path d="M7 4h8l3 3v13H7z"/><path d="M15 4v3h3M9.6 11h6M9.6 14h6M9.6 17h4"/>'),
  'enemy-smog': svgWrap('<path d="M7.2 18.2h9.4a3.6 3.6 0 0 0 .4-7.2A5.2 5.2 0 0 0 7.2 10a3.7 3.7 0 0 0 0 8.2Z"/><path d="M9.6 13.2h.01M14.4 13.2h.01M10 16h4"/>'),
  'enemy-boss': svgWrap('<path d="M4.5 8.5 8 11l4-6 4 6 3.5-2.5-1.8 8.5H6.3Z"/><path d="M8 21h8M9.3 14.5h.01M14.7 14.5h.01"/>'),
  'enemy-graduation': svgWrap('<path d="M4.5 8.5 8 11l4-6 4 6 3.5-2.5-1.8 8.5H6.3Z"/><path d="M7 17h10M9.3 20h5.4M12 17v-3M10 14h4"/>'),
};

function icon(name) {
  return ICONS[name] || '';
}

const PERKS = [
  { id: 'startCoins', name: '图书馆基金', desc: '每局起始金币 +60', cost: 2 },
  { id: 'coreHp', name: '思源加固', desc: '思源楼耐久 +4', cost: 3 },
  { id: 'ability', name: '钟楼保养', desc: '校钟长鸣冷却 -10 秒', cost: 2 },
];

function formatTime(seconds) {
  const value = Math.max(0, Math.round(seconds));
  const minutes = Math.floor(value / 60);
  const rest = value % 60;
  return `${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
}

function aggregateWave(wave) {
  const counts = new Map();
  for (const group of wave.groups) {
    counts.set(group.type, (counts.get(group.type) || 0) + group.count);
  }
  return [...counts.entries()];
}

export class UI {
  constructor(game, sfx, settings = {}) {
    this.game = game;
    this.sfx = sfx;
    this.settings = settings && typeof settings === 'object' ? settings : { ...DEFAULT_SETTINGS };
    this.savedRun = loadSavedRun();
    this.pendingChallenge = null;
    this.selectedPad = null;
    this.currentTower = null;
    this.helpReturnToPause = false;
    this.sheetPauseOwned = false;
    this.settingsReturnToPause = false;
    this.onSettingsChanged = null;
    this.photoMode = false;
    this.achievementFilter = 'all';
    this.lastResult = null;
    this.minimapCtx = null;
    this.minimapGeometry = null;
    this.lastMinimapDraw = 0;
    this.last = {};
    this.lastCoin = null;
    this.coinTimer = 0;
    this.towerCardEls = {};
    this.el = {};

    const ids = [
      'hud', 'dock', 'hpValue', 'hpFill', 'coinValue', 'waveLabel', 'waveState', 'objectivesBtn', 'objectivePopover',
      'speedBtn', 'speedText', 'soundBtn', 'pauseBtn', 'minimapBtn', 'startWaveBtn', 'startWaveText', 'autoWaveFill',
      'startWaveSub', 'waveHint', 'nextTag', 'nextEnemies', 'buildPanel', 'towerPanel',
      'towerCards', 'towerName', 'towerDesc', 'towerLevel', 'towerDot', 'towerThumb', 'statDamage',
      'statRange', 'statRate', 'statExtra', 'upgradeBtn', 'upgradeText', 'upgradeCost',
      'sellBtn', 'sellValue', 'maxNote', 'branchRow', 'branchButtons', 'toasts', 'floaters', 'titleScreen',
      'titleSoundBtn', 'titleSettingsBtn', 'titleProgress', 'playBtn', 'playBtnText',
      'newGameBtn', 'campaignBtn', 'campaignModal', 'campaignStars', 'campaignPoints', 'endlessBtn',
      'titleStars', 'titlePoints', 'titleDailyBtn', 'titleDailyName', 'titleWeeklyBtn', 'titleWeeklyName', 'titleArchiveBtn', 'titleArchiveStats', 'titleCampaignDesc', 'celebrateLayer', 'screenFlash', 'coreLowVignette',
      'titleHeroName', 'titleHeroRoster',
      'campaignMap', 'campaignNodes', 'campaignDetail', 'perkList', 'freeMapButtons', 'legendsBtn', 'tutorialBtn', 'legendModal', 'legendList',
      'freeMapsJump', 'freeMapsDetails', 'freeMapSummary', 'perkSummary', 'legendsModeDesc', 'tutorialModeDesc',
      'tutorialModal', 'archiveBtn', 'archiveModal', 'archiveTabs', 'archiveAchievementCount', 'archiveGalleryCount', 'archiveChallengeCount', 'archiveRecordCount', 'archiveAchievementSummary', 'archiveChallenges', 'achievementList', 'achievementFilters', 'achievementFilterAll', 'achievementFilterLocked', 'achievementFilterUnlocked', 'galleryList', 'recordsList', 'recentRuns', 'recordsCount', 'recentRunsCount',
      'challengeModal', 'challengeTitle', 'challengeLead', 'challengeBody', 'challengeStart', 'challengeCancel',
      'tapStatusChip', 'tapStatusText', 'tapStatusSub', 'tapSettingsStatus', 'tapLoginBtn', 'tapShowBtn', 'tapLogoutBtn', 'tapPrivacyBtn', 'privacyModal',
      'complianceGate', 'complianceStatus', 'complianceActionBtn', 'compliancePrivacyBtn',
      'heroesBtn', 'titleHeroesBtn', 'heroModal', 'heroSpotlight', 'heroList', 'heroRosterSummary', 'heroCard', 'heroAvatar',
      'heroName', 'heroLevel', 'heroHpFill', 'heroXpFill', 'heroState', 'heroSkillBtn', 'heroSkillName',
      'heroSkillState', 'heroSkillRing', 'heroSkillIcon', 'heroUltimateBtn', 'heroUltimateName', 'heroUltimateState', 'heroUltimateRing', 'heroUltimateIcon', 'helpBtn', 'helpModal', 'helpTowers', 'helpEnemies',
      'targetModeLabel',
      'tutorialCoach', 'tutorialCoachStep', 'tutorialCoachDots', 'tutorialCoachText', 'tutorialCoachSkip',
      'pauseModal', 'resumeBtn', 'pauseSettingsBtn', 'pauseHelpBtn', 'pausePhotoBtn', 'pauseRestartBtn', 'pauseExitBtn', 'pauseObjectives',
      'photoOverlay', 'photoShareBtn', 'photoSaveBtn', 'photoExitBtn',
      'settingsModal', 'masterVolume', 'masterVolumeValue', 'musicVolume',
      'musicVolumeValue', 'sfxVolume', 'sfxVolumeValue', 'qualityGroup',
      'showDamageToggle', 'cameraSensitivity', 'cameraSensitivityValue', 'saveTransferBtn', 'saveTransferModal', 'saveTransferText', 'saveCopyBtn', 'saveImportBtn', 'saveResetBtn', 'saveTransferPreview',
      'invertCameraToggle', 'minimapToggle', 'reduceMotionToggle', 'highContrastToggle', 'largeTextToggle', 'difficultyGroup',
      'autoWaveToggle', 'minimap', 'resetSettingsBtn', 'targetModes',
      'abilityBtn', 'abilityState', 'abilityRing',
      'resultModal', 'resultBadge', 'resultStars', 'resultTitle', 'resultSub', 'resultObjectives',
      'resultWaves', 'resultKills', 'resultLeaks', 'resultCoins', 'resultTime',
      'restartBtn', 'resultHomeBtn', 'resultNextBtn', 'resultNgPlusBtn', 'resultCampaignBtn', 'resultShareBtn', 'resultHelpBtn', 'buildClose', 'towerClose', 'loading',
    ];
    for (const id of ids) this.el[id] = document.getElementById(id);
    this.el.hpCard = this.el.hud.querySelector('.hp-card');
    this.el.nextHeadLabel = this.el.dock.querySelector('.next-head > span');
    this.el.nextEnemies.addEventListener('click', (event) => {
      const chip = event.target.closest('.enemy-chip[data-enemy-type]');
      if (!chip) return;
      const def = ENEMY_TYPES[chip.dataset.enemyType];
      if (!def) return;
      this.sfx.click();
      this.toast(`${def.name} · ${def.blurb}`, 'info');
    });
    this.el.nextEnemies.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      const chip = event.target.closest('.enemy-chip[data-enemy-type]');
      if (!chip) return;
      event.preventDefault();
      chip.click();
    });
    this.minimapCtx = this.el.minimap ? this.el.minimap.getContext('2d') : null;

    this.paintStaticIcons();
    this.buildTowerCards();
    this.buildHelpLists();
    this.bindEvents();
    this.updateSoundUI();
    this.applySettingsToControls();
    this.refreshTitleActions();
    this.refreshTitleDashboard();
    this.titleClock = setInterval(() => {
      if (!this.el.titleScreen.classList.contains('hidden')) this.refreshTitleDashboard();
    }, 60000);
    document.body.classList.add('has-ui');
  }

  paintStaticIcons() {
    document.querySelectorAll('[data-icon]').forEach((el) => {
      const name = el.dataset.icon;
      if (ICONS[name]) el.innerHTML = icon(name);
    });
  }

  buildTowerCards() {
    for (const [typeId, def] of Object.entries(TOWER_TYPES)) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tower-card';
      btn.dataset.type = typeId;
      btn.title = def.desc;
      btn.setAttribute('aria-label', `${def.name}，${def.tag}，${def.desc}`);
      btn.style.setProperty('--accent', def.accent);
      const first = def.levels[0];
      const stats = typeId === 'library'
        ? `光环 ${first.auraRange.toFixed(1)}m · +${Math.round(first.rangeBoost * 100)}% 射程`
        : `射程 ${first.range.toFixed(1)}m · 秒伤 ${Math.round(first.damage / first.rate)}`;
      btn.innerHTML = `
        <span class="tc-icon"><img class="tc-thumb" src="assets/image/thumbs/tower-${typeId}.png" alt=""></span>
        <span class="tc-main">
          <span class="tc-top"><b>${def.name}</b><span class="tc-cost">${icon('leaf')}${def.cost}</span></span>
          <span class="tc-tag">${def.tag}</span>
          <span class="tc-stats">${stats}</span>
          <span class="tc-desc">${def.desc}</span>
        </span>
        <span class="tc-lock" hidden>${icon('lock')}<em>3★</em></span>`;
      let holdTimer = null;
      const clearHold = () => {
        if (holdTimer) {
          clearTimeout(holdTimer);
          holdTimer = null;
        }
      };
      const available = () => this.game?.isTowerAvailable?.(typeId) ?? true;
      btn.addEventListener('pointerenter', () => {
        if (this.selectedPad && available()) this.game.showBuildRange(typeId);
      });
      btn.addEventListener('focus', () => {
        if (this.selectedPad && available()) this.game.showBuildRange(typeId);
      });
      btn.addEventListener('pointerleave', () => {
        clearHold();
        this.game.hideBuildRange();
      });
      btn.addEventListener('blur', () => {
        clearHold();
        this.game.hideBuildRange();
      });
      btn.addEventListener('pointerdown', () => {
        clearHold();
        holdTimer = setTimeout(() => {
          this.game.showBuildRange(typeId);
          holdTimer = null;
        }, 220);
      });
      btn.addEventListener('pointerup', clearHold);
      btn.addEventListener('pointercancel', () => {
        clearHold();
        this.game.hideBuildRange();
      });
      const previewRange = () => {
        if (!this.selectedPad || this.selectedPad.tower) return;
        this.game.showBuildRange(typeId);
      };
      btn.addEventListener('pointerenter', previewRange);
      btn.addEventListener('pointerdown', previewRange);
      btn.addEventListener('pointerleave', () => this.game.hideBuildGhost());
      btn.addEventListener('pointercancel', () => this.game.hideBuildGhost());
      btn.addEventListener('click', () => {
        clearHold();
        this.game.hideBuildGhost();
        if (!this.selectedPad) return;
        if (!available()) {
          const stars = this.game.towerUnlockStars?.[typeId] || 0;
          this.toast(`${def.name}需 ${stars} 星解锁`, 'warn');
          return;
        }
        this.game.buildAt(this.selectedPad.index, typeId);
        this.sync(true);
      });
      this.el.towerCards.appendChild(btn);
      this.towerCardEls[typeId] = btn;
    }
  }

  buildHelpLists() {
    this.el.helpTowers.innerHTML = Object.values(TOWER_TYPES).map((def) => `
      <div class="help-row" style="--accent:${def.accent}">
        <span class="help-ico"><img class="help-thumb" src="assets/image/thumbs/tower-${def.id}.png" alt=""></span>
        <b>${def.name}</b>
        <p>${def.tag} · ${def.desc}</p>
      </div>`).join('');
    this.el.helpEnemies.innerHTML = Object.values(ENEMY_TYPES).map((def) => `
      <div class="help-row" style="--accent:${def.boss ? '#e8a4d6' : '#c9bfae'}">
        <span class="help-ico"><img class="help-thumb" src="assets/image/thumbs/enemy-${def.id}.png" alt=""></span>
        <b>${def.name}</b>
        <p>${def.blurb}</p>
      </div>`).join('');
  }

  bindEvents() {
    this.el.playBtn.addEventListener('click', () => {
      this.sfx.unlock();
      this.sfx.click();
      if (this.savedRun) {
        this.game.continueGame();
        return;
      }
      const meta = loadMeta();
      if (!meta.tutorialLevelDone) {
        this.savedRun = null;
        this.game.startTutorial();
        return;
      }
      const chapter = this.nextCampaignChapter();
      if (chapter) {
        this.savedRun = null;
        this.game.startChapter(chapter.id);
      } else {
        this.game.startGame();
      }
    });
    this.el.newGameBtn.addEventListener('click', () => {
      this.sfx.unlock();
      this.sfx.click();
      this.restartFromTitle();
    });
    this.el.campaignBtn.addEventListener('click', () => this.openCampaign());
    this.el.endlessBtn.addEventListener('click', () => {
      this.sfx.unlock();
      this.sfx.click();
      this.closeCampaign();
      this.game.startEndless();
    });
    this.el.helpBtn.addEventListener('click', () => this.openHelp(false));
    this.el.tutorialCoachSkip.addEventListener('click', () => this.finishTutorial());
    this.el.startWaveBtn.addEventListener('click', () => {
      if (this.game.phase !== 'prep') return;
      this.sfx.unlock();
      this.game.startWave();
      this.sync(true);
    });
    this.el.minimapBtn?.addEventListener('click', () => {
      const open = !document.body.classList.contains('minimap-open');
      document.body.classList.toggle('minimap-open', open);
      this.el.minimapBtn.setAttribute('aria-pressed', String(open));
      this.el.minimapBtn.setAttribute('aria-label', open ? '隐藏地图' : '显示地图');
      this.sfx.click();
      this.drawMinimap(this.game.phase);
    });
    this.el.minimap?.addEventListener('click', (event) => {
      const geometry = this.buildMinimapGeometry();
      if (!geometry || !window.__TD__?.setCamera) return;
      const rect = this.el.minimap.getBoundingClientRect();
      const px = (event.clientX - rect.left) * (this.el.minimap.width / Math.max(1, rect.width));
      const py = (event.clientY - rect.top) * (this.el.minimap.height / Math.max(1, rect.height));
      const x = geometry.minX + (px - geometry.offsetX) / geometry.scale;
      const z = geometry.minZ + (py - geometry.offsetY) / geometry.scale;
      window.__TD__.setCamera({ x, z });
      this.sfx.click();
    });
    this.el.speedBtn.addEventListener('click', () => {
      this.sfx.click();
      this.game.toggleSpeed();
    });
    this.el.soundBtn.addEventListener('click', () => this.toggleSound());
    this.el.titleSoundBtn.addEventListener('click', () => this.toggleSound());
    this.el.titleSettingsBtn.addEventListener('click', () => this.openSettings(false));
    this.el.pauseSettingsBtn.addEventListener('click', () => this.openSettings(true));
    this.el.pausePhotoBtn.addEventListener('click', () => this.enterPhotoMode());
    this.el.photoExitBtn.addEventListener('click', () => this.exitPhotoMode());
    this.el.photoSaveBtn.addEventListener('click', () => this.savePhoto());
    this.el.photoShareBtn.addEventListener('click', () => this.sharePhoto());
    this.el.resultShareBtn.addEventListener('click', () => this.shareResult());
    this.el.objectivesBtn.addEventListener('click', () => {
      this.sfx.unlock();
      this.sfx.click();
      this.el.objectivePopover.classList.toggle('hidden');
    });
    this.el.pauseBtn.addEventListener('click', () => {
      if (this.game.phase !== 'prep' && this.game.phase !== 'wave') return;
      this.sfx.click();
      this.game.setPaused(true);
    });
    this.el.resumeBtn.addEventListener('click', () => this.game.setPaused(false));
    this.el.pauseModal.addEventListener('click', (event) => {
      if (event.target === this.el.pauseModal) this.game.setPaused(false);
    });
    this.el.pauseHelpBtn.addEventListener('click', () => this.openHelp(true));
    this.el.pauseRestartBtn.addEventListener('click', () => {
      this.el.pauseModal.classList.add('hidden');
      this.game.restartGame();
    });
    this.el.pauseExitBtn.addEventListener('click', () => this.exitToTitle());
    this.el.resultHomeBtn.addEventListener('click', () => this.exitToTitle());
    this.el.restartBtn.addEventListener('click', () => {
      this.el.resultModal.classList.add('hidden');
      this.game.restartGame();
    });
    this.el.resultNextBtn.addEventListener('click', () => {
      if (!this.nextResultTarget) return;
      this.el.resultModal.classList.add('hidden');
      if (this.nextResultTarget.kind === 'chapter') {
        this.startCampaignChapter(this.nextResultTarget.id);
      } else if (this.nextResultTarget.kind === 'legend') {
        this.game.startLegend(this.nextResultTarget.id);
      }
    });
    this.el.resultNgPlusBtn.addEventListener('click', () => {
      this.el.resultModal.classList.add('hidden');
      this.game.startNgPlus();
    });
    this.el.resultCampaignBtn.addEventListener('click', () => this.openCampaign());
    this.el.resultHelpBtn.addEventListener('click', () => this.openHelp(false));
    this.el.buildClose.addEventListener('click', () => this.game.deselect());
    this.el.towerClose.addEventListener('click', () => this.game.deselect());
    this.el.upgradeBtn.addEventListener('click', () => {
      this.game.upgradeSelected();
      this.sync(true);
    });
    this.el.branchButtons.addEventListener('pointerover', (event) => {
      const button = event.target.closest('button[data-branch]');
      const tower = this.game.selectedTower;
      if (!button || !tower || button.disabled) return;
      const branch = (tower.def.branches || []).find((item) => item.id === button.dataset.branch);
      if (!branch || !tower.previewBranch?.(branch.id)) return;
      this.el.towerDesc.textContent = `${branch.name} · ${branch.short || branch.tag}`;
    });
    this.el.branchButtons.addEventListener('pointerout', (event) => {
      const button = event.target.closest('button[data-branch]');
      if (!button || button.contains(event.relatedTarget)) return;
      const tower = this.game.selectedTower;
      if (!tower?.previewBranchId) return;
      tower.clearBranchPreview();
      this.el.towerDesc.textContent = tower.branchDef
        ? `${tower.branchDef.name} · ${tower.branchDef.short || tower.branchDef.tag}`
        : tower.def.desc;
    });
    this.el.branchButtons.addEventListener('focusin', (event) => {
      const button = event.target.closest('button[data-branch]');
      const tower = this.game.selectedTower;
      if (!button || !tower || button.disabled) return;
      const branch = (tower.def.branches || []).find((item) => item.id === button.dataset.branch);
      if (!branch || !tower.previewBranch?.(branch.id)) return;
      this.el.towerDesc.textContent = `${branch.name} · ${branch.short || branch.tag}`;
    });
    this.el.branchButtons.addEventListener('focusout', (event) => {
      const button = event.target.closest('button[data-branch]');
      if (!button || button.contains(event.relatedTarget)) return;
      const tower = this.game.selectedTower;
      if (!tower?.previewBranchId) return;
      tower.clearBranchPreview();
      this.el.towerDesc.textContent = tower.branchDef
        ? `${tower.branchDef.name} · ${tower.branchDef.short || tower.branchDef.tag}`
        : tower.def.desc;
    });
    this.el.branchButtons.addEventListener('click', (event) => {
      const button = event.target.closest('button[data-branch]');
      if (!button || button.disabled) return;
      if (this.game.chooseTowerBranch(button.dataset.branch)) {
        this.sfx.upgrade();
        this.fillTowerPanel(this.game.selectedTower);
        this.game.saveCheckpoint();
        this.sync(true);
      }
    });
    this.el.sellBtn.addEventListener('click', () => {
      this.game.sellSelected();
      this.sync(true);
    });
    this.el.abilityBtn.addEventListener('click', () => {
      this.sfx.unlock();
      if (this.game.useAbility()) {
        this.sync(true);
      }
    });
    this.el.helpModal.querySelectorAll('[data-close="helpModal"]').forEach((btn) => {
      btn.addEventListener('click', () => this.closeHelp());
    });
    this.el.helpModal.addEventListener('click', (event) => {
      if (event.target === this.el.helpModal) this.closeHelp();
    });
    this.el.saveTransferBtn.addEventListener('click', () => {
      this.el.saveTransferText.value = exportSaveText();
      this.el.saveTransferModal.classList.remove('hidden');
      if (!this.game.mobile) {
        this.el.saveTransferText.focus();
        this.el.saveTransferText.select();
      }
    });
    this.el.saveTransferModal.querySelectorAll('[data-close="saveTransferModal"]').forEach((btn) => {
      btn.addEventListener('click', () => this.el.saveTransferModal.classList.add('hidden'));
    });
    this.el.saveTransferModal.addEventListener('click', (event) => {
      if (event.target === this.el.saveTransferModal) this.el.saveTransferModal.classList.add('hidden');
    });
    this.el.saveCopyBtn.addEventListener('click', async () => {
      const text = this.el.saveTransferText.value;
      try {
        await navigator.clipboard.writeText(text);
        this.toast('存档文本已复制', 'good');
      } catch (error) {
        this.el.saveTransferText.focus();
        this.el.saveTransferText.select();
        let copied = false;
        try {
          copied = document.execCommand('copy');
        } catch (execError) {
          copied = false;
        }
        this.toast(copied ? '存档文本已复制' : '请长按文本手动复制', copied ? 'good' : 'warn');
      }
    });
    let importArmed = false;
    let importTimer = null;
    this.el.saveTransferText.addEventListener('input', () => {
      if (!importArmed) return;
      clearTimeout(importTimer);
      importArmed = false;
      this.el.saveImportBtn.textContent = '导入并覆盖';
      this.el.saveImportBtn.classList.remove('danger');
      this.el.saveTransferPreview.classList.add('hidden');
    });
    this.el.saveImportBtn.addEventListener('click', () => {
      const text = this.el.saveTransferText.value;
      if (!importArmed) {
        let data;
        try {
          data = JSON.parse(text);
          if (!data || typeof data !== 'object' || !data.meta) throw new Error('bad save');
        } catch (error) {
          this.toast('存档格式不正确', 'danger');
          return;
        }
        const previewMeta = data.meta;
        const points = Math.max(0, Number(previewMeta.points) || 0);
        const stars = Math.max(0, Number(previewMeta.stars) || 0);
        const achievements = previewMeta.achievements && typeof previewMeta.achievements === 'object'
          ? Object.values(previewMeta.achievements).filter(Boolean).length
          : 0;
        this.el.saveTransferPreview.textContent = `即将覆盖 · 贡献 ${points} · 星星 ${stars} · 成就 ${achievements}`;
        this.el.saveTransferPreview.classList.remove('hidden');
        importArmed = true;
        this.el.saveImportBtn.textContent = '再点一次确认覆盖';
        this.el.saveImportBtn.classList.add('danger');
        importTimer = setTimeout(() => {
          importArmed = false;
          this.el.saveImportBtn.textContent = '导入并覆盖';
          this.el.saveImportBtn.classList.remove('danger');
          this.el.saveTransferPreview.classList.add('hidden');
        }, 3500);
        return;
      }
      clearTimeout(importTimer);
      if (!importSaveText(text)) {
        this.toast('存档格式不正确', 'danger');
        return;
      }
      this.toast('存档已导入 · 即将重新载入', 'good');
      setTimeout(() => window.location.reload(), 650);
    });
    let resetArmed = false;
    let resetTimer = null;
    this.el.saveResetBtn.addEventListener('click', () => {
      if (!resetArmed) {
        resetArmed = true;
        this.el.saveResetBtn.textContent = '再点一次确认清空';
        this.el.saveResetBtn.classList.add('danger');
        resetTimer = setTimeout(() => {
          resetArmed = false;
          this.el.saveResetBtn.textContent = '清空进度';
          this.el.saveResetBtn.classList.remove('danger');
        }, 3500);
        return;
      }
      clearTimeout(resetTimer);
      clearProgress();
      this.toast('进度已清空 · 设置保留 · 即将重新载入', 'warn');
      setTimeout(() => window.location.reload(), 650);
    });
    this.el.settingsModal.querySelectorAll('[data-close="settingsModal"]').forEach((btn) => {
      btn.addEventListener('click', () => this.closeSettings());
    });
    this.el.settingsModal.addEventListener('click', (event) => {
      if (event.target === this.el.settingsModal) this.closeSettings();
    });
    this.el.tapStatusChip?.addEventListener('click', () => {
      if (this.tap?.status?.loggedIn) this.tap.showAchievements();
      else this.tap?.login();
    });
    this.el.tapLoginBtn?.addEventListener('click', () => this.tap?.login());
    this.el.tapShowBtn?.addEventListener('click', () => this.tap?.showAchievements());
    this.el.tapLogoutBtn?.addEventListener('click', () => this.tap?.logout());
    this.el.tapPrivacyBtn?.addEventListener('click', () => this.openPrivacy());
    this.el.complianceActionBtn?.addEventListener('click', () => {
      if (this.tap?.status?.loggedIn) this.tap.startCompliance();
      else this.tap?.login();
    });
    this.el.compliancePrivacyBtn?.addEventListener('click', () => this.openPrivacy());
    this.el.privacyModal?.querySelectorAll('[data-close="privacyModal"]').forEach((btn) => {
      btn.addEventListener('click', () => this.closePrivacy());
    });
    this.el.privacyModal?.addEventListener('click', (event) => {
      if (event.target === this.el.privacyModal) this.closePrivacy();
    });
    this.el.titleDailyBtn.addEventListener('click', () => {
      this.openChallenge('daily');
    });
    this.el.titleWeeklyBtn.addEventListener('click', () => {
      this.openChallenge('weekly');
    });
    this.el.challengeStart.addEventListener('click', () => {
      const challenge = this.pendingChallenge;
      if (!challenge) return;
      this.sfx.unlock();
      this.sfx.click();
      this.closeChallenge();
      this.closeCampaign();
      this.closeHeroModal();
      this.closeArchive();
      this.closeLegend();
      this.savedRun = null;
      this.game.startChallenge(challenge);
    });
    this.el.challengeCancel.addEventListener('click', () => this.closeChallenge());
    this.el.challengeModal.querySelectorAll('[data-close="challengeModal"]').forEach((btn) => {
      btn.addEventListener('click', () => this.closeChallenge());
    });
    this.el.challengeModal.addEventListener('click', (event) => {
      if (event.target === this.el.challengeModal) this.closeChallenge();
    });
    this.el.titleArchiveBtn.addEventListener('click', () => {
      this.sfx.unlock();
      this.sfx.click();
      this.openArchive();
    });
    this.el.titleHeroRoster.addEventListener('click', (event) => {
      const button = event.target.closest('button[data-hero-roster]');
      if (!button) return;
      this.sfx.unlock();
      this.sfx.click();
      this.openHeroModal();
    });
    this.el.campaignModal.querySelectorAll('[data-close="campaignModal"]').forEach((btn) => {
      btn.addEventListener('click', () => this.closeCampaign());
    });
    this.el.campaignModal.addEventListener('click', (event) => {
      if (event.target === this.el.campaignModal) this.closeCampaign();
    });
    this.el.legendsBtn.addEventListener('click', () => {
      this.sfx.unlock();
      this.sfx.click();
      this.openLegend();
    });
    this.el.tutorialBtn?.addEventListener('click', () => {
      this.sfx.unlock();
      this.sfx.click();
      this.closeCampaign();
      this.closeArchive();
      this.closeHeroModal();
      this.closeLegend();
      this.savedRun = null;
      this.game.startTutorial();
    });
    this.el.freeMapsJump?.addEventListener('click', () => {
      this.sfx.click();
      if (!this.el.freeMapsDetails) return;
      this.el.freeMapsDetails.open = true;
      this.el.freeMapsDetails.scrollIntoView({ block: 'nearest' });
    });
    this.el.legendModal.querySelectorAll('[data-close="legendModal"]').forEach((btn) => {
      btn.addEventListener('click', () => this.closeLegend());
    });
    this.el.legendModal.addEventListener('click', (event) => {
      if (event.target === this.el.legendModal) this.closeLegend();
    });
    this.el.legendList.addEventListener('click', (event) => {
      const button = event.target.closest('button[data-legend]');
      if (!button || button.disabled) return;
      const level = LEGENDS.find((item) => item.id === button.dataset.legend);
      if (!level) return;
      this.sfx.unlock();
      this.sfx.click();
      this.closeLegend();
      this.closeCampaign();
      this.savedRun = null;
      this.game.startLegend(level.id);
    });
    this.el.tutorialModal.querySelectorAll('[data-close="tutorialModal"]').forEach((btn) => {
      btn.addEventListener('click', () => this.closeTutorial());
    });
    this.el.tutorialModal.addEventListener('click', (event) => {
      if (event.target === this.el.tutorialModal) this.closeTutorial();
    });

    this.el.archiveTabs.addEventListener('click', (event) => {
      const button = event.target.closest('button[data-archive-tab]');
      if (!button) return;
      this.sfx.click();
      this.showArchiveTab(button.dataset.archiveTab);
    });
    this.el.achievementFilters?.addEventListener('click', (event) => {
      const button = event.target.closest('button[data-achievement-filter]');
      if (!button) return;
      this.achievementFilter = button.dataset.achievementFilter;
      this.sfx.click();
      this.renderArchive();
    });
    this.el.archiveBtn?.addEventListener('click', () => {
      this.sfx.unlock();
      this.sfx.click();
      this.openArchive();
    });
    this.el.archiveModal.querySelectorAll('[data-close="archiveModal"]').forEach((btn) => {
      btn.addEventListener('click', () => this.closeArchive());
    });
    this.el.archiveModal.addEventListener('click', (event) => {
      if (event.target === this.el.archiveModal) this.closeArchive();
    });
    this.el.archiveChallenges.addEventListener('click', (event) => {
      const button = event.target.closest('button[data-challenge]');
      if (!button) return;
      const challenge = this.buildChallenge(button.dataset.challenge);
      if (!challenge) return;
      this.sfx.unlock();
      this.sfx.click();
      this.closeArchive();
      this.closeCampaign();
      this.closeHeroModal();
      this.closeLegend();
      this.savedRun = null;
      this.game.startChallenge(challenge);
    });
    this.el.recentRuns.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      const row = event.target.closest('.recent-run');
      if (!row) return;
      event.preventDefault();
      row.click();
    });
    this.el.recentRuns.addEventListener('click', (event) => {
      const row = event.target.closest('.recent-run');
      if (!row) return;
      this.sfx.unlock();
      this.sfx.click();
      this.closeArchive();
      this.closeCampaign();
      this.closeLegend();
      this.closeHeroModal();
      this.savedRun = null;
      const kind = row.dataset.runKind;
      const id = row.dataset.runId;
      if (kind === 'chapter') this.startCampaignChapter(id);
      else if (kind === 'legend') this.game.startLegend(id);
      else if (kind === 'endless') this.game.startEndless();
      else this.game.startGame({ mapId: id });
    });
    const openHeroes = () => {
      this.sfx.unlock();
      this.sfx.click();
      this.openHeroModal();
    };
    this.el.heroesBtn?.addEventListener('click', openHeroes);
    this.el.titleHeroesBtn?.addEventListener('click', openHeroes);
    this.el.heroModal.querySelectorAll('[data-close="heroModal"]').forEach((btn) => {
      btn.addEventListener('click', () => this.closeHeroModal());
    });
    this.el.heroModal.addEventListener('click', (event) => {
      if (event.target === this.el.heroModal) this.closeHeroModal();
    });
    this.el.heroModal.addEventListener('click', (event) => {
      const focusButton = event.target.closest('button[data-hero-focus]');
      if (focusButton) {
        this.focusedHeroId = focusButton.dataset.heroFocus;
        this.sfx.click();
        this.renderHeroes();
        return;
      }
      const talentButton = event.target.closest('button[data-hero-talent]');
      if (talentButton) {
        const heroId = talentButton.dataset.heroId;
        const talentId = talentButton.dataset.heroTalent;
        if (!HERO_TYPES[heroId] || !(HERO_TALENTS[heroId] || []).some((talent) => talent.id === talentId)) return;
        const meta = loadMeta();
        meta.heroTalents[heroId] = talentId;
        saveMeta(meta);
        this.sfx.upgrade();
        this.toast(`${HERO_TYPES[heroId].name} · ${HERO_TALENTS[heroId].find((talent) => talent.id === talentId).name}`, 'good');
        this.renderHeroes();
        return;
      }
      const button = event.target.closest('button[data-hero]');
      if (!button || button.disabled) return;
      const hero = HERO_TYPES[button.dataset.hero];
      if (!hero) return;
      const meta = loadMeta();
      if (!meta.unlockedHeroes[hero.id]) {
        if (meta.points < hero.unlockCost) {
          this.sfx.deny();
          this.toast(`需要 ${hero.unlockCost} 校园贡献解锁`, 'warn');
          return;
        }
        meta.points -= hero.unlockCost;
        meta.unlockedHeroes[hero.id] = true;
        this.sfx.upgrade();
        this.toast(`${hero.name} 已解锁`, 'good');
      } else {
        this.sfx.click();
      }
      meta.selectedHero = hero.id;
      saveMeta(meta);
      this.focusedHeroId = hero.id;
      this.refreshHeroLabels();
      this.renderHeroes();
      this.toast(`已选择 ${hero.name}`, 'info');
    });
    this.el.heroCard.addEventListener('click', () => {
      this.sfx.unlock();
      if (this.game.toggleHeroCommand()) this.sfx.click();
    });
    this.el.heroCard.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      this.sfx.unlock();
      if (this.game.toggleHeroCommand()) this.sfx.click();
    });
    this.el.heroSkillBtn.addEventListener('click', () => {
      this.sfx.unlock();
      if (this.game.useHeroSkill()) this.sfx.click();
    });
    this.el.heroUltimateBtn.addEventListener('click', () => {
      this.sfx.unlock();
      if (this.game.useHeroUltimate()) this.sfx.click();
    });
    this.el.campaignNodes.addEventListener('click', (event) => {
      const legendEntry = event.target.closest('button[data-legend-entry]');
      if (legendEntry) {
        this.sfx.click();
        this.openLegend();
        return;
      }
      const button = event.target.closest('button[data-campaign-node]');
      if (!button) return;
      const chapter = CHAPTERS.find((item) => item.id === button.dataset.campaignNode);
      if (!chapter) return;
      this.sfx.click();
      this.campaignManualPick = true;
      this.selectedCampaignId = chapter.id;
      this.renderCampaign();
    });
    this.el.campaignDetail.addEventListener('click', (event) => {
      const button = event.target.closest('button[data-start-campaign]');
      if (!button || button.disabled) return;
      this.startCampaignChapter(button.dataset.startCampaign);
    });
    this.el.freeMapButtons.addEventListener('click', (event) => {
      const button = event.target.closest('button[data-map]');
      if (!button) return;
      const mapId = button.dataset.map;
      if (!MAPS[mapId]) return;
      this.sfx.unlock();
      this.sfx.click();
      this.closeCampaign();
      this.savedRun = null;
      this.game.startMap(mapId);
    });
    this.el.perkList.addEventListener('click', (event) => {
      const button = event.target.closest('button[data-perk]');
      if (!button || button.disabled) return;
      const perk = PERKS.find((item) => item.id === button.dataset.perk);
      if (!perk) return;
      const meta = loadMeta();
      if (meta.perks[perk.id]) return;
      if (meta.points < perk.cost) {
        this.sfx.deny();
        this.toast('校园贡献不足', 'warn');
        return;
      }
      meta.points -= perk.cost;
      meta.perks[perk.id] = true;
      saveMeta(meta);
      this.sfx.upgrade();
      this.toast(`${perk.name} 已启用`, 'good');
      this.renderCampaign();
    });
    this.bindSettingsControls();
    this.el.targetModes.addEventListener('click', (event) => {
      const button = event.target.closest('button[data-mode]');
      const tower = this.game.selectedTower;
      if (!button || !tower) return;
      this.game.setSelectedTowerTargetMode(button.dataset.mode);
      this.fillTowerPanel(tower);
    });
    for (const [id, close] of [
      ['campaignModal', () => this.closeCampaign()],
      ['heroModal', () => this.closeHeroModal()],
      ['legendModal', () => this.closeLegend()],
      ['archiveModal', () => this.closeArchive()],
      ['helpModal', () => this.closeHelp()],
    ]) {
      const modal = this.el[id];
      if (!modal) continue;
      modal.addEventListener('click', (event) => {
        if (event.target === modal) close();
      });
    }
    document.addEventListener('keydown', (event) => this.onKeyDown(event));
    document.addEventListener('pointerdown', (event) => {
      if (this.el.objectivePopover.classList.contains('hidden')) return;
      if (this.el.objectivePopover.contains(event.target) || this.el.objectivesBtn.contains(event.target)) return;
      this.el.objectivePopover.classList.add('hidden');
    });
  }

  bindSettingsControls() {
    const bindRange = (inputId, valueId, key) => {
      const input = this.el[inputId];
      const value = this.el[valueId];
      input.addEventListener('input', () => {
        this.settings[key] = Number(input.value);
        value.textContent = `${input.value}%`;
        this.commitSettings();
      });
    };
    bindRange('masterVolume', 'masterVolumeValue', 'masterVolume');
    bindRange('musicVolume', 'musicVolumeValue', 'musicVolume');
    bindRange('sfxVolume', 'sfxVolumeValue', 'sfxVolume');
    bindRange('cameraSensitivity', 'cameraSensitivityValue', 'cameraSensitivity');

    this.el.qualityGroup.addEventListener('click', (event) => {
      const button = event.target.closest('button[data-quality]');
      if (!button) return;
      this.settings.quality = button.dataset.quality;
      this.applySettingsToControls();
      this.commitSettings();
      this.sfx.click();
    });
    this.el.showDamageToggle.addEventListener('change', () => {
      this.settings.showDamageNumbers = this.el.showDamageToggle.checked;
      this.commitSettings();
    });
    this.el.minimapToggle.addEventListener('change', () => {
      this.settings.showMinimap = this.el.minimapToggle.checked;
      this.commitSettings();
    });
    this.el.reduceMotionToggle.addEventListener('change', () => {
      this.settings.reduceMotion = this.el.reduceMotionToggle.checked;
      this.commitSettings();
    });
    this.el.highContrastToggle.addEventListener('change', () => {
      this.settings.highContrast = this.el.highContrastToggle.checked;
      this.commitSettings();
    });
    this.el.largeTextToggle.addEventListener('change', () => {
      this.settings.largeText = this.el.largeTextToggle.checked;
      this.commitSettings();
    });
    this.el.autoWaveToggle.addEventListener('change', () => {
      this.settings.autoWave = this.el.autoWaveToggle.checked;
      this.commitSettings();
    });
    this.el.difficultyGroup.addEventListener('click', (event) => {
      const button = event.target.closest('button[data-difficulty]');
      if (!button) return;
      this.settings.difficulty = button.dataset.difficulty;
      this.applySettingsToControls();
      this.commitSettings();
      this.sfx.click();
    });
    this.el.invertCameraToggle.addEventListener('change', () => {
      this.settings.invertCameraY = this.el.invertCameraToggle.checked;
      this.commitSettings();
    });
    this.el.resetSettingsBtn.addEventListener('click', () => {
      Object.assign(this.settings, DEFAULT_SETTINGS);
      this.applySettingsToControls();
      this.commitSettings();
      this.sfx.click();
    });
  }

  applySettingsToControls() {
    const settings = this.settings;
    const setRange = (inputId, valueId, value) => {
      const input = this.el[inputId];
      input.value = String(Math.round(value));
      this.el[valueId].textContent = `${Math.round(value)}%`;
    };
    setRange('masterVolume', 'masterVolumeValue', settings.masterVolume);
    setRange('musicVolume', 'musicVolumeValue', settings.musicVolume);
    setRange('sfxVolume', 'sfxVolumeValue', settings.sfxVolume);
    setRange('cameraSensitivity', 'cameraSensitivityValue', settings.cameraSensitivity);
    this.el.showDamageToggle.checked = Boolean(settings.showDamageNumbers);
    this.el.invertCameraToggle.checked = Boolean(settings.invertCameraY);
    this.el.minimapToggle.checked = settings.showMinimap !== false;
    this.el.reduceMotionToggle.checked = Boolean(settings.reduceMotion);
    this.el.highContrastToggle.checked = Boolean(settings.highContrast);
    this.el.largeTextToggle.checked = Boolean(settings.largeText);
    this.el.autoWaveToggle.checked = Boolean(settings.autoWave);
    document.body.classList.toggle('reduce-motion', Boolean(settings.reduceMotion));
    document.body.classList.toggle('high-contrast', Boolean(settings.highContrast));
    document.body.classList.toggle('large-text', Boolean(settings.largeText));
    this.el.qualityGroup.querySelectorAll('button[data-quality]').forEach((button) => {
      button.classList.toggle('active', button.dataset.quality === settings.quality);
    });
    this.el.difficultyGroup.querySelectorAll('button[data-difficulty]').forEach((button) => {
      button.classList.toggle('active', button.dataset.difficulty === settings.difficulty);
    });
  }

  commitSettings() {
    Object.assign(this.settings, saveSettings(this.settings));
    this.sfx.setVolumes(this.settings);
    document.body.classList.toggle('reduce-motion', Boolean(this.settings.reduceMotion));
    document.body.classList.toggle('high-contrast', Boolean(this.settings.highContrast));
    document.body.classList.toggle('large-text', Boolean(this.settings.largeText));
    this.onSettingsChanged?.(this.settings);
  }

  setCampaignUnder(isUnder) {
    const modal = this.el.campaignModal;
    if (!modal) return;
    modal.classList.toggle('modal-under', isUnder);
    modal.inert = isUnder;
    if (isUnder) modal.setAttribute('aria-hidden', 'true');
    else modal.removeAttribute('aria-hidden');
  }

  stashCampaignForChild() {
    if (!this.el.campaignModal.classList.contains('hidden')) this.setCampaignUnder(true);
  }

  restoreCampaignAfterChild() {
    if (this.el.campaignModal.classList.contains('modal-under')) this.setCampaignUnder(false);
  }

  openChallenge(type) {
    const challenge = this.buildChallenge(type);
    if (!challenge) return;
    this.sfx.unlock();
    this.sfx.click();
    this.pendingChallenge = challenge;
    this.renderChallengePreview(challenge);
    this.el.challengeModal.classList.remove('hidden');
  }

  closeChallenge() {
    this.el.challengeModal.classList.add('hidden');
    this.pendingChallenge = null;
  }

  renderChallengePreview(challenge) {
    const meta = loadMeta();
    const done = Boolean(meta.challenges?.[challenge.key]);
    const level = challenge.levelId ? LEGENDS.find((item) => item.id === challenge.levelId) || null : null;
    const chapter = challenge.chapterId ? CHAPTERS.find((item) => item.id === challenge.chapterId) || null : null;
    const map = MAPS[level?.mapId || chapter?.mapId] || MAPS.siyuan;
    const difficulty = DIFFICULTIES[challenge.difficulty]?.name || '标准';
    const isDaily = challenge.type === 'daily';
    const typeName = isDaily ? '每日挑战' : '每周挑战';
    const cadence = isDaily ? '每天 1 关' : '每周 1 章';
    this.el.challengeTitle.textContent = typeName;
    this.el.challengeLead.textContent = `${cadence} · 固定${isDaily ? '关卡' : '章节'}和一条特殊规则。完成一次领取贡献，可重玩但奖励只发一次。`;
    this.el.challengeBody.innerHTML = `<div class="challenge-hero">
        <span class="challenge-map">${this.mapThumb(map)}</span>
        <span class="challenge-hero-copy">
          <b>${challenge.name}</b>
          <span>${map.name}${chapter ? ` · ${chapter.subtitle}` : ''}</span>
          <small>${done ? '本次奖励已领取 · 可重玩' : `剩余 ${this.challengeRemaining(challenge.type)} · 首次完成 +${challenge.reward} 贡献`}</small>
        </span>
      </div>
      <div class="challenge-facts">
        <div class="challenge-fact"><span>难度</span><b>${difficulty}</b></div>
        <div class="challenge-fact"><span>奖励</span><b>${done ? `已领取 +${challenge.reward}` : `+${challenge.reward} 校园贡献`}</b></div>
        <div class="challenge-fact modifier"><span>特殊规则 · ${challenge.modifier.name}</span><b>${challenge.modifier.desc}</b></div>
      </div>
      <p class="challenge-note">每日 0 点轮换，每周一 0 点轮换；失败可以立即重试。</p>`;
    this.el.challengeStart.textContent = done ? '重玩（不再计奖）' : '开始挑战';
  }

  openCampaign() {
    this.setCampaignUnder(false);
    this.refreshHeroLabels();
    this.campaignManualPick = false;
    this.renderCampaign();
    this.el.campaignModal.classList.remove('hidden');
    this.resetModalScroll('campaignModal');
  }

  closeCampaign() {
    this.setCampaignUnder(false);
    this.el.campaignModal.classList.add('hidden');
  }

  openLegend() {
    this.stashCampaignForChild();
    this.renderLegends();
    this.el.legendModal.classList.remove('hidden');
    this.resetModalScroll('legendModal');
  }

  closeLegend() {
    this.el.legendModal.classList.add('hidden');
    this.restoreCampaignAfterChild();
  }

  resetModalScroll(id) {
    const panel = this.el[id]?.querySelector('.modal-panel');
    if (!panel) return;
    panel.scrollTop = 0;
    for (const node of panel.querySelectorAll('*')) {
      if (node.scrollTop) node.scrollTop = 0;
    }
  }

  openHeroModal() {
    this.stashCampaignForChild();
    this.focusedHeroId = null;
    this.renderHeroes();
    this.el.heroModal.classList.remove('hidden');
    this.resetModalScroll('heroModal');
  }

  closeHeroModal() {
    this.el.heroModal.classList.add('hidden');
    this.restoreCampaignAfterChild();
  }

  refreshHeroLabels() {
    const meta = loadMeta();
    const hero = HERO_TYPES[meta.selectedHero] || HERO_TYPES.senior;
    if (this.el.heroesBtn) this.el.heroesBtn.textContent = `英雄 · ${hero.name}`;
    if (this.el.titleHeroName) this.el.titleHeroName.textContent = hero.name;
    this.refreshTitleRoster(meta);
  }

  refreshTitleRoster(meta = loadMeta()) {
    if (!this.el.titleHeroRoster) return;
    this.el.titleHeroRoster.innerHTML = HERO_ORDER.map((id) => {
      const hero = HERO_TYPES[id];
      const unlocked = Boolean(meta.unlockedHeroes?.[id]);
      const selected = meta.selectedHero === id;
      return `<button type="button" class="title-roster-card ${selected ? 'selected' : ''} ${unlocked ? '' : 'locked'}" data-hero-roster="${id}" title="${hero.name} · ${hero.roleName}">
        <span class="title-roster-avatar" style="--hero-accent:${hero.accent}">
          <img src="assets/image/heroes/${hero.id}.webp" alt="" loading="lazy"><i>${hero.name.slice(0, 1)}</i>
        </span>
        <small>${hero.name}</small>
      </button>`;
    }).join('');
  }

  localDateKey(date = new Date()) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  }

  dailyStreak(meta) {
    const completed = meta.challenges || {};
    const cursor = new Date();
    cursor.setHours(0, 0, 0, 0);
    let streak = 0;
    while (completed[`daily-${this.localDateKey(cursor)}`]) {
      streak++;
      cursor.setDate(cursor.getDate() - 1);
    }
    return streak;
  }

  challengeRemaining(type) {
    const now = new Date();
    const end = new Date(now);
    if (type === 'daily') {
      end.setHours(24, 0, 0, 0);
    } else {
      const day = now.getDay() || 7;
      end.setDate(now.getDate() + (8 - day));
      end.setHours(0, 0, 0, 0);
    }
    const hours = Math.max(0, Math.ceil((end.getTime() - now.getTime()) / 3600000));
    return hours >= 24 ? `${Math.ceil(hours / 24)}天` : `${hours}小时`;
  }

  refreshTitleDashboard() {
    const meta = loadMeta();
    if (this.el.titleStars) this.el.titleStars.textContent = String(meta.stars || 0);
    if (this.el.titlePoints) this.el.titlePoints.textContent = String(meta.points || 0);
    const daily = this.buildChallenge('daily');
    const dailyDone = Boolean(daily && meta.challenges?.[daily.key]);
    if (this.el.titleDailyName) {
      const streak = this.dailyStreak(meta);
      const status = dailyDone
        ? (streak > 1 ? `连续 ${streak} 天 · 今日 ✓` : '今日已完成')
        : `剩 ${this.challengeRemaining('daily')}`;
      this.el.titleDailyName.textContent = `每天 1 关 · ${status}`;
    }
    const weekly = this.buildChallenge('weekly');
    const weeklyDone = Boolean(weekly && meta.challenges?.[weekly.key]);
    if (this.el.titleWeeklyName) {
      const status = weeklyDone ? '本周已完成' : `剩 ${this.challengeRemaining('weekly')}`;
      this.el.titleWeeklyName.textContent = `每周 1 章 · ${status}`;
    }
    if (this.el.titleDailyBtn) {
      this.el.titleDailyBtn.title = daily
        ? `每日挑战 · ${daily.name} · ${daily.modifier?.name || '每日规则'} · ${dailyDone ? '今日已完成' : `剩余 ${this.challengeRemaining('daily')}`}`
        : '每日挑战：今日轮换';
    }
    if (this.el.titleWeeklyBtn) {
      this.el.titleWeeklyBtn.title = weekly
        ? `每周挑战 · ${weekly.name} · ${weekly.modifier?.name || '每周规则'} · ${weeklyDone ? '本周已完成' : `剩余 ${this.challengeRemaining('weekly')}`}`
        : '每周挑战：本周轮换';
    }
    if (this.el.titleArchiveStats) {
      const achievementCount = Object.values(meta.achievements || {}).filter(Boolean).length;
      const galleryCount = ['towersUsed', 'heroesUsed', 'seenEnemies', 'mapsPlayed']
        .reduce((sum, key) => sum + Object.values(meta[key] || {}).filter(Boolean).length, 0);
      const galleryTotal = Object.keys(TOWER_TYPES).length
        + Object.keys(HERO_TYPES).length
        + Object.keys(ENEMY_TYPES).length
        + Object.keys(MAPS).length;
      this.el.titleArchiveStats.textContent = `成就 ${achievementCount}/${ACHIEVEMENTS.length} · 图鉴 ${galleryCount}/${galleryTotal}`;
      if (this.el.titleArchiveBtn) this.el.titleArchiveBtn.title = `校园档案：${this.el.titleArchiveStats.textContent}`;
    }
    if (this.el.titleHeroesBtn) this.el.titleHeroesBtn.title = `英雄：${this.el.titleHeroName?.textContent || ''}`;
    if (this.el.titleCampaignDesc) {
      this.el.titleCampaignDesc.textContent = `${CHAPTERS.length} 章主线 · ${LEGENDS.length} 个传说关`;
    }
    if (this.el.campaignBtn) {
      this.el.campaignBtn.title = `校园战役：${CHAPTERS.length} 章主线 + ${LEGENDS.length} 个校园传说`;
    }
    this.refreshTitleRoster(meta);
  }

  renderHeroes() {
    const meta = loadMeta();
    const selectedId = HERO_TYPES[meta.selectedHero] ? meta.selectedHero : 'senior';
    if (!this.focusedHeroId || !HERO_TYPES[this.focusedHeroId]) this.focusedHeroId = selectedId;
    const hero = HERO_TYPES[this.focusedHeroId];
    const selected = selectedId === hero.id;
    if (this.el.heroRosterSummary) {
      const unlockedCount = HERO_ORDER.filter((id) => meta.unlockedHeroes[id]).length;
      this.el.heroRosterSummary.textContent = `${unlockedCount}/${HERO_ORDER.length} 已解锁`;
    }
    const unlocked = Boolean(meta.unlockedHeroes[hero.id]);
    const talentOptions = HERO_TALENTS[hero.id] || [];
    const activeTalent = meta.heroTalents?.[hero.id] || talentOptions[0]?.id;
    const activeTalentData = talentOptions.find((talent) => talent.id === activeTalent);
    const talentStats = activeTalentData?.stats || {};
    const effectiveHp = Math.round(hero.hp * (talentStats.hpMul || 1));
    const effectiveDamage = Math.round(hero.damage * (talentStats.damageMul || 1));
    const effectiveBlock = hero.block + (talentStats.blockBonus || 0);
    const effectiveArmor = Math.min(0.9, hero.armor + (talentStats.armorBonus || 0));
    const statChip = (label, base, effective, suffix = '') => (
      `<span>${label} <b>${base}${suffix}</b>${effective !== base ? `<em>→ ${effective}${suffix}</em>` : ''}</span>`
    );
    const ultimate = HERO_ULTIMATES[hero.id];
    const masteryXp = meta.heroMastery?.[hero.id] || 0;
    const masteryLevel = this.masteryLevel(masteryXp);
    const nextMasteryXp = HERO_MASTERY_XP[Math.min(HERO_MASTERY_XP.length - 1, masteryLevel)] || masteryXp;
    const nextMasteryReward = { 2: 1, 3: 2, 4: 3, 5: 4, 6: 5 }[Math.min(6, masteryLevel + 1)];
    const masteryText = masteryLevel >= 6
      ? `熟练度 Lv.6 · ${masteryXp} XP · 已满`
      : `熟练度 Lv.${masteryLevel} · ${masteryXp}/${nextMasteryXp} XP · 下一档贡献 +${nextMasteryReward}`;
    const masteryBase = HERO_MASTERY_XP[Math.max(0, masteryLevel - 1)] || 0;
    const masteryPercent = masteryLevel >= 6
      ? 100
      : Math.max(0, Math.min(100, Math.round(((masteryXp - masteryBase) / Math.max(1, nextMasteryXp - masteryBase)) * 100)));
    const actionLabel = selected ? '使用中' : unlocked ? '使用此英雄' : `${hero.unlockCost} 贡献解锁`;

    this.el.heroList.innerHTML = HERO_ORDER.map((id) => {
      const item = HERO_TYPES[id];
      const itemUnlocked = Boolean(meta.unlockedHeroes[id]);
      const itemSelected = selectedId === id;
      const itemFocused = hero.id === id;
      return `<button type="button" class="hero-roster-card ${itemSelected ? 'selected' : ''} ${itemFocused ? 'focused' : ''} ${itemUnlocked ? '' : 'locked'}" data-hero-focus="${id}" aria-pressed="${itemFocused}">
        <span class="hero-roster-avatar" style="--hero-accent:${item.accent}"><img src="assets/image/heroes/${item.id}.webp" alt="" loading="lazy"><i>${item.name.slice(0, 1)}</i></span>
        <span class="hero-roster-copy"><b>${item.name}</b><small>${item.roleName}</small></span>
        <span class="hero-roster-state">${itemSelected ? '使用中' : itemUnlocked ? '已解锁' : `${item.unlockCost} 贡献`}</span>
      </button>`;
    }).join('');

    this.el.heroSpotlight.innerHTML = `
      <div class="hero-detail-head">
        <span class="hero-detail-avatar" style="--hero-accent:${hero.accent}"><img src="assets/image/heroes/${hero.id}.webp" alt=""><i>${hero.name.slice(0, 1)}</i></span>
        <div class="hero-detail-title">
          <span class="hero-detail-role">${hero.roleName}<b class="hero-detail-badge ${selected ? 'active' : unlocked ? 'unlocked' : 'locked'}">${selected ? '使用中' : unlocked ? '已解锁' : '未解锁'}</b></span>
          <h3>${hero.name}</h3>
          <small>${masteryText}</small>
          <div class="hero-mastery-bar spotlight"><i style="width:${masteryPercent}%"></i></div>
        </div>
      </div>
      <div class="hero-detail-stats">
        ${statChip('生命', hero.hp, effectiveHp)}
        ${statChip('伤害', hero.damage, effectiveDamage)}
        ${statChip('阻挡', hero.block, effectiveBlock)}
        ${statChip('护甲', Math.round(hero.armor * 100), Math.round(effectiveArmor * 100), '%')}
      </div>
      <p class="hero-detail-story">“${HERO_STORIES[hero.id] || ''}”</p>
      <div class="hero-detail-section-title">技能与天赋</div>
      <div class="hero-detail-skills">
        <div class="hero-detail-skill">
          <span class="hero-detail-skill-icon">${icon(`skill-${hero.id}`)}</span>
          <div><div class="hero-skill-heading"><b>${hero.skill.name}</b><span>普通 · 冷却 ${hero.skill.cooldown}s</span></div><p>${hero.skill.desc}</p></div>
        </div>
        ${ultimate ? `<div class="hero-detail-skill ultimate">
          <span class="hero-detail-skill-icon">${icon(`ultimate-${hero.id}`)}</span>
          <div><div class="hero-skill-heading"><b>${ultimate.name}</b><span>终极 · Lv.${ultimate.unlockLevel}</span></div><p>${ultimate.desc}</p></div>
        </div>` : ''}
      </div>
      ${hero.passive ? `<div class="hero-detail-passive"><b>被动</b><span>${hero.passive}</span></div>` : ''}
      <div class="hero-detail-talent">
        <span>天赋 Lv.3</span>
        <div class="talent-row">${talentOptions.map((talent) => `<button type="button" class="talent-card ${talent.id === activeTalent ? 'active' : ''}" data-hero-id="${hero.id}" data-hero-talent="${talent.id}" title="${talent.desc}"><span class="talent-icon">${icon(TALENT_ICONS[talent.id] || 'special')}</span><b>${talent.name}</b><small>${talent.desc}</small></button>`).join('')}</div>
      </div>
      <div class="hero-detail-foot">
        <span>${unlocked ? (selected ? '当前出战英雄' : '已解锁，可随时切换') : `解锁需要 ${hero.unlockCost} 校园贡献`}</span>
        <button type="button" class="primary-btn hero-use-btn" data-hero="${hero.id}" ${selected ? 'disabled' : ''}>${actionLabel}</button>
      </div>`;
  }

  masteryLevel(xp) {
    let level = 1;
    for (let i = 1; i < HERO_MASTERY_XP.length; i++) {
      if (xp >= HERO_MASTERY_XP[i]) level = i + 1;
    }
    return level;
  }

  hashString(text) {
    let hash = 2166136261;
    for (let i = 0; i < text.length; i++) {
      hash ^= text.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return Math.abs(hash);
  }

  dateKeys() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    const start = new Date(y, 0, 1);
    const week = Math.ceil((((now - start) / 86400000) + start.getDay() + 1) / 7);
    return {
      daily: `${y}-${m}-${d}`,
      weekly: `${y}-W${String(week).padStart(2, '0')}`,
    };
  }

  buildChallenge(type) {
    const keys = this.dateKeys();
    const key = `${type}-${keys[type]}`;
    const modifiers = [
      { id: 'rush', name: '早高峰', desc: '敌人移速 +10%' },
      { id: 'frugal', name: '紧预算', desc: '起始金币 -80' },
      { id: 'elite', name: '精英潮', desc: '敌人生命 +15%' },
      { id: 'fog', name: '低能见度', desc: '塔与远程英雄射程 -10%' },
      { id: 'jam', name: '断网', desc: '防御塔攻速 -15%' },
      { id: 'broadcast', name: '广播干扰', desc: '敌人移速 +10%' },
      { id: 'noHero', name: '独自守卫', desc: '本局没有英雄' },
    ];
    const modifier = modifiers[this.hashString(`${key}-mod`) % modifiers.length];
    if (type === 'daily') {
      const level = LEGENDS[this.hashString(key) % LEGENDS.length];
      return {
        type,
        key,
        levelId: level.id,
        name: level.name,
        difficulty: level.difficulty,
        reward: 15,
        modifier,
        desc: `每日固定关卡 · ${modifier.name}：${modifier.desc}。首次完成 +15 校园贡献。`,
      };
    }
    if (type === 'weekly') {
      const chapter = CHAPTERS[this.hashString(key) % CHAPTERS.length];
      return {
        type,
        key,
        chapterId: chapter.id,
        name: chapter.name,
        difficulty: 'hard',
        reward: 40,
        modifier,
        desc: `每周固定章节 · 硬核 · ${modifier.name}：${modifier.desc}。首次完成 +40 校园贡献。`,
      };
    }
    return null;
  }

  maybeShowTutorial() {
    if (location.search.includes('debug=1') && !this.game.tutorial) return;
    const meta = loadMeta();
    if (meta.tutorialDone) return;
    this.el.tutorialCoach?.classList.add('hidden');
    document.body.classList.remove('tutorial-active');
    this.el.tutorialModal.classList.remove('hidden');
    this.game.paused = true;
    this.sfx.click();
  }

  syncTutorial() {
    const game = this.game;
    const coach = this.el.tutorialCoach;
    if (!coach) return;
    const active = Boolean(game.tutorial) && (game.phase === 'prep' || game.phase === 'wave') && !game.paused;
    coach.classList.toggle('hidden', !active);
    document.body.classList.toggle('tutorial-active', active);
    if (!active) {
      this.el.startWaveBtn?.classList.remove('tutorial-focus');
      this.el.upgradeBtn?.classList.remove('tutorial-focus');
      this.el.towerCards?.querySelector('[data-type="ginkgo"]')?.classList.remove('tutorial-focus');
      return;
    }
    const towers = game.towers || [];
    const highestLevel = towers.reduce((max, tower) => Math.max(max, tower.level || 1), 0);
    const buildOpen = !this.el.buildPanel.classList.contains('hidden');
    const towerOpen = !this.el.towerPanel.classList.contains('hidden');
    let step = 1;
    let text = buildOpen
      ? '在下方选择「银杏塔」，它能让敌人减速'
      : '点击发光的圆形塔位，建造一座银杏塔';
    if (towers.length && game.phase === 'prep' && game.waveIndex === 0) {
      step = 2;
      text = '点击右下角「开始第 1 波」，敌人会沿道路走向思源楼';
    } else if (towers.length && game.phase === 'wave' && game.waveIndex === 0) {
      step = 3;
      text = '守住第 1 波；银杏塔会减速敌人，给其他塔争取时间';
    } else if (towers.length && game.phase === 'prep' && highestLevel < 2) {
      step = 4;
      text = towerOpen
        ? '点击「升级至 Lv.2」，强化银杏塔的输出与减速'
        : '点击已建塔，再点「升级至 Lv.2」强化输出';
    } else if (towers.length && game.phase === 'prep') {
      step = 5;
      text = '点击「开始第 2 波」，守住最后一批敌人';
    } else if (towers.length && game.phase === 'wave') {
      step = 6;
      text = '最后一波，守住思源楼就完成教学';
    }
    this.el.startWaveBtn.classList.toggle('tutorial-focus', step === 2 || step === 5);
    this.el.upgradeBtn.classList.toggle('tutorial-focus', step === 4 && towerOpen);
    this.el.towerCards.querySelector('[data-type="ginkgo"]')?.classList.toggle('tutorial-focus', step === 1 && buildOpen);
    const key = `${step}:${text}`;
    if (this.tutorialStepKey === key) return;
    this.tutorialStepKey = key;
    this.el.tutorialCoachStep.textContent = `${step} / 6`;
    this.el.tutorialCoachDots.innerHTML = Array.from({ length: 6 }, (_, index) => {
      const state = index + 1 < step ? 'done' : index + 1 === step ? 'active' : '';
      return `<i class="${state}"></i>`;
    }).join('');
    this.el.tutorialCoachText.textContent = text;
  }

  finishTutorial() {
    const meta = loadMeta();
    meta.tutorialDone = true;
    saveMeta(meta);
    this.el.tutorialCoach.classList.add('hidden');
    document.body.classList.remove('tutorial-active');
    this.exitToTitle();
  }

  closeTutorial() {
    const meta = loadMeta();
    meta.tutorialDone = true;
    saveMeta(meta);
    this.el.tutorialModal.classList.add('hidden');
    this.game.paused = false;
    this.game.ui?.sync(true);
    this.sfx.click();
  }

  openArchive() {
    this.stashCampaignForChild();
    this.achievementFilter = 'all';
    this.renderArchive();
    this.el.archiveModal.classList.remove('hidden');
    this.showArchiveTab('challenges');
    this.resetModalScroll('archiveModal');
  }

  showArchiveTab(tab = 'challenges') {
    const panels = this.el.archiveModal.querySelectorAll('[data-archive-panel]');
    panels.forEach((panel) => {
      panel.classList.toggle('hidden', panel.dataset.archivePanel !== tab);
    });
    this.el.archiveTabs.querySelectorAll('button[data-archive-tab]').forEach((button) => {
      button.classList.toggle('active', button.dataset.archiveTab === tab);
    });
    this.resetModalScroll('archiveModal');
  }

  closeArchive() {
    this.el.archiveModal.classList.add('hidden');
    this.restoreCampaignAfterChild();
  }

  mapThumb(map) {
    const points = (map.path || []).map((point) => (Array.isArray(point) ? point : [point.x, point.z]));
    if (points.length < 2) return '';
    const xs = points.map(([x]) => x);
    const zs = points.map(([, z]) => z);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minZ = Math.min(...zs);
    const maxZ = Math.max(...zs);
    const span = Math.max(maxX - minX, maxZ - minZ, 1);
    const scale = 82 / span;
    const offsetX = (100 - (maxX - minX) * scale) / 2;
    const offsetZ = (100 - (maxZ - minZ) * scale) / 2;
    const px = (x) => offsetX + (x - minX) * scale;
    const pz = (z) => offsetZ + (z - minZ) * scale;
    const route = points.map(([x, z], index) => `${index ? 'L' : 'M'}${px(x).toFixed(1)},${pz(z).toFixed(1)}`).join(' ');
    const pads = (map.pads || []).map((pad) => `<circle cx="${px(pad.x).toFixed(1)}" cy="${pz(pad.z).toFixed(1)}" r="1.8"/>`).join('');
    const accent = { autumn: '#e8b64c', winter: '#9fd4ef', spring: '#9fdc8f' }[map.theme] || '#e8b64c';
    return `<svg class="gallery-map" viewBox="0 0 100 100" style="--map-accent:${accent}" aria-hidden="true">
      <rect x="2" y="2" width="96" height="96" rx="14" class="gallery-map-bg"/>
      <path d="${route}" class="gallery-map-glow"/>
      <path d="${route}" class="gallery-map-path"/>
      <g class="gallery-map-pads">${pads}</g>
    </svg>`;
  }

  renderArchive() {
    const meta = loadMeta();
    const daily = this.buildChallenge('daily');
    const weekly = this.buildChallenge('weekly');
    const challengeMarkup = [daily, weekly].map((challenge) => {
      const done = Boolean(meta.challenges[challenge.key]);
      const mode = challenge.type === 'daily' ? '每日固定关卡' : '每周固定章节 · 硬核';
      const remaining = done ? '已完成 · 可重玩' : `剩余 ${this.challengeRemaining(challenge.type)}`;
      return `<article class="challenge-card ${done ? 'done' : ''}">
        <div class="challenge-card-head"><b>${challenge.type === 'daily' ? '每日挑战' : '每周挑战'}</b><span>${done ? '已完成' : `贡献 +${challenge.reward}`}</span></div>
        <div class="challenge-card-title">${challenge.name}</div>
        <div class="challenge-card-meta"><span class="challenge-mode">${mode}</span><span class="challenge-modifier" title="${challenge.modifier.desc}">${icon(MODIFIER_ICONS[challenge.modifier.id] || 'special')}<em>${challenge.modifier.name}</em></span></div>
        <div class="challenge-card-desc">${challenge.modifier.desc}</div>
        <div class="challenge-card-foot"><small>${remaining}</small><button type="button" class="mini-btn" data-challenge="${challenge.type}">${done ? '重玩' : '开始'}</button></div>
      </article>`;
    }).join('');
    this.el.archiveChallenges.innerHTML = challengeMarkup;
    const completedChallenges = [daily, weekly].filter((challenge) => meta.challenges[challenge.key]).length;
    if (this.el.archiveChallengeCount) this.el.archiveChallengeCount.textContent = `${completedChallenges}/2`;

    const unlockedAchievements = ACHIEVEMENTS.filter((achievement) => meta.achievements[achievement.id]).length;
    if (this.el.archiveAchievementCount) this.el.archiveAchievementCount.textContent = `${unlockedAchievements}/${ACHIEVEMENTS.length}`;
    if (this.el.archiveAchievementSummary) {
      this.el.archiveAchievementSummary.innerHTML = `<b>${unlockedAchievements}/${ACHIEVEMENTS.length}</b> 成就已解锁 <span>完成度 ${Math.round((unlockedAchievements / Math.max(1, ACHIEVEMENTS.length)) * 100)}%</span>`;
    }
    const achievementFilter = this.achievementFilter || 'all';
    const visibleAchievements = ACHIEVEMENTS.filter((achievement) => {
      if (achievementFilter === 'unlocked') return Boolean(meta.achievements[achievement.id]);
      if (achievementFilter === 'locked') return !meta.achievements[achievement.id];
      return true;
    });
    if (this.el.achievementFilters) {
      this.el.achievementFilters.querySelectorAll('button[data-achievement-filter]').forEach((button) => {
        button.classList.toggle('active', button.dataset.achievementFilter === achievementFilter);
      });
    }
    if (this.el.achievementFilterAll) this.el.achievementFilterAll.textContent = String(ACHIEVEMENTS.length);
    if (this.el.achievementFilterLocked) this.el.achievementFilterLocked.textContent = String(ACHIEVEMENTS.length - unlockedAchievements);
    if (this.el.achievementFilterUnlocked) this.el.achievementFilterUnlocked.textContent = String(unlockedAchievements);
    this.el.achievementList.innerHTML = visibleAchievements.length
      ? visibleAchievements.map((achievement) => {
        const unlocked = Boolean(meta.achievements[achievement.id]);
        const current = Math.max(0, Math.floor(Number(this.game.achievementValue(achievement.kind, meta)) || 0));
        const progress = unlocked ? '已解锁' : `${Math.min(current, achievement.threshold)}/${achievement.threshold}`;
        const percent = unlocked ? 100 : Math.max(0, Math.min(100, (current / Math.max(1, achievement.threshold)) * 100));
        return `<div class="achievement ${unlocked ? 'on' : ''}">
          <span class="achievement-check">${icon(ACHIEVEMENT_ICONS[achievement.kind] || 'special')}${unlocked ? '<i class="achievement-badge">★</i>' : ''}</span>
          <div><b>${achievement.name}</b><span>${achievement.desc}</span><small class="achievement-progress">${progress}</small><i class="achievement-bar"><em style="width:${percent}%"></em></i></div>
        </div>`;
      }).join('')
      : '<div class="achievement-empty">没有符合筛选的成就</div>';

    const galleryHints = {
      tower: '建造一次后点亮',
      hero: '使用一次后点亮',
      enemy: '遭遇后点亮',
      map: '作战一次后点亮',
    };
    const group = (label, entries, used, kind) => {
      const unlocked = entries.filter(([id]) => used[id]).length;
      const cards = entries.map(([id, def]) => {
        const isUnlocked = Boolean(used[id]);
        const name = def.name || def;
        let thumb = '';
        if (kind === 'hero') {
          thumb = `<img src="assets/image/heroes/${id}.webp" alt="">`;
        } else if (kind === 'map') {
          thumb = `<span class="gallery-thumb-map">${this.mapThumb(def)}</span>`;
        } else {
          thumb = `<img class="gallery-model" src="assets/image/thumbs/${kind}-${id}.png" alt="">`;
        }
        return `<div class="gallery-card ${isUnlocked ? '' : 'locked'}" title="${isUnlocked ? name : `未点亮 · ${galleryHints[kind]}`}" aria-label="${isUnlocked ? name : `未点亮 · ${galleryHints[kind]}`}">
          <span class="gallery-thumb">${thumb}${isUnlocked ? '' : `<i class="gallery-lock">${icon('lock')}</i>`}</span>
          <b>${isUnlocked ? name : '未点亮'}</b>
        </div>`;
      }).join('');
      return `<div class="gallery-group"><div class="gallery-group-head"><b>${label}</b><span>${unlocked}/${entries.length}</span></div><div class="gallery-grid">${cards}</div></div>`;
    };
    const recordEntries = Object.entries(meta.records || {})
      .sort((a, b) => (b[1].stars - a[1].stars) || (a[1].time - b[1].time))
      .slice(0, 8);
    const recordName = (key) => {
      if (key.startsWith('daily-')) return '每日挑战';
      if (key.startsWith('weekly-')) return '每周挑战';
      return CHAPTERS.find((item) => item.id === key)?.name
        || LEGENDS.find((item) => item.id === key)?.name
        || MAPS[key]?.name
        || key;
    };
    const starMarkup = (stars) => {
      const filled = Math.max(0, Math.min(3, Number(stars) || 0));
      return `<span class="record-stars">${'★'.repeat(filled)}<em>${'☆'.repeat(3 - filled)}</em></span>`;
    };
    const runKind = { chapter: '战役', legend: '传说', endless: '无尽', free: '自由' };
    this.el.recordsList.innerHTML = recordEntries.length
      ? recordEntries.map(([key, record]) => (
        `<div class="record-row"><b>${recordName(key)}</b><span>${starMarkup(record.stars)} · ${formatTime(record.time)} · ${record.date}</span></div>`
      )).join('')
      : '<div class="record-row"><span>还没有通关记录，去守住一次吧。</span></div>';
    const recentRuns = Array.isArray(meta.runs) ? meta.runs : [];
    this.el.recentRuns.innerHTML = recentRuns.length
      ? recentRuns.map((run) => (
        `<div class="record-row recent-run" data-run-kind="${run.kind}" data-run-id="${run.id}" role="button" tabindex="0" aria-label="重玩 ${run.name}"><b><i class="record-kind">${runKind[run.kind] || '战斗'}</i>${run.name} ↻</b><span>${starMarkup(run.stars)} · ${formatTime(run.time)} · 漏 ${run.leaks} · ${run.date}</span></div>`
      )).join('')
      : '<div class="record-row"><span>还没有战报，先去守一波。</span></div>';
    if (this.el.recordsCount) this.el.recordsCount.textContent = recordEntries.length ? `${recordEntries.length} 条` : '';
    if (this.el.recentRunsCount) this.el.recentRunsCount.textContent = recentRuns.length ? `${recentRuns.length} 条` : '';
    if (this.el.archiveRecordCount) this.el.archiveRecordCount.textContent = String(Object.keys(meta.records || {}).length);
    const gallery = [
      group('防御塔', Object.entries(TOWER_TYPES).map(([id, def]) => [id, def]), meta.towersUsed || {}, 'tower'),
      group('英雄', Object.entries(HERO_TYPES).map(([id, def]) => [id, def]), meta.heroesUsed || {}, 'hero'),
      group('敌人', Object.entries(ENEMY_TYPES).map(([id, def]) => [id, def]), meta.seenEnemies || {}, 'enemy'),
      group('地图', Object.entries(MAPS).map(([id, def]) => [id, def]), meta.mapsPlayed || {}, 'map'),
    ].join('');
    this.el.galleryList.innerHTML = gallery;
    const galleryUnlocked = ['towersUsed', 'heroesUsed', 'seenEnemies', 'mapsPlayed']
      .reduce((sum, key) => sum + Object.values(meta[key] || {}).filter(Boolean).length, 0);
    const galleryTotal = Object.keys(TOWER_TYPES).length + Object.keys(HERO_TYPES).length
      + Object.keys(ENEMY_TYPES).length + Object.keys(MAPS).length;
    if (this.el.archiveGalleryCount) this.el.archiveGalleryCount.textContent = `${galleryUnlocked}/${galleryTotal}`;
  }

  syncObjectives(force = false) {
    const game = this.game;
    const objectives = game.objectivesForRun?.();
    const inGame = (game.phase === 'prep' || game.phase === 'wave') && !game.paused;
    const visible = Boolean(objectives?.length) && inGame;
    this.el.objectivesBtn.classList.toggle('hidden', !visible);
    if (!visible) {
      this.el.objectivePopover.classList.add('hidden');
      return;
    }
    const results = game.evaluateObjectives();
    const done = results.filter((objective) => objective.done).length;
    const key = `${game.objectiveResults?.map((item) => item.done).join(',')}:${done}:${game.hp}:${game.runFlags.abilityUses}:${game.runFlags.sellCount}:${game.runFlags.heroDeaths}:${game.hero?.level || 0}:${game.towers.length}`;
    if (!force && this.last.objectivesKey === key) return;
    this.last.objectivesKey = key;
    this.el.objectivesBtn.textContent = `★ ${done}/${results.length}`;
    this.el.objectivePopover.innerHTML = results.map((objective) => (
      `<div class="objective-popover-row ${objective.done ? 'done' : ''}"><i>${objective.done ? '★' : '○'}</i><span>${objective.text}</span></div>`
    )).join('');
  }

  syncHero(force = false) {
    const game = this.game;
    const hero = game.hero;
    const inGame = (game.phase === 'prep' || game.phase === 'wave') && !game.paused && Boolean(hero);
    if (!hero) {
      this.el.heroCard.classList.add('hidden');
      this.el.heroSkillBtn.classList.add('hidden');
      this.el.heroUltimateBtn.classList.add('hidden');
      return;
    }
    this.el.heroCard.classList.toggle('hidden', !inGame);
    this.el.heroSkillBtn.classList.toggle('hidden', !inGame);
    this.el.heroUltimateBtn.classList.toggle('hidden', !inGame || hero.level < 6);
    if (!inGame) return;

    const key = `${hero.typeId}:${hero.level}:${Math.ceil(hero.hp)}:${Math.ceil(hero.xp)}:${hero.alive}:${Math.ceil(hero.deadTimer)}:${hero.commandActive}:${hero.blocked.length}:${Math.ceil(hero.skillCooldown)}:${Math.ceil(hero.ultimateCooldown)}:${hero.target ? 1 : 0}`;
    if (!force && this.last.heroKey === key) return;
    this.last.heroKey = key;

    this.el.heroAvatar.innerHTML = `<img src="assets/image/heroes/${hero.typeId}.webp" alt=""><i>${hero.type.name.slice(0, 1)}</i>`;
    this.el.heroAvatar.style.background = hero.type.accent;
    this.el.heroName.textContent = hero.type.name;
    this.el.heroLevel.textContent = `Lv.${hero.level}`;
    this.el.heroHpFill.style.width = `${Math.max(0, Math.min(100, (hero.hp / hero.maxHp) * 100))}%`;
    this.el.heroHpFill.parentElement.classList.toggle('low', hero.hp / hero.maxHp <= 0.3);
    this.el.heroXpFill.style.width = `${hero.xpProgress * 100}%`;
    this.el.heroXpFill.parentElement.classList.toggle('max', hero.level >= 6);
    this.el.heroCard.classList.toggle('selected', Boolean(hero.commandActive && hero.alive));
    this.el.heroCard.classList.toggle('dead', !hero.alive);
    let state = '待命 · 点击选择';
    if (!hero.alive) state = `倒下 · ${Math.ceil(hero.deadTimer)}s 后复活`;
    else if (hero.commandActive) state = '指挥中 · 点击地面移动';
    else if (hero.blocked.length) state = `阻挡 ${hero.blocked.length} · 战斗中`;
    else if (hero.target) state = '交战中';
    this.el.heroState.textContent = state;

    this.el.heroSkillName.textContent = hero.type.skill.name;
    this.el.heroSkillIcon.innerHTML = icon(`skill-${hero.typeId}`) || '✦';
    this.el.heroSkillIcon.style.color = hero.type.accent;
    this.el.heroSkillBtn.title = `${hero.type.skill.name}：${hero.type.skill.desc}`;
    this.el.heroSkillBtn.setAttribute('aria-label', `${hero.type.skill.name}：${hero.type.skill.desc}`);
    const ready = hero.alive && hero.skillCooldown <= 0;
    this.el.heroSkillBtn.disabled = !ready;
    this.el.heroSkillBtn.classList.toggle('ready', ready);
    this.el.heroSkillBtn.classList.toggle('cooling', !ready && hero.alive);
    this.el.heroSkillState.textContent = !hero.alive
      ? '倒下'
      : hero.skillCooldown > 0
        ? `${Math.ceil(hero.skillCooldown)}s`
        : '就绪';
    const skillMax = Math.max(1, hero.type.skill.cooldown || 1);
    this.el.heroSkillRing.style.strokeDashoffset = String(Math.max(0, Math.min(100, 100 - (hero.skillCooldown / skillMax) * 100)));
    this.el.heroSkillRing.style.opacity = hero.alive ? '1' : '0';

    const ultimate = hero.ultimate;
    if (ultimate && hero.level >= 6) {
      this.el.heroUltimateName.textContent = ultimate.name;
      this.el.heroUltimateIcon.innerHTML = icon(`ultimate-${hero.typeId}`) || '✹';
      this.el.heroUltimateIcon.style.color = hero.type.accent;
      this.el.heroUltimateBtn.title = `${ultimate.name}：${ultimate.desc}`;
      this.el.heroUltimateBtn.setAttribute('aria-label', `${ultimate.name}：${ultimate.desc}`);
      const ultimateReady = hero.alive && hero.ultimateCooldown <= 0;
      this.el.heroUltimateBtn.disabled = !ultimateReady;
      this.el.heroUltimateBtn.classList.toggle('ready', ultimateReady);
      this.el.heroUltimateBtn.classList.toggle('cooling', !ultimateReady && hero.alive);
      this.el.heroUltimateState.textContent = !hero.alive
        ? '倒下'
        : hero.ultimateCooldown > 0
          ? `${Math.ceil(hero.ultimateCooldown)}s`
          : '就绪';
      const ultimateMax = Math.max(1, ultimate.cooldown || 1);
      this.el.heroUltimateRing.style.strokeDashoffset = String(Math.max(0, Math.min(100, 100 - (hero.ultimateCooldown / ultimateMax) * 100)));
      this.el.heroUltimateRing.style.opacity = hero.alive ? '1' : '0';
    }
  }

  renderLegends() {
    const meta = loadMeta();
    this.el.legendList.innerHTML = LEGENDS.map((level) => {
      const stars = meta.legendStars[level.id] || 0;
      const starMarkup = [0, 1, 2].map((i) => `<span class="${i < stars ? 'on' : ''}">★</span>`).join('');
      const mapName = MAPS[level.mapId]?.name || level.mapId;
      const difficulty = DIFFICULTIES[level.difficulty]?.name || '标准';
      const best = meta.records?.[level.id];
      return `<article class="legend-card${level.customWaves ? ' legend-card-rush' : ''}">
        <div class="legend-card-head">
          <span class="legend-card-map">${this.mapThumb(MAPS[level.mapId])}</span>
          <div class="legend-card-title"><b>${level.name}</b><span>贡献 +${level.reward}</span></div>
        </div>
        <div class="legend-card-meta">${mapName} · ${difficulty}难度 · ${level.customWaves?.length || WAVES.length} 波${level.customWaves ? ' <b class="legend-rush">BOSS RUSH</b>' : ''}</div>
        <p>${level.blurb}</p>
        <div class="legend-goal">${(LEVEL_OBJECTIVES[level.id] || []).slice(1).map((objective) => objective.text).join(' · ')}</div>
        <div class="legend-threat"><b>敌情</b>${this.threatTypes(level.id, level.boss, level.customWaves || null).map((type) => `<span class="legend-threat-chip"><img class="threat-thumb" src="assets/image/thumbs/enemy-${type}.png" alt=""><em>${ENEMY_TYPES[type]?.name || type}</em></span>`).join('')}</div>
        ${best ? `<div class="legend-best">最佳 ${formatTime(best.time)} · ★${best.stars}</div>` : ''}
        <div class="legend-card-foot">
          <span class="legend-stars">${starMarkup}</span>
          <button type="button" class="mini-btn" data-legend="${level.id}">进入</button>
        </div>
      </article>`;
    }).join('');
  }

  startCampaignChapter(chapterId) {
    const chapter = CHAPTERS.find((item) => item.id === chapterId);
    if (!chapter) return false;
    const meta = loadMeta();
    if (meta.stars < chapter.unlockStars) {
      this.sfx.deny();
      this.toast(`需要 ${chapter.unlockStars} 颗星星解锁`, 'warn');
      return false;
    }
    this.sfx.unlock();
    this.sfx.click();
    this.closeCampaign();
    this.savedRun = null;
    if (this.game.startChapter(chapter.id)) return true;
    return false;
  }

  renderCampaign() {
    const meta = loadMeta();
    this.el.campaignStars.textContent = String(meta.stars);
    this.el.campaignPoints.textContent = String(meta.points);
    if (this.el.legendsModeDesc) this.el.legendsModeDesc.textContent = `${LEGENDS.length} 关 · 独立机制`;
    if (this.el.tutorialModeDesc) {
      this.el.tutorialModeDesc.textContent = meta.tutorialLevelDone ? '1 分钟 · 不计战绩' : '1 分钟 · 不计战绩 · 推荐';
    }
    if (this.el.freeMapSummary) {
      this.el.freeMapSummary.textContent = `${FREE_MAP_IDS.length} 张地图 · 练手不影响进度`;
    }
    if (this.el.freeMapButtons) {
      this.el.freeMapButtons.innerHTML = FREE_MAP_IDS.map((id) => {
        const map = MAPS[id];
        if (!map) return '';
        return `<button type="button" data-map="${id}"><span class="free-map-thumb">${this.mapThumb(map)}</span><b>${map.name}</b></button>`;
      }).join('');
    }
    const positions = {
      autumn: [8, 76],
      winter: [25, 64],
      spring: [42, 50],
      orchard: [60, 36],
      hall: [78, 22],
    };
    const unlockedChapters = CHAPTERS.filter((chapter) => meta.stars >= chapter.unlockStars);
    const stored = CHAPTERS.find((chapter) => chapter.id === this.selectedCampaignId);
    const nextUnplayed = unlockedChapters.find((chapter) => !(meta.chapterStars[chapter.id] > 0));
    const selected = (this.campaignManualPick && stored)
      ? stored
      : nextUnplayed
        || stored
        || unlockedChapters.find((chapter) => (meta.chapterStars[chapter.id] || 0) < 3)
        || CHAPTERS[0];
    this.selectedCampaignId = selected.id;
    this.el.campaignNodes.innerHTML = CHAPTERS.map((chapter) => {
      const stars = meta.chapterStars[chapter.id] || 0;
      const unlocked = meta.stars >= chapter.unlockStars;
      const [left, top] = positions[chapter.id] || [50, 50];
      const themeIcon = chapter.theme === 'winter' ? '❄' : chapter.theme === 'spring' ? '🌸' : '🍂';
      const starMarkup = [0, 1, 2].map((i) => `<span class="${i < stars ? 'on' : ''}">★</span>`).join('');
      return `<button type="button" class="campaign-node ${unlocked ? '' : 'locked'} ${stars > 0 ? 'completed' : ''} ${chapter.id === selected.id ? 'selected' : ''}" style="left:${left}%;top:${top}%" data-campaign-node="${chapter.id}" aria-label="${chapter.name}">
        <span>${themeIcon}</span>
        <span class="campaign-node-stars">${starMarkup}</span>
        <span class="campaign-node-name">${chapter.subtitle}</span>
      </button>`;
    }).join('') + `<button type="button" class="campaign-node campaign-node-legend" style="left:86%;top:68%" data-legend-entry aria-label="校园传说 ${LEGENDS.length} 关">
      <span>✦</span>
      <span class="campaign-node-name">校园传说 ${LEGENDS.length} 关</span>
    </button>`;
    this.renderCampaignDetail(meta, selected);
    const ownedPerks = PERKS.filter((perk) => meta.perks[perk.id]).length;
    if (this.el.perkSummary) this.el.perkSummary.textContent = `${ownedPerks}/${PERKS.length} 已启用`;
    this.el.perkList.innerHTML = PERKS.map((perk) => {
      const owned = Boolean(meta.perks[perk.id]);
      return `<div class="perk-row">
        <span class="perk-name">${perk.name}</span>
        <span class="perk-desc">${perk.desc}</span>
        <button type="button" class="mini-btn" data-perk="${perk.id}" ${owned ? 'disabled' : ''}>${owned ? '已拥有' : `${perk.cost} 贡献`}</button>
      </div>`;
    }).join('');
  }

  renderMiniMap(mapId) {
    const map = MAPS[mapId];
    if (!map || !map.path?.length) return '';
    const xs = map.path.map((point) => point[0]);
    const zs = map.path.map((point) => point[1]);
    const minX = Math.min(...xs) - 1;
    const maxX = Math.max(...xs) + 1;
    const minZ = Math.min(...zs) - 1;
    const maxZ = Math.max(...zs) + 1;
    const width = 78;
    const height = 48;
    const scale = Math.min(width / (maxX - minX), height / (maxZ - minZ));
    const ox = (width - (maxX - minX) * scale) / 2;
    const oz = (height - (maxZ - minZ) * scale) / 2;
    const point = ([x, z]) => `${(ox + (x - minX) * scale).toFixed(1)},${(oz + (z - minZ) * scale).toFixed(1)}`;
    const route = map.path.map(point).join(' ');
    const pads = map.pads.map((pad) => `<circle cx="${(ox + (pad.x - minX) * scale).toFixed(1)}" cy="${(oz + (pad.z - minZ) * scale).toFixed(1)}" r="1.15" />`).join('');
    return `<svg viewBox="0 0 ${width} ${height}" aria-hidden="true"><polyline points="${route}" /><g>${pads}</g></svg>`;
  }

  threatTypes(key, boss, customWaves = null) {
    const types = new Set();
    const chapter = CHAPTERS.find((item) => item.id === key) || null;
    const pool = chapter ? new Set(CHAPTER_ENEMY_POOLS[chapter.id] || []) : null;
    const resolve = (type) => {
      if (!pool || pool.has(type) || ENEMY_TYPES[type]?.boss) return type;
      const candidates = ENEMY_PACING_FALLBACK[type] || ['late'];
      return candidates.find((id) => pool.has(id)) || 'late';
    };
    if (customWaves) {
      for (const wave of customWaves) {
        for (const group of wave.groups || []) {
          if (group.type !== 'boss') types.add(group.type);
        }
      }
    } else {
      const profile = LEVEL_WAVE_PROFILES[key] || null;
      for (const wave of WAVES) {
        for (const group of wave.groups) {
          if (group.type === 'boss') continue;
          types.add(resolve(profile?.replace?.[group.type] || group.type));
        }
      }
      for (const groups of Object.values(profile?.extra || {})) {
        for (const group of groups) types.add(resolve(group.type));
      }
      for (const group of LEVEL_ELITES[key]?.groups || []) types.add(resolve(group.type));
    }
    const ordered = [...types].sort((a, b) => {
      const ai = THREAT_PRIORITY.indexOf(a);
      const bi = THREAT_PRIORITY.indexOf(b);
      return (ai < 0 ? 99 : ai) - (bi < 0 ? 99 : bi);
    });
    const selected = ordered.slice(0, 6);
    if (boss && ENEMY_TYPES[boss]) selected.push(boss);
    return selected;
  }

  threatSummary(key, boss, customWaves = null) {
    return this.threatTypes(key, boss, customWaves)
      .map((type) => ENEMY_TYPES[type]?.name || type)
      .join(' · ');
  }

  renderCampaignDetail(meta, chapter) {
    const stars = meta.chapterStars[chapter.id] || 0;
    const unlocked = meta.stars >= chapter.unlockStars;
    const mapName = MAPS[chapter.mapId]?.name || '';
    const difficulty = DIFFICULTIES[chapter.difficulty]?.name || '标准';
    const goals = (LEVEL_OBJECTIVES[chapter.id] || []).slice(1).map((objective) => objective.text).join(' · ');
    const record = meta.records?.[chapter.id];
    const recordText = record ? `最佳 ★${record.stars} · ${formatTime(record.time)}` : '暂无通关记录';
    const nextChapter = CHAPTERS[CHAPTERS.findIndex((item) => item.id === chapter.id) + 1];
    const nextNeed = nextChapter ? Math.max(0, nextChapter.unlockStars - meta.stars) : 0;
    const paceNote = nextChapter
      ? nextNeed > 0 ? `再拿 ${nextNeed}★ 解锁下一章` : '下一章已解锁'
      : '通关本章完成校园战役';
    this.el.campaignDetail.innerHTML = `<div class="campaign-detail-copy">
      <b>${chapter.name} · ${chapter.subtitle}</b>
      <span>${mapName} · ${difficulty}难度 · ${stars > 0 ? `★${stars}` : '未通关'} · ${recordText}</span>
      <small>${goals} · ${paceNote}</small>
      <div class="campaign-threats"><b>敌情</b>${this.threatTypes(chapter.id, chapter.finalBoss || 'boss').map((type) => `<span class="legend-threat-chip"><img class="threat-thumb" src="assets/image/thumbs/enemy-${type}.png" alt=""><em>${ENEMY_TYPES[type]?.name || type}</em></span>`).join('')}</div>
    </div>
    <div class="campaign-mini-wrap">${this.renderMiniMap(chapter.mapId)}</div>
    <button type="button" class="mini-btn" data-start-campaign="${chapter.id}" ${unlocked ? '' : 'disabled'}>${unlocked ? '进入' : `还需 ${Math.max(0, chapter.unlockStars - meta.stars)} ★`}</button>`;
  }

  haptic(pattern = 12) {
    try {
      if (navigator.vibrate) navigator.vibrate(pattern);
    } catch (error) {
      // Haptics are optional.
    }
  }

  enterPhotoMode() {
    this.game.setPaused(true);
    this.photoMode = true;
    document.body.classList.add('photo-mode');
    this.el.pauseModal.classList.add('hidden');
    this.el.settingsModal.classList.add('hidden');
    this.el.campaignModal.classList.add('hidden');
    this.el.legendModal.classList.add('hidden');
    this.el.heroModal.classList.add('hidden');
    this.el.archiveModal.classList.add('hidden');
    this.el.tutorialModal.classList.add('hidden');
    this.el.heroCard.classList.add('hidden');
    this.el.heroSkillBtn.classList.add('hidden');
    this.el.objectivePopover.classList.add('hidden');
    this.el.photoOverlay.classList.remove('hidden');
  }

  exitPhotoMode() {
    this.photoMode = false;
    document.body.classList.remove('photo-mode');
    this.el.photoOverlay.classList.add('hidden');
    this.showPause(true);
  }

  async capturePhotoBlob() {
    const game = this.game;
    game.renderer.render(game.scene, game.camera);
    return new Promise((resolve) => {
      game.renderer.domElement.toBlob((blob) => resolve(blob), 'image/png');
    });
  }

  async savePhoto() {
    const blob = await this.capturePhotoBlob();
    if (!blob) {
      this.toast('截图失败，请用系统截屏', 'warn');
      return;
    }
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'hongguoyuan.png';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    this.haptic(10);
    this.toast('画面已保存', 'good');
  }

  async sharePhoto() {
    const blob = await this.capturePhotoBlob();
    if (!blob) return;
    const file = new File([blob], 'hongguoyuan.png', { type: 'image/png' });
    try {
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: '红果园保卫战',
          text: '我的红果园防线。',
          files: [file],
        });
        return;
      }
      if (navigator.share) {
        await navigator.share({ title: '红果园保卫战', text: '我的红果园防线。' });
        return;
      }
      await this.savePhoto();
    } catch (error) {
      this.toast('分享已取消', 'info');
    }
  }

  async shareResult() {
    const data = this.lastResult;
    const text = data
      ? `我在《红果园保卫战》守住了 ${data.wavesCleared}/${data.totalWaves} 波，击败 ${data.kills} 个敌人，获得 ${data.coinsEarned} 银杏币。`
      : '红果园保卫战 · 秋日守卫';
    try {
      if (navigator.share) {
        await navigator.share({ title: '红果园保卫战', text });
        return;
      }
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(text);
        this.toast('战绩已复制', 'good');
        return;
      }
      this.toast(text, 'info');
    } catch (error) {
      this.toast('分享已取消', 'info');
    }
  }

  openPrivacy() {
    this.el.privacyModal.classList.remove('hidden');
    this.resetModalScroll('privacyModal');
  }

  closePrivacy() {
    this.el.privacyModal.classList.add('hidden');
  }

  refreshTapStatus(status = this.tap?.status) {
    const state = status && typeof status === 'object' ? status : {};
    const available = Boolean(state.available);
    const configured = state.configured !== false;
    const loggedIn = Boolean(state.loggedIn);
    const loggingIn = Boolean(state.loggingIn);
    const chip = this.el.tapStatusChip;
    const pending = this.tap?.pendingSummary?.() || { total: 0 };
    const complianceRequired = available && configured && state.complianceRequired === true;
    const compliancePassed = Boolean(state.compliancePassed);
    const gate = this.el.complianceGate;
    if (gate) {
      const showGate = complianceRequired && !compliancePassed;
      gate.classList.toggle('hidden', !showGate);
      if (showGate) {
        const inFlight = Boolean(state.complianceInFlight);
        const loggedIn = Boolean(state.loggedIn);
        let statusText;
        if (inFlight) statusText = '正在实名认证…';
        else if (state.complianceMessage) statusText = state.complianceMessage;
        else if (!loggedIn) statusText = '请先登录 TapTap';
        else statusText = '登录成功，请完成实名认证';
        if (this.el.complianceStatus) this.el.complianceStatus.textContent = statusText;
        if (this.el.complianceActionBtn) {
          this.el.complianceActionBtn.textContent = !loggedIn
            ? 'TapTap 登录'
            : inFlight ? '认证中…' : '开始实名认证';
          this.el.complianceActionBtn.disabled = inFlight;
        }
      }
    }
    if (chip) {
      chip.classList.toggle('hidden', !available);
      chip.classList.toggle('online', loggedIn);
      let text = 'TapTap 登录';
      let sub = '同步成就';
      if (!configured) {
        text = 'TapTap 未配置';
        sub = '见设置';
      } else if (loggingIn) {
        text = '正在登录…';
        sub = 'TapTap';
      } else if (loggedIn) {
        text = state.name || '已登录 TapTap';
        sub = pending.total > 0 ? `${pending.total} 项待同步` : '成就已同步';
      }
      if (this.el.tapStatusText) this.el.tapStatusText.textContent = text;
      if (this.el.tapStatusSub) this.el.tapStatusSub.textContent = sub;
      chip.title = state.initError || (loggedIn ? 'TapTap 已登录 · 点击查看成就' : '登录 TapTap 并同步成就');
      chip.disabled = !configured;
    }
    if (this.el.tapSettingsStatus) {
      let text;
      if (!available) text = '仅本机成就 · 当前环境不支持登录';
      else if (!configured) text = '未配置 Client Token';
      else if (loggingIn) text = '正在登录 TapTap…';
      else if (loggedIn) {
        text = `${state.name || '已登录'} · ${pending.total > 0 ? `${pending.total} 项待同步` : '成就已同步'}`;
      } else {
        text = state.initError || '未登录 · 成就只保存在本机';
      }
      this.el.tapSettingsStatus.textContent = text;
    }
    if (this.el.tapLoginBtn) {
      this.el.tapLoginBtn.classList.toggle('hidden', !available || !configured || loggedIn);
      this.el.tapLoginBtn.disabled = loggingIn;
    }
    if (this.el.tapShowBtn) this.el.tapShowBtn.disabled = !available || !configured;
    if (this.el.tapLogoutBtn) this.el.tapLogoutBtn.classList.toggle('hidden', !loggedIn);
  }

  openSettings(fromPause = false) {
    this.settingsReturnToPause = Boolean(fromPause);
    if (fromPause) this.el.pauseModal.classList.add('hidden');
    this.applySettingsToControls();
    this.refreshTapStatus();
    this.el.settingsModal.classList.remove('hidden');
    this.resetModalScroll('settingsModal');
  }

  closeSettings() {
    this.el.settingsModal.classList.add('hidden');
    if (this.settingsReturnToPause && this.game.paused) {
      this.el.pauseModal.classList.remove('hidden');
    }
    this.settingsReturnToPause = false;
  }

  nextCampaignChapter() {
    return pickNextCampaignChapter(loadMeta(), CHAPTERS);
  }

  restartFromTitle() {
    const run = this.savedRun;
    if (!run) {
      this.savedRun = null;
      this.game.startGame();
      return;
    }
    const level = run.levelId ? LEGENDS.find((item) => item.id === run.levelId) || null : null;
    const chapter = !level && run.chapterId ? CHAPTERS.find((item) => item.id === run.chapterId) || null : null;
    this.savedRun = null;
    this.game.startGame({
      level,
      chapter,
      mapId: run.mapId,
      challenge: run.challenge || null,
      difficulty: run.difficulty,
    });
  }

  refreshTitleActions() {
    const run = this.savedRun;
    const hasRun = Boolean(run);
    const meta = loadMeta();
    const tutorialPending = !hasRun && !meta.tutorialLevelDone;
    this.el.playBtnText.textContent = hasRun ? '继续本关' : tutorialPending ? '新手教学' : '开始守卫';
    this.el.playBtn.title = hasRun
      ? '继续上次未完成的关卡'
      : tutorialPending
        ? '新手教学 · 1 分钟学会建塔、开波与升级'
        : '从下一关开始校园战役';
    this.el.playBtn.setAttribute('aria-label', this.el.playBtn.title);
    this.el.newGameBtn.classList.toggle('hidden', !hasRun);
    this.el.titleProgress.classList.remove('hidden');
    if (hasRun) {
      const wave = Math.max(1, (Number(run.waveIndex) || 0) + 1);
      const hp = Math.max(0, Math.round(Number(run.hp) || 0));
      const difficulty = DIFFICULTIES[run.difficulty]?.name || DIFFICULTIES.normal.name;
      const chapter = CHAPTERS.find((item) => item.id === run.chapterId)?.name;
      const legend = LEGENDS.find((item) => item.id === run.levelId)?.name;
      const mapName = MAPS[run.mapId]?.name || MAPS.siyuan.name;
      const mode = run.endless
        ? '无尽晚自习'
        : run.challenge
          ? (run.challenge.type === 'daily' ? '每日挑战' : '每周挑战')
          : legend
            ? `${legend} · 校园传说`
            : chapter || `${mapName} · 自由守卫`;
      this.el.titleProgress.textContent = `继续 · ${mode} · 第 ${wave} 波前 · ${difficulty} · 耐久 ${hp}/${GAME.coreHp}`;
    } else if (tutorialPending) {
      this.el.titleProgress.textContent = '接下来 · 新手教学 · 1 分钟学会建塔、开波与升级，不计入战绩';
    } else {
      const next = this.nextCampaignChapter();
      this.el.titleProgress.textContent = next
        ? `接下来 · 第 ${CHAPTERS.findIndex((item) => item.id === next.id) + 1} 章 ${next.name} · ${next.subtitle}`
        : '主线已通关 · 试试每日挑战、校园传说或无尽晚自习';
    }
  }

  onKeyDown(event) {
    const key = event.key.toLowerCase();
    if (this.photoMode) {
      if (key === 'escape') {
        this.exitPhotoMode();
        event.preventDefault();
      }
      return;
    }
    if (!this.el.privacyModal.classList.contains('hidden')) {
      if (key === 'escape') {
        this.closePrivacy();
        event.preventDefault();
      }
      return;
    }
    if (!this.el.challengeModal.classList.contains('hidden')) {
      if (key === 'escape') {
        this.closeChallenge();
        event.preventDefault();
      }
      return;
    }
    if (!this.el.tutorialModal.classList.contains('hidden')) {
      if (key === 'escape' || key === 'enter') {
        this.closeTutorial();
        event.preventDefault();
      }
      return;
    }
    if (!this.el.archiveModal.classList.contains('hidden')) {
      if (key === 'escape') {
        this.closeArchive();
        event.preventDefault();
      }
      return;
    }
    if (!this.el.heroModal.classList.contains('hidden')) {
      if (key === 'escape') {
        this.closeHeroModal();
        event.preventDefault();
      }
      return;
    }
    if (!this.el.legendModal.classList.contains('hidden')) {
      if (key === 'escape') {
        this.closeLegend();
        event.preventDefault();
      }
      return;
    }
    if (!this.el.campaignModal.classList.contains('hidden')) {
      if (key === 'escape') {
        this.closeCampaign();
        event.preventDefault();
      }
      return;
    }
    if (!this.el.settingsModal.classList.contains('hidden')) {
      if (key === 'escape') {
        this.closeSettings();
        event.preventDefault();
      }
      return;
    }
    if (key === 'escape') {
      if (!this.el.objectivePopover.classList.contains('hidden')) {
        this.el.objectivePopover.classList.add('hidden');
        event.preventDefault();
        return;
      }
      if (!this.el.helpModal.classList.contains('hidden')) {
        this.closeHelp();
        event.preventDefault();
        return;
      }
      if (!this.el.resultModal.classList.contains('hidden')) return;
      if (this.game.phase === 'prep' || this.game.phase === 'wave') {
        this.game.togglePause();
        event.preventDefault();
      }
      return;
    }
    if (key === 'p') {
      if (this.game.phase === 'prep' || this.game.phase === 'wave') {
        this.game.togglePause();
        event.preventDefault();
      }
      return;
    }
    if (key === 'n' || key === ' ') {
      if (this.game.phase === 'prep') {
        this.game.startWave();
        this.sync(true);
        event.preventDefault();
      }
      return;
    }
    if (key === 'q') {
      if (this.game.phase === 'prep' || this.game.phase === 'wave') {
        this.game.useHeroSkill();
        this.sync(true);
        event.preventDefault();
      }
      return;
    }
    if (key === 'e') {
      if (this.game.phase === 'prep' || this.game.phase === 'wave') {
        this.game.useHeroUltimate();
        this.sync(true);
        event.preventDefault();
      }
      return;
    }
    if (key === 'r') {
      if (this.game.phase === 'wave') {
        this.game.useAbility();
        this.sync(true);
        event.preventDefault();
      }
      return;
    }
    if (key === '1' || key === '2' || key === '3') {
      if (!this.selectedPad || this.el.buildPanel.classList.contains('hidden')) return;
      const types = Object.keys(TOWER_TYPES);
      const typeId = types[Number(key) - 1];
      if (typeId) {
        this.game.buildAt(this.selectedPad.index, typeId);
        this.sync(true);
      }
    }
  }

  toggleSound() {
    this.sfx.unlock();
    this.sfx.toggleMuted();
    this.updateSoundUI();
    if (!this.sfx.muted) this.sfx.click();
  }

  updateSoundUI() {
    const content = icon(this.sfx.muted ? 'muted' : 'sound');
    this.el.soundBtn.innerHTML = content;
    this.el.titleSoundBtn.innerHTML = content;
    this.el.soundBtn.classList.toggle('muted', this.sfx.muted);
    this.el.titleSoundBtn.classList.toggle('muted', this.sfx.muted);
  }

  exitToTitle() {
    this.sfx?.unlock?.();
    this.closeHelp();
    this.closeSettings?.();
    this.closeCampaign();
    this.closeLegend();
    this.closeHeroModal();
    this.closeArchive();
    this.el.pauseModal.classList.add('hidden');
    this.el.resultModal.classList.add('hidden');
    this.el.buildPanel.classList.add('hidden');
    this.el.towerPanel.classList.add('hidden');
    this.game.exitToTitle();
    this.savedRun = loadSavedRun();
    this.showTitle();
    this.refreshTitleActions();
  }

  showTitle() {
    this.sfx?.setMusicMode?.('title');
    this.refreshHeroLabels();
    this.refreshTitleDashboard();
    this.el.titleScreen.classList.remove('hidden');
    this.el.hud.classList.add('hidden');
    this.el.dock.classList.add('hidden');
    this.el.buildPanel.classList.add('hidden');
    this.el.towerPanel.classList.add('hidden');
    this.el.pauseModal.classList.add('hidden');
    this.el.resultModal.classList.add('hidden');
    this.el.tutorialCoach?.classList.add('hidden');
    document.body.classList.remove('tutorial-active');
    this.el.helpModal.classList.add('hidden');
    this.el.settingsModal.classList.add('hidden');
    this.el.campaignModal.classList.add('hidden');
    this.el.legendModal.classList.add('hidden');
    this.el.heroModal.classList.add('hidden');
    this.el.heroCard.classList.add('hidden');
    this.el.heroSkillBtn.classList.add('hidden');
    this.el.heroUltimateBtn?.classList.add('hidden');
    this.el.abilityBtn?.classList.add('hidden');
    this.el.photoOverlay.classList.add('hidden');
    document.body.classList.remove('sheet-open');
    document.body.classList.remove('photo-mode');
    this.photoMode = false;
  }

  hideTitle() {
    this.el.titleScreen.classList.add('hidden');
    this.el.helpModal.classList.add('hidden');
    this.el.settingsModal.classList.add('hidden');
    this.el.campaignModal.classList.add('hidden');
    this.el.legendModal.classList.add('hidden');
    this.el.heroModal.classList.add('hidden');
    this.el.archiveModal.classList.add('hidden');
    this.el.tutorialModal.classList.add('hidden');
  }

  hideOverlays() {
    this.el.pauseModal.classList.add('hidden');
    this.el.resultModal.classList.add('hidden');
    this.el.toasts.innerHTML = '';
    this.el.tutorialCoach?.classList.add('hidden');
    document.body.classList.remove('tutorial-active');
    this.el.helpModal.classList.add('hidden');
    this.el.settingsModal.classList.add('hidden');
    this.el.campaignModal.classList.add('hidden');
    this.el.legendModal.classList.add('hidden');
    this.el.heroModal.classList.add('hidden');
    this.el.heroCard.classList.add('hidden');
    this.el.heroSkillBtn.classList.add('hidden');
    this.el.heroUltimateBtn?.classList.add('hidden');
    this.el.abilityBtn?.classList.add('hidden');
    this.el.photoOverlay.classList.add('hidden');
    document.body.classList.remove('photo-mode');
    this.photoMode = false;
    this.helpReturnToPause = false;
    this.sheetPauseOwned = false;
    this.settingsReturnToPause = false;
  }

  showHUD(show) {
    this.el.hud.classList.toggle('hidden', !show);
  }

  showPause(show) {
    this.el.pauseModal.classList.toggle('hidden', !show);
    if (show) {
      this.sheetPauseOwned = false;
      this.el.helpModal.classList.add('hidden');
      this.el.settingsModal.classList.add('hidden');
      const objectives = this.game.objectivesForRun() || [];
      this.el.pauseObjectives.innerHTML = objectives.map((objective) => `<span>${objective.text}</span>`).join('');
      this.el.pauseObjectives.classList.toggle('hidden', objectives.length === 0);
    }
  }

  openHelp(fromPause) {
    this.helpReturnToPause = !!fromPause;
    if (fromPause) this.el.pauseModal.classList.add('hidden');
    this.el.helpModal.classList.remove('hidden');
    this.resetModalScroll('helpModal');
  }

  closeHelp() {
    this.el.helpModal.classList.add('hidden');
    if (this.helpReturnToPause && this.game.paused) {
      this.el.pauseModal.classList.remove('hidden');
    }
    this.helpReturnToPause = false;
    this.sheetPauseOwned = false;
  }

  pauseForSheet() {
    if (this.game.phase !== 'wave' || this.game.paused || this.sheetPauseOwned) return;
    this.sheetPauseOwned = true;
    this.game.setPaused(true, true);
  }

  resumeFromSheet() {
    if (!this.sheetPauseOwned) return;
    this.sheetPauseOwned = false;
    if (this.game.paused) this.game.setPaused(false, true);
  }

  showBuildPanel(pad) {
    this.pauseForSheet();
    this.selectedPad = pad;
    this.currentTower = null;
    this.el.towerPanel.classList.add('hidden');
    this.el.buildPanel.classList.remove('hidden');
    document.body.classList.add('sheet-open');
    const nextUnlock = this.game.nextTowerUnlock?.();
    this.el.waveHint.textContent = nextUnlock
      ? `选择一座塔开始布防 · ${nextUnlock.stars}★ 解锁${nextUnlock.name}`
      : '选择一座塔开始布防';
    this.sync(true);
  }

  showTowerPanel(tower) {
    this.pauseForSheet();
    this.selectedPad = tower.pad;
    this.currentTower = tower;
    this.el.buildPanel.classList.add('hidden');
    this.el.towerPanel.classList.remove('hidden');
    document.body.classList.add('sheet-open');
    this.fillTowerPanel(tower);
    this.sync(true);
  }

  refreshTowerPanel(tower) {
    this.currentTower = tower;
    this.fillTowerPanel(tower);
    this.sync(true);
  }

  fillTowerPanel(tower) {
    const info = tower.getInfo();
    this.el.towerName.textContent = info.name;
    this.el.towerThumb.src = `assets/image/thumbs/tower-${tower.typeId}.png`;
    this.el.towerDot.style.background = info.accent;
    this.el.towerDot.style.boxShadow = `0 0 10px ${info.accent}aa`;
    this.el.towerLevel.textContent = `Lv.${info.level}`;
    this.el.towerDesc.textContent = info.desc;
    this.el.statDamage.textContent = info.support ? '—' : Math.round(info.stats.damage);
    this.el.statRange.textContent = (info.support ? info.stats.auraRange : info.stats.range).toFixed(1);
    this.el.statRate.textContent = info.support ? '光环' : `${info.stats.rate.toFixed(2)}s`;
    if (tower.typeId === 'ginkgo') {
      this.el.statExtra.textContent = `减速 ${Math.round(info.stats.slow * 100)}%`;
    } else if (tower.typeId === 'bell') {
      this.el.statExtra.textContent = `范围 ${info.stats.splash.toFixed(1)}`;
    } else if (tower.typeId === 'canteen') {
      this.el.statExtra.textContent = `圈 ${info.stats.splash.toFixed(1)} · 慢 ${Math.round(info.stats.slow * 100)}%`;
    } else if (tower.typeId === 'stadium') {
      this.el.statExtra.textContent = `圈 ${info.stats.splash.toFixed(1)} · 推 ${info.stats.push.toFixed(1)}`;
    } else if (tower.typeId === 'lab') {
      this.el.statExtra.textContent = `链${info.stats.chain || 2}`;
    } else if (tower.typeId === 'library') {
      this.el.statExtra.textContent = `+${Math.round(info.stats.rangeBoost * 100)}% 射程 · +${Math.round(info.stats.rateBoost * 100)}% 速`;
    } else {
      this.el.statExtra.textContent = '单体高速';
    }
    this.el.statExtra.title = this.el.statExtra.textContent;
    const targetRow = this.el.targetModes.closest('.target-row');
    if (targetRow) targetRow.classList.toggle('hidden', info.support);
    if (this.el.targetModeLabel) {
      this.el.targetModeLabel.textContent = {
        first: '最前', last: '最后', strong: '最强', close: '最近',
      }[info.targetMode] || '最前';
    }
    const hasBranches = info.level >= 3 && info.branches.length > 0;
    this.el.branchRow.classList.toggle('hidden', !hasBranches);
    if (hasBranches) {
      this.el.branchButtons.innerHTML = info.branches.map((branch) => {
        const active = info.branch?.id === branch.id;
        return `<button type="button" data-branch="${branch.id}" class="${active ? 'active' : ''}" title="${branch.desc}" aria-label="${branch.name}：${branch.desc}" ${active ? 'disabled' : ''}>
          <span class="branch-icon">${icon('branch-' + branch.id)}</span>
          <span class="branch-copy"><b>${branch.name}</b><em>${branch.short || branch.tag}</em></span>
        </button>`;
      }).join('');
    }
    this.el.upgradeBtn.classList.toggle('hidden', info.maxed);
    this.el.maxNote.classList.toggle('hidden', !info.maxed || hasBranches);
    if (info.branch) this.el.towerDesc.textContent = `${info.branch.name} · ${info.branch.short || info.branch.tag}`;
    if (!info.maxed) {
      const currentDps = !info.support && info.stats.rate ? info.stats.damage / info.stats.rate : 0;
      const nextDps = !info.support && info.nextStats?.rate ? info.nextStats.damage / info.nextStats.rate : 0;
      let preview = '';
      if (currentDps > 0 && nextDps > 0 && Math.round(currentDps) !== Math.round(nextDps)) {
        preview = ` · 秒伤 ${Math.round(currentDps)}→${Math.round(nextDps)}`;
      } else {
        const currentRange = info.support ? info.stats.auraRange : info.stats.range;
        const nextRange = info.support ? info.nextStats?.auraRange : info.nextStats?.range;
        if (Number.isFinite(currentRange) && Number.isFinite(nextRange) && Math.abs(nextRange - currentRange) > 0.01) {
          preview = ` · 范围 ${currentRange.toFixed(1)}→${nextRange.toFixed(1)}`;
        }
      }
      this.el.upgradeText.textContent = info.level + 1 === 3 && info.branches.length
        ? '升级 Lv.3 · 分支'
        : `升级至 Lv.${info.level + 1}`;
      this.el.upgradeCost.textContent = `${info.upgradeCost} 银杏币${preview}`;
      this.el.upgradeBtn.disabled = this.game.coins < info.upgradeCost;
    }
    this.el.sellBtn.classList.toggle('full', info.maxed);
    this.el.sellBtn.classList.toggle('solo', info.maxed);
    this.el.sellValue.textContent = `+${info.sellValue}`;
    const mode = info.targetMode || 'first';
    this.el.targetModes.querySelectorAll('button[data-mode]').forEach((button) => {
      button.classList.toggle('active', button.dataset.mode === mode);
    });
  }

  clearSelection() {
    this.resumeFromSheet();
    this.selectedPad = null;
    this.currentTower = null;
    this.el.buildPanel.classList.add('hidden');
    this.el.towerPanel.classList.add('hidden');
    document.body.classList.remove('sheet-open');
    this.el.waveHint.textContent = '点击发光的塔位建造防御塔';
  }

  flashScreen(color = 'radial-gradient(circle, transparent 35%, rgba(228, 111, 90, 0.36))') {
    if (this.settings?.reduceMotion) return;
    const el = this.el.screenFlash;
    if (!el) return;
    el.style.background = color;
    el.classList.remove('active');
    void el.offsetWidth;
    el.classList.add('active');
  }

  celebrate(count = 18) {
    if (!this.el.celebrateLayer) return;
    for (let i = 0; i < count; i++) {
      const star = document.createElement('span');
      star.className = 'celebrate-star';
      star.textContent = i % 3 === 0 ? '✦' : '★';
      star.style.left = `${18 + Math.random() * 64}%`;
      star.style.top = `${42 + Math.random() * 22}%`;
      star.style.setProperty('--dx', `${(Math.random() - 0.5) * 240}px`);
      star.style.setProperty('--dy', `${-80 - Math.random() * 180}px`);
      star.style.animationDelay = `${i * 0.025}s`;
      star.style.fontSize = `${12 + Math.random() * 14}px`;
      this.el.celebrateLayer.appendChild(star);
      setTimeout(() => star.remove(), 1800);
    }
  }

  toast(text, tone = 'info') {
    const item = document.createElement('div');
    item.className = `toast ${tone}`;
    item.textContent = text;
    this.el.toasts.appendChild(item);
    while (this.el.toasts.children.length > 3) {
      this.el.toasts.firstElementChild.remove();
    }
    setTimeout(() => item.remove(), 2700);
  }

  floatText(position, text, kind = '') {
    if (this.el.floaters.children.length > 16) {
      this.el.floaters.firstElementChild?.remove();
    }
    const projected = position.clone().project(this.game.camera);
    if (projected.z > 1 || projected.z < -1) return;
    const x = (projected.x * 0.5 + 0.5) * window.innerWidth + (Math.random() - 0.5) * 18;
    const y = (-projected.y * 0.5 + 0.5) * window.innerHeight;
    if (x < -40 || x > window.innerWidth + 40 || y < -40 || y > window.innerHeight + 40) return;
    const item = document.createElement('span');
    item.className = `floater ${kind}`;
    item.textContent = text;
    item.style.left = `${x}px`;
    item.style.top = `${y}px`;
    this.el.floaters.appendChild(item);
    item.addEventListener('animationend', () => item.remove(), { once: true });
    setTimeout(() => item.remove(), 1300);
  }

  showResult(kind, data) {
    const won = kind === 'win';
    this.lastResult = data;
    this.el.resultCampaignBtn.textContent = '校园战役';
    this.el.resultBadge.textContent = won ? (data.newRecord ? '守卫成功 · 新纪录' : '守卫成功') : '防线失守';
    this.el.resultBadge.classList.toggle('lose', !won);
    this.el.resultTitle.textContent = won
      ? data.level === '思源广场 · 期末加时赛'
        ? '加时赛通过了'
        : data.level ? '校园传说守住了' : '思源楼守住了'
      : '思源楼失守';
    if (data.level) {
      this.el.resultSub.textContent = won
        ? `${data.level} · ★${data.levelBest} · 校园贡献 +${data.levelPoints}${data.bestRecord ? ` · 最佳 ${formatTime(data.bestRecord.time)}` : ''}`
        : `${data.level}失守 · 换一种布防再试一次。`;
    } else if (data.chapter) {
      this.el.resultSub.textContent = won
        ? `${data.chapter} · ★${data.chapterBest} · 校园贡献 +${data.chapterPoints}${data.bestRecord ? ` · 最佳 ${formatTime(data.bestRecord.time)}` : ''}`
        : `${data.chapter}失守 · 调整布防后再来一次。`;
    } else {
      this.el.resultSub.textContent = won
        ? '银杏叶落了一地，期末周终于退去。'
        : '再布一次防线吧，这一次会守得更久。';
    }
    this.el.resultNgPlusBtn.classList.toggle('hidden', !won);
    if (won) {
      const round = (this.game.ngPlus || 0) + 1;
      this.el.resultNgPlusBtn.textContent = `进阶再战 · 第 ${round} 轮`;
      this.el.resultNgPlusBtn.title = '敌人更强，保留熟练度再守一轮';
    }
    this.nextResultTarget = null;
    if (won && this.game.chapter) {
      const index = CHAPTERS.findIndex((chapter) => chapter.id === this.game.chapterId);
      const next = CHAPTERS[index + 1];
      const meta = loadMeta();
      if (next && meta.stars >= next.unlockStars) {
        this.nextResultTarget = { kind: 'chapter', id: next.id, name: next.name };
      } else if (next) {
        this.el.resultSub.textContent += ` · 再拿 ${next.unlockStars - meta.stars}★ 解锁下一章`;
      }
    } else if (won && this.game.level && !this.game.challenge) {
      const index = LEGENDS.findIndex((level) => level.id === this.game.levelId);
      const next = LEGENDS[index + 1];
      if (next) this.nextResultTarget = { kind: 'legend', id: next.id, name: next.name };
    }
    this.el.resultNextBtn.classList.toggle('hidden', !this.nextResultTarget);
    if (this.nextResultTarget) {
      this.el.resultNextBtn.textContent = '下一关';
      this.el.resultNextBtn.title = `下一关 · ${this.nextResultTarget.name}`;
    }
    if (data.tutorial) {
      this.el.resultBadge.textContent = won ? '教学完成' : '教学未完成';
      this.el.resultTitle.textContent = won ? '新手教学完成' : '再试一次';
      this.el.resultSub.textContent = won
        ? '建塔、开波、升级都学会了。开始正式战役吧！'
        : '教学不计入失败记录，再试一次就好。';
      this.el.resultNgPlusBtn.classList.add('hidden');
      this.el.resultNextBtn.classList.add('hidden');
      this.el.resultCampaignBtn.textContent = '开始正式战役';
    }
    this.el.resultStars.innerHTML = [0, 1, 2].map((i) =>
      `<span class="star ${i < data.rating ? 'on' : ''}">★</span>`).join('');
    const objectives = Array.isArray(data.objectives) ? data.objectives : [];
    this.el.resultObjectives.classList.toggle('hidden', objectives.length === 0);
    this.el.resultObjectives.innerHTML = objectives.map((objective) => (
      `<span class="result-objective ${objective.done ? 'done' : 'missed'}">${objective.done ? '✓' : '×'} ${objective.text}</span>`
    )).join('');
    this.el.resultWaves.textContent = data.endless
      ? `${data.wavesCleared} 波`
      : `${data.wavesCleared} / ${data.totalWaves}`;
    this.el.resultKills.textContent = String(data.kills);
    this.el.resultLeaks.textContent = String(data.leaked);
    this.el.resultCoins.textContent = String(data.coinsEarned);
    this.el.resultTime.textContent = formatTime(data.elapsed);
    this.el.buildPanel.classList.add('hidden');
    this.el.towerPanel.classList.add('hidden');
    this.el.hud.classList.add('hidden');
    document.body.classList.remove('sheet-open');
    this.sheetPauseOwned = false;
    this.el.resultModal.classList.remove('hidden');
    this.el.pauseModal.classList.add('hidden');
    this.el.dock.classList.add('hidden');
    this.el.heroCard.classList.add('hidden');
    this.el.heroSkillBtn.classList.add('hidden');
  }

  syncTowerUnlocks() {
    if (!this.game || !this.el.towerCards) return;
    const active = Boolean(this.game.towerLockActive);
    for (const [typeId, btn] of Object.entries(this.towerCardEls)) {
      const locked = active && !this.game.isTowerAvailable(typeId);
      btn.classList.toggle('locked', locked);
      btn.setAttribute('aria-disabled', locked ? 'true' : 'false');
      const badge = btn.querySelector('.tc-lock');
      if (badge) {
        badge.hidden = !locked;
        const label = badge.querySelector('em');
        if (label) label.textContent = `${this.game.towerUnlockStars?.[typeId] || 0}★ 解锁`;
      }
      btn.title = locked
        ? `${TOWER_TYPES[typeId].name} · ${this.game.towerUnlockStars?.[typeId] || 0} 星解锁`
        : TOWER_TYPES[typeId].desc;
    }
  }

  sync(force = false) {
    const game = this.game;
    if (game.phase === 'title') {
      this.el.tutorialCoach?.classList.add('hidden');
      return;
    }
    this.syncTowerUnlocks();
    if (game.tutorial) this.syncTutorial();
    else this.el.tutorialCoach?.classList.add('hidden');
    if (this.last.mapId !== game.mapId) {
      this.last.mapId = game.mapId;
      this.minimapGeometry = null;
    }
    const phase = game.phase;
    this.syncHero(force);
    this.syncObjectives(force);

    const hpRatio = Math.max(0, game.hp / game.maxHp);
    if (force || this.last.hp !== game.hp) {
      this.last.hp = game.hp;
      this.el.hpValue.textContent = String(game.hp);
      this.el.hpFill.style.width = `${hpRatio * 100}%`;
      this.el.hpCard.classList.toggle('low', hpRatio <= 0.32);
      document.body.classList.toggle(
        'core-low',
        hpRatio <= 0.32 && (game.phase === 'prep' || game.phase === 'wave') && !game.paused,
      );
    }
    if (force || this.last.coins !== game.coins) {
      const previous = this.last.coins;
      this.last.coins = game.coins;
      this.el.coinValue.textContent = String(game.coins);
      if (previous !== undefined && game.coins > previous) {
        this.el.coinValue.parentElement.classList.add('bump');
        clearTimeout(this.coinTimer);
        this.coinTimer = setTimeout(() => this.el.coinValue.parentElement.classList.remove('bump'), 180);
      }
    }
    if (force || this.last.speed !== game.speed) {
      this.last.speed = game.speed;
      this.el.speedText.textContent = `${game.speed}×`;
      this.el.speedBtn.classList.toggle('active', game.speed > 1);
    }
    if (force || this.last.phase !== phase || this.last.waveIndex !== game.waveIndex) {
      this.last.phase = phase;
      this.last.waveIndex = game.waveIndex;
      const inGame = phase === 'prep' || phase === 'wave';
      this.el.hud.classList.toggle('hidden', !inGame);
      this.el.dock.classList.toggle('hidden', !inGame);
      const n = game.waveIndex + 1;
      const totalWaves = game.waves?.length || GAME.maxWaves;
      this.el.waveLabel.textContent = game.endless
        ? `第 ${n} 波 · 无尽`
        : `第 ${phase === 'won' ? totalWaves : Math.min(n, totalWaves)} / ${totalWaves} 波`;
      if (phase === 'prep') {
        this.el.waveState.textContent = game.waveIndex === 0 ? '准备阶段 · 点击塔位布防' : '布防阶段 · 升级你的防线';
      } else if (phase === 'wave') {
        if (game.wave) {
          const bossId = game.wave.bossType || game.finalBossId;
          const bossName = game.wave.boss && bossId
            ? ENEMY_TYPES[bossId]?.name
            : null;
          this.el.waveState.textContent = bossName
            ? `${bossName} · ${game.wave.tag}`
            : `${game.wave.name} · ${game.wave.tag}`;
        } else {
          this.el.waveState.textContent = '交战中';
        }
      } else if (phase === 'won') {
        this.el.waveState.textContent = '守卫成功';
      } else {
        this.el.waveState.textContent = '思源楼失守';
      }
      this.el.startWaveBtn.classList.toggle('is-waiting', phase === 'wave');
      this.el.startWaveBtn.classList.toggle('final-wave', phase === 'prep' && !game.endless && game.waveIndex === GAME.maxWaves - 1);
      this.el.startWaveBtn.disabled = phase === 'wave';
      this.last.text = null;
    }

    let remaining = 0;
    if (phase === 'wave') {
      if (this.el.autoWaveFill) {
        this.el.autoWaveFill.classList.add('hidden');
        this.el.autoWaveFill.style.width = '0%';
      }
      remaining = game.enemies.filter((enemy) => enemy.alive).length + (game.spawnQueue.length - game.spawnCursor);
      const label = remaining > 0 ? `第 ${game.waveIndex + 1} 波进行中` : '战场清理中';
      const sub = remaining > 0 ? `剩余 ${remaining} 个敌人` : '马上就好';
      if (force || this.last.startLabel !== label) {
        this.last.startLabel = label;
        this.el.startWaveText.textContent = label;
      }
      if (force || this.last.startSub !== sub) {
        this.last.startSub = sub;
        this.el.startWaveSub.textContent = sub;
      }
      this.el.waveHint.textContent = '点击已建塔可升级 · 注意漏怪';
    } else if (phase === 'prep') {
      const final = !game.endless && game.waveIndex === GAME.maxWaves - 1;
      const finalBossName = game.finalBossId
        ? ENEMY_TYPES[game.finalBossId]?.name || '期末周'
        : '期末周';
      const label = game.endless
        ? `开始第 ${game.waveIndex + 1} 波`
        : final ? `迎战${finalBossName}` : `开始第 ${game.waveIndex + 1} 波`;
      const autoSeconds = Math.max(0, Math.ceil(game.autoWaveTimer || 0));
      const sub = autoSeconds > 0
        ? `自动开波 · ${autoSeconds}s`
        : game.endless ? '无尽晚自习 · 可布防' : final ? '最终波 · 做好准备' : '准备阶段 · 可布防';
      if (this.el.autoWaveFill) {
        const autoFraction = autoSeconds > 0
          ? Math.max(0, Math.min(1, (game.autoWaveTimer || 0) / 4))
          : 0;
        this.el.autoWaveFill.style.width = `${autoFraction * 100}%`;
        this.el.autoWaveFill.classList.toggle('hidden', autoSeconds <= 0);
      }
      if (force || this.last.startLabel !== label) {
        this.last.startLabel = label;
        this.el.startWaveText.textContent = label;
      }
      if (force || this.last.startSub !== sub) {
        this.last.startSub = sub;
        this.el.startWaveSub.textContent = sub;
      }
      if (this.el.waveHint.textContent !== '点击发光的塔位建造防御塔') {
        this.el.waveHint.textContent = '点击发光的塔位建造防御塔';
      }
    }

    this.renderNextWave(phase, force);
    this.drawMinimap(phase);
    this.syncAbility(phase);

    if (!this.el.buildPanel.classList.contains('hidden')) {
      for (const [typeId, card] of Object.entries(this.towerCardEls)) {
        const def = TOWER_TYPES[typeId];
        const disabled = game.coins < def.cost;
        if (card.disabled !== disabled) card.disabled = disabled;
      }
    }
    if (!this.el.towerPanel.classList.contains('hidden') && this.currentTower) {
      const info = this.currentTower.getInfo();
      if (!info.maxed) {
        const disabled = game.coins < info.upgradeCost;
        if (this.el.upgradeBtn.disabled !== disabled) this.el.upgradeBtn.disabled = disabled;
      }
    }
  }

  syncAbility(phase) {
    const button = this.el.abilityBtn;
    if (!button) return;
    const inGame = phase === 'prep' || phase === 'wave';
    button.classList.toggle('hidden', !inGame);
    if (!inGame) return;
    const cooldown = Math.max(0, Math.ceil(this.game.abilityCooldown || 0));
    const hasEnemies = this.game.enemies.some((enemy) => enemy.alive);
    const ready = phase === 'wave' && hasEnemies && cooldown <= 0;
    button.classList.toggle('ready', ready);
    button.classList.toggle('cooling', cooldown > 0);
    button.disabled = !ready;
    this.el.abilityState.textContent = cooldown > 0
      ? `冷却 ${cooldown}s`
      : ready ? '就绪' : phase === 'wave' ? '无目标' : '等待敌人';
    button.title = '校钟长鸣：全场敌人减速 4.5 秒，冷却 35 秒';
    button.setAttribute('aria-label', '校钟长鸣：全场敌人减速 4.5 秒，冷却 35 秒');
    if (this.el.abilityRing) {
      const max = Math.max(1, this.game.abilityMaxCooldown || 35);
      this.el.abilityRing.style.strokeDashoffset = String(Math.max(0, Math.min(100, 100 - (cooldown / max) * 100)));
      this.el.abilityRing.style.opacity = cooldown > 0 ? '1' : '0';
    }
  }

  buildMinimapGeometry() {
    if (this.minimapGeometry) return this.minimapGeometry;
    const curve = this.game.world.curve;
    const points = curve.getSpacedPoints(72);
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const point of points) {
      minX = Math.min(minX, point.x);
      maxX = Math.max(maxX, point.x);
      minZ = Math.min(minZ, point.z);
      maxZ = Math.max(maxZ, point.z);
    }
    for (const pad of this.game.world.pads) {
      minX = Math.min(minX, pad.x);
      maxX = Math.max(maxX, pad.x);
      minZ = Math.min(minZ, pad.z);
      maxZ = Math.max(maxZ, pad.z);
    }
    minX -= 1.5;
    maxX += 1.5;
    minZ -= 1.5;
    maxZ += 1.5;
    const width = 256;
    const height = 176;
    const padPx = 13;
    const scale = Math.min(
      (width - padPx * 2) / (maxX - minX),
      (height - padPx * 2) / (maxZ - minZ),
    );
    const offsetX = (width - (maxX - minX) * scale) / 2;
    const offsetY = (height - (maxZ - minZ) * scale) / 2;
    const mapPoint = (x, z) => ({
      x: offsetX + (x - minX) * scale,
      y: offsetY + (z - minZ) * scale,
    });
    this.minimapGeometry = {
      points: points.map((point) => mapPoint(point.x, point.z)),
      mapPoint,
      scale,
      minX,
      minZ,
      offsetX,
      offsetY,
    };
    return this.minimapGeometry;
  }

  drawMinimap(phase) {
    if (!this.minimapCtx || !this.el.minimap) return;
    const open = document.body.classList.contains('minimap-open');
    const visible = (this.settings.showMinimap !== false || open)
      && (phase === 'prep' || phase === 'wave');
    this.el.minimap.classList.toggle('hidden', !visible);
    if (!visible) return;
    const now = performance.now();
    if (now - this.lastMinimapDraw < 120) return;
    this.lastMinimapDraw = now;
    const ctx = this.minimapCtx;
    const geometry = this.buildMinimapGeometry();
    const width = this.el.minimap.width;
    const height = this.el.minimap.height;
    ctx.clearRect(0, 0, width, height);

    // path
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    geometry.points.forEach((point, index) => {
      if (index === 0) ctx.moveTo(point.x, point.y);
      else ctx.lineTo(point.x, point.y);
    });
    ctx.strokeStyle = 'rgba(232, 182, 76, 0.16)';
    ctx.lineWidth = 11;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(240, 205, 135, 0.66)';
    ctx.lineWidth = 5.5;
    ctx.stroke();

    // pads and towers
    const towerColors = {
      ginkgo: '#e7b64c',
      signal: '#63d18b',
      bell: '#e26555',
      library: '#78c6e8',
      canteen: '#d9a35c',
      stadium: '#7fb2c6',
      lab: '#b8a6e8',
    };
    for (const pad of this.game.world.pads) {
      const point = geometry.mapPoint(pad.x, pad.z);
      if (pad.tower) {
        ctx.beginPath();
        ctx.arc(point.x, point.y, 4.6, 0, Math.PI * 2);
        ctx.fillStyle = towerColors[pad.tower.typeId] || '#f4d27c';
        ctx.fill();
        ctx.strokeStyle = 'rgba(8, 25, 39, 0.8)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        if (this.game.selectedTower === pad.tower) {
          ctx.beginPath();
          ctx.arc(point.x, point.y, 6.6, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(247, 236, 216, 0.95)';
          ctx.lineWidth = 1.8;
          ctx.stroke();
        }
      } else {
        ctx.beginPath();
        ctx.arc(point.x, point.y, 2.7, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(232, 182, 76, 0.42)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
    }

    if (this.game.selectedTower) {
      const tower = this.game.selectedTower;
      const point = geometry.mapPoint(tower.pad.x, tower.pad.z);
      const radius = Math.max(3, tower.displayRange * geometry.scale);
      ctx.beginPath();
      ctx.arc(point.x, point.y, radius, 0, Math.PI * 2);
      ctx.fillStyle = `${tower.def.accent}18`;
      ctx.fill();
      ctx.strokeStyle = `${tower.def.accent}99`;
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }

    // spawn gate and core
    if (geometry.points.length > 0) {
      const gate = geometry.points[0];
      ctx.beginPath();
      ctx.arc(gate.x, gate.y, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(207, 102, 81, 0.9)';
      ctx.fill();
    }
    const core = geometry.mapPoint(13.3, -6.4);
    const coreLow = this.game.hp <= this.game.maxHp * 0.32;
    ctx.beginPath();
    ctx.arc(core.x, core.y, 5, 0, Math.PI * 2);
    ctx.fillStyle = coreLow ? 'rgba(226, 101, 85, 0.98)' : 'rgba(120, 198, 232, 0.95)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(247, 236, 216, 0.9)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // camera focus / viewport
    const cameraState = window.__TD__?.cameraState?.();
    if (cameraState && Number.isFinite(cameraState.focusX) && Number.isFinite(cameraState.focusZ)) {
      const focus = geometry.mapPoint(cameraState.focusX, cameraState.focusZ);
      const viewW = 40;
      const viewH = 28;
      ctx.save();
      ctx.setLineDash([3, 2]);
      ctx.strokeStyle = 'rgba(120, 198, 232, 0.9)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(focus.x - viewW / 2, focus.y - viewH / 2, viewW, viewH);
      ctx.restore();
      ctx.beginPath();
      ctx.arc(focus.x, focus.y, 2.2, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(220, 245, 255, 0.95)';
      ctx.fill();
    }

    // hero
    const hero = this.game.hero;
    if (hero && hero.alive) {
      const point = geometry.mapPoint(hero.container.position.x, hero.container.position.z);
      if (hero.destination) {
        const dest = geometry.mapPoint(hero.destination.x, hero.destination.z);
        ctx.beginPath();
        ctx.moveTo(point.x, point.y);
        ctx.lineTo(dest.x, dest.y);
        ctx.strokeStyle = 'rgba(120, 198, 232, 0.55)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([3, 3]);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.beginPath();
      ctx.arc(point.x, point.y, 4.4, 0, Math.PI * 2);
      ctx.fillStyle = hero.type.accent;
      ctx.fill();
      ctx.strokeStyle = 'rgba(8, 25, 39, 0.9)';
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }

    // enemies
    for (const enemy of this.game.enemies) {
      if (!enemy.alive) continue;
      const point = geometry.mapPoint(enemy.position.x, enemy.position.z);
      const radius = enemy.type.boss ? 5.2 : 2.6;
      ctx.beginPath();
      ctx.arc(point.x, point.y, radius, 0, Math.PI * 2);
      const enemyColor = enemy.type.boss
        ? 'rgba(206, 122, 206, 0.95)'
        : enemy.stunTimer > 0
          ? 'rgba(184, 166, 232, 0.98)'
          : enemy.slowTimer > 0
            ? 'rgba(120, 198, 232, 0.98)'
            : enemy.markTimer > 0
              ? 'rgba(244, 210, 124, 0.98)'
              : 'rgba(255, 128, 99, 0.95)';
      ctx.fillStyle = enemyColor;
      ctx.fill();
      if (enemy.type.boss) {
        const pulse = 1.8 + Math.sin(now / 190) * 1.4;
        ctx.beginPath();
        ctx.arc(point.x, point.y, radius + pulse, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(232, 164, 214, 0.75)';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
    }
  }

  renderNextWave(phase, force) {
    if (phase === 'won' || phase === 'lost') return;
    let entries = [];
    let tag = '';
    let head = '下一波';
    let boss = false;
    if (phase === 'prep') {
      if (this.game.waveIndex >= (this.game.waves?.length || WAVES.length)) return;
      const wave = this.game.waves?.[this.game.waveIndex] || WAVES[this.game.waveIndex];
      entries = aggregateWave(wave);
      if (wave.boss) {
        const bossType = wave.bossType || this.game.finalBossId || 'boss';
        entries = entries.map(([type, count]) => [
          type === 'boss' ? bossType : type,
          count,
        ]);
      }
      tag = wave.tag;
      boss = !!wave.boss;
    } else if (phase === 'wave' && this.game.wave) {
      const counts = new Map();
      for (const enemy of this.game.enemies) {
        if (!enemy.alive) continue;
        counts.set(enemy.typeId, (counts.get(enemy.typeId) || 0) + 1);
      }
      for (let i = this.game.spawnCursor; i < this.game.spawnQueue.length; i++) {
        const type = this.game.spawnQueue[i].type;
        counts.set(type, (counts.get(type) || 0) + 1);
      }
      entries = [...counts.entries()];
      tag = this.game.wave.tag;
      head = '本波战况';
      boss = !!this.game.wave.boss;
    }
    this.el.nextHeadLabel.textContent = head;
    if (this.el.nextTag.textContent !== tag) this.el.nextTag.textContent = tag;
    const key = entries.map(([type, count]) => `${type}:${count}`).join('|');
    if (force || this.el.nextEnemies.dataset.key !== key) {
      this.el.nextEnemies.dataset.key = key;
      this.el.nextEnemies.innerHTML = entries.map(([type, count]) => {
        const def = ENEMY_TYPES[type];
        return `<span class="enemy-chip ${def.boss ? 'boss' : ''}" data-enemy-type="${type}" role="button" tabindex="0" title="${def.name}：${def.blurb}">${icon('enemy-' + type)}×${count}</span>`;
      }).join('');
    }
    this.el.nextTag.classList.toggle('boss', boss);
  }
}
