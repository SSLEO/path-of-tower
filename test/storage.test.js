import { test } from 'node:test';
import assert from 'node:assert/strict';
import { safeStorage, loadSave, writeSave, defaultSave } from '../src/core/save.js';

test('safeStorage returns the real storage when the browser allows it', () => {
  const real = { getItem: () => null, setItem: () => {} };
  assert.equal(safeStorage({ localStorage: real }), real);
});

test('safeStorage falls back to working in-memory storage when touching localStorage throws', () => {
  const blocked = {
    get localStorage() {
      throw new Error('SecurityError');
    },
  };
  const storage = safeStorage(blocked);
  assert.deepEqual(loadSave(storage), defaultSave());
  const save = { ...defaultSave(), points: 7 };
  assert.equal(writeSave(storage, save), true);
  assert.equal(loadSave(storage).points, 7);
});

test('safeStorage falls back when localStorage is missing entirely', () => {
  const storage = safeStorage({});
  assert.equal(writeSave(storage, defaultSave()), true);
});
