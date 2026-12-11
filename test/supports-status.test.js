// v1.2 statuses in the run (contract section 5): shape, no stacking, DoT channels, timers, combat rng.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/core/rng.js';
import { attachSupport } from '../src/core/tower.js';
import { createRun, placeTower, startNextPhase, tickRun, applyStatus, createStatus } from '../src/core/run.js';

const mods = { startTowers: 1, choiceCount: 2, rerolls: 0, damagePct: 0, elementDamagePct: {} };
const map = {
  id: 't',
  name: 't',
  grid: { w: 6, h: 3, blocked: [] },
  path: [[0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [5, 1]],
  lives: 3,
  pointMultiplier: 1,
  waves: [{ spawns: [{ monster: 'slime', count: 1, interval: 1 }] }],
};
const close = (a, b, eps = 1e-9) => Math.abs(a - b) < eps;

/** A run in combat with one slime spawned; `quiet` keeps the tower from attacking. */
function combatRun({ supports = [], quiet = false, seed = 1 } = {}) {
  const run = createRun(map, mods, createRng(seed));
  placeTower(run, 'arrow', quiet ? [5, 0] : [2, 0]);
  for (const id of supports) assert.equal(attachSupport(run.towers[0], id), true, id);
  startNextPhase(run);
  if (quiet) run.towers[0].cooldownLeft = 1e9;
  tickRun(run, 0.01);
  return run;
}
const freeze = (m) => {
  m.speed = 0; // stays in place so it never leaks
  m.hpNow = m.hpMax = 1000;
};

test('a spawned monster has the full v1.2 status shape, all zero, and armor 0 when the data has none', () => {
  const run = combatRun({ quiet: true });
  const m = run.monsters[0];
  assert.deepEqual(m.status, {
    weakened: {},
    slow: 0,
    slowLeft: 0,
    poison: 0,
    poisonLeft: 0,
    burn: 0,
    burnLeft: 0,
    bleed: 0,
    bleedLeft: 0,
    shockLeft: 0,
    mark: 0,
    markLeft: 0,
  });
  assert.deepEqual(createStatus(), m.status);
  assert.equal(m.armor, 0);
});

test('applying a status sets its full duration: slow 2s, poison/burn/bleed/shock/mark 3s', () => {
  const m = { status: createStatus() };
  applyStatus(m, { type: 'slow', value: 0.35 });
  applyStatus(m, { type: 'poison', value: 3 });
  applyStatus(m, { type: 'burn', value: 3 });
  applyStatus(m, { type: 'bleed', value: 2.5 });
  applyStatus(m, { type: 'shock', value: 2 });
  applyStatus(m, { type: 'mark', value: 0.2 });
  applyStatus(m, { type: 'weaken', value: 0.5, element: 'lightning' });
  const s = m.status;
  assert.deepEqual(
    [s.slowLeft, s.poisonLeft, s.burnLeft, s.bleedLeft, s.shockLeft, s.markLeft],
    [2, 3, 3, 3, 3, 3],
  );
  assert.deepEqual([s.slow, s.poison, s.burn, s.bleed, s.mark], [0.35, 3, 3, 2.5, 0.2]);
  assert.deepEqual(s.weakened, { lightning: 0.5 });
});

test('re-applying refreshes the timer and keeps the stronger value instead of stacking', () => {
  const m = { status: createStatus() };
  applyStatus(m, { type: 'burn', value: 4 });
  m.status.burnLeft = 1;
  applyStatus(m, { type: 'burn', value: 3 });
  assert.equal(m.status.burn, 4, 'weaker re-application keeps the stronger value');
  assert.equal(m.status.burnLeft, 3, 'timer back to full');
  applyStatus(m, { type: 'burn', value: 6 });
  assert.equal(m.status.burn, 6);
  applyStatus(m, { type: 'bleed', value: 1 });
  applyStatus(m, { type: 'bleed', value: 1 });
  assert.equal(m.status.bleed, 1, 'not 2');
});

test('applyStatus fills in a partial or missing status object', () => {
  const m = {};
  applyStatus(m, { type: 'shock', value: 2 });
  assert.equal(m.status.shockLeft, 3);
});

test('DoT ticks dps x min(dt, timeLeft) on independent channels together', () => {
  const run = combatRun({ quiet: true });
  const m = run.monsters[0];
  freeze(m);
  applyStatus(m, { type: 'poison', value: 3 });
  applyStatus(m, { type: 'burn', value: 4 });
  applyStatus(m, { type: 'bleed', value: 5 });
  tickRun(run, 1);
  assert.ok(close(m.hpNow, 1000 - 12), String(m.hpNow));
  m.status.burnLeft = 0.5;
  tickRun(run, 1);
  assert.ok(close(m.hpNow, 1000 - 12 - 3 - 2 - 5), String(m.hpNow));
});

test('DoT ignores resist and armor', () => {
  const run = combatRun({ quiet: true });
  const m = run.monsters[0];
  freeze(m);
  m.armor = 50;
  m.resist = { fire: 0, cold: 0, lightning: 0, physical: 0 };
  applyStatus(m, { type: 'burn', value: 2 });
  applyStatus(m, { type: 'bleed', value: 2 });
  tickRun(run, 1);
  assert.ok(close(m.hpNow, 996));
});

test('status timers run out and the expired value is cleared', () => {
  const run = combatRun({ quiet: true });
  const m = run.monsters[0];
  freeze(m);
  for (const type of ['slow', 'poison', 'burn', 'bleed', 'shock', 'mark']) applyStatus(m, { type, value: 0.5 });
  tickRun(run, 1);
  assert.ok(close(m.status.markLeft, 2) && close(m.status.shockLeft, 2) && close(m.status.slowLeft, 1));
  for (let i = 0; i < 4; i++) tickRun(run, 1);
  const s = m.status;
  assert.deepEqual(
    [s.slowLeft, s.poisonLeft, s.burnLeft, s.bleedLeft, s.shockLeft, s.markLeft, s.slow, s.poison, s.burn, s.bleed, s.mark],
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  );
  applyStatus(m, { type: 'burn', value: 0.1 });
  assert.equal(m.status.burn, 0.1, 'a weaker burn after expiry is not held up by the old value');
});

test('a monster killed by DoT emits a kill event and is removed', () => {
  const run = combatRun({ quiet: true });
  const m = run.monsters[0];
  m.speed = 0;
  m.hpNow = 1;
  applyStatus(m, { type: 'bleed', value: 5 });
  tickRun(run, 0.5);
  assert.ok(run.events.some((e) => e.type === 'kill' && e.id === 'slime'), JSON.stringify(run.events));
  assert.equal(run.monsters.length, 0);
});

test('a lightning tower shocks its target, and the next lightning hit doubles and consumes the shock', () => {
  const run = combatRun({ supports: ['element-lightning'] });
  const m = run.monsters[0];
  assert.ok(close(m.status.shockLeft, 3), 'first hit shocks');
  freeze(m);
  tickRun(run, 0.8); // next attack
  const hit = run.events.find((e) => e.type === 'hit');
  assert.equal(hit.damage, 20);
  assert.deepEqual(hit.tags, ['shock']);
  assert.equal(m.status.shockLeft, 0, 'consumed');
});

test('burn applied in the run uses the applying tower base damage', () => {
  const run = combatRun({ supports: ['element-fire', 'heavy'] });
  const m = run.monsters[0];
  assert.ok(close(m.status.burn, 0.3 * 16));
  assert.equal(m.status.burnLeft, 3);
});

test('cold slows and mark marks through the run', () => {
  const run = combatRun({ supports: ['element-cold', 'mark'] });
  const s = run.monsters[0].status;
  assert.equal(s.slow, 0.35);
  assert.equal(s.slowLeft, 2);
  assert.equal(s.mark, 0.2);
  assert.equal(s.markLeft, 3);
});

test('the run cooldown follows speed and heavy', () => {
  const run = combatRun({ supports: ['speed'] });
  freeze(run.monsters[0]);
  let shots = 0;
  for (let i = 0; i < 60; i++) {
    tickRun(run, 0.05);
    shots += run.events.filter((e) => e.type === 'shot').length;
  }
  assert.equal(shots, 5, '3 s / 0.6 s');
  const heavy = combatRun({ supports: ['heavy'] });
  assert.ok(close(heavy.towers[0].cooldownLeft, 1.04 - 0.01));
});

test('the run has a combat rng derived from the run rng, used for crits and reproducible per seed', () => {
  const a = createRun(map, mods, createRng(7));
  const b = createRun(map, mods, createRng(7));
  assert.equal(typeof a.combatRng, 'function');
  const take = (r) => Array.from({ length: 5 }, () => r.combatRng());
  assert.deepEqual(take(a), take(b));
  const c = createRun(map, mods, createRng(8));
  assert.notDeepEqual(take(createRun(map, mods, createRng(7))), take(c));

  const crits = (seed) => {
    const run = combatRun({ supports: ['crit'], seed });
    freeze(run.monsters[0]);
    run.monsters[0].hpNow = 1e9; // never dies, so the run stays in combat
    const tags = [];
    for (let i = 0; i < 2000; i++) {
      tickRun(run, 0.1);
      for (const e of run.events) if (e.type === 'hit') tags.push(e.tags.includes('crit'));
    }
    return tags;
  };
  const first = crits(3);
  assert.deepEqual(crits(3), first, 'same seed, same crits');
  const rate = first.filter(Boolean).length / first.length;
  assert.ok(rate > 0.1 && rate < 0.3, `crit rate ${rate}`);
});
