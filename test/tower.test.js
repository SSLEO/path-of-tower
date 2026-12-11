import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTower, attachSupport, canAttach, towerElement, resolveAttack } from '../src/core/tower.js';

const normal = { fire: 1, cold: 1, physical: 1 };
const mon = (uid, x, y, extra = {}) => ({ uid, hpNow: 100, pos: [x, y], resist: normal, status: {}, ...extra });
const arrow = () => createTower('arrow', [0, 0]); // physical, damage 10, range 3
const uids = (hits) => hits.map((h) => h.uid);

test('createTower copies the definition and starts without supports', () => {
  const t = arrow();
  assert.equal(t.id, 'arrow');
  assert.equal(t.def.damage, 10);
  assert.deepEqual(t.supports, []);
  assert.deepEqual(t.cell, [0, 0]);
});

test('attachSupport allows two distinct known supports only', () => {
  const t = arrow();
  assert.equal(attachSupport(t, 'split'), true);
  assert.equal(attachSupport(t, 'split'), false, 'duplicate');
  assert.equal(attachSupport(t, 'nope'), false, 'unknown');
  assert.equal(attachSupport(t, 'chain'), true);
  assert.equal(attachSupport(t, 'slow'), false, 'third slot');
  assert.deepEqual(t.supports, ['split', 'chain']);
});

test('a tower is physical until an element support is attached', () => {
  const t = arrow();
  assert.equal(towerElement(t), 'physical');
  assert.equal(attachSupport(t, 'element-fire'), true);
  assert.equal(towerElement(t), 'fire');
});

test('a tower takes only one element support, and canAttach agrees with attachSupport', () => {
  const t = arrow();
  attachSupport(t, 'element-fire');
  assert.equal(canAttach(t, 'element-cold'), false);
  assert.equal(attachSupport(t, 'element-cold'), false);
  assert.equal(canAttach(t, 'split'), true);
  assert.equal(canAttach(t, 'nope'), false);
  attachSupport(t, 'split');
  assert.equal(canAttach(t, 'chain'), false, 'slots are full');
});

test('an element support changes the damage element and scales damage', () => {
  const fire = arrow();
  attachSupport(fire, 'element-fire');
  const ghost = mon(1, 1, 0, { resist: { ...normal, physical: 0, fire: 1.5 } });
  assert.equal(resolveAttack(arrow(), [ghost], {})[0].damage, 0, 'plain arrow cannot hurt it');
  assert.equal(resolveAttack(fire, [ghost], {})[0].damage, 21, '10 x 1.4 x 1.5');
  const imp = mon(2, 1, 0, { resist: { ...normal, fire: 0 } });
  assert.equal(resolveAttack(fire, [imp], {})[0].damage, 0, 'fire is still resisted by fire-immune monsters');
});

test('element damage passives apply to the converted element, not to physical', () => {
  const fire = arrow();
  attachSupport(fire, 'element-fire');
  const hit = resolveAttack(fire, [mon(1, 1, 0)], { elementDamagePct: { fire: 100, physical: 500 } })[0];
  assert.equal(hit.damage, 28, '10 x 1.4 x 2');
});

test('no monster in range gives no hits', () => {
  assert.deepEqual(resolveAttack(arrow(), [mon(1, 10, 0)], {}), []);
});

test('without supports it hits only the nearest monster once', () => {
  const hits = resolveAttack(arrow(), [mon(1, 2, 0), mon(2, 1, 0)], {});
  assert.deepEqual(uids(hits), [2]);
  assert.equal(hits[0].damage, 10);
  assert.deepEqual(hits[0].statuses, []);
});

test('dead monsters are ignored', () => {
  const hits = resolveAttack(arrow(), [mon(1, 1, 0, { hpNow: 0 }), mon(2, 2, 0)], {});
  assert.deepEqual(uids(hits), [2]);
});

test('global damage mods and immunity are applied', () => {
  const t = arrow();
  assert.equal(resolveAttack(t, [mon(1, 1, 0)], { damagePct: 100 })[0].damage, 20);
  assert.equal(resolveAttack(t, [mon(1, 1, 0, { resist: { ...normal, physical: 0 } })], {})[0].damage, 0);
});

test('split hits the two nearest distinct monsters, or one if only one exists', () => {
  const t = arrow();
  attachSupport(t, 'split');
  const three = resolveAttack(t, [mon(1, 3, 0), mon(2, 1, 0), mon(3, 2, 0)], {});
  assert.deepEqual(uids(three).sort(), [2, 3]);
  assert.deepEqual(uids(resolveAttack(t, [mon(1, 1, 0)], {})), [1]);
});

test('chain jumps up to 3 times and never hits the same monster twice', () => {
  const t = arrow();
  attachSupport(t, 'chain');
  const line = [mon(1, 3, 0), mon(2, 4.5, 0), mon(3, 6, 0), mon(4, 7.5, 0), mon(5, 9, 0)];
  const hits = resolveAttack(t, line, {});
  assert.deepEqual(uids(hits), [1, 2, 3, 4]);
  assert.equal(new Set(uids(hits)).size, hits.length);
});

test('chain between two close monsters does not bounce back', () => {
  const t = arrow();
  attachSupport(t, 'chain');
  const hits = resolveAttack(t, [mon(1, 1, 0), mon(2, 1.5, 0)], {});
  assert.deepEqual(uids(hits), [1, 2]);
});

test('chain does not jump to monsters farther than the chain range', () => {
  const t = arrow();
  attachSupport(t, 'chain');
  const hits = resolveAttack(t, [mon(1, 1, 0), mon(2, 6, 0)], {});
  assert.deepEqual(uids(hits), [1]);
});

test('slow, poison and weaken attach statuses to hits', () => {
  const t = arrow();
  attachSupport(t, 'slow');
  attachSupport(t, 'poison');
  const [hit] = resolveAttack(t, [mon(1, 1, 0)], {});
  assert.deepEqual(hit.statuses.map((s) => s.type).sort(), ['poison', 'slow']);

  const w = arrow();
  attachSupport(w, 'weaken-fire');
  const [wh] = resolveAttack(w, [mon(1, 1, 0)], {});
  assert.deepEqual(wh.statuses, [{ type: 'weaken', value: 0.5, element: 'fire' }]);
});

test('pierce hits up to 3 monsters along the line but not off-line ones', () => {
  const t = arrow();
  attachSupport(t, 'pierce');
  const hits = resolveAttack(t, [mon(1, 1, 0), mon(2, 2, 0), mon(3, 3, 0), mon(4, 2, 2)], {});
  assert.deepEqual(uids(hits).sort(), [1, 2, 3]);
});

test('the range support extends the attack range by 30 percent', () => {
  const t = arrow();
  assert.deepEqual(resolveAttack(t, [mon(1, 3.5, 0)], {}), []);
  attachSupport(t, 'range');
  assert.deepEqual(uids(resolveAttack(t, [mon(1, 3.5, 0)], {})), [1]);
});
