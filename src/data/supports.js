// effect.value meaning by type:
//   split: number of targets, chain: number of jumps, slow: speed reduction (0..1),
//   poison: damage per second, pierce: number of targets in line, range: +fraction of range,
//   weaken: added to the element's damage multiplier on the target.
export const SUPPORTS = {
  split: { id: 'split', name: '분열 발사', effect: { type: 'split', value: 2 } },
  chain: { id: 'chain', name: '연쇄', effect: { type: 'chain', value: 3 } },
  slow: { id: 'slow', name: '둔화', effect: { type: 'slow', value: 0.4 } },
  poison: { id: 'poison', name: '독', effect: { type: 'poison', value: 3 } },
  pierce: { id: 'pierce', name: '관통', effect: { type: 'pierce', value: 3 } },
  range: { id: 'range', name: '사거리 증가', effect: { type: 'range', value: 0.3 } },
  'weaken-fire': { id: 'weaken-fire', name: '불 약화', effect: { type: 'weaken', value: 0.5, element: 'fire' } },
  'weaken-water': { id: 'weaken-water', name: '물 약화', effect: { type: 'weaken', value: 0.5, element: 'water' } },
  'weaken-physical': { id: 'weaken-physical', name: '물리 약화', effect: { type: 'weaken', value: 0.5, element: 'physical' } },
};
