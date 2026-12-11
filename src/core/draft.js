/**
 * Pick up to `count` distinct items from `pool` using `rng`. The pool is not mutated.
 * @template T
 * @param {T[]} pool
 * @param {number} count
 * @param {() => number} rng
 * @returns {T[]}
 */
export function rollChoices(pool, count, rng) {
  const n = Math.min(Math.max(0, Math.floor(count)), pool.length);
  const copy = [...pool];
  for (let i = 0; i < n; i++) {
    const j = i + Math.floor(rng() * (copy.length - i));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, n);
}
