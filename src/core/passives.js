import { PASSIVES } from '../data/passives.js';

const rankOf = (save, id) => save.allocated[id] ?? 0;

/** @returns {{startTowers:number, choiceCount:number, rerolls:number, damagePct:number, elementDamagePct:Record<string,number>}} */
export function buildModifiers(save) {
  const mods = { startTowers: 1, choiceCount: 2, rerolls: 0, damagePct: 0, elementDamagePct: {} };
  for (const [id, rank] of Object.entries(save.allocated)) {
    const passive = PASSIVES[id];
    if (!passive) continue;
    const { type, value, element } = passive.effect;
    const gained = value * rank;
    if (type === 'elementDamagePct') {
      mods.elementDamagePct[element] = (mods.elementDamagePct[element] ?? 0) + gained;
    } else if (type in mods) {
      mods[type] += gained;
    }
  }
  return mods;
}

export function canAllocate(save, passiveId) {
  const passive = PASSIVES[passiveId];
  if (!passive) return false;
  if (rankOf(save, passiveId) >= passive.maxRank) return false;
  if (save.points < passive.cost) return false;
  return passive.requires.every((req) => rankOf(save, req) >= 1);
}

/** Pure: returns a new save, or the same save when the passive cannot be bought. */
export function allocate(save, passiveId) {
  if (!canAllocate(save, passiveId)) return save;
  const passive = PASSIVES[passiveId];
  return {
    ...save,
    points: save.points - passive.cost,
    allocated: { ...save.allocated, [passiveId]: rankOf(save, passiveId) + 1 },
  };
}
