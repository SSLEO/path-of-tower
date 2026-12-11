import { PASSIVES } from '../data/passives.js';

const owned = (save, id) => (save.allocated[id] ?? 0) >= 1;

/** @returns {{startTowers:number, choiceCount:number, rerolls:number, damagePct:number, elementDamagePct:Record<string,number>}} */
export function buildModifiers(save) {
  const mods = { startTowers: 1, choiceCount: 2, rerolls: 0, damagePct: 0, elementDamagePct: {} };
  for (const id of Object.keys(save.allocated)) {
    const passive = PASSIVES[id];
    if (!passive || !owned(save, id)) continue;
    const { type, value, element } = passive.effect;
    if (type === 'elementDamagePct') {
      mods.elementDamagePct[element] = (mods.elementDamagePct[element] ?? 0) + value;
    } else if (type in mods) {
      mods[type] += value;
    }
  }
  return mods;
}

/** owned | available (its parent is owned, or it is the root) | locked */
export function passiveState(save, passiveId) {
  const passive = PASSIVES[passiveId];
  if (!passive) return 'locked';
  if (owned(save, passiveId)) return 'owned';
  return passive.parent === null || owned(save, passive.parent) ? 'available' : 'locked';
}

export function canAllocate(save, passiveId) {
  const passive = PASSIVES[passiveId];
  if (!passive) return false;
  return passiveState(save, passiveId) === 'available' && save.points >= passive.cost;
}

/** Pure: returns a new save, or the same save when the passive cannot be bought. */
export function allocate(save, passiveId) {
  if (!canAllocate(save, passiveId)) return save;
  return {
    ...save,
    points: save.points - PASSIVES[passiveId].cost,
    allocated: { ...save.allocated, [passiveId]: 1 },
  };
}
