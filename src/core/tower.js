import { TOWERS } from '../data/towers.js';
import { SUPPORTS } from '../data/supports.js';
import { calcDamage } from './damage.js';

const MAX_SLOTS = 2;
const CHAIN_RANGE = 2; // cells between consecutive chain targets
const DEFAULT_SHOCK_MULT = 2;
const NEVER_CRIT = () => 1;

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const effectsOf = (tower) => tower.supports.map((id) => SUPPORTS[id].effect);
const effectOf = (tower, type) => effectsOf(tower).find((e) => e.type === type);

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
  if (support.effect.type === 'element' && effectOf(tower, 'element')) return false;
  return true;
}

export function attachSupport(tower, supportId) {
  if (!canAttach(tower, supportId)) return false;
  tower.supports.push(supportId);
  return true;
}

/** physical unless an element support has converted the tower. */
export function towerElement(tower) {
  return effectOf(tower, 'element')?.element ?? tower.def.element;
}

export function towerRange(tower) {
  const bonus = effectsOf(tower)
    .filter((e) => e.type === 'range')
    .reduce((sum, e) => sum + e.value, 0);
  return tower.def.range * (1 + bonus);
}

/** Seconds between attacks: def.cooldown x speed.cooldownMult x heavy.cooldownMult. */
export function towerCooldown(tower) {
  return effectsOf(tower)
    .filter((e) => e.type === 'speed' || e.type === 'heavy')
    .reduce((cd, e) => cd * (e.cooldownMult ?? 1), tower.def.cooldown);
}

/** Step 1 of a hit (contract section 3): damage x element.damageMult x heavy.damageMult x (1 + damage.value). */
export function towerBaseDamage(tower) {
  let base = tower.def.damage;
  for (const e of effectsOf(tower)) {
    if (e.type === 'element' || e.type === 'heavy') base *= e.damageMult ?? 1;
    else if (e.type === 'damage') base *= 1 + e.value;
  }
  return base;
}

/** Monsters the attack hits directly: split targets first (the primaries), then their chain bounces. */
function selectTargets(tower, monsters) {
  const range = towerRange(tower);
  const split = effectOf(tower, 'split');
  const chain = effectOf(tower, 'chain');
  const alive = monsters.filter((m) => m.hpNow > 0);
  const inRange = alive
    .filter((m) => dist(tower.cell, m.pos) <= range)
    .sort((a, b) => dist(tower.cell, a.pos) - dist(tower.cell, b.pos));

  const hitUids = new Set();
  const direct = []; // [{ m, primary }]
  const take = (m, primary) => {
    hitUids.add(m.uid);
    direct.push({ m, primary });
  };
  for (const target of inRange.slice(0, split ? split.value : 1)) {
    if (hitUids.has(target.uid)) continue;
    take(target, true);
    if (!chain) continue;
    let from = target;
    for (let jump = 0; jump < chain.value; jump++) {
      const next = alive
        .filter((m) => !hitUids.has(m.uid) && dist(from.pos, m.pos) <= CHAIN_RANGE)
        .sort((a, b) => dist(from.pos, a.pos) - dist(from.pos, b.pos))[0];
      if (!next) break;
      take(next, false);
      from = next;
    }
  }
  return { alive, direct, hitUids };
}

/**
 * Resolve one attack of `tower` against `monsters`. Pure: returns hits, mutates nothing.
 * Direct hits come first (a multishot primary appears `hits` times in a row), then blast splash hits.
 * Statuses ride on the first hit of each directly hit monster; splash hits carry none.
 * @param {{damagePct?:number, elementDamagePct?:Record<string,number>, rng?:() => number}} [mods]
 * @returns {{uid:number, damage:number, element:string, tags:string[],
 *            statuses:{type:string, value:number, element?:string}[]}[]}
 */
export function resolveAttack(tower, monsters, mods = {}) {
  const { alive, direct, hitUids } = selectTargets(tower, monsters);
  if (direct.length === 0) return [];

  const rng = mods.rng ?? NEVER_CRIT;
  const passives = { damagePct: mods.damagePct, elementDamagePct: mods.elementDamagePct };
  const element = towerElement(tower);
  const base = towerBaseDamage(tower);
  const elementFx = effectOf(tower, 'element');
  const multishot = effectOf(tower, 'multishot');
  const blast = effectOf(tower, 'blast');
  const crit = effectOf(tower, 'crit');
  const execute = effectOf(tower, 'execute');
  const armorPierce = Boolean(effectOf(tower, 'armorPierce'));

  const hpLeft = new Map(); // hp after the hits already resolved in this attack
  const shockUsed = new Set();

  function strike(m, hitBase, splash) {
    const status = m.status ?? {};
    const tags = [];
    let extra = 1;
    if (status.markLeft > 0) extra *= 1 + (status.mark ?? 0);
    const hp = hpLeft.get(m.uid) ?? m.hpNow;
    if (execute && m.hpMax > 0 && hp <= execute.threshold * m.hpMax) {
      extra *= 1 + execute.bonus;
      tags.push('execute');
    }
    let shocked = false;
    if (!splash) {
      if (crit && rng() < crit.chance) {
        extra *= crit.mult;
        tags.push('crit');
      }
      if (element === 'lightning' && status.shockLeft > 0 && !shockUsed.has(m.uid)) {
        extra *= elementFx?.shock ?? DEFAULT_SHOCK_MULT;
        tags.push('shock');
        shocked = true;
      }
    }
    const damage = calcDamage(hitBase, element, m.resist, {
      ...passives,
      weakened: status.weakened,
      extraMult: extra,
      armor: m.armor,
      armorPierce,
    });
    hpLeft.set(m.uid, hp - damage);
    if (damage > 0 && shocked) shockUsed.add(m.uid);
    const shownTags = damage > 0 ? tags : [];
    return { uid: m.uid, damage, element, tags: splash ? ['blast', ...shownTags] : shownTags, statuses: [] };
  }

  function statusesFor(m, dealtDamage) {
    const resist = m.resist ?? {};
    const list = [];
    for (const e of effectsOf(tower)) {
      if (e.type === 'poison') list.push({ type: 'poison', value: e.value });
      else if (e.type === 'weaken') list.push({ type: 'weaken', value: e.value, element: e.element });
    }
    if (!dealtDamage) return list;
    if (elementFx?.slow) list.push({ type: 'slow', value: elementFx.slow });
    if (elementFx?.burn && resist.fire !== 0) list.push({ type: 'burn', value: elementFx.burn * base });
    if (elementFx?.shock && !shockUsed.has(m.uid)) list.push({ type: 'shock', value: elementFx.shock });
    for (const e of effectsOf(tower)) {
      if (e.type === 'bleed' && resist.physical !== 0) list.push({ type: 'bleed', value: e.value * base });
      else if (e.type === 'mark') list.push({ type: 'mark', value: e.value });
    }
    return list;
  }

  const hits = [];
  for (const { m, primary } of direct) {
    const count = primary && multishot ? multishot.hits : 1;
    const hitBase = primary && multishot ? base * multishot.damageMult : base;
    const own = Array.from({ length: count }, () => strike(m, hitBase, false));
    own[0].statuses = statusesFor(m, own.some((h) => h.damage > 0));
    hits.push(...own);
  }

  if (blast) {
    const splashed = new Set();
    for (const { m: center } of direct) {
      for (const n of alive) {
        if (hitUids.has(n.uid) || splashed.has(n.uid) || dist(center.pos, n.pos) > blast.radius) continue;
        splashed.add(n.uid);
        hits.push(strike(n, base * blast.damageMult, true));
      }
    }
  }
  return hits;
}
