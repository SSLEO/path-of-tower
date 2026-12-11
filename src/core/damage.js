const MAX_ELEMENT_MULTIPLIER = 2;

/** resist multiplier + weaken, capped at 2. A missing resist entry counts as 1. */
export function elementMultiplier(element, resist, weakened) {
  return Math.min(MAX_ELEMENT_MULTIPLIER, (resist?.[element] ?? 1) + (weakened?.[element] ?? 0));
}

/**
 * Damage of one hit after resist, passives, extra multipliers and armor (contract v1.2 section 3).
 * @param {number} base
 * @param {'fire'|'cold'|'lightning'|'physical'} element
 * @param {Record<string, number>} resist monster multipliers (0 immune, 1 normal, >1 weak)
 * @param {{damagePct?: number, elementDamagePct?: Record<string, number>, weakened?: Record<string, number>,
 *          extraMult?: number, armor?: number, armorPierce?: boolean}} [mods]
 *   extraMult: product of mark / execute / crit / shock; armor: flat reduction of physical hits.
 * @returns {number} non-negative integer
 */
export function calcDamage(base, element, resist, mods = {}) {
  if (!Number.isFinite(base) || base <= 0) return 0;
  const multiplier = elementMultiplier(element, resist, mods.weakened);
  if (!(multiplier > 0)) return 0; // immune: nothing below applies
  const generalFactor = 1 + (mods.damagePct ?? 0) / 100;
  const elementFactor = 1 + (mods.elementDamagePct?.[element] ?? 0) / 100;
  let result = base * multiplier * Math.max(0, generalFactor) * Math.max(0, elementFactor) * (mods.extraMult ?? 1);
  if (!(result > 0)) return 0;
  if (element === 'physical' && !mods.armorPierce) result = Math.max(1, result - (mods.armor ?? 0));
  const rounded = Math.round(result);
  return rounded > 0 ? rounded : 0; // also NaN -> 0
}
