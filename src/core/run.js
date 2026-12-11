import { TOWERS } from '../data/towers.js';
import { SUPPORTS } from '../data/supports.js';
import { MONSTERS } from '../data/monsters.js';
import { createTower, attachSupport, canAttach, towerElement, resolveAttack } from './tower.js';
import { rollChoices } from './draft.js';

const BASIC_TOWER = 'arrow';
const SLOW_SECONDS = 2;
const POISON_SECONDS = 3;
const cellKey = ([x, y]) => `${x},${y}`;

/**
 * @typedef {{startTowers:number, choiceCount:number, rerolls:number, damagePct:number, elementDamagePct:Record<string,number>}} RunModifiers
 */

export function createRun(map, mods, rng) {
  return {
    map,
    mods,
    rng,
    state: 'setup', // setup | combat | reward | won | lost
    lives: map.lives,
    towers: [],
    monsters: [],
    setupLeft: mods.startTowers,
    phaseIndex: -1,
    clock: 0,
    queue: [],
    nextUid: 1,
    reward: null,
    events: [],
    rerollsLeft: mods.rerolls,
    awarded: false,
  };
}

function isPathCell(run, cell) {
  return run.map.path.some((p) => p[0] === cell[0] && p[1] === cell[1]);
}

function isFreeCell(run, cell) {
  const [x, y] = cell;
  const { w, h, blocked } = run.map.grid;
  if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= w || y >= h) return false;
  if (blocked.some((b) => b[0] === x && b[1] === y)) return false;
  if (isPathCell(run, cell)) return false;
  return !run.towers.some((t) => t.cell[0] === x && t.cell[1] === y);
}

export function freeCells(run) {
  const cells = [];
  for (let y = 0; y < run.map.grid.h; y++) {
    for (let x = 0; x < run.map.grid.w; x++) if (isFreeCell(run, [x, y])) cells.push([x, y]);
  }
  return cells;
}

export function placeTower(run, towerId, cell) {
  if (!cell || !TOWERS[towerId] || !isFreeCell(run, cell)) return false;
  if (run.state === 'setup') {
    if (run.setupLeft <= 0 || towerId !== BASIC_TOWER) return false;
    run.towers.push(createTower(towerId, cell));
    run.setupLeft -= 1;
    return true;
  }
  // A reward is ONE pick: an extra tower or one support, never both.
  if (run.state === 'reward' && run.reward && !run.reward.picked) {
    if (!run.reward.towerChoices.includes(towerId)) return false;
    run.towers.push(createTower(towerId, cell));
    run.reward.picked = true;
    return true;
  }
  return false;
}

export function pickSupport(run, supportId, towerIndex) {
  if (run.state !== 'reward' || !run.reward || run.reward.picked) return false;
  if (!run.reward.supportChoices.includes(supportId)) return false;
  const tower = run.towers[towerIndex];
  if (!tower || !attachSupport(tower, supportId)) return false;
  run.reward.picked = true;
  return true;
}

/** The tower option is always offered while a cell is free; supports are drawn at random. */
function buildReward(run) {
  const towerChoices = freeCells(run).length > 0 ? [BASIC_TOWER] : [];
  const supportPool = Object.keys(SUPPORTS).filter((id) => run.towers.some((t) => canAttach(t, id)));
  const supportChoices = rollChoices(supportPool, run.mods.choiceCount, run.rng);
  return { towerChoices, supportChoices, picked: towerChoices.length === 0 && supportChoices.length === 0 };
}

export function rerollReward(run) {
  if (run.state !== 'reward' || !run.reward || run.rerollsLeft <= 0) return false;
  if (run.reward.picked || run.reward.supportChoices.length === 0) return false;
  run.reward.supportChoices = buildReward(run).supportChoices;
  run.rerollsLeft -= 1;
  return true;
}

function buildQueue(wave) {
  const events = [];
  let t = 0;
  for (const group of wave.spawns) {
    for (let i = 0; i < group.count; i++) {
      events.push({ time: t, monster: group.monster });
      t += group.interval;
    }
    t += group.interval;
  }
  return events;
}

export function startNextPhase(run) {
  const ready =
    (run.state === 'setup' && run.setupLeft === 0) ||
    (run.state === 'reward' && run.reward && run.reward.picked);
  if (!ready) return false;
  run.phaseIndex += 1;
  run.reward = null;
  run.clock = 0;
  run.queue = buildQueue(run.map.waves[run.phaseIndex]);
  run.state = 'combat';
  return true;
}

function positionAt(path, progress) {
  const last = path.length - 1;
  const i = Math.min(Math.floor(progress), last);
  const f = Math.min(progress - i, 1);
  const a = path[i];
  const b = path[Math.min(i + 1, last)];
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
}

function spawnMonster(run, id) {
  const def = MONSTERS[id];
  const hp = Math.round(def.hp * (run.map.hpScale ?? 1));
  run.monsters.push({
    uid: run.nextUid++,
    id,
    hpNow: hp,
    hpMax: hp,
    speed: def.speed,
    resist: def.resist,
    progress: 0,
    pos: [...run.map.path[0]],
    status: { weakened: {}, slow: 0, slowLeft: 0, poison: 0, poisonLeft: 0 },
  });
}

function applyStatus(monster, status) {
  if (status.type === 'slow') {
    monster.status.slow = Math.max(monster.status.slow, status.value);
    monster.status.slowLeft = SLOW_SECONDS;
  } else if (status.type === 'poison') {
    monster.status.poison = Math.max(monster.status.poison, status.value);
    monster.status.poisonLeft = POISON_SECONDS;
  } else if (status.type === 'weaken') {
    const current = monster.status.weakened[status.element] ?? 0;
    monster.status.weakened[status.element] = Math.max(current, status.value);
  }
}

export function tickRun(run, dt) {
  if (run.state !== 'combat' || !(dt > 0)) return;
  run.events = []; // what happened during this tick, for the screen to turn into effects
  run.clock += dt;

  while (run.queue.length > 0 && run.queue[0].time <= run.clock) spawnMonster(run, run.queue.shift().monster);

  const path = run.map.path;
  const end = path.length - 1;
  for (const m of run.monsters) {
    const s = m.status;
    if (s.poisonLeft > 0) {
      m.hpNow -= s.poison * Math.min(dt, s.poisonLeft);
      s.poisonLeft -= dt;
    }
    const slowFactor = s.slowLeft > 0 ? 1 - s.slow : 1;
    if (s.slowLeft > 0) s.slowLeft -= dt;
    m.progress += m.speed * slowFactor * dt;
    m.pos = positionAt(path, m.progress);
  }

  const mods = { damagePct: run.mods.damagePct, elementDamagePct: run.mods.elementDamagePct };
  for (const tower of run.towers) {
    tower.cooldownLeft = (tower.cooldownLeft ?? 0) - dt;
    while (tower.cooldownLeft <= 0) {
      const hits = resolveAttack(tower, run.monsters, mods);
      if (hits.length === 0) {
        tower.cooldownLeft = 0;
        break;
      }
      const element = towerElement(tower);
      for (const hit of hits) {
        const target = run.monsters.find((m) => m.uid === hit.uid);
        if (!target) continue;
        target.hpNow -= hit.damage;
        hit.statuses.forEach((st) => applyStatus(target, st));
        run.events.push({ type: 'shot', from: [...tower.cell], to: [...target.pos], element });
        run.events.push({ type: 'hit', pos: [...target.pos], damage: hit.damage, element });
      }
      tower.cooldownLeft += tower.def.cooldown;
    }
  }

  const survivors = [];
  for (const m of run.monsters) {
    if (m.hpNow <= 0) {
      run.events.push({ type: 'kill', pos: [...m.pos], id: m.id });
      continue;
    }
    if (m.progress >= end) {
      run.lives = Math.max(0, run.lives - 1);
      run.events.push({ type: 'leak', pos: [...m.pos] });
      continue;
    }
    survivors.push(m);
  }
  run.monsters = survivors;

  if (run.lives <= 0) {
    run.state = 'lost';
    run.queue = [];
    run.monsters = [];
    return;
  }
  if (run.queue.length === 0 && run.monsters.length === 0) {
    if (run.phaseIndex >= run.map.waves.length - 1) {
      run.state = 'won';
    } else {
      run.state = 'reward';
      run.reward = buildReward(run);
    }
  }
}

export function runPoints(run) {
  return run.state === 'won' ? Math.floor(run.lives * run.map.pointMultiplier) : 0;
}
