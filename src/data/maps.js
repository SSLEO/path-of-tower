// Placeholder wave numbers; balanced in Task 9.
// route() expands corner waypoints into a list of orthogonally adjacent cells.
function route(...points) {
  const cells = [points[0]];
  for (let i = 1; i < points.length; i++) {
    let [x, y] = cells[cells.length - 1];
    const [tx, ty] = points[i];
    while (x !== tx || y !== ty) {
      if (x !== tx) x += Math.sign(tx - x);
      else y += Math.sign(ty - y);
      cells.push([x, y]);
    }
  }
  return cells;
}

const s = (monster, count, interval) => ({ monster, count, interval });
const wave = (...spawns) => ({ spawns });

export const MAPS = [
  {
    id: 'meadow',
    name: '초원',
    grid: { w: 10, h: 8, blocked: [] },
    path: route([0, 1], [9, 1], [9, 3], [0, 3], [0, 5], [9, 5]),
    lives: 20,
    hpScale: 1,
    pointMultiplier: 1,
    waves: [
      wave(s('slime', 8, 2.6)),
      wave(s('slime', 10, 2.2)),
      wave(s('runner', 10, 1.8)),
      wave(s('slime', 8, 2.2), s('imp', 3, 3.3)),
      wave(s('imp', 8, 2.6)),
      wave(s('runner', 13, 1.5), s('imp', 5, 2.6)),
      wave(s('slime', 13, 1.8), s('imp', 6, 2.2)),
      wave(s('imp', 13, 2.0), s('runner', 13, 1.3)),
      wave(s('slime', 14, 1.6), s('imp', 10, 1.8), s('runner', 10, 1.2)),
    ],
  },
  {
    id: 'cave',
    name: '동굴',
    grid: { w: 10, h: 8, blocked: [] },
    path: route([0, 6], [0, 0], [4, 0], [4, 6], [8, 6], [8, 0], [9, 0]),
    lives: 18,
    hpScale: 1.7,
    pointMultiplier: 1.5,
    waves: [
      wave(s('slime', 6, 1.0)),
      wave(s('brute', 3, 2.0)),
      wave(s('golem', 4, 1.6)),
      wave(s('brute', 4, 1.8), s('slime', 6, 0.8)),
      wave(s('golem', 6, 1.4)),
      wave(s('imp', 6, 1.0), s('golem', 3, 1.5)),
      wave(s('brute', 6, 1.5)),
      wave(s('golem', 6, 1.2), s('brute', 4, 1.5)),
      wave(s('golem', 8, 1.0), s('brute', 6, 1.2), s('runner', 8, 0.5)),
    ],
  },
  {
    id: 'ruins',
    name: '폐허',
    grid: { w: 10, h: 8, blocked: [] },
    path: route([0, 0], [9, 0], [9, 7], [1, 7], [1, 2], [7, 2], [7, 5], [3, 5]),
    lives: 15,
    hpScale: 2.0,
    pointMultiplier: 2,
    waves: [
      wave(s('ghost', 6, 1.2)),
      wave(s('ghost', 8, 1.0)),
      wave(s('golem', 5, 1.4), s('ghost', 4, 1.0)),
      wave(s('imp', 8, 0.9), s('brute', 3, 1.8)),
      wave(s('ghost', 10, 0.8)),
      wave(s('golem', 6, 1.2), s('imp', 6, 1.0)),
      wave(s('brute', 6, 1.4), s('ghost', 8, 0.8)),
      wave(s('ghost', 10, 0.7), s('golem', 6, 1.1)),
      wave(s('imp', 10, 0.7), s('brute', 6, 1.2), s('ghost', 8, 0.7)),
      wave(s('ghost', 12, 0.6), s('golem', 8, 1.0), s('brute', 8, 1.0), s('imp', 8, 0.8)),
    ],
  },
];
