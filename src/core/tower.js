import { TOWERS } from '../data/towers.js';
import { SUPPORTS } from '../data/supports.js';
import { calcDamage } from './damage.js';

const MAX_SLOTS = 2;
const CHAIN_RANGE = 2; // cells between consecutive chain targets
const PIERCE_LINE_WIDTH = 0.5; // cells off the firing line that still count as "in line"

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const effectsOf = (tower) => tower.supports.map((id) => SUPPORTS[id].effect);

export function createTower(towerId, cell) {
  const def = TOWERS[towerId];
  if (!def) throw new Error(`Unknown tower: ${towerId}`);
  return { id: towerId, def, cell: [cell[0], cell[1]], supports: [] };
}

/** Whether `supportId` could be attached right now: known, free slot, not a duplicate, one element support at most. */
export function canAttach(tower, supportId) {
  const support = SUPPORTS[supportId];
  if (!support) return false;
  if (tower.supports.length >= MAX_SLOTS || tower.supports.includes(supportId)) return false;
  if (support.effect.type === 'element' && elementEffect(tower)) return false;
  return true;
}

export function attachSupport(tower, supportId) {
  if (!canAttach(tower, supportId)) return false;
  tower.supports.push(supportId);
  return true;
}

function elementEffect(tower) {
  return effectsOf(tower).find((e) => e.type === 'element');
}

/** physical unless an element support has converted the tower. */
export function towerElement(tower) {
  return elementEffect(tower)?.element ?? tower.def.element;
}

export function towerRange(tower) {
  const bonus = effectsOf(tower)
    .filter((e) => e.type === 'range')
    .reduce((sum, e) => sum + e.value, 0);
  return tower.def.range * (1 + bonus);
}

/** Monsters on the ray origin -> primary (within PIERCE_LINE_WIDTH), nearest first, at most `max`. */
function monstersOnLine(origin, primary, candidates, max) {
  const dx = primary.pos[0] - origin[0];
  const dy = primary.pos[1] - origin[1];
  const len = Math.hypot(dx, dy);
  if (len === 0) return [primary];
  const ux = dx / len;
  const uy = dy / len;
  return candidates
    .map((m) => {
      const rx = m.pos[0] - origin[0];
      const ry = m.pos[1] - origin[1];
      return { m, along: rx * ux + ry * uy, off: Math.abs(rx * uy - ry * ux) };
    })
    .filter(({ along, off }) => along > 0 && off <= PIERCE_LINE_WIDTH)
    .sort((a, b) => a.along - b.along)
    .slice(0, max)
    .map(({ m }) => m);
}

/**
 * Resolve one attack of `tower` against `monsters`. Pure: returns hits, mutates nothing.
 * A monster is hit at most once per attack.
 * @returns {{uid:number, damage:number, statuses:{type:string,value:number,element?:string}[]}[]}
 */
export function resolveAttack(tower, monsters, mods = {}) {
  const range = towerRange(tower);
  const effects = effectsOf(tower);
  const alive = monsters.filter((m) => m.hpNow > 0);
  const inRange = alive
    .filter((m) => dist(tower.cell, m.pos) <= range)
    .sort((a, b) => dist(tower.cell, a.pos) - dist(tower.cell, b.pos));
  if (inRange.length === 0) return [];

  const split = effects.find((e) => e.type === 'split');
  const pierce = effects.find((e) => e.type === 'pierce');
  const chain = effects.find((e) => e.type === 'chain');

  const hitUids = new Set();
  const ordered = [];
  const take = (m) => {
    if (hitUids.has(m.uid)) return false;
    hitUids.add(m.uid);
    ordered.push(m);
    return true;
  };

  for (const target of inRange.slice(0, split ? split.value : 1)) {
    if (hitUids.has(target.uid)) continue;
    const group = pierce ? monstersOnLine(tower.cell, target, inRange, pierce.value) : [target];
    let last = target;
    for (const m of group) if (take(m)) last = m;
    if (!chain) continue;
    let from = last;
    for (let jump = 0; jump < chain.value; jump++) {
      const next = alive
        .filter((m) => !hitUids.has(m.uid) && dist(from.pos, m.pos) <= CHAIN_RANGE)
        .sort((a, b) => dist(from.pos, a.pos) - dist(from.pos, b.pos))[0];
      if (!next) break;
      take(next);
      from = next;
    }
  }

  const statusTypes = ['slow', 'poison', 'weaken'];
  const statuses = effects
    .filter((e) => statusTypes.includes(e.type))
    .map((e) => (e.element ? { type: e.type, value: e.value, element: e.element } : { type: e.type, value: e.value }));

  const element = towerElement(tower);
  const baseDamage = tower.def.damage * (elementEffect(tower)?.damageMult ?? 1);

  return ordered.map((m) => ({
    uid: m.uid,
    damage: calcDamage(baseDamage, element, m.resist, { ...mods, weakened: m.status?.weakened }),
    statuses: statuses.map((s) => ({ ...s })),
  }));
}
