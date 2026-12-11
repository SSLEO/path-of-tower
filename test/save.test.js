import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultSave, loadSave, writeSave } from '../src/core/save.js';

const KEY = 'path-of-tower-save';
const memory = (initial = {}) => {
  const data = { ...initial };
  return {
    data,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => {
      data[k] = String(v);
    },
  };
};

test('an empty storage gives the default save', () => {
  assert.deepEqual(loadSave(memory()), defaultSave());
});

test('corrupted or non-object JSON gives the default save without throwing', () => {
  for (const raw of ['{not json', 'null', '5', '[]', '"text"']) {
    assert.deepEqual(loadSave(memory({ [KEY]: raw })), defaultSave(), raw);
  }
});

test('a different save version gives the default save', () => {
  const raw = JSON.stringify({ version: 99, points: 50, allocated: { dmg1: 1 }, clearedMaps: ['meadow'] });
  assert.deepEqual(loadSave(memory({ [KEY]: raw })), defaultSave());
});

test('a save round-trips through write and load', () => {
  const save = { version: 1, points: 7, allocated: { dmg1: 1, fire1: 1 }, clearedMaps: ['meadow'] };
  const storage = memory();
  assert.equal(writeSave(storage, save), true);
  assert.deepEqual(loadSave(storage), save);
});

test('unknown passives and maps are dropped and ranks are clamped to maxRank', () => {
  const raw = JSON.stringify({
    version: 1,
    points: 3,
    allocated: { dmg1: 99, ghost: 1, fire1: -2 },
    clearedMaps: ['meadow', 'atlantis'],
  });
  assert.deepEqual(loadSave(memory({ [KEY]: raw })), {
    version: 1,
    points: 3,
    allocated: { dmg1: 1 },
    clearedMaps: ['meadow'],
  });
});

test('passives whose parent is not owned are dropped, as in a hand-edited or pre-tree save', () => {
  const raw = JSON.stringify({
    version: 1,
    points: 0,
    allocated: { dmg1: 1, fire2: 1, fire1: 1, start1: 1, dmg3: 1 },
    clearedMaps: [],
  });
  assert.deepEqual(loadSave(memory({ [KEY]: raw })).allocated, { dmg1: 1, fire1: 1, fire2: 1 });
});

test('invalid points become 0', () => {
  for (const points of ['abc', -5, null, Number.NaN]) {
    const raw = JSON.stringify({ version: 1, points, allocated: {}, clearedMaps: [] });
    assert.equal(loadSave(memory({ [KEY]: raw })).points, 0, String(points));
  }
});

test('storage errors are survived on both read and write', () => {
  const broken = {
    getItem: () => {
      throw new Error('denied');
    },
    setItem: () => {
      throw new Error('quota');
    },
  };
  assert.deepEqual(loadSave(broken), defaultSave());
  assert.equal(writeSave(broken, defaultSave()), false);
});
