/** Pixel position (relative to the canvas, in canvas pixels) to grid cell, or null outside the grid. */
export function cellFromPoint(px, py, grid, cellSize) {
  if (!Number.isFinite(px) || !Number.isFinite(py) || px < 0 || py < 0) return null;
  const x = Math.floor(px / cellSize);
  const y = Math.floor(py / cellSize);
  if (x >= grid.w || y >= grid.h) return null;
  return [x, y];
}
