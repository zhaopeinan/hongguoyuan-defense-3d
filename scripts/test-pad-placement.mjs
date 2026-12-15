#!/usr/bin/env node
// Reports every map's farthest tower-pad distance from its road.
// Maps listed in LIMITS must stay within their limit; raise the list
// map by map as each map's pads are pulled closer to the path.
import assert from 'node:assert/strict';
import { MAPS } from '../src/tuning.js';

const LIMITS = {
  siyuan: 2.8,
  lab: 2.8,
  library: 2.8,
  yifu: 2.8,
  minghu: 2.8,
  orchard: 2.8,
  hall: 2.8,
  ginkgo: 2.8,
  fanghua: 2.8,
  history: 2.8,
  sports: 2.8,
  xueyuan: 2.8,
  main: 2.8,
  south: 2.8,
  east: 2.8,
  west: 2.8,
  dorm: 2.8,
  backhill: 2.8,
  gym: 2.8,
  southfield: 2.8,
  libraryplaza: 2.8,
  teaching: 2.8,
  avenue: 2.8,
  westfield: 2.8,
  north: 2.8,
  science: 2.8,
  southplaza: 2.8,
  eastplaza: 2.8,
};
const MIN_LIMITS = {
  siyuan: 1.2,
  lab: 1.2,
  library: 1.2,
  yifu: 1.2,
  minghu: 1.2,
  orchard: 1.2,
  hall: 1.2,
  ginkgo: 1.2,
  fanghua: 1.2,
  history: 1.2,
  sports: 1.2,
  xueyuan: 1.2,
  main: 1.2,
  south: 1.2,
  east: 1.2,
  west: 1.2,
  dorm: 1.2,
  backhill: 1.2,
  gym: 1.2,
  southfield: 1.2,
  libraryplaza: 1.2,
  teaching: 1.2,
  avenue: 1.2,
  westfield: 1.2,
  north: 1.2,
  science: 1.2,
  southplaza: 1.2,
  eastplaza: 1.2,
};

const pointSegmentDistance = (point, a, b) => {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const lengthSq = dx * dx + dz * dz || 1;
  let t = ((point.x - a[0]) * dx + (point.z - a[1]) * dz) / lengthSq;
  t = Math.max(0, Math.min(1, t));
  const x = a[0] + t * dx;
  const z = a[1] + t * dz;
  return Math.hypot(point.x - x, point.z - z);
};

const failures = [];
for (const [mapId, map] of Object.entries(MAPS)) {
  const path = map.path.map((point) => (Array.isArray(point) ? point : [point.x, point.z]));
  let worst = 0;
  let worstPad = 0;
  let closest = Infinity;
  let closestPad = 0;
  map.pads.forEach((pad, index) => {
    let nearest = Infinity;
    for (let i = 0; i < path.length - 1; i += 1) {
      nearest = Math.min(nearest, pointSegmentDistance(pad, path[i], path[i + 1]));
    }
    if (nearest > worst) {
      worst = nearest;
      worstPad = index;
    }
    if (nearest < closest) {
      closest = nearest;
      closestPad = index;
    }
  });
  const limit = LIMITS[mapId];
  const minLimit = MIN_LIMITS[mapId];
  const status = limit ? (worst <= limit ? 'ok' : 'FAIL') : 'audit';
  const minStatus = minLimit ? (closest >= minLimit ? 'ok' : 'FAIL') : '';
  console.log(`${mapId.padEnd(10)} max ${worst.toFixed(2)} (#${worstPad}) ${status} · min ${closest.toFixed(2)} (#${closestPad}) ${minStatus}`);
  if (limit && worst > limit) failures.push(`${mapId}: pad #${worstPad} is ${worst.toFixed(2)} from road (limit ${limit})`);
  if (minLimit && closest < minLimit) failures.push(`${mapId}: pad #${closestPad} is ${closest.toFixed(2)} from road (min ${minLimit})`);
}

assert.deepEqual(failures, [], failures.join('\n'));
console.log(`Pad placement OK: ${Object.keys(LIMITS).length} map(s) within limits; other maps remain under audit.`);
