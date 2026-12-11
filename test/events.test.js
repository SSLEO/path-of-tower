import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/core/rng.js';
import { attachSupport } from '../src/core/tower.js';
import { createRun, placeTower, startNextPhase, tickRun } from '../src/core/run.js';
import { createEffects, addEvents, updateEffects } from '../src/render/effects.js';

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

function combatRun(support) {
  const run = createRun(map, mods, createRng(1));
  placeTower(run, 'arrow', [2, 0]);
  if (support) attachSupport(run.towers[0], support);
  startNextPhase(run);
  tickRun(run, 0.05); // the slime spawns at the start of the path, in range of the tower
  return run;
}

test('a new run has an empty event list', () => {
  assert.deepEqual(createRun(map, mods, createRng(1)).events, []);
});

test('an attack emits a shot and a hit carrying positions, element and damage', () => {
  const run = combatRun();
  const shot = run.events.find((e) => e.type === 'shot');
  const hit = run.events.find((e) => e.type === 'hit');
  assert.ok(shot && hit, JSON.stringify(run.events));
  assert.deepEqual(shot.from, [2, 0]);
  assert.equal(shot.element, 'physical');
  assert.equal(hit.damage, 10);
  assert.equal(hit.element, 'physical');
  assert.deepEqual(shot.to, hit.pos);
});

test('shots carry the converted element', () => {
  const run = combatRun('element-cold');
  assert.equal(run.events.find((e) => e.type === 'shot').element, 'cold');
});

test('events are rebuilt on every tick, so unread events never pile up', () => {
  const run = combatRun();
  assert.ok(run.events.length > 0);
  tickRun(run, 0.05); // the tower is still cooling down
  assert.equal(run.events.filter((e) => e.type === 'shot').length, 0);
});

test('a killing blow emits a kill event with the monster id', () => {
  const run = combatRun();
  run.monsters[0].hpNow = 1;
  tickRun(run, 1);
  const kill = run.events.find((e) => e.type === 'kill');
  assert.ok(kill, JSON.stringify(run.events));
  assert.equal(kill.id, 'slime');
});

test('a monster reaching the end emits a leak event', () => {
  const run = combatRun();
  run.monsters[0].progress = run.map.path.length - 1;
  run.monsters[0].hpNow = 9999;
  tickRun(run, 0.01);
  assert.ok(run.events.some((e) => e.type === 'leak'));
});

test('effects: events become visuals that expire', () => {
  const fx = createEffects();
  addEvents(fx, [
    { type: 'shot', from: [2, 0], to: [0, 1], element: 'fire' },
    { type: 'hit', pos: [0, 1], damage: 14, element: 'fire' },
    { type: 'kill', pos: [0, 1], id: 'slime' },
    { type: 'leak', pos: [5, 1] },
  ]);
  const kinds = new Set(fx.items.map((i) => i.kind));
  for (const kind of ['bolt', 'number', 'burst', 'flash']) assert.ok(kinds.has(kind), `missing ${kind}`);
  const before = fx.items.length;
  updateEffects(fx, 0.01);
  assert.equal(fx.items.length, before, 'nothing expires after 10 ms');
  updateEffects(fx, 5);
  assert.equal(fx.items.length, 0, 'everything expires eventually');
});

test('effects: a damage of 0 shows as a miss marker, not a silent nothing', () => {
  const fx = createEffects();
  addEvents(fx, [{ type: 'hit', pos: [1, 1], damage: 0, element: 'physical' }]);
  const number = fx.items.find((i) => i.kind === 'number');
  assert.equal(number.text, '면역');
});

test('effects: the number of live visuals is capped so a huge fight cannot freeze the page', () => {
  const fx = createEffects();
  const many = Array.from({ length: 5000 }, () => ({ type: 'hit', pos: [1, 1], damage: 5, element: 'fire' }));
  addEvents(fx, many);
  assert.ok(fx.items.length <= 400, `items=${fx.items.length}`);
});
