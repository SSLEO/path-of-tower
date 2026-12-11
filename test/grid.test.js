import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cellFromPoint } from '../src/core/grid.js';

const grid = { w: 10, h: 8 };

test('cellFromPoint maps pixels to cell coordinates', () => {
  assert.deepEqual(cellFromPoint(0, 0, grid, 64), [0, 0]);
  assert.deepEqual(cellFromPoint(65, 130, grid, 64), [1, 2]);
  assert.deepEqual(cellFromPoint(639, 511, grid, 64), [9, 7]);
});

test('cellFromPoint returns null outside the grid, including the far edge', () => {
  assert.equal(cellFromPoint(-1, 10, grid, 64), null);
  assert.equal(cellFromPoint(10, -1, grid, 64), null);
  assert.equal(cellFromPoint(640, 10, grid, 64), null);
  assert.equal(cellFromPoint(10, 512, grid, 64), null);
});

test('cellFromPoint returns null for non-finite input', () => {
  assert.equal(cellFromPoint(Number.NaN, 10, grid, 64), null);
  assert.equal(cellFromPoint(10, Number.POSITIVE_INFINITY, grid, 64), null);
});
