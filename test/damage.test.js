import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calcDamage } from '../src/core/damage.js';

const normal = { fire: 1, water: 1, physical: 1 };

test('immune monsters (resist 0) take no damage', () => {
  assert.equal(calcDamage(10, 'fire', { ...normal, fire: 0 }), 0);
});

test('weak monsters take multiplied damage', () => {
  assert.equal(calcDamage(10, 'water', { ...normal, water: 1.5 }), 15);
});

test('damagePct raises all damage', () => {
  assert.equal(calcDamage(10, 'physical', normal, { damagePct: 20 }), 12);
});

test('elementDamagePct applies only to its element', () => {
  const mods = { elementDamagePct: { fire: 50 } };
  assert.equal(calcDamage(10, 'fire', normal, mods), 15);
  assert.equal(calcDamage(10, 'water', normal, mods), 10);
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
