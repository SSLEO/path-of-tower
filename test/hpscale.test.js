import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/core/rng.js';
import { createRun, placeTower, startNextPhase, tickRun } from '../src/core/run.js';
import { MAPS } from '../src/data/maps.js';

const mods = { startTowers: 1, choiceCount: 2, rerolls: 0, damagePct: 0, elementDamagePct: {} };
const makeMap = (hpScale) => ({
  id: 't',
  name: 't',
  grid: { w: 6, h: 3, blocked: [] },
  path: [[0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [5, 1]],
  lives: 3,
  pointMultiplier: 1,
  ...(hpScale === undefined ? {} : { hpScale }),
  waves: [{ spawns: [{ monster: 'slime', count: 1, interval: 1 }] }],
});

function firstMonster(map) {
  const run = createRun(map, mods, createRng(1));
  placeTower(run, 'arrow', [5, 0]); // far from the spawn so nothing is hit on the first tick
  startNextPhase(run);
  tickRun(run, 0.05);
  return run.monsters[0];
}

test('monsters spawn with hp scaled by the map hpScale and remember their max hp', () => {
  const m = firstMonster(makeMap(2));
  assert.equal(m.hpMax, 80); // slime hp 40 x 2
  assert.equal(m.hpNow, 80);
});

test('a map without hpScale behaves as scale 1', () => {
  const m = firstMonster(makeMap(undefined));
  assert.equal(m.hpMax, 40);
});

test('real maps never get easier: hpScale is at least 1 and does not decrease', () => {
  let previous = 1;
  for (const map of MAPS) {
    assert.ok(map.hpScale >= 1, `${map.id} hpScale=${map.hpScale}`);
    assert.ok(map.hpScale >= previous, `${map.id} is weaker than the previous map`);
    previous = map.hpScale;
  }
});
