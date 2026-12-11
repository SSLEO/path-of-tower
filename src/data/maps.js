// Wave numbers are tuned with tools/sim.mjs. Early waves use monsters the starting physical tower can hurt;
// the immune/weak monsters come later, so the player must have chosen element supports by then.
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
    theme: { ground: '#2f6b3a', groundAlt: '#2a6035', path: '#b08d57', pathEdge: '#7a5f35' },
    grid: { w: 10, h: 8, blocked: [] },
    path: route([0, 1], [9, 1], [9, 3], [0, 3], [0, 5], [9, 5]),
    lives: 5,
    hpScale: 1,
    pointMultiplier: 2,
    waves: [
      wave(s('slime', 8, 2.6)),
      wave(s('slime', 10, 2.2)),
      wave(s('knight', 4, 3.0)),
      wave(s('ghost', 5, 2.6), s('slime', 4, 2.2)),
      wave(s('runner', 10, 1.6), s('knight', 4, 2.8)),
      wave(s('ghost', 8, 2.0)),
      wave(s('brute', 3, 3.0), s('knight', 6, 2.0)),
      wave(s('ghost', 10, 1.6), s('runner', 10, 1.4)),
      wave(s('knight', 8, 1.8), s('ghost', 8, 1.6), s('brute', 4, 2.6)),
    ],
  },
  {
    id: 'cave',
    name: '동굴',
    theme: { ground: '#2b3345', groundAlt: '#262d3d', path: '#6b7280', pathEdge: '#3f4654' },
    grid: { w: 10, h: 8, blocked: [] },
    path: route([0, 6], [0, 0], [4, 0], [4, 6], [8, 6], [8, 0], [9, 0]),
    lives: 5,
    hpScale: 1.2,
    pointMultiplier: 3,
    waves: [
      wave(s('slime', 5, 2.4)),
      wave(s('runner', 5, 2.0)),
      wave(s('brute', 2, 3.5)),
      wave(s('golem', 3, 2.2)),
      wave(s('slime', 8, 1.6), s('knight', 3, 2.6)),
      wave(s('golem', 5, 1.8)),
      wave(s('brute', 5, 1.8)),
      wave(s('golem', 6, 1.4), s('brute', 4, 1.6)),
      wave(s('golem', 8, 1.2), s('brute', 5, 1.4), s('knight', 4, 1.6), s('runner', 8, 0.9)),
    ],
  },
  {
    id: 'ruins',
    name: '폐허',
    theme: { ground: '#6b5b3e', groundAlt: '#615336', path: '#c9b98a', pathEdge: '#8c7b52' },
    grid: { w: 10, h: 8, blocked: [] },
    path: route([0, 0], [9, 0], [9, 7], [1, 7], [1, 2], [7, 2], [7, 5], [3, 5]),
    lives: 5,
    hpScale: 1.45,
    pointMultiplier: 4,
    waves: [
      wave(s('slime', 5, 2.6)),
      wave(s('runner', 6, 2.0)),
      wave(s('imp', 5, 2.4)),
      wave(s('ghost', 4, 2.2)),
      wave(s('golem', 5, 1.8), s('knight', 3, 2.4)),
      wave(s('ghost', 7, 1.5)),
      wave(s('brute', 5, 1.7), s('ghost', 5, 1.4)),
      wave(s('ghost', 8, 1.2), s('golem', 6, 1.4)),
      wave(s('imp', 8, 1.2), s('brute', 5, 1.5), s('ghost', 6, 1.2)),
      wave(s('ghost', 10, 0.9), s('golem', 8, 1.1), s('brute', 6, 1.2), s('imp', 8, 0.9)),
    ],
  },
];
