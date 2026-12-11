// resist multiplier per element: 0 = immune, 1 = normal, >1 = weak. speed is cells per second.
const r = (fire, water, physical) => ({ fire, water, physical });

export const MONSTERS = {
  slime: { id: 'slime', name: '슬라임', hp: 40, speed: 1.0, resist: r(1, 1, 1) },
  runner: { id: 'runner', name: '러너', hp: 25, speed: 2.0, resist: r(1, 1, 1) },
  brute: { id: 'brute', name: '브루트', hp: 120, speed: 0.6, resist: r(1, 1, 0.5) },
  imp: { id: 'imp', name: '불꽃 임프', hp: 50, speed: 1.2, resist: r(0, 1.5, 1) },
  golem: { id: 'golem', name: '얼음 골렘', hp: 90, speed: 0.7, resist: r(1.5, 0, 1) },
  ghost: { id: 'ghost', name: '유령', hp: 60, speed: 1.1, resist: r(1.5, 1, 0) },
};
