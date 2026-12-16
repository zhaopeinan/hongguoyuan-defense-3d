#!/usr/bin/env node
import { CHAPTERS, CHAPTER_ENEMY_POOLS, ENEMY_PACING_FALLBACK, ENEMY_TYPES, LEVEL_WAVE_PROFILES, TOWER_TYPES, TOWER_UNLOCK_STARS, WAVES } from '../src/tuning.js';

let failures = 0;
function check(name, ok, detail = '') {
  if (ok) {
    console.log(`  ok ${name}`);
  } else {
    failures += 1;
    console.error(`  FAIL ${name}${detail ? ` (${detail})` : ''}`);
  }
}

const towerIds = Object.keys(TOWER_TYPES);
const unlockIds = Object.keys(TOWER_UNLOCK_STARS);
check('every tower has an unlock threshold', unlockIds.length === towerIds.length && towerIds.every((id) => id in TOWER_UNLOCK_STARS), `${unlockIds.length}/${towerIds.length}`);
check('tower unlock thresholds are non-negative numbers', Object.values(TOWER_UNLOCK_STARS).every((value) => Number.isFinite(value) && value >= 0));

const starter = towerIds.filter((id) => (TOWER_UNLOCK_STARS[id] || 0) === 0);
check('campaign starts with three starter towers', starter.length === 3, starter.join(','));

const chapterStars = CHAPTERS.map((chapter) => chapter.unlockStars);
check('chapter star gates ascend', chapterStars.every((value, index) => index === 0 || value > chapterStars[index - 1]), chapterStars.join(','));
check('chapters do not require perfect clears', chapterStars.at(-1) <= (CHAPTERS.length - 1) * 2, chapterStars.join(','));
const unlockStars = [...new Set(Object.values(TOWER_UNLOCK_STARS))].sort((a, b) => a - b);
check('tower unlocks line up with chapter gates', chapterStars.slice(1).every((stars) => unlockStars.includes(stars)), `chapters=${chapterStars.join(',')} towers=${unlockStars.join(',')}`);

const counts = unlockStars.map((stars) => towerIds.filter((id) => (TOWER_UNLOCK_STARS[id] || 0) <= stars).length);
check('each chapter adds at least one tower', counts.every((value, index) => index === 0 || value > counts[index - 1]), counts.join(','));

// Enemy pacing: chapter pools grow, and every unsupported type has a fallback.
const enemyIds = Object.keys(ENEMY_TYPES).filter((id) => !ENEMY_TYPES[id].boss);
const pools = CHAPTERS.map((chapter) => CHAPTER_ENEMY_POOLS[chapter.id] || []);
check('every chapter has an enemy pool', pools.every((pool) => pool.length > 0));
check('enemy pools grow by chapter', pools.every((pool, index) => index === 0 || pool.length > pools[index - 1].length), pools.map((pool) => pool.length).join(','));
check('enemy pools only contain known types', pools.every((pool) => pool.every((id) => id in ENEMY_TYPES)));
check('every non-boss enemy is scheduled or has a fallback', enemyIds.every((id) => pools.some((pool) => pool.includes(id)) || (ENEMY_PACING_FALLBACK[id] || []).length > 0), enemyIds.filter((id) => !pools.some((pool) => pool.includes(id)) && !(ENEMY_PACING_FALLBACK[id] || []).length).join(','));
check('fallback targets exist', Object.values(ENEMY_PACING_FALLBACK).every((candidates) => candidates.every((id) => id in ENEMY_TYPES)));

function chapterWaves(chapter) {
  const profile = LEVEL_WAVE_PROFILES[chapter.id] || null;
  return WAVES.map((wave, index) => {
    let groups = wave.groups.map((group) => ({
      ...group,
      type: group.type === 'boss' ? group.type : (profile?.replace?.[group.type] || group.type),
    }));
    groups.push(...(profile?.extra?.[index + 1] || []).map((group) => ({ ...group })));
    const pool = new Set(CHAPTER_ENEMY_POOLS[chapter.id] || []);
    groups = groups.map((group) => {
      if (group.type === 'boss' || ENEMY_TYPES[group.type]?.boss || pool.has(group.type)) return group;
      const candidates = ENEMY_PACING_FALLBACK[group.type] || ['late'];
      return { ...group, type: candidates.find((id) => pool.has(id)) || 'late' };
    });
    return groups;
  });
}

const seen = new Set();
for (const chapter of CHAPTERS) {
  let worst = 0;
  let worstWave = '';
  for (const [index, groups] of chapterWaves(chapter).entries()) {
    const fresh = new Set(groups.map((group) => group.type).filter((id) => !ENEMY_TYPES[id]?.boss && !seen.has(id)));
    for (const id of fresh) seen.add(id);
    if (fresh.size > worst) {
      worst = fresh.size;
      worstWave = `wave ${index + 1}`;
    }
  }
  check(`${chapter.id} debuts at most two enemies per wave`, worst <= 2, `${worst} at ${worstWave}`);
  for (const id of CHAPTER_ENEMY_POOLS[chapter.id] || []) seen.add(id);
}

if (failures) {
  console.error(`Pacing audit failed: ${failures} issue(s)`);
  process.exit(1);
}
console.log('Pacing audit OK.');
