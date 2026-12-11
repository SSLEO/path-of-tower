// Headless balance simulator: node tools/sim.mjs [--runs=100] [--startTowers=1] [--damagePct=0]
// A random-but-sensible bot plays every map; prints win rate and run length (game seconds).
import { MAPS } from '../src/data/maps.js';
import { createRng } from '../src/core/rng.js';
import { createRun, placeTower, pickSupport, startNextPhase, tickRun, freeCells } from '../src/core/run.js';
import { buildModifiers } from '../src/core/passives.js';
import { canAttach } from '../src/core/tower.js';
import { defaultSave } from '../src/core/save.js';

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')).map(([k, v]) => [k, Number(v)]),
);
const RUNS = args.runs ?? 100;
const DT = 0.1;
const MAX_SECONDS = 3000;

function nearPath(run, [x, y]) {
  return run.map.path.some(([px, py]) => Math.abs(px - x) <= 1 && Math.abs(py - y) <= 1);
}

function pickCell(run, rng) {
  const free = freeCells(run);
  const near = free.filter((c) => nearPath(run, c));
  const pool = near.length > 0 ? near : free;
  return pool[Math.floor(rng() * pool.length)];
}

function playOne(map, seed) {
  const mods = { ...buildModifiers(defaultSave()) };
  if (args.startTowers) mods.startTowers = args.startTowers;
  if (args.damagePct) mods.damagePct = args.damagePct;
  const rng = createRng(seed);
  const run = createRun(map, mods, createRng(seed + 1));
  let seconds = 0;
  while (run.state === 'setup') {
    placeTower(run, 'arrow', pickCell(run, rng));
    startNextPhase(run);
  }
  while ((run.state === 'combat' || run.state === 'reward') && seconds < MAX_SECONDS) {
    if (run.state === 'combat') {
      tickRun(run, DT);
      seconds += DT;
    } else {
      const r = run.reward;
      // One pick per reward: an extra tower 40% of the time (when offered), otherwise a random support.
      const wantTower = r.towerChoices.length > 0 && (r.supportChoices.length === 0 || rng() < 0.4);
      if (wantTower) {
        placeTower(run, r.towerChoices[0], pickCell(run, rng));
      } else if (r.supportChoices.length > 0) {
        const support = r.supportChoices[Math.floor(rng() * r.supportChoices.length)];
        const targets = run.towers.map((t, i) => i).filter((i) => canAttach(run.towers[i], support));
        if (targets.length > 0) pickSupport(run, support, targets[Math.floor(rng() * targets.length)]);
      }
      if (!startNextPhase(run)) break;
    }
  }
  return { state: run.state, seconds, lives: run.lives, phase: run.phaseIndex + 1 };
}

console.log(`runs per map: ${RUNS}, startTowers=${args.startTowers ?? 1}, damagePct=${args.damagePct ?? 0}`);
console.log('map      win%   avg win time   avg lives left (wins)   avg phase reached (losses)');
for (const map of MAPS) {
  const results = Array.from({ length: RUNS }, (_, i) => playOne(map, 1000 + i * 7));
  const wins = results.filter((r) => r.state === 'won');
  const losses = results.filter((r) => r.state !== 'won');
  const avg = (list, f) => (list.length ? (list.reduce((s, r) => s + f(r), 0) / list.length).toFixed(1) : '-');
  console.log(
    `${map.id.padEnd(8)} ${((wins.length / RUNS) * 100).toFixed(0).padStart(3)}%   ` +
      `${avg(wins, (r) => r.seconds).padStart(8)}s      ${avg(wins, (r) => r.lives).padStart(8)}               ` +
      `${avg(losses, (r) => r.phase).padStart(6)} / ${map.waves.length}`,
  );
}
