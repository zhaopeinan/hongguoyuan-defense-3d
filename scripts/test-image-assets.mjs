#!/usr/bin/env node
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ENEMY_TYPES, TOWER_TYPES } from '../src/tuning.js';

const required = [
  'assets/image/keyart.webp',
  'assets/image/heroes/senior.webp',
  'assets/image/heroes/lab.webp',
  'assets/image/heroes/athlete.webp',
  'assets/image/heroes/guide.webp',
  'assets/image/heroes/chef.webp',
  ...Object.keys(TOWER_TYPES).map((id) => `assets/image/thumbs/tower-${id}.png`),
  ...Object.keys(ENEMY_TYPES).map((id) => `assets/image/thumbs/enemy-${id}.png`),
];
const missing = required.filter((path) => !fs.existsSync(new URL(`../${path}`, import.meta.url)));
assert.deepEqual(missing, [], `missing image assets: ${missing.join(', ')}`);
console.log(`Image asset audit OK: ${required.length} referenced images all exist.`);
