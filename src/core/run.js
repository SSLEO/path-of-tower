import { TOWERS } from '../data/towers.js';
import { SUPPORTS } from '../data/supports.js';
import { MONSTERS } from '../data/monsters.js';
import { createTower, attachSupport, canAttach, towerElement, towerCooldown, resolveAttack } from './tower.js';
import { weightedChoices } from './draft.js';
import { createRng } from './rng.js';

const BASIC_TOWER = 'arrow';
const TOWER_CANDIDATE = 'tower'; // the reward pool id of the extra-tower option
const TOWER_WEIGHT = 2;
// seconds each status lasts after (re)application
const DURATION = { slow: 2, poison: 3, burn: 3, bleed: 3, shock: 3, mark: 3 };
// statuses with a value field next to their timer; shock has only a timer
const VALUED = ['slow', 'poison', 'burn', 'bleed', 'mark'];
const DOT = ['poison', 'burn', 'bleed'];
const cellKey = ([x, y]) => `${x},${y}`;

/**
 * @typedef {{startTowers:number, choiceCount:number, rerolls:number, damagePct:number, elementDamagePct:Record<string,number>}} RunModifiers
 */

export function createRun(map, mods, rng) {
  // Crits roll on their own stream so combat never shifts the reward draws of the run rng.
  const combatRng = createRng(Math.floor(rng() * 4294967296));
  return {
    map,
    mods,
    rng,
    combatRng,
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

/**
 * ONE weighted pool: the extra tower (weight 2, only while a cell is free) plus every support
 * that some tower can still accept (weight 1 each).
 * @returns {{id:string, weight:number}[]}
 */
export function rewardCandidates(run) {
  const pool = freeCells(run).length > 0 ? [{ id: TOWER_CANDIDATE, weight: TOWER_WEIGHT }] : [];
  for (const id of Object.keys(SUPPORTS)) {
    if (run.towers.some((t) => canAttach(t, id))) pool.push({ id, weight: 1 });
  }
  return pool;
}

/** Draw choiceCount distinct candidates by weight with the run rng; nothing offerable skips the reward. */
function buildReward(run) {
  const drawn = weightedChoices(rewardCandidates(run), run.mods.choiceCount, run.rng);
  const towerChoices = drawn.includes(TOWER_CANDIDATE) ? [BASIC_TOWER] : [];
  const supportChoices = drawn.filter((id) => id !== TOWER_CANDIDATE);
  return { towerChoices, supportChoices, picked: drawn.length === 0 };
}

/** Redraws the whole offer for one reroll; refused when the pool is too small for the offer to change. */
export function rerollReward(run) {
  if (run.state !== 'reward' || !run.reward || run.rerollsLeft <= 0 || run.reward.picked) return false;
  const shown = run.reward.towerChoices.length + run.reward.supportChoices.length;
  if (rewardCandidates(run).length <= shown) return false;
  const { towerChoices, supportChoices } = buildReward(run);
  run.reward.towerChoices = towerChoices;
  run.reward.supportChoices = supportChoices;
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
    armor: def.armor ?? 0,
    resist: def.resist,
    progress: 0,
    pos: [...run.map.path[0]],
    status: createStatus(),
  });
}

/** A fresh monster status (contract v1.2 section 5). burn / bleed / poison hold damage per second. */
export function createStatus() {
  return {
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
  };
}

/** No stacking: a re-application resets the timer to full and keeps the stronger value. */
export function applyStatus(monster, status) {
  monster.status = { ...createStatus(), ...monster.status };
  const s = monster.status;
  if (status.type === 'weaken') {
    s.weakened = { ...s.weakened, [status.element]: Math.max(s.weakened[status.element] ?? 0, status.value) };
    return;
  }
  if (!(status.type in DURATION)) return;
  s[`${status.type}Left`] = DURATION[status.type];
  if (VALUED.includes(status.type)) s[status.type] = Math.max(s[status.type] ?? 0, status.value);
}

/** DoT damage (ignores resist, armor and mods) and every timer, for one monster. */
function tickStatus(m, dt) {
  const s = m.status;
  for (const type of DOT) {
    if (s[`${type}Left`] > 0) m.hpNow -= s[type] * Math.min(dt, s[`${type}Left`]);
  }
  for (const type of Object.keys(DURATION)) {
    const key = `${type}Left`;
    if (!(s[key] > 0)) continue;
    s[key] -= dt;
    if (s[key] <= 0) {
      s[key] = 0;
      if (VALUED.includes(type)) s[type] = 0;
    }
  }
}

/** One blast event per directly hit monster that has at least one splashed monster within the radius. */
function blastEvents(tower, hits, monsters) {
  const blast = tower.supports.map((id) => SUPPORTS[id].effect).find((e) => e.type === 'blast');
  if (!blast) return [];
  const byUid = new Map(monsters.map((m) => [m.uid, m]));
  const splashed = hits.filter((h) => h.tags.includes('blast')).map((h) => byUid.get(h.uid)).filter(Boolean);
  if (splashed.length === 0) return [];
  const centres = [...new Set(hits.filter((h) => !h.tags.includes('blast')).map((h) => h.uid))]
    .map((uid) => byUid.get(uid))
    .filter(Boolean);
  const near = (a, b) => Math.hypot(a.pos[0] - b.pos[0], a.pos[1] - b.pos[1]) <= blast.radius;
  return centres
    .filter((c) => splashed.some((n) => near(c, n)))
    .map((c) => ({ type: 'blast', pos: [...c.pos], radius: blast.radius }));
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
    const slowFactor = s.slowLeft > 0 ? 1 - s.slow : 1;
    tickStatus(m, dt);
    m.progress += m.speed * slowFactor * dt;
    m.pos = positionAt(path, m.progress);
  }

  const mods = {
    damagePct: run.mods.damagePct,
    elementDamagePct: run.mods.elementDamagePct,
    rng: run.combatRng ?? (() => 1),
  };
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
        if (hit.tags.includes('shock')) target.status.shockLeft = 0;
        hit.statuses.forEach((st) => applyStatus(target, st));
        if (!hit.tags.includes('blast')) {
          run.events.push({ type: 'shot', from: [...tower.cell], to: [...target.pos], element });
        }
        run.events.push({ type: 'hit', pos: [...target.pos], damage: hit.damage, element, tags: [...hit.tags] });
      }
      run.events.push(...blastEvents(tower, hits, run.monsters));
      tower.cooldownLeft += towerCooldown(tower);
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
