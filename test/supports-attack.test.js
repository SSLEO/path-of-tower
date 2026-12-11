// v1.2 attack resolution (contract section 4): multishot, blast, cooldown, hit shape.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTower, attachSupport, resolveAttack, towerCooldown } from '../src/core/tower.js';

const normal = { fire: 1, cold: 1, lightning: 1, physical: 1 };
const mon = (uid, x, y, extra = {}) => ({ uid, hpNow: 100, hpMax: 100, pos: [x, y], resist: normal, status: {}, ...extra });
const tower = (...supports) => {
  const t = createTower('arrow', [0, 0]); // physical, damage 10, range 3
  for (const id of supports) assert.equal(attachSupport(t, id), true, id);
  return t;
};
const seq = (...values) => {
  let i = 0;
  return () => values[i++ % values.length];
};
const close = (a, b) => Math.abs(a - b) < 1e-9;

test('every hit has uid, damage, element, tags and statuses', () => {
  const [hit] = resolveAttack(tower(), [mon(1, 1, 0)], {});
  assert.deepEqual(Object.keys(hit).sort(), ['damage', 'element', 'statuses', 'tags', 'uid']);
});

test('resolveAttack does not mutate the monsters', () => {
  const m = mon(1, 1, 0, { status: { shockLeft: 2 } });
  const before = JSON.stringify(m);
  resolveAttack(tower('element-lightning', 'multishot'), [m, mon(2, 1.5, 0)], {});
  assert.equal(JSON.stringify(m), before);
});

test('cooldown = base x speed x heavy', () => {
  assert.equal(towerCooldown(tower()), 0.8);
  assert.ok(close(towerCooldown(tower('speed')), 0.6));
  assert.ok(close(towerCooldown(tower('heavy')), 1.04));
  assert.ok(close(towerCooldown(tower('speed', 'heavy')), 0.78));
});

test('multishot hits a single target twice at 70%, statuses only once', () => {
  const hits = resolveAttack(tower('multishot', 'poison'), [mon(1, 1, 0)], {});
  assert.deepEqual(hits.map((h) => h.uid), [1, 1]);
  assert.deepEqual(hits.map((h) => h.damage), [7, 7]);
  assert.deepEqual(hits[0].statuses, [{ type: 'poison', value: 3 }]);
  assert.deepEqual(hits[1].statuses, []);
});

test('multishot rolls crit independently for each hit', () => {
  const t = tower('multishot', 'crit');
  const hits = resolveAttack(t, [mon(1, 1, 0)], { rng: seq(0, 0.99) });
  assert.deepEqual(hits.map((h) => h.damage), [14, 7]);
  assert.deepEqual(hits.map((h) => h.tags), [['crit'], []]);
});

test('multishot with split hits each of the two targets twice', () => {
  const hits = resolveAttack(tower('multishot', 'split'), [mon(1, 1, 0), mon(2, 2, 0), mon(3, 2.5, 0)], {});
  assert.deepEqual(hits.map((h) => h.uid), [1, 1, 2, 2]);
});

test('multishot hits chain bounce targets once at full damage', () => {
  const hits = resolveAttack(tower('multishot', 'chain'), [mon(1, 1, 0), mon(2, 2, 0)], {});
  assert.deepEqual(hits.map((h) => [h.uid, h.damage]), [[1, 7], [1, 7], [2, 10]]);
});

test('a shock is consumed by the first multishot hit only', () => {
  const t = tower('element-lightning', 'multishot');
  const hits = resolveAttack(t, [mon(1, 1, 0, { status: { shockLeft: 1 } })], {});
  assert.deepEqual(hits.map((h) => h.damage), [14, 7]);
  assert.deepEqual(hits.map((h) => h.tags), [['shock'], []]);
  assert.deepEqual(hits[0].statuses, [], 'a consuming attack does not re-shock');
});

test('the second multishot hit sees the hp left by the first (execute)', () => {
  const hits = resolveAttack(tower('multishot', 'execute'), [mon(1, 1, 0, { hpNow: 36 })], {});
  // 36 -> 29 after the first 7; 29 <= 30 so the second is 7 x 1.5 = 10.5 -> 11
  assert.deepEqual(hits.map((h) => h.damage), [7, 11]);
  assert.deepEqual(hits.map((h) => h.tags), [[], ['execute']]);
});

test('a multishot attack where one hit deals damage still applies statuses once', () => {
  const imp = mon(1, 1, 0, { resist: { ...normal, fire: 0 } });
  const hits = resolveAttack(tower('element-fire', 'multishot'), [imp], {});
  assert.deepEqual(hits.map((h) => h.damage), [0, 0]);
  assert.deepEqual(hits.flatMap((h) => h.statuses), []);
});

test('blast hits neighbours within the radius at 50% base, tagged blast, without statuses', () => {
  const t = tower('blast', 'poison');
  const hits = resolveAttack(t, [mon(1, 1, 0), mon(2, 1.8, 0), mon(3, 1, 1), mon(4, 2.5, 0)], {});
  const direct = hits.filter((h) => !h.tags.includes('blast'));
  const splash = hits.filter((h) => h.tags.includes('blast'));
  assert.deepEqual(direct.map((h) => h.uid), [1]);
  assert.deepEqual(splash.map((h) => h.uid).sort(), [2, 3], 'within 1 cell; uid 4 is 1.5 cells away');
  for (const h of splash) {
    assert.equal(h.damage, 5);
    assert.deepEqual(h.tags, ['blast']);
    assert.deepEqual(h.statuses, []);
  }
});

test('blast base uses step-1 base damage and the splash target resist and armor', () => {
  const t = tower('blast', 'heavy');
  const hits = resolveAttack(
    t,
    [mon(1, 1, 0), mon(2, 1.5, 0, { armor: 3 }), mon(3, 1, 0.5, { resist: { ...normal, physical: 0 } }), mon(4, 1, -0.5, { resist: { ...normal, physical: 1.5 } })],
    {},
  );
  const dmg = Object.fromEntries(hits.filter((h) => h.tags.includes('blast')).map((h) => [h.uid, h.damage]));
  assert.deepEqual(dmg, { 2: 5, 3: 0, 4: 12 }, 'base 8: 8-3, immune 0, 8x1.5');
});

test('blast with multishot splashes once, from step-1 base (not the multishot share)', () => {
  const hits = resolveAttack(tower('blast', 'multishot'), [mon(1, 1, 0), mon(2, 1.5, 0)], {});
  const splash = hits.filter((h) => h.tags.includes('blast'));
  assert.deepEqual(splash.map((h) => [h.uid, h.damage]), [[2, 5]]);
});

test('blast never hits a directly hit monster and hits each neighbour once', () => {
  const t = tower('blast', 'split');
  // 1 and 2 are both direct (split); 3 sits next to both
  const hits = resolveAttack(t, [mon(1, 1, 0), mon(2, 1, 1), mon(3, 1.5, 0.5)], {});
  const splash = hits.filter((h) => h.tags.includes('blast'));
  assert.deepEqual(splash.map((h) => h.uid), [3]);
  const direct = hits.filter((h) => !h.tags.includes('blast'));
  assert.deepEqual(direct.map((h) => h.uid).sort(), [1, 2]);
  assert.ok(direct.every((h) => h.damage === 10));
});

test('blast never crits, never consumes shock, ignores dead monsters, and does not chain', () => {
  const t = tower('blast', 'crit');
  const hits = resolveAttack(t, [mon(1, 1, 0), mon(2, 1.6, 0), mon(3, 2.2, 0), mon(4, 0.5, 0, { hpNow: 0 })], {
    rng: () => 0,
  });
  const splash = hits.filter((h) => h.tags.includes('blast'));
  assert.deepEqual(splash.map((h) => [h.uid, h.damage, h.tags]), [[2, 5, ['blast']]], 'uid 3 is 1.2 from the direct hit');
  const lt = tower('blast', 'element-lightning');
  const lh = resolveAttack(lt, [mon(1, 1, 0), mon(2, 1.5, 0, { status: { shockLeft: 1 } })], {});
  assert.deepEqual(lh.find((h) => h.uid === 2).tags, ['blast']);
  assert.equal(lh.find((h) => h.uid === 2).damage, 5);
});

test('blast splash still gets mark and execute bonuses', () => {
  const hits = resolveAttack(tower('blast', 'execute'), [mon(1, 1, 0), mon(2, 1.5, 0, { hpNow: 10, status: { mark: 0.2, markLeft: 1 } })], {});
  const splash = hits.find((h) => h.uid === 2);
  assert.equal(splash.damage, 9, '5 x 1.2 x 1.5');
  assert.deepEqual([...splash.tags].sort(), ['blast', 'execute']);
});
