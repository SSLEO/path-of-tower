// The passive tree. Every node has exactly one parent (null for the single root) and is bought once:
// a node unlocks only after its parent is owned. Costs never drop going deeper.
// effect.type: startTowers | choiceCount | rerolls | damagePct | elementDamagePct
import { ELEMENT_NAMES } from './elements.js';

const dmg = (id, name, cost, parent, pct) => [id, name, cost, parent, { type: 'damagePct', value: pct }, `모든 피해 +${pct}%`];
const elem = (id, name, cost, parent, element, pct) => [
  id,
  name,
  cost,
  parent,
  { type: 'elementDamagePct', element, value: pct },
  `${ELEMENT_NAMES[element]} 피해 +${pct}%`,
];
const plain = (id, name, cost, parent, type, text) => [id, name, cost, parent, { type, value: 1 }, text];

const defs = [
  dmg('dmg1', '공격력 I', 1, null, 5),
  dmg('dmg2', '공격력 II', 3, 'dmg1', 10),
  dmg('dmg3', '공격력 III', 6, 'dmg2', 15),
  dmg('dmg4', '공격력 IV', 10, 'dmg3', 20),

  elem('fire1', '불 I', 2, 'dmg1', 'fire', 15),
  elem('fire2', '불 II', 4, 'fire1', 'fire', 25),
  elem('fire3', '불 III', 8, 'fire2', 'fire', 40),
  elem('fire4', '불 IV', 14, 'fire3', 'fire', 60),

  elem('cold1', '냉기 I', 2, 'dmg1', 'cold', 15),
  elem('cold2', '냉기 II', 4, 'cold1', 'cold', 25),
  elem('cold3', '냉기 III', 8, 'cold2', 'cold', 40),
  elem('cold4', '냉기 IV', 14, 'cold3', 'cold', 60),

  elem('lightning1', '전기 I', 2, 'dmg1', 'lightning', 15),
  elem('lightning2', '전기 II', 4, 'lightning1', 'lightning', 25),
  elem('lightning3', '전기 III', 8, 'lightning2', 'lightning', 40),
  elem('lightning4', '전기 IV', 14, 'lightning3', 'lightning', 60),

  elem('phys1', '물리 I', 2, 'dmg1', 'physical', 15),
  elem('phys2', '물리 II', 4, 'phys1', 'physical', 25),
  elem('phys3', '물리 III', 8, 'phys2', 'physical', 40),
  elem('phys4', '물리 IV', 14, 'phys3', 'physical', 60),

  plain('reroll1', '리롤 I', 3, 'dmg2', 'rerolls', '리롤 +1'),
  plain('reroll2', '리롤 II', 6, 'reroll1', 'rerolls', '리롤 +1'),
  plain('reroll3', '리롤 III', 10, 'reroll2', 'rerolls', '리롤 +1'),
  plain('choice1', '선택지 3개', 8, 'reroll1', 'choiceCount', '보조스킬 선택지 +1'),
  plain('choice2', '선택지 4개', 15, 'choice1', 'choiceCount', '보조스킬 선택지 +1'),

  plain('start1', '시작 타워 +1', 6, 'dmg2', 'startTowers', '시작 타워 +1'),
  plain('start2', '시작 타워 +2', 12, 'start1', 'startTowers', '시작 타워 +1'),
  plain('start3', '시작 타워 +3', 20, 'start2', 'startTowers', '시작 타워 +1'),
];

export const PASSIVES = Object.fromEntries(
  defs.map(([id, name, cost, parent, effect, desc]) => [id, { id, name, cost, maxRank: 1, parent, effect, desc }]),
);
