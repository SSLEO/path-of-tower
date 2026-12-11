const MAX_ELEMENT_MULTIPLIER = 2;

/**
 * @param {number} base
 * @param {'fire'|'water'|'physical'} element
 * @param {Record<string, number>} resist monster multipliers (0 immune, 1 normal, >1 weak)
 * @param {{damagePct?: number, elementDamagePct?: Record<string, number>, weakened?: Record<string, number>}} [mods]
 * @returns {number} non-negative integer
 */
export function calcDamage(base, element, resist, mods = {}) {
  if (!Number.isFinite(base) || base <= 0) return 0;
  const elementMultiplier = Math.min(
    MAX_ELEMENT_MULTIPLIER,
    (resist[element] ?? 1) + (mods.weakened?.[element] ?? 0),
  );
  const generalFactor = 1 + (mods.damagePct ?? 0) / 100;
  const elementFactor = 1 + (mods.elementDamagePct?.[element] ?? 0) / 100;
  const result = base * elementMultiplier * Math.max(0, generalFactor) * Math.max(0, elementFactor);
  return Math.max(0, Math.round(result));
}
