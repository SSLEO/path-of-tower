// effect.type: startTowers | choiceCount | rerolls | damagePct | elementDamagePct
// value is added per rank. Placeholder costs; balanced in Task 9.
const defs = [
  ['dmg1', '공격력 I', 1, 5, [], { type: 'damagePct', value: 5 }],
  ['dmg2', '공격력 II', 3, 3, ['dmg1'], { type: 'damagePct', value: 10 }],
  ['dmg3', '공격력 III', 6, 2, ['dmg2'], { type: 'damagePct', value: 15 }],
  ['dmg4', '공격력 IV', 10, 2, ['dmg3'], { type: 'damagePct', value: 20 }],
  ['fire1', '불 공격 I', 2, 3, ['dmg1'], { type: 'elementDamagePct', element: 'fire', value: 10 }],
  ['fire2', '불 공격 II', 4, 2, ['fire1'], { type: 'elementDamagePct', element: 'fire', value: 20 }],
  ['fire3', '불 공격 III', 8, 1, ['fire2'], { type: 'elementDamagePct', element: 'fire', value: 30 }],
  ['fire4', '불 공격 IV', 14, 1, ['fire3'], { type: 'elementDamagePct', element: 'fire', value: 50 }],
  ['water1', '물 공격 I', 2, 3, ['dmg1'], { type: 'elementDamagePct', element: 'water', value: 10 }],
  ['water2', '물 공격 II', 4, 2, ['water1'], { type: 'elementDamagePct', element: 'water', value: 20 }],
  ['water3', '물 공격 III', 8, 1, ['water2'], { type: 'elementDamagePct', element: 'water', value: 30 }],
  ['water4', '물 공격 IV', 14, 1, ['water3'], { type: 'elementDamagePct', element: 'water', value: 50 }],
  ['phys1', '물리 공격 I', 2, 3, ['dmg1'], { type: 'elementDamagePct', element: 'physical', value: 10 }],
  ['phys2', '물리 공격 II', 4, 2, ['phys1'], { type: 'elementDamagePct', element: 'physical', value: 20 }],
  ['phys3', '물리 공격 III', 8, 1, ['phys2'], { type: 'elementDamagePct', element: 'physical', value: 30 }],
  ['phys4', '물리 공격 IV', 14, 1, ['phys3'], { type: 'elementDamagePct', element: 'physical', value: 50 }],
  ['reroll1', '리롤 I', 3, 2, ['dmg1'], { type: 'rerolls', value: 1 }],
  ['reroll2', '리롤 II', 6, 1, ['reroll1'], { type: 'rerolls', value: 1 }],
  ['reroll3', '리롤 III', 10, 1, ['reroll2'], { type: 'rerolls', value: 1 }],
  ['choice1', '선택지 +1 (3개)', 8, 1, ['reroll1'], { type: 'choiceCount', value: 1 }],
  ['choice2', '선택지 +1 (4개)', 15, 1, ['choice1', 'dmg2'], { type: 'choiceCount', value: 1 }],
  ['start1', '시작 타워 +1', 6, 1, ['dmg2'], { type: 'startTowers', value: 1 }],
  ['start2', '시작 타워 +1 (II)', 12, 1, ['start1'], { type: 'startTowers', value: 1 }],
  ['start3', '시작 타워 +1 (III)', 20, 1, ['start2', 'dmg3'], { type: 'startTowers', value: 1 }],
];

export const PASSIVES = Object.fromEntries(
  defs.map(([id, name, cost, maxRank, requires, effect]) => [id, { id, name, cost, maxRank, requires, effect }]),
);
