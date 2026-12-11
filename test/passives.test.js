import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildModifiers, canAllocate, allocate, passiveState } from '../src/core/passives.js';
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

test('allocated passives add up', () => {
  const save = withSave({
    allocated: { dmg1: 1, dmg2: 1, fire1: 1, fire2: 1, reroll1: 1, choice1: 1, start1: 1 },
  });
  assert.deepEqual(buildModifiers(save), {
    startTowers: 2,
    choiceCount: 3,
    rerolls: 1,
    damagePct: 15,
    elementDamagePct: { fire: 40 },
  });
});

test('canAllocate checks points, the parent node, ownership and unknown ids', () => {
  assert.equal(canAllocate(withSave({ points: 0 }), 'dmg1'), false, 'no points');
  assert.equal(canAllocate(withSave({ points: 1 }), 'dmg1'), true, 'the root needs no parent');
  assert.equal(canAllocate(withSave({ points: 99 }), 'dmg2'), false, 'parent not owned');
  assert.equal(canAllocate(withSave({ points: 99 }), 'fire2'), false, 'grandparent only is not enough');
  assert.equal(canAllocate(withSave({ points: 99, allocated: { dmg1: 1 } }), 'dmg2'), true);
  assert.equal(canAllocate(withSave({ points: 99, allocated: { dmg1: 1 } }), 'dmg1'), false, 'already owned');
  assert.equal(canAllocate(withSave({ points: 99 }), 'no-such-passive'), false);
});

test('passiveState tells owned, available and locked nodes apart', () => {
  const save = withSave({ points: 0, allocated: { dmg1: 1 } });
  assert.equal(passiveState(save, 'dmg1'), 'owned');
  assert.equal(passiveState(save, 'dmg2'), 'available', 'parent owned, even if it cannot be paid yet');
  assert.equal(passiveState(save, 'dmg3'), 'locked');
  assert.equal(passiveState(save, 'nope'), 'locked');
});

test('allocate returns a new save with points spent, leaving the input untouched', () => {
  const before = withSave({ points: 5, allocated: { dmg1: 1 } });
  const snapshot = JSON.stringify(before);
  const after = allocate(before, 'dmg2');
  assert.equal(after.points, 2);
  assert.equal(after.allocated.dmg2, 1);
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
