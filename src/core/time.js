/** Frame time guard: a tab returning from the background must not make the game jump ahead. */
export function clampDt(dt, max = 0.1) {
  if (!Number.isFinite(dt) || dt < 0) return 0;
  return Math.min(dt, max);
}
