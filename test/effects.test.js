import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createEffects, addEvents, updateEffects, jaggedPoints } from '../src/render/effects.js';
import { CELL_SIZE, ELEMENT_COLOR, ELEMENT_GLOW } from '../src/render/metrics.js';

test('metrics: lightning has colour and glow', () => {
  assert.equal(ELEMENT_COLOR.lightning, '#facc15');
  assert.equal(ELEMENT_GLOW.lightning, '#fef9c3');
});

test('effects: a crit hit shows a bigger number with "!"', () => {
  const fx = createEffects();
  addEvents(fx, [
    { type: 'hit', pos: [1, 1], damage: 30, element: 'fire', tags: ['crit'] },
    { type: 'hit', pos: [1, 1], damage: 15, element: 'fire', tags: [] },
  ]);
  const [crit, plain] = fx.items.filter((i) => i.kind === 'number');
  assert.equal(crit.text, '30!');
  assert.equal(crit.crit, true);
  assert.equal(plain.text, '15');
  assert.ok(!plain.crit);
});

test('effects: a blast event makes a ring whose radius is in pixels', () => {
  const fx = createEffects();
  addEvents(fx, [{ type: 'blast', pos: [2, 3], radius: 1.5 }]);
  const ring = fx.items.find((i) => i.kind === 'ring');
  assert.ok(ring);
  assert.equal(ring.radius, 1.5 * CELL_SIZE);
  assert.equal(ring.x, 2 * CELL_SIZE + CELL_SIZE / 2);
  assert.equal(ring.y, 3 * CELL_SIZE + CELL_SIZE / 2);
});

test('effects: a lightning shot gets a jagged bolt, other shots stay straight', () => {
  const fx = createEffects();
  addEvents(fx, [
    { type: 'shot', from: [0, 0], to: [4, 0], element: 'lightning' },
    { type: 'shot', from: [0, 0], to: [4, 0], element: 'fire' },
  ]);
  const [zap, fire] = fx.items.filter((i) => i.kind === 'bolt');
  assert.ok(zap.points.length > 2);
  assert.deepEqual(zap.points[0], [zap.x1, zap.y1]);
  assert.deepEqual(zap.points.at(-1), [zap.x2, zap.y2]);
  assert.ok(zap.points.slice(1, -1).some(([, y]) => y !== zap.y1), 'inner points are off the straight line');
  assert.equal(fire.points, undefined);
});

test('effects: jaggedPoints stays within the jitter of the straight line', () => {
  const pts = jaggedPoints(0, 0, 100, 0, () => 1, 5, 8);
  assert.equal(pts.length, 6);
  for (const [, y] of pts.slice(1, -1)) assert.ok(Math.abs(y) <= 8 + 1e-9);
  assert.deepEqual(jaggedPoints(5, 5, 5, 5).length, 7); // zero length does not give NaN
  assert.ok(jaggedPoints(5, 5, 5, 5).flat().every(Number.isFinite));
});

test('effects: the shock tag adds a yellow flash', () => {
  const fx = createEffects();
  addEvents(fx, [{ type: 'hit', pos: [1, 1], damage: 20, element: 'lightning', tags: ['shock'] }]);
  assert.ok(fx.items.some((i) => i.kind === 'shockflash'));
  const none = createEffects();
  addEvents(none, [{ type: 'hit', pos: [1, 1], damage: 20, element: 'lightning', tags: [] }]);
  assert.ok(!none.items.some((i) => i.kind === 'shockflash'));
});

test('effects: old events without tags still work', () => {
  const fx = createEffects();
  addEvents(fx, [
    { type: 'hit', pos: [1, 1], damage: 7, element: 'cold' },
    { type: 'hit', pos: [1, 1], damage: 0, element: 'physical' },
  ]);
  const numbers = fx.items.filter((i) => i.kind === 'number').map((i) => i.text);
  assert.deepEqual(numbers, ['7', '면역']);
});

test('effects: an immune hit never shows crit text or a shock flash', () => {
  const fx = createEffects();
  addEvents(fx, [{ type: 'hit', pos: [1, 1], damage: 0, element: 'lightning', tags: ['crit', 'shock'] }]);
  assert.equal(fx.items.find((i) => i.kind === 'number').text, '면역');
  assert.ok(!fx.items.some((i) => i.kind === 'shockflash'));
});

test('effects: the cap of 400 holds with the new kinds, and everything expires', () => {
  const fx = createEffects();
  const events = [];
  for (let i = 0; i < 2000; i++) {
    events.push({ type: 'shot', from: [0, 0], to: [3, 0], element: 'lightning' });
    events.push({ type: 'hit', pos: [3, 0], damage: 9, element: 'lightning', tags: ['crit', 'shock'] });
    events.push({ type: 'blast', pos: [3, 0], radius: 1 });
  }
  addEvents(fx, events);
  assert.ok(fx.items.length <= 400, `items=${fx.items.length}`);
  updateEffects(fx, 0.01);
  assert.ok(fx.items.length > 0);
  updateEffects(fx, 5);
  assert.equal(fx.items.length, 0);
});
