import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildModifiers, canAllocate, allocate } from '../src/core/passives.js';
import { defaultSave, awardRun, unlockedMaps } from '../src/core/save.js';

const withSave = (over) => ({ ...defaultSave(), ...over });
const fakeRun = (over) => ({ state: 'won', lives: 10, awarded: false, map: { id: 'meadow', pointMultiplier: 1.5 }, ...over });

test('default modifiers match the spec baseline', () => {
  assert.deepEqual(buildModifiers(defaultSave()), {
    startTowers: 1,
    choiceCount: 2,
    rerolls: 0,
    damagePct: 0,
    elementDamagePct: {},
  });
});

test('allocated passives add up per rank', () => {
  const save = withSave({
    allocated: { choice1: 1, choice2: 1, reroll1: 2, reroll2: 1, dmg1: 2, fire1: 2, start1: 1 },
  });
  assert.deepEqual(buildModifiers(save), {
    startTowers: 2,
    choiceCount: 4,
    rerolls: 3,
    damagePct: 10,
    elementDamagePct: { fire: 20 },
  });
});

test('canAllocate checks points, prerequisites, max rank and unknown ids', () => {
  assert.equal(canAllocate(withSave({ points: 0 }), 'dmg1'), false, 'no points');
  assert.equal(canAllocate(withSave({ points: 1 }), 'dmg1'), true);
  assert.equal(canAllocate(withSave({ points: 99 }), 'dmg2'), false, 'prerequisite missing');
  assert.equal(canAllocate(withSave({ points: 99, allocated: { dmg1: 1 } }), 'dmg2'), true);
  assert.equal(canAllocate(withSave({ points: 99, allocated: { dmg1: 5 } }), 'dmg1'), false, 'max rank');
  assert.equal(canAllocate(withSave({ points: 99 }), 'no-such-passive'), false);
});

test('allocate returns a new save with points spent and rank raised, leaving the input untouched', () => {
  const before = withSave({ points: 5, allocated: { dmg1: 1 } });
  const snapshot = JSON.stringify(before);
  const after = allocate(before, 'dmg1');
  assert.equal(after.points, 4);
  assert.equal(after.allocated.dmg1, 2);
  assert.equal(JSON.stringify(before), snapshot);
});

test('allocate leaves the save unchanged when the passive cannot be bought', () => {
  const before = withSave({ points: 0 });
  assert.deepEqual(allocate(before, 'dmg1'), before);
});

test('awardRun pays a won run once and records the cleared map', () => {
  const run = fakeRun();
  const once = awardRun(defaultSave(), run);
  assert.equal(once.points, 15);
  assert.deepEqual(once.clearedMaps, ['meadow']);
  const twice = awardRun(once, run);
  assert.equal(twice.points, 15);
  assert.deepEqual(twice.clearedMaps, ['meadow']);
});

test('awardRun pays nothing for a lost or unfinished run', () => {
  const lost = awardRun(defaultSave(), fakeRun({ state: 'lost', lives: 0 }));
  assert.equal(lost.points, 0);
  assert.deepEqual(lost.clearedMaps, []);
  const running = fakeRun({ state: 'combat' });
  assert.equal(awardRun(defaultSave(), running).points, 0);
  assert.equal(running.awarded, false, 'an unfinished run can still be awarded later');
});

test('unlockedMaps opens the next map only after the previous one is cleared', () => {
  assert.deepEqual(unlockedMaps(defaultSave()), ['meadow']);
  assert.deepEqual(unlockedMaps(withSave({ clearedMaps: ['meadow'] })), ['meadow', 'cave']);
  assert.deepEqual(unlockedMaps(withSave({ clearedMaps: ['cave'] })), ['meadow']);
  assert.deepEqual(unlockedMaps(withSave({ clearedMaps: ['meadow', 'cave'] })), ['meadow', 'cave', 'ruins']);
});
