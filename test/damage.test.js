import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calcDamage } from '../src/core/damage.js';

const normal = { fire: 1, cold: 1, physical: 1 };

test('immune monsters (resist 0) take no damage', () => {
  assert.equal(calcDamage(10, 'fire', { ...normal, fire: 0 }), 0);
});

test('weak monsters take multiplied damage', () => {
  assert.equal(calcDamage(10, 'cold', { ...normal, cold: 1.5 }), 15);
});

test('damagePct raises all damage', () => {
  assert.equal(calcDamage(10, 'physical', normal, { damagePct: 20 }), 12);
});

test('elementDamagePct applies only to its element', () => {
  const mods = { elementDamagePct: { fire: 50 } };
  assert.equal(calcDamage(10, 'fire', normal, mods), 15);
  assert.equal(calcDamage(10, 'cold', normal, mods), 10);
});

test('damagePct and elementDamagePct multiply together', () => {
  assert.equal(calcDamage(100, 'fire', normal, { damagePct: 10, elementDamagePct: { fire: 50 } }), 165);
});

test('a weaken debuff breaks immunity', () => {
  assert.equal(calcDamage(10, 'fire', { ...normal, fire: 0 }, { weakened: { fire: 0.5 } }), 5);
});

test('the element multiplier is capped at 2.0', () => {
  assert.equal(calcDamage(10, 'fire', { ...normal, fire: 1.5 }, { weakened: { fire: 1 } }), 20);
});

test('damage is never negative or NaN', () => {
  assert.equal(calcDamage(-5, 'fire', normal), 0);
  assert.equal(calcDamage(10, 'fire', normal, { damagePct: -200 }), 0);
  assert.equal(calcDamage(10, 'fire', normal, { elementDamagePct: { fire: -300 } }), 0);
  assert.equal(calcDamage(Number.NaN, 'fire', normal), 0);
});

// --- v1.2: armor and extra multipliers ---
const full = { fire: 1, cold: 1, lightning: 1, physical: 1 };

test('a missing resist entry counts as 1 (lightning before the data track adds it)', () => {
  assert.equal(calcDamage(10, 'lightning', normal), 10);
});

test('armor is subtracted from physical hits only, with a minimum of 1', () => {
  assert.equal(calcDamage(10, 'physical', full, { armor: 4 }), 6);
  assert.equal(calcDamage(10, 'physical', full, { armor: 50 }), 1, 'minimum 1');
  assert.equal(calcDamage(10, 'fire', full, { armor: 4 }), 10, 'fire ignores armor');
  assert.equal(calcDamage(10, 'lightning', full, { armor: 4 }), 10, 'lightning ignores armor');
  assert.equal(calcDamage(10, 'cold', full, { armor: 4 }), 10, 'cold ignores armor');
});

test('armorPierce ignores armor and a missing armor counts as 0', () => {
  assert.equal(calcDamage(10, 'physical', full, { armor: 4, armorPierce: true }), 10);
  assert.equal(calcDamage(10, 'physical', full, {}), 10);
});

test('armor is subtracted after all multipliers, before rounding', () => {
  // 10 x 1.5 (weak) x 1.2 (damagePct) = 18, minus 5 armor = 13
  assert.equal(calcDamage(10, 'physical', { ...full, physical: 1.5 }, { damagePct: 20, armor: 5 }), 13);
  // 7 x 1 - 2.6 = 4.4 -> 4
  assert.equal(calcDamage(7, 'physical', full, { armor: 2.6 }), 4);
});

test('an immune target takes 0 even against armor minimum and huge extra multipliers', () => {
  assert.equal(calcDamage(10, 'physical', { ...full, physical: 0 }, { armor: 5, extraMult: 10 }), 0);
});

test('extraMult multiplies the damage', () => {
  assert.equal(calcDamage(10, 'fire', full, { extraMult: 2.4 }), 24);
  assert.equal(calcDamage(10, 'fire', full, { extraMult: Number.NaN }), 0, 'NaN -> 0');
});

test('damage reduced to 0 by passives stays 0 even on an armored physical hit', () => {
  assert.equal(calcDamage(10, 'physical', full, { damagePct: -100, armor: 3 }), 0);
});
