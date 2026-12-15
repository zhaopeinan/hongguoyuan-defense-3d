#!/usr/bin/env node
import assert from 'node:assert/strict';
import fs from 'node:fs';

const ui = fs.readFileSync(new URL('../src/ui.js', import.meta.url), 'utf8');
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const idsBlock = ui.match(/const ids = \[(.*?)\];/s);
assert.ok(idsBlock, 'UI ids array not found');
const ids = [...idsBlock[1].matchAll(/'([^']+)'/g)].map((match) => match[1]);
const htmlIds = new Set([...html.matchAll(/id="([^"]+)"/g)].map((match) => match[1]));
const missing = ids.filter((id) => !htmlIds.has(id));
assert.deepEqual(missing, [], `UI ids missing from index.html: ${missing.join(', ')}`);
console.log(`UI id audit OK: ${ids.length} bound ids all exist in index.html.`);
