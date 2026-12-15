#!/usr/bin/env node
import assert from 'node:assert/strict';
import fs from 'node:fs';

const files = ['src/audio.js', 'src/main.js']
  .map((path) => fs.readFileSync(new URL(`../${path}`, import.meta.url), 'utf8'))
  .join('\n');
const refs = [...new Set([...files.matchAll(/assets\/music\/[A-Za-z0-9_.-]+\.mp3/g)].map((match) => match[0]))];
assert.ok(refs.length > 0, 'no music asset references found');
const missing = refs.filter((ref) => !fs.existsSync(new URL(`../${ref}`, import.meta.url)));
assert.deepEqual(missing, [], `missing music files: ${missing.join(', ')}`);
console.log(`Audio asset audit OK: ${refs.length} referenced MP3 files all exist.`);
