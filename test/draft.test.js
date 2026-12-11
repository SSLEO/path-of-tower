import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/core/rng.js';
import { rollChoices } from '../src/core/draft.js';

const take = (rng, n) => Array.from({ length: n }, () => rng());

test('createRng is deterministic for the same seed', () => {
  assert.deepEqual(take(createRng(42), 5), take(createRng(42), 5));
});

test('createRng differs across seeds and stays in [0, 1)', () => {
  const a = take(createRng(1), 20);
  const b = take(createRng(2), 20);
  assert.notDeepEqual(a, b);
  for (const v of [...a, ...b]) assert.ok(v >= 0 && v < 1);
});

test('rollChoices returns distinct members of the pool', () => {
  const pool = ['a', 'b', 'c', 'd', 'e', 'f'];
  const picks = rollChoices(pool, 4, createRng(7));
  assert.equal(picks.length, 4);
  assert.equal(new Set(picks).size, 4);
  for (const p of picks) assert.ok(pool.includes(p));
});

test('rollChoices is deterministic for the same seed', () => {
  const pool = ['a', 'b', 'c', 'd', 'e', 'f'];
  assert.deepEqual(rollChoices(pool, 3, createRng(9)), rollChoices(pool, 3, createRng(9)));
});

test('rollChoices returns the whole pool when it is smaller than count', () => {
  const picks = rollChoices(['a', 'b'], 4, createRng(3));
  assert.deepEqual([...picks].sort(), ['a', 'b']);
});

test('rollChoices returns [] for an empty pool or a count of 0 or less', () => {
  assert.deepEqual(rollChoices([], 3, createRng(1)), []);
  assert.deepEqual(rollChoices(['a', 'b'], 0, createRng(1)), []);
  assert.deepEqual(rollChoices(['a', 'b'], -2, createRng(1)), []);
});

test('rollChoices does not mutate the pool', () => {
  const pool = ['a', 'b', 'c', 'd'];
  rollChoices(pool, 3, createRng(5));
  assert.deepEqual(pool, ['a', 'b', 'c', 'd']);
});
