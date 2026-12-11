// v1.2 hit pipeline (contract section 3 and the status rules of section 5) through resolveAttack.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTower, attachSupport, resolveAttack, towerBaseDamage } from '../src/core/tower.js';

const normal = { fire: 1, cold: 1, lightning: 1, physical: 1 };
const mon = (extra = {}) => ({ uid: 1, hpNow: 100, hpMax: 100, pos: [1, 0], resist: normal, status: {}, ...extra });
const tower = (...supports) => {
  const t = createTower('arrow', [0, 0]); // physical, damage 10, range 3
  for (const id of supports) assert.equal(attachSupport(t, id), true, id);
  return t;
};
const hitOf = (t, m = mon(), mods = {}) => resolveAttack(t, [m], mods)[0];
const types = (hit) => hit.statuses.map((s) => s.type).sort();
const seq = (...values) => {
  let i = 0;
  return () => values[i++ % values.length];
};

test('base damage = damage x element damageMult x heavy damageMult x (1 + damage)', () => {
  assert.equal(towerBaseDamage(tower()), 10);
  assert.equal(towerBaseDamage(tower('element-cold')), 7);
  assert.equal(towerBaseDamage(tower('heavy')), 16);
  assert.equal(towerBaseDamage(tower('damage')), 12.5);
  assert.equal(towerBaseDamage(tower('heavy', 'damage')), 20);
  assert.ok(Math.abs(towerBaseDamage(tower('element-cold', 'heavy')) - 11.2) < 1e-9);
});

test('heavy and damage raise the hit', () => {
  assert.equal(hitOf(tower('heavy')).damage, 16);
  assert.equal(hitOf(tower('damage')).damage, 13, '12.5 rounds to 13');
  assert.equal(hitOf(tower('heavy', 'damage')).damage, 20);
});

test('element-fire applies burn with dps = 0.3 x base damage', () => {
  const hit = hitOf(tower('element-fire', 'heavy'));
  assert.equal(hit.element, 'fire');
  const burn = hit.statuses.find((s) => s.type === 'burn');
  assert.ok(Math.abs(burn.value - 0.3 * 16) < 1e-9, JSON.stringify(burn));
});

test('element-lightning applies shock to a target that is not shocked yet', () => {
  const hit = hitOf(tower('element-lightning'));
  assert.equal(hit.damage, 10);
  assert.deepEqual(hit.tags, []);
  assert.deepEqual(types(hit), ['shock']);
});

test('bleed applies dps = 0.25 x base damage', () => {
  const hit = hitOf(tower('bleed', 'heavy'));
  assert.deepEqual(hit.statuses, [{ type: 'bleed', value: 4 }]);
});

test('mark applies a mark status, and a marked target takes x(1 + mark)', () => {
  assert.deepEqual(hitOf(tower('mark')).statuses, [{ type: 'mark', value: 0.2 }]);
  const marked = mon({ status: { mark: 0.2, markLeft: 1 } });
  assert.equal(hitOf(tower(), marked).damage, 12, 'any tower benefits from the mark');
  const expired = mon({ status: { mark: 0.2, markLeft: 0 } });
  assert.equal(hitOf(tower(), expired).damage, 10);
});

test('execute adds 50% at exactly 30% hp and below, not above', () => {
  const t = tower('execute');
  const at = hitOf(t, mon({ hpNow: 30 }));
  assert.equal(at.damage, 15);
  assert.deepEqual(at.tags, ['execute']);
  const above = hitOf(t, mon({ hpNow: 31 }));
  assert.equal(above.damage, 10);
  assert.deepEqual(above.tags, []);
  assert.equal(hitOf(tower(), mon({ hpNow: 10 })).damage, 10, 'no execute support, no bonus');
});

test('crit doubles the hit when the combat rng rolls below the chance', () => {
  const t = tower('crit');
  const crit = hitOf(t, mon(), { rng: () => 0 });
  assert.equal(crit.damage, 20);
  assert.deepEqual(crit.tags, ['crit']);
  const plain = hitOf(t, mon(), { rng: () => 0.99 });
  assert.equal(plain.damage, 10);
  assert.deepEqual(plain.tags, []);
  assert.equal(hitOf(t, mon(), {}).damage, 10, 'without an rng a tower never crits');
});

test('the rng is only consumed by towers with crit', () => {
  let calls = 0;
  hitOf(tower('heavy'), mon(), { rng: () => (calls++, 0) });
  assert.equal(calls, 0);
});

test('a shocked target takes 2x from a lightning hit, which consumes the shock and does not re-shock', () => {
  const t = tower('element-lightning');
  const hit = hitOf(t, mon({ status: { shockLeft: 1 } }));
  assert.equal(hit.damage, 20);
  assert.deepEqual(hit.tags, ['shock']);
  assert.deepEqual(types(hit), [], 'the consuming hit leaves the target unshocked');
});

test('shock is only used by lightning hits', () => {
  const hit = hitOf(tower(), mon({ status: { shockLeft: 1 } }));
  assert.equal(hit.damage, 10);
  assert.deepEqual(hit.tags, []);
});

test('mark, execute, crit and shock all multiply together', () => {
  const t = tower('element-lightning', 'crit');
  const m = mon({ hpNow: 20, status: { mark: 0.2, markLeft: 2, shockLeft: 2 } });
  const hit = hitOf(t, m, { rng: () => 0 });
  assert.equal(hit.damage, 48, '10 x 1.2 x 2 x 2');
  assert.deepEqual([...hit.tags].sort(), ['crit', 'shock']);
  const ex = tower('execute', 'crit');
  assert.equal(hitOf(ex, m, { rng: () => 0 }).damage, 36, '10 x 1.2 x 1.5 x 2');
});

test('armor reduces physical hits with a minimum of 1, armor-pierce and elements ignore it', () => {
  assert.equal(hitOf(tower(), mon({ armor: 4 })).damage, 6);
  assert.equal(hitOf(tower(), mon({ armor: 50 })).damage, 1);
  assert.equal(hitOf(tower('armor-pierce'), mon({ armor: 4 })).damage, 10);
  assert.equal(hitOf(tower('element-fire'), mon({ armor: 4 })).damage, 10);
  assert.equal(hitOf(tower('element-lightning'), mon({ armor: 4 })).damage, 10);
  assert.equal(hitOf(tower('heavy'), mon({ armor: 4 })).damage, 12, '16 - 4');
});

test('a monster without armor or a lightning resist entry does not crash', () => {
  const old = { uid: 1, hpNow: 40, pos: [1, 0], resist: { fire: 1, cold: 1, physical: 1 }, status: {} };
  assert.equal(hitOf(tower('element-lightning'), old).damage, 10);
  assert.equal(hitOf(tower(), old).damage, 10);
});

test('a fire-immune target takes 0, gets no burn, no mark, but still poison', () => {
  const imp = mon({ resist: { ...normal, fire: 0 } });
  const hit = hitOf(tower('element-fire', 'poison'), imp);
  assert.equal(hit.damage, 0);
  assert.deepEqual(hit.tags, []);
  assert.deepEqual(types(hit), ['poison']);
  const marker = hitOf(tower('element-fire', 'mark'), imp);
  assert.deepEqual(marker.statuses, []);
});

test('a physical-immune target gets no bleed, but weaken still applies on a 0-damage hit', () => {
  const ghost = mon({ resist: { ...normal, physical: 0 } });
  const bleed = hitOf(tower('bleed'), ghost);
  assert.equal(bleed.damage, 0);
  assert.deepEqual(bleed.statuses, []);
  const weaken = hitOf(tower('weaken-physical'), ghost);
  assert.deepEqual(weaken.statuses, [{ type: 'weaken', value: 0.5, element: 'physical' }]);
});

test('bleed is blocked on a physical-immune target even when a fire hit lands', () => {
  const ghost = mon({ resist: { ...normal, physical: 0 } });
  const hit = hitOf(tower('element-fire', 'bleed'), ghost);
  assert.equal(hit.damage, 10);
  assert.deepEqual(types(hit), ['burn']);
});

test('burn is blocked when resist.fire is 0 even if weaken lets fire damage through', () => {
  const imp = mon({ resist: { ...normal, fire: 0 }, status: { weakened: { fire: 0.5 } } });
  const hit = hitOf(tower('element-fire', 'poison'), imp);
  assert.equal(hit.damage, 5);
  assert.deepEqual(types(hit), ['poison']);
});

test('a cold-immune target gets no slow, a lightning-immune one no shock', () => {
  assert.deepEqual(hitOf(tower('element-cold'), mon({ resist: { ...normal, cold: 0 } })).statuses, []);
  assert.deepEqual(hitOf(tower('element-lightning'), mon({ resist: { ...normal, lightning: 0 } })).statuses, []);
});

test('an immune target does not consume its shock', () => {
  const m = mon({ resist: { ...normal, lightning: 0 }, status: { shockLeft: 1 } });
  const hit = hitOf(tower('element-lightning'), m);
  assert.equal(hit.damage, 0);
  assert.deepEqual(hit.tags, []);
});

test('weaken-lightning is a valid weaken status', () => {
  assert.deepEqual(hitOf(tower('weaken-lightning')).statuses, [{ type: 'weaken', value: 0.5, element: 'lightning' }]);
});

test('crit rolls follow the injected rng hit by hit', () => {
  const t = tower('crit', 'split');
  const hits = resolveAttack(t, [mon(), mon({ uid: 2, pos: [2, 0] })], { rng: seq(0.5, 0.1) });
  assert.deepEqual(hits.map((h) => h.damage), [10, 20]);
});
