import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clampDt } from '../src/core/time.js';

test('clampDt passes normal frame times through', () => {
  assert.equal(clampDt(0.016), 0.016);
});

test('clampDt caps long gaps such as a tab coming back from the background', () => {
  assert.equal(clampDt(5), 0.1);
  assert.equal(clampDt(30, 0.05), 0.05);
});

test('clampDt turns negative, NaN and infinite values into 0', () => {
  assert.equal(clampDt(-1), 0);
  assert.equal(clampDt(Number.NaN), 0);
  assert.equal(clampDt(Number.POSITIVE_INFINITY), 0);
});
