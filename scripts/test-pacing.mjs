#!/usr/bin/env node
import { CHAPTERS, TOWER_TYPES, TOWER_UNLOCK_STARS } from '../src/tuning.js';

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
const unlockStars = [...new Set(Object.values(TOWER_UNLOCK_STARS))].sort((a, b) => a - b);
check('tower unlocks line up with chapter gates', chapterStars.slice(1).every((stars) => unlockStars.includes(stars)), `chapters=${chapterStars.join(',')} towers=${unlockStars.join(',')}`);

const counts = unlockStars.map((stars) => towerIds.filter((id) => (TOWER_UNLOCK_STARS[id] || 0) <= stars).length);
check('each chapter adds at least one tower', counts.every((value, index) => index === 0 || value > counts[index - 1]), counts.join(','));

if (failures) {
  console.error(`Pacing audit failed: ${failures} issue(s)`);
  process.exit(1);
}
console.log('Pacing audit OK.');
