import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layoutTree } from '../src/core/treelayout.js';
import { PASSIVES } from '../src/data/passives.js';

const tiny = {
  a: { id: 'a', parent: null },
  b: { id: 'b', parent: 'a' },
  c: { id: 'c', parent: 'a' },
  d: { id: 'd', parent: 'b' },
};

test('the column is the depth from the root', () => {
  const pos = layoutTree(tiny);
  assert.deepEqual([pos.a.col, pos.b.col, pos.c.col, pos.d.col], [0, 1, 1, 2]);
});

test('leaves get their own rows and a parent sits level with its children', () => {
  const pos = layoutTree(tiny);
  assert.equal(pos.d.row, 0);
  assert.equal(pos.c.row, 1);
  assert.equal(pos.b.row, 0, 'single child: same row');
  assert.equal(pos.a.row, 0.5, 'centred between its first and last child');
});

test('every real passive gets a unique position and the tree stays compact', () => {
  const pos = layoutTree(PASSIVES);
  const keys = new Set();
  for (const id of Object.keys(PASSIVES)) {
    assert.ok(pos[id], id);
    const key = `${pos[id].col},${pos[id].row}`;
    assert.ok(!keys.has(key), `overlap at ${key}`);
    keys.add(key);
  }
  const cols = Math.max(...Object.values(pos).map((p) => p.col)) + 1;
  const rows = Math.max(...Object.values(pos).map((p) => p.row)) + 1;
  assert.ok(cols <= 6, `too wide: ${cols} columns`);
  assert.ok(rows <= 9, `too tall: ${rows} rows`);
});
