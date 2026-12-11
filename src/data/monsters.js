// resist multiplier per element: 0 = immune, 1 = normal, >1 = weak. speed is cells per second.
// look is only used for drawing: shape is one of blob | dart | heavy | horned | block | ghost.
const r = (fire, cold, physical) => ({ fire, cold, physical });

export const MONSTERS = {
  slime: { id: 'slime', name: '슬라임', hp: 40, speed: 1.0, resist: r(1, 1, 1), look: { color: '#84cc16', size: 13, shape: 'blob' } },
  runner: { id: 'runner', name: '러너', hp: 25, speed: 2.0, resist: r(1, 1, 1), look: { color: '#facc15', size: 10, shape: 'dart' } },
  brute: { id: 'brute', name: '브루트', hp: 120, speed: 0.6, resist: r(1, 1, 0.5), look: { color: '#a16207', size: 19, shape: 'heavy' } },
  imp: { id: 'imp', name: '불꽃 임프', hp: 50, speed: 1.2, resist: r(0, 1.5, 1), look: { color: '#ef4444', size: 13, shape: 'horned' } },
  golem: { id: 'golem', name: '얼음 골렘', hp: 90, speed: 0.7, resist: r(1.5, 0, 1), look: { color: '#7dd3fc', size: 17, shape: 'block' } },
  ghost: { id: 'ghost', name: '유령', hp: 60, speed: 1.1, resist: r(1.5, 1, 0), look: { color: '#e2e8f0', size: 14, shape: 'ghost' } },
};
