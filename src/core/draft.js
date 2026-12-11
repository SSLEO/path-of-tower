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

/**
 * Draw up to `count` distinct ids from `pool` by weight, without replacement, using `rng`.
 * Items with a weight <= 0 are never drawn. The pool is not mutated.
 * @param {{id:string, weight:number}[]} pool
 * @param {number} count
 * @param {() => number} rng
 * @returns {string[]}
 */
export function weightedChoices(pool, count, rng) {
  const left = pool.filter((c) => c.weight > 0);
  const n = Math.min(Math.max(0, Math.floor(count)), left.length);
  const picks = [];
  for (let i = 0; i < n; i++) {
    const total = left.reduce((sum, c) => sum + c.weight, 0);
    let r = rng() * total;
    let index = left.length - 1; // floating-point guard: fall back to the last item
    for (let j = 0; j < left.length; j++) {
      if (r < left[j].weight) {
        index = j;
        break;
      }
      r -= left[j].weight;
    }
    picks.push(left[index].id);
    left.splice(index, 1);
  }
  return picks;
}
