import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/core/rng.js';
import { attachSupport } from '../src/core/tower.js';
import {
  createRun,
  placeTower,
  pickSupport,
  rerollReward,
  startNextPhase,
  tickRun,
  runPoints,
  freeCells,
} from '../src/core/run.js';

const mods = (over = {}) => ({ startTowers: 1, choiceCount: 2, rerolls: 0, damagePct: 0, elementDamagePct: {}, ...over });
const oneSlime = { spawns: [{ monster: 'slime', count: 1, interval: 1 }] };
const makeMap = (over = {}) => ({
  id: 't',
  name: 't',
  grid: { w: 6, h: 3, blocked: [] },
  path: [[0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [5, 1]],
  lives: 3,
  pointMultiplier: 2,
  waves: [oneSlime, oneSlime],
  ...over,
});
const newRun = (mapOver, modsOver, seed = 1) => createRun(makeMap(mapOver), mods(modsOver), createRng(seed));

function toFirstCombat(run) {
  for (const cell of [[2, 0], [3, 0], [4, 0]].slice(0, run.setupLeft)) {
    assert.equal(placeTower(run, 'arrow', cell), true);
  }
  assert.equal(startNextPhase(run), true);
}

function playUntil(run, predicate, maxSteps = 20000) {
  for (let i = 0; i < maxSteps && !predicate(run); i++) tickRun(run, 0.1);
  assert.ok(predicate(run), `state stayed ${run.state}`);
}

function claimReward(run) {
  const r = run.reward;
  if (r.towerChoices.length > 0) assert.equal(placeTower(run, r.towerChoices[0], freeCells(run)[0]), true);
  else if (r.supportChoices.length > 0) assert.equal(pickSupport(run, r.supportChoices[0], 0), true);
}

function playAll(run) {
  for (let i = 0; i < 20000 && run.state !== 'won' && run.state !== 'lost'; i++) {
    if (run.state === 'combat') tickRun(run, 0.1);
    else if (run.state === 'reward') {
      claimReward(run);
      assert.equal(startNextPhase(run), true);
    }
  }
}

test('a new run starts in setup and needs the starting towers before combat', () => {
  const run = newRun();
  assert.equal(run.state, 'setup');
  assert.equal(startNextPhase(run), false);
  assert.equal(placeTower(run, 'arrow', [2, 0]), true);
  assert.equal(startNextPhase(run), true);
  assert.equal(run.state, 'combat');
});

test('startTowers from passives raises the number of required placements', () => {
  const run = newRun({}, { startTowers: 3 });
  placeTower(run, 'arrow', [2, 0]);
  placeTower(run, 'arrow', [3, 0]);
  assert.equal(startNextPhase(run), false);
  placeTower(run, 'arrow', [4, 0]);
  assert.equal(startNextPhase(run), true);
});

test('starting towers must be the basic arrow tower', () => {
  const run = newRun();
  assert.equal(placeTower(run, 'flame', [2, 0]), false, 'there is no flame tower any more');
  assert.equal(run.towers.length, 0);
});

test('towers cannot be placed on path, blocked, occupied or out-of-bounds cells', () => {
  const run = newRun({ grid: { w: 6, h: 3, blocked: [[5, 0]] } }, { startTowers: 2 });
  assert.equal(placeTower(run, 'arrow', [2, 1]), false, 'path');
  assert.equal(placeTower(run, 'arrow', [5, 0]), false, 'blocked');
  assert.equal(placeTower(run, 'arrow', [9, 9]), false, 'out of bounds');
  assert.equal(placeTower(run, 'arrow', [2, 0]), true);
  assert.equal(placeTower(run, 'arrow', [2, 0]), false, 'occupied');
  assert.equal(run.towers.length, 1);
});

function rewardRun(runMods, mapOver) {
  const run = newRun(mapOver, runMods);
  toFirstCombat(run);
  playUntil(run, (r) => r.state === 'reward');
  return run;
}

test('a reward offers the basic tower plus choiceCount supports, and only one may be taken', () => {
  const run = rewardRun({ choiceCount: 2 });
  assert.deepEqual(run.reward.towerChoices, ['arrow']);
  assert.equal(run.reward.supportChoices.length, 2);
  assert.equal(run.reward.picked, false);
});

test('choiceCount from passives raises the number of supports offered', () => {
  const run = rewardRun({ choiceCount: 4 });
  assert.equal(run.reward.supportChoices.length, 4);
});

test('taking the tower locks out the support, and the next phase can then start', () => {
  const run = rewardRun();
  assert.equal(startNextPhase(run), false, 'nothing taken yet');
  assert.equal(placeTower(run, 'arrow', freeCells(run)[0]), true);
  assert.equal(run.reward.picked, true);
  assert.equal(pickSupport(run, run.reward.supportChoices[0], 0), false, 'second pick refused');
  assert.equal(run.towers.length, 2);
  assert.deepEqual(run.towers[0].supports, []);
  assert.equal(startNextPhase(run), true);
  assert.equal(run.state, 'combat');
});

test('taking a support locks out the extra tower', () => {
  const run = rewardRun();
  const offered = run.reward.supportChoices[0];
  assert.equal(pickSupport(run, offered, 0), true);
  assert.equal(placeTower(run, 'arrow', freeCells(run)[0]), false, 'second pick refused');
  assert.equal(run.towers.length, 1);
  assert.deepEqual(run.towers[0].supports, [offered]);
  assert.equal(startNextPhase(run), true);
});

test('a failed placement keeps the reward pending', () => {
  const run = rewardRun();
  assert.equal(placeTower(run, 'arrow', [2, 1]), false, 'path cell');
  assert.equal(run.reward.picked, false);
});

test('pickSupport rejects unoffered supports and bad tower indexes without using up the reward', () => {
  const run = rewardRun();
  const offered = run.reward.supportChoices[0];
  assert.equal(pickSupport(run, 'not-a-support', 0), false);
  assert.equal(pickSupport(run, offered, 99), false);
  assert.equal(run.reward.picked, false);
  assert.equal(pickSupport(run, offered, 0), true);
});

test('a support that the chosen tower cannot hold is refused and keeps the reward pending', () => {
  const run = newRun({}, { startTowers: 2 });
  placeTower(run, 'arrow', [2, 0]);
  placeTower(run, 'arrow', [3, 0]);
  attachSupport(run.towers[0], 'element-fire');
  startNextPhase(run);
  playUntil(run, (r) => r.state === 'reward');
  run.reward.supportChoices = ['element-cold']; // force the offer so the test does not depend on the draw
  assert.equal(pickSupport(run, 'element-cold', 0), false, 'tower 0 already has an element');
  assert.equal(run.reward.picked, false);
  assert.equal(pickSupport(run, 'element-cold', 1), true);
});

test('rerollReward spends rerolls, keeps the tower option, and is refused at zero or after a pick', () => {
  const none = rewardRun({ rerolls: 0 });
  assert.equal(rerollReward(none), false);

  const run = rewardRun({ rerolls: 1 });
  assert.equal(rerollReward(run), true);
  assert.equal(run.rerollsLeft, 0);
  assert.deepEqual(run.reward.towerChoices, ['arrow']);
  assert.equal(run.reward.supportChoices.length, 2);
  assert.equal(rerollReward(run), false);

  const picked = rewardRun({ rerolls: 2 });
  placeTower(picked, 'arrow', freeCells(picked)[0]);
  assert.equal(rerollReward(picked), false, 'reward already taken');
});

test('when the grid is full only supports are offered, and the run is not blocked', () => {
  const map = { grid: { w: 3, h: 2, blocked: [] }, path: [[0, 0], [1, 0], [2, 0]] };
  const run = newRun(map, { startTowers: 3 });
  for (const cell of [[0, 1], [1, 1], [2, 1]]) placeTower(run, 'arrow', cell);
  assert.equal(startNextPhase(run), true);
  playUntil(run, (r) => r.state === 'reward');
  assert.deepEqual(run.reward.towerChoices, []);
  assert.equal(run.reward.picked, false);
  assert.equal(pickSupport(run, run.reward.supportChoices[0], 0), true);
  assert.equal(startNextPhase(run), true);
});

test('when no tower can accept a support only the tower is offered', () => {
  const run = newRun();
  placeTower(run, 'arrow', [2, 0]);
  attachSupport(run.towers[0], 'split');
  attachSupport(run.towers[0], 'chain');
  startNextPhase(run);
  playUntil(run, (r) => r.state === 'reward');
  assert.deepEqual(run.reward.supportChoices, []);
  assert.deepEqual(run.reward.towerChoices, ['arrow']);
  assert.equal(run.reward.picked, false);
});

test('with nothing left to offer the reward is skipped instead of soft-locking the run', () => {
  const map = { grid: { w: 3, h: 2, blocked: [] }, path: [[0, 0], [1, 0], [2, 0]] };
  const run = newRun(map, { startTowers: 3 });
  for (const cell of [[0, 1], [1, 1], [2, 1]]) placeTower(run, 'arrow', cell);
  for (const tower of run.towers) {
    attachSupport(tower, 'split');
    attachSupport(tower, 'chain');
  }
  startNextPhase(run);
  playUntil(run, (r) => r.state === 'reward');
  assert.deepEqual(run.reward.towerChoices, []);
  assert.deepEqual(run.reward.supportChoices, []);
  assert.equal(run.reward.picked, true);
  assert.equal(startNextPhase(run), true);
});

test('leaking monsters cost lives, lives never go below 0, and a lost run pays nothing', () => {
  const swarm = { spawns: [{ monster: 'slime', count: 8, interval: 0.3 }] };
  const run = newRun({ waves: [swarm, swarm] });
  toFirstCombat(run);
  playUntil(run, (r) => r.state === 'lost');
  assert.equal(run.lives, 0);
  assert.equal(runPoints(run), 0);
});

test('clearing every wave wins and pays floor(lives x pointMultiplier)', () => {
  const run = newRun();
  toFirstCombat(run);
  playAll(run);
  assert.equal(run.state, 'won');
  assert.equal(run.lives, 3);
  assert.equal(runPoints(run), 6);
});

test('actions outside their state are refused', () => {
  const run = newRun();
  toFirstCombat(run);
  assert.equal(placeTower(run, 'arrow', [3, 0]), false, 'placing during combat');
  assert.equal(startNextPhase(run), false, 'starting a phase during combat');
  assert.equal(pickSupport(run, 'split', 0), false);
  assert.equal(rerollReward(run), false);
});
