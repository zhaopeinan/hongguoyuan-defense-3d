#!/usr/bin/env node
import assert from 'node:assert/strict';
import { CHAPTERS } from '../src/tuning.js';
import { pickNextCampaignChapter } from '../src/progress.js';

const noProgress = pickNextCampaignChapter({ stars: 0, chapterStars: {} }, CHAPTERS);
assert.equal(noProgress?.id, 'autumn');

const afterAutumn = pickNextCampaignChapter({ stars: 3, chapterStars: { autumn: 3 } }, CHAPTERS);
assert.equal(afterAutumn?.id, 'winter');

const afterWinter = pickNextCampaignChapter({ stars: 6, chapterStars: { autumn: 3, winter: 3 } }, CHAPTERS);
assert.equal(afterWinter?.id, 'spring');

const lockedOrchard = pickNextCampaignChapter({ stars: 8, chapterStars: { autumn: 3, winter: 3, spring: 2 } }, CHAPTERS);
assert.equal(lockedOrchard?.id, 'spring');

const orchard = pickNextCampaignChapter({ stars: 9, chapterStars: { autumn: 3, winter: 3, spring: 3 } }, CHAPTERS);
assert.equal(orchard?.id, 'orchard');

const hall = pickNextCampaignChapter({ stars: 12, chapterStars: { autumn: 3, winter: 3, spring: 3, orchard: 3 } }, CHAPTERS);
assert.equal(hall?.id, 'hall');

const complete = pickNextCampaignChapter({ stars: 15, chapterStars: { autumn: 3, winter: 3, spring: 3, orchard: 3, hall: 3 } }, CHAPTERS);
assert.equal(complete, null);

console.log('Progress tests OK: next chapter unlocks and completion fallback.');
