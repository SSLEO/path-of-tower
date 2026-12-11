import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/core/rng.js';
import { rollChoices, weightedChoices } from '../src/core/draft.js';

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

// --- v1.2: weighted draw for the single reward pool ---
const pool = (...pairs) => pairs.map(([id, weight]) => ({ id, weight }));

test('weightedChoices returns count distinct ids from the pool', () => {
  const picks = weightedChoices(pool(['a', 1], ['b', 2], ['c', 1], ['d', 1]), 3, createRng(4));
  assert.equal(picks.length, 3);
  assert.equal(new Set(picks).size, 3);
  for (const p of picks) assert.ok(['a', 'b', 'c', 'd'].includes(p));
});

test('weightedChoices is deterministic for the same seed', () => {
  const p = pool(['a', 1], ['b', 2], ['c', 1], ['d', 1]);
  assert.deepEqual(weightedChoices(p, 2, createRng(11)), weightedChoices(p, 2, createRng(11)));
});

test('weightedChoices returns the whole pool when it is smaller than count, [] when empty or count <= 0', () => {
  assert.deepEqual(weightedChoices(pool(['a', 1], ['b', 2]), 5, createRng(1)).sort(), ['a', 'b']);
  assert.deepEqual(weightedChoices([], 3, createRng(1)), []);
  assert.deepEqual(weightedChoices(pool(['a', 1]), 0, createRng(1)), []);
});

test('weightedChoices draws by weight: a weight-2 item comes first twice as often as a weight-1 item', () => {
  const rng = createRng(21);
  const counts = { a: 0, b: 0, c: 0 };
  const n = 6000;
  for (let i = 0; i < n; i++) counts[weightedChoices(pool(['a', 2], ['b', 1], ['c', 1]), 1, rng)[0]] += 1;
  assert.ok(Math.abs(counts.a / n - 0.5) < 0.03, JSON.stringify(counts));
  assert.ok(Math.abs(counts.b / n - 0.25) < 0.03, JSON.stringify(counts));
});

test('weightedChoices maps rng 0 to the first item and rng near 1 to the last', () => {
  const p = pool(['a', 1], ['b', 2], ['c', 1]);
  assert.deepEqual(weightedChoices(p, 1, () => 0), ['a']);
  assert.deepEqual(weightedChoices(p, 1, () => 0.9999999), ['c']);
  assert.deepEqual(weightedChoices(p, 1, () => 0.3), ['b'], '0.3 x 4 = 1.2 falls in b');
});

test('weightedChoices does not mutate the pool', () => {
  const p = pool(['a', 1], ['b', 2]);
  weightedChoices(p, 2, createRng(5));
  assert.deepEqual(p, pool(['a', 1], ['b', 2]));
});
