// effect.value meaning by type:
//   split: number of targets, chain: number of jumps, slow: speed reduction (0..1),
//   poison: damage per second, pierce: number of targets in line, range: +fraction of range,
//   weaken: added to the element's damage multiplier on the target.
//   element: changes the tower's damage element; damageMult scales its base damage.
//            A tower takes at most one element support.
// desc is shown on the reward screen; keep it in step with the numbers.
export const SUPPORTS = {
  'element-fire': {
    id: 'element-fire',
    name: '불 부여',
    desc: '타워 공격이 불 속성이 되고 피해 +40%',
    effect: { type: 'element', element: 'fire', damageMult: 1.4 },
  },
  'element-cold': {
    id: 'element-cold',
    name: '냉기 부여',
    desc: '타워 공격이 냉기 속성이 되고 피해 +25%',
    effect: { type: 'element', element: 'cold', damageMult: 1.25 },
  },
  split: { id: 'split', name: '분열 발사', desc: '한 번에 2명을 공격', effect: { type: 'split', value: 2 } },
  chain: { id: 'chain', name: '연쇄', desc: '맞은 적에서 최대 3번 튕김', effect: { type: 'chain', value: 3 } },
  slow: { id: 'slow', name: '둔화', desc: '맞은 적 이동속도 -40% (2초)', effect: { type: 'slow', value: 0.4 } },
  poison: { id: 'poison', name: '독', desc: '맞은 적에게 초당 3 피해 (3초)', effect: { type: 'poison', value: 3 } },
  pierce: { id: 'pierce', name: '관통', desc: '일직선의 적 3명까지 공격', effect: { type: 'pierce', value: 3 } },
  range: { id: 'range', name: '사거리 증가', desc: '사거리 +30%', effect: { type: 'range', value: 0.3 } },
  'weaken-fire': {
    id: 'weaken-fire',
    name: '불 약화',
    desc: '맞은 적이 불 피해를 더 받음',
    effect: { type: 'weaken', value: 0.5, element: 'fire' },
  },
  'weaken-cold': {
    id: 'weaken-cold',
    name: '냉기 약화',
    desc: '맞은 적이 냉기 피해를 더 받음',
    effect: { type: 'weaken', value: 0.5, element: 'cold' },
  },
  'weaken-physical': {
    id: 'weaken-physical',
    name: '물리 약화',
    desc: '맞은 적이 물리 피해를 더 받음',
    effect: { type: 'weaken', value: 0.5, element: 'physical' },
  },
};
