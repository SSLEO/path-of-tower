// CANONICAL support list for v1.2 (see docs/contract-v1.2.md for the exact rules of every effect type).
// Numbers here are the single source of truth; desc must match them.
// A tower has 2 slots, no duplicates, and at most ONE 'element' support.
export const SUPPORTS = {
  // --- element supports: change the tower's damage element and add a status ---
  'element-fire': {
    id: 'element-fire',
    name: '불 부여',
    desc: '불 속성. 맞은 적에게 화상(3초, 초당 기본 피해의 30%)',
    effect: { type: 'element', element: 'fire', damageMult: 1, burn: 0.3 },
  },
  'element-cold': {
    id: 'element-cold',
    name: '냉기 부여',
    desc: '냉기 속성. 기본 공격력 -30%, 맞은 적 이동속도 -35% (2초)',
    effect: { type: 'element', element: 'cold', damageMult: 0.7, slow: 0.35 },
  },
  'element-lightning': {
    id: 'element-lightning',
    name: '전기 부여',
    desc: '전기 속성. 맞은 적이 3초간 감전, 감전된 적이 전기 공격에 맞으면 피해 2배(1회)',
    effect: { type: 'element', element: 'lightning', damageMult: 1, shock: 2 },
  },
  // --- multi-target / reach ---
  split: { id: 'split', name: '분열 발사', desc: '서로 다른 적 2명을 동시에 공격', effect: { type: 'split', value: 2 } },
  chain: { id: 'chain', name: '연쇄', desc: '맞은 적에서 최대 3번 튕김', effect: { type: 'chain', value: 3 } },
  multishot: {
    id: 'multishot',
    name: '연사',
    desc: '같은 대상을 2번 연속 공격 (각 피해 70%)',
    effect: { type: 'multishot', hits: 2, damageMult: 0.7 },
  },
  blast: {
    id: 'blast',
    name: '폭발',
    desc: '맞은 적 주변 1칸에 피해 50%',
    effect: { type: 'blast', radius: 1, damageMult: 0.5 },
  },
  range: { id: 'range', name: '사거리 증가', desc: '사거리 +30%', effect: { type: 'range', value: 0.3 } },
  // --- damage over time (separate channels, no stacking: re-hit refreshes the timer) ---
  poison: {
    id: 'poison',
    name: '독',
    desc: '맞은 적에게 초당 3 피해 (3초). 속성 면역과 방어력을 무시',
    effect: { type: 'poison', value: 3 },
  },
  bleed: {
    id: 'bleed',
    name: '출혈',
    desc: '물리 지속 피해 (3초, 초당 기본 피해의 25%). 물리 면역이면 걸리지 않고 방어력은 무시',
    effect: { type: 'bleed', value: 0.25 },
  },
  // --- raw power ---
  speed: { id: 'speed', name: '공격 속도', desc: '공격 간격 -25%', effect: { type: 'speed', cooldownMult: 0.75 } },
  damage: { id: 'damage', name: '피해 증가', desc: '피해 +25%', effect: { type: 'damage', value: 0.25 } },
  heavy: {
    id: 'heavy',
    name: '강타',
    desc: '피해 +60%, 공격 간격 +30%',
    effect: { type: 'heavy', damageMult: 1.6, cooldownMult: 1.3 },
  },
  crit: {
    id: 'crit',
    name: '치명타',
    desc: '20% 확률로 피해 2배',
    effect: { type: 'crit', chance: 0.2, mult: 2 },
  },
  execute: {
    id: 'execute',
    name: '처형',
    desc: '체력 30% 이하인 적에게 피해 +50%',
    effect: { type: 'execute', threshold: 0.3, bonus: 0.5 },
  },
  mark: {
    id: 'mark',
    name: '표식',
    desc: '맞은 적이 받는 모든 피해 +20% (3초)',
    effect: { type: 'mark', value: 0.2 },
  },
  'armor-pierce': {
    id: 'armor-pierce',
    name: '방어 무시',
    desc: '몬스터의 방어력을 무시',
    effect: { type: 'armorPierce' },
  },
  // --- weaken: the target takes more damage of one element (adds to its multiplier) ---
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
  'weaken-lightning': {
    id: 'weaken-lightning',
    name: '전기 약화',
    desc: '맞은 적이 전기 피해를 더 받음',
    effect: { type: 'weaken', value: 0.5, element: 'lightning' },
  },
  'weaken-physical': {
    id: 'weaken-physical',
    name: '물리 약화',
    desc: '맞은 적이 물리 피해를 더 받음',
    effect: { type: 'weaken', value: 0.5, element: 'physical' },
  },
};
