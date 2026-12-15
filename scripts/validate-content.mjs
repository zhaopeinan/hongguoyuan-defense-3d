#!/usr/bin/env node
import {
  CHAPTERS,
  DIFFICULTIES,
  ENEMY_TYPES,
  ACHIEVEMENTS,
  GAME,
  HERO_TYPES,
  HERO_ORDER,
  HERO_STORIES,
  HERO_TALENTS,
  HERO_ULTIMATES,
  LEGENDS,
  LEVEL_OBJECTIVES,
  LEVEL_WAVE_PROFILES,
  MAPS,
  PADS,
  TOWER_TYPES,
  WAVES,
  WORLD,
} from '../src/tuning.js';

const errors = [];
const warn = (message) => errors.push(message);

if (!Number.isFinite(GAME.startCoins) || GAME.startCoins < 0) warn('GAME.startCoins invalid');
if (!Number.isInteger(GAME.coreHp) || GAME.coreHp <= 0) warn('GAME.coreHp invalid');
if (GAME.maxWaves !== WAVES.length) warn(`GAME.maxWaves ${GAME.maxWaves} != WAVES ${WAVES.length}`);

for (const [mapId, map] of Object.entries(MAPS)) {
  if (map.id !== mapId) warn(`map ${mapId} id mismatch`);
  if (!Array.isArray(map.path) || map.path.length < 4) warn(`map ${mapId} path too short`);
  if (!Array.isArray(map.pads) || map.pads.length < 8) warn(`map ${mapId} needs at least 8 pads`);
  for (const [index, pad] of map.pads.entries()) {
    if (Math.abs(pad.x) > WORLD.islandW / 2 || Math.abs(pad.z) > WORLD.islandD / 2) {
      warn(`map ${mapId} pad ${index} outside island: ${pad.x},${pad.z}`);
    }
  }
}

if (HERO_ORDER.length !== 5) warn(`HERO_ORDER should contain 5 heroes, got ${HERO_ORDER.length}`);
for (const id of HERO_ORDER) {
  const hero = HERO_TYPES[id];
  if (!hero) {
    warn(`hero ${id} missing definition`);
    continue;
  }
  if (hero.id !== id) warn(`hero ${id} id mismatch`);
  for (const key of ['hp', 'damage', 'range', 'speed', 'block', 'respawn']) {
    if (!(hero[key] > 0)) warn(`hero ${id} ${key} invalid`);
  }
  if (!hero.skill?.id || !hero.skill?.name) warn(`hero ${id} skill invalid`);
  if (!(hero.skill.cooldown > 0)) warn(`hero ${id} skill cooldown invalid`);
  if (!(hero.unlockCost >= 0)) warn(`hero ${id} unlockCost invalid`);
}

for (const [id, tower] of Object.entries(TOWER_TYPES)) {
  if (!Array.isArray(tower.branches) || tower.branches.length !== 2) {
    warn(`tower ${id} needs exactly 2 L3 branches`);
  } else if (new Set(tower.branches.map((branch) => branch.id)).size !== 2) {
    warn(`tower ${id} branch ids must be unique`);
  }
}

const levelKeys = [...CHAPTERS.map((chapter) => chapter.id), ...LEGENDS.map((level) => level.id)];
for (const id of levelKeys) {
  const objectives = LEVEL_OBJECTIVES[id];
  if (!Array.isArray(objectives) || objectives.length !== 3) {
    warn(`level ${id} needs exactly 3 objectives`);
  } else if (objectives[0]?.type !== 'survive') {
    warn(`level ${id} first objective should be survive`);
  }
  if (!LEVEL_WAVE_PROFILES[id]) warn(`level ${id} wave profile missing`);
}
const achievementIds = new Set();
for (const achievement of ACHIEVEMENTS) {
  if (achievementIds.has(achievement.id)) warn(`achievement ${achievement.id} duplicate`);
  achievementIds.add(achievement.id);
  if (!(achievement.threshold > 0)) warn(`achievement ${achievement.id} threshold invalid`);
}

if (LEGENDS.length < 9) warn(`LEGENDS should contain at least 9 levels, got ${LEGENDS.length}`);
const legendIds = new Set();
for (const level of LEGENDS) {
  if (legendIds.has(level.id)) warn(`legend ${level.id} duplicate id`);
  legendIds.add(level.id);
  if (!MAPS[level.mapId]) warn(`legend ${level.id} map invalid`);
  if (!DIFFICULTIES[level.difficulty]) warn(`legend ${level.id} difficulty invalid`);
  if (!level.modifier) warn(`legend ${level.id} modifier missing`);
  if (!ENEMY_TYPES[level.boss]) warn(`legend ${level.id} boss invalid`);
  if (!(level.reward >= 0)) warn(`legend ${level.id} reward invalid`);
  if (level.customWaves) {
    if (level.customWaves.length !== 10) warn(`legend ${level.id} custom waves should be 10, got ${level.customWaves.length}`);
    const last = level.customWaves[level.customWaves.length - 1];
    if (!last?.boss || !last.groups?.some((group) => group.type === 'boss')) {
      warn(`legend ${level.id} final custom wave must contain a boss`);
    }
    for (const [index, wave] of level.customWaves.entries()) {
      for (const group of wave.groups || []) {
        if (!ENEMY_TYPES[group.type]) warn(`legend ${level.id} wave ${index + 1} unknown enemy ${group.type}`);
        if (!(group.count > 0) || !(group.gap > 0)) warn(`legend ${level.id} wave ${index + 1} group invalid`);
      }
    }
  }
}

for (const [id, tower] of Object.entries(TOWER_TYPES)) {
  if (tower.id !== id) warn(`tower ${id} id mismatch`);
  if (!Array.isArray(tower.levels) || tower.levels.length !== 3) warn(`tower ${id} must have 3 levels`);
  if (!(tower.cost > 0)) warn(`tower ${id} cost invalid`);
  for (const [level, stats] of tower.levels.entries()) {
    if (!(stats.damage >= 0)) warn(`tower ${id} L${level + 1} damage invalid`);
    if (!(stats.range > 0)) warn(`tower ${id} L${level + 1} range invalid`);
    if (id === 'library' && !(stats.auraRange > 0)) warn(`library L${level + 1} auraRange invalid`);
  }
}

for (const [id, enemy] of Object.entries(ENEMY_TYPES)) {
  if (enemy.id !== id) warn(`enemy ${id} id mismatch`);
  for (const key of ['hp', 'speed', 'reward', 'coreDamage', 'radius']) {
    if (!(enemy[key] > 0)) warn(`enemy ${id} ${key} invalid`);
  }
  if (enemy.jamAura && !(enemy.jamPct > 0)) warn(`enemy ${id} jamPct invalid`);
  if (enemy.hasteAura && !(enemy.hastePct > 0)) warn(`enemy ${id} hastePct invalid`);
  if (enemy.evade && !(enemy.evade > 0 && enemy.evade < 1)) warn(`enemy ${id} evade invalid`);
  if (enemy.slowResist && !(enemy.slowResist > 0 && enemy.slowResist < 1)) warn(`enemy ${id} slowResist invalid`);
  if (enemy.stunAura && !(enemy.stunDur > 0 && enemy.stunInterval > 0)) warn(`enemy ${id} stun aura invalid`);
}

for (const [index, wave] of WAVES.entries()) {
  if (!Array.isArray(wave.groups) || wave.groups.length === 0) warn(`wave ${index + 1} has no groups`);
  if (!(wave.hp > 0)) warn(`wave ${index + 1} hp invalid`);
  for (const group of wave.groups) {
    if (!ENEMY_TYPES[group.type]) warn(`wave ${index + 1} unknown enemy ${group.type}`);
    if (!(group.count > 0) || !(group.gap > 0)) warn(`wave ${index + 1} group invalid`);
  }
}

for (const chapter of CHAPTERS) {
  if (!DIFFICULTIES[chapter.difficulty]) warn(`chapter ${chapter.id} difficulty invalid`);
  if (!('autumn winter spring'.split(' ').includes(chapter.theme))) warn(`chapter ${chapter.id} theme invalid`);
  if (!MAPS[chapter.mapId]) warn(`chapter ${chapter.id} mapId invalid`);
  if (chapter.finalBoss && !ENEMY_TYPES[chapter.finalBoss]) warn(`chapter ${chapter.id} finalBoss invalid`);
}

// Keep player-facing copy free of labels that mock students, staff or real-world issues.
const bannedTerms = [
  '迟到生', '早八僵尸', '僵尸', '雾霾', '校医院救护车', '救护车',
  '保洁阿姨', '妙手回春', '补考', '体育特长生', '机动刺客', '实验事故',
  '学渣', '差生', '废物', '垃圾', '外卖小哥', '宿管阿姨',
];
const copyFields = [];
const collectCopy = (label, value) => {
  if (typeof value === 'string' && value.trim()) copyFields.push({ label, value });
};
for (const [id, enemy] of Object.entries(ENEMY_TYPES)) {
  collectCopy(`enemy ${id} name`, enemy.name);
  collectCopy(`enemy ${id} blurb`, enemy.blurb);
}
for (const [id, hero] of Object.entries(HERO_TYPES)) {
  collectCopy(`hero ${id} name`, hero.name);
  collectCopy(`hero ${id} roleName`, hero.roleName);
  collectCopy(`hero ${id} desc`, hero.desc);
  collectCopy(`hero ${id} passive`, hero.passive);
  collectCopy(`hero ${id} skill name`, hero.skill?.name);
  collectCopy(`hero ${id} skill desc`, hero.skill?.desc);
  collectCopy(`hero ${id} story`, HERO_STORIES[id]);
  collectCopy(`hero ${id} ultimate`, HERO_ULTIMATES[id]?.name);
  collectCopy(`hero ${id} ultimate desc`, HERO_ULTIMATES[id]?.desc);
  for (const talent of HERO_TALENTS[id] || []) {
    collectCopy(`hero ${id} talent ${talent.id}`, talent.name);
    collectCopy(`hero ${id} talent ${talent.id} desc`, talent.desc);
  }
}
for (const achievement of ACHIEVEMENTS) {
  collectCopy(`achievement ${achievement.id} name`, achievement.name);
  collectCopy(`achievement ${achievement.id} desc`, achievement.desc);
}
for (const legend of LEGENDS) {
  collectCopy(`legend ${legend.id} name`, legend.name);
  collectCopy(`legend ${legend.id} blurb`, legend.blurb);
  for (const wave of legend.customWaves || []) collectCopy(`legend ${legend.id} wave tag`, wave.tag);
}
for (const [id, tower] of Object.entries(TOWER_TYPES)) {
  collectCopy(`tower ${id} name`, tower.name);
  collectCopy(`tower ${id} tag`, tower.tag);
  collectCopy(`tower ${id} desc`, tower.desc);
  for (const branch of tower.branches || []) {
    collectCopy(`tower ${id} branch ${branch.id} name`, branch.name);
    collectCopy(`tower ${id} branch ${branch.id} desc`, branch.desc);
  }
}
for (const [term, field] of bannedTerms.flatMap((term) => copyFields
  .filter((entry) => entry.value.includes(term))
  .map((entry) => [term, entry]))) {
  warn(`sensitive copy "${term}" in ${field.label}: ${field.value}`);
}

if (errors.length) {
  console.error(`Content validation failed (${errors.length}):`);
  errors.forEach((message) => console.error(` - ${message}`));
  process.exit(1);
}

console.log(`Content OK: ${Object.keys(TOWER_TYPES).length} towers/${Object.values(TOWER_TYPES).reduce((sum, tower) => sum + (tower.branches?.length || 0), 0)} branches, ${HERO_ORDER.length} heroes, ${ACHIEVEMENTS.length} achievements, ${Object.keys(ENEMY_TYPES).length} enemies, ${WAVES.length} waves, ${CHAPTERS.length} chapters, ${Object.keys(MAPS).length} maps, ${Object.values(MAPS).reduce((sum, map) => sum + map.pads.length, 0)} pads.`);
