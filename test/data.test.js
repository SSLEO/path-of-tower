import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ELEMENTS } from '../src/data/elements.js';
import { TOWERS } from '../src/data/towers.js';
import { SUPPORTS } from '../src/data/supports.js';
import { MONSTERS } from '../src/data/monsters.js';
import { MAPS } from '../src/data/maps.js';
import { PASSIVES } from '../src/data/passives.js';

const cellKey = ([x, y]) => `${x},${y}`;

test('content counts match the spec', () => {
  assert.deepEqual(ELEMENTS, ['fire', 'cold', 'lightning', 'physical']);
  assert.deepEqual(Object.keys(TOWERS), ['arrow'], 'only the basic tower exists; elements come from supports');
  assert.equal(Object.keys(SUPPORTS).length, 21);
  assert.equal(MAPS.length, 3);
  for (const map of MAPS) {
    assert.ok(map.waves.length >= 8 && map.waves.length <= 10, `${map.id} waves=${map.waves.length}`);
  }
  const passiveCount = Object.keys(PASSIVES).length;
  assert.ok(passiveCount >= 20 && passiveCount <= 30, `passives=${passiveCount}`);
});

test('every map gives exactly 5 lives', () => {
  for (const map of MAPS) assert.equal(map.lives, 5, map.id);
});

test('every map has its own colour theme so the three maps look different', () => {
  const grounds = new Set();
  for (const map of MAPS) {
    for (const key of ['ground', 'groundAlt', 'path', 'pathEdge']) {
      assert.match(map.theme?.[key] ?? '', /^#[0-9a-f]{6}$/i, `${map.id}.theme.${key}`);
    }
    grounds.add(map.theme.ground);
  }
  assert.equal(grounds.size, MAPS.length);
});

test('every monster has a look: colour, size and shape', () => {
  const shapes = ['blob', 'dart', 'heavy', 'horned', 'block', 'ghost'];
  for (const m of Object.values(MONSTERS)) {
    assert.match(m.look?.color ?? '', /^#[0-9a-f]{6}$/i, m.id);
    assert.ok(m.look.size >= 8 && m.look.size <= 22, m.id);
    assert.ok(shapes.includes(m.look.shape), m.id);
  }
});

test('the first two waves of every map can be beaten with the starting physical tower', () => {
  for (const map of MAPS) {
    for (const wave of map.waves.slice(0, 2)) {
      for (const spawn of wave.spawns) {
        assert.ok(MONSTERS[spawn.monster].resist.physical > 0, `${map.id}: ${spawn.monster} is immune to physical`);
      }
    }
  }
});

test('every record key equals its id', () => {
  for (const [name, table] of Object.entries({ TOWERS, SUPPORTS, MONSTERS, PASSIVES })) {
    for (const [key, value] of Object.entries(table)) {
      assert.equal(value.id, key, `${name}.${key}`);
    }
  }
});

test('towers use valid elements and positive stats', () => {
  for (const tower of Object.values(TOWERS)) {
    assert.ok(ELEMENTS.includes(tower.element), tower.id);
    assert.ok(tower.damage > 0 && tower.range > 0 && tower.cooldown > 0, tower.id);
  }
});

test('support effects use known types and weaken names an element', () => {
  for (const support of Object.values(SUPPORTS)) {
    assert.equal(typeof support.effect.type, 'string', support.id);
    if (support.effect.type === 'weaken' || support.effect.type === 'element') {
      assert.ok(ELEMENTS.includes(support.effect.element), support.id);
    }
  }
  const weakenElements = Object.values(SUPPORTS)
    .filter((s) => s.effect.type === 'weaken')
    .map((s) => s.effect.element)
    .sort();
  assert.deepEqual(weakenElements, [...ELEMENTS].sort());
});

test('every support has a short description for the reward screen', () => {
  for (const s of Object.values(SUPPORTS)) {
    assert.ok(typeof s.desc === 'string' && s.desc.length >= 4, s.id);
  }
});

test('fire, cold and lightning can each be added by an element support, physical is the default', () => {
  const elementSupports = Object.values(SUPPORTS).filter((s) => s.effect.type === 'element');
  assert.deepEqual(elementSupports.map((s) => s.effect.element).sort(), ['cold', 'fire', 'lightning']);
  for (const s of elementSupports) assert.ok(s.effect.damageMult > 0, s.id);
  assert.equal(TOWERS.arrow.element, 'physical');
});

test('every monster defines a resist multiplier for every element', () => {
  for (const monster of Object.values(MONSTERS)) {
    for (const element of ELEMENTS) {
      assert.equal(typeof monster.resist[element], 'number', `${monster.id}.${element}`);
      assert.ok(monster.resist[element] >= 0, `${monster.id}.${element}`);
    }
    assert.ok(monster.hp > 0 && monster.speed > 0, monster.id);
    assert.ok(typeof monster.armor === 'number' && monster.armor >= 0, `${monster.id}.armor`);
  }
});

test('armor and lightning matter: an armored monster, a lightning-weak and a lightning-resistant one', () => {
  const all = Object.values(MONSTERS);
  assert.ok(MONSTERS.knight, 'knight exists');
  assert.equal(MONSTERS.knight.name, '갑옷병');
  assert.equal(MONSTERS.knight.look.shape, 'heavy');
  assert.notEqual(MONSTERS.knight.look.color, MONSTERS.brute.look.color);
  assert.ok(MONSTERS.knight.armor >= 4 && MONSTERS.knight.armor <= 6);
  assert.ok(MONSTERS.brute.armor > 0);
  assert.ok(all.every((m) => m.armor <= 6), 'a 10-damage arrow must still deal >= 4');
  assert.ok(all.some((m) => m.resist.lightning === 1.5));
  assert.ok(all.some((m) => m.resist.lightning === 0.5));
});

test('meadow has no fire-immune monster and uses physical-immune and armored ones', () => {
  const meadow = MAPS.find((m) => m.id === 'meadow');
  const used = new Set(meadow.waves.flatMap((w) => w.spawns.map((s) => s.monster)));
  for (const id of used) assert.notEqual(MONSTERS[id].resist.fire, 0, `meadow uses fire-immune ${id}`);
  assert.ok([...used].some((id) => MONSTERS[id].resist.physical === 0), 'physical-immune monster');
  assert.ok([...used].some((id) => MONSTERS[id].armor > 0), 'armored monster');
});

test('the first two waves keep armor low enough for the starting arrow', () => {
  for (const map of MAPS) {
    for (const wave of map.waves.slice(0, 2)) {
      for (const spawn of wave.spawns) assert.ok(MONSTERS[spawn.monster].armor <= 6, `${map.id}: ${spawn.monster}`);
    }
  }
});

test('waves only reference existing monsters', () => {
  for (const map of MAPS) {
    for (const wave of map.waves) {
      assert.ok(wave.spawns.length > 0, map.id);
      for (const spawn of wave.spawns) {
        assert.ok(MONSTERS[spawn.monster], `${map.id}: ${spawn.monster}`);
        assert.ok(spawn.count > 0 && spawn.interval > 0, map.id);
      }
    }
  }
});

test('each map forces a strategy with an immune or weak monster', () => {
  for (const map of MAPS) {
    const used = new Set(map.waves.flatMap((w) => w.spawns.map((s) => s.monster)));
    const forcing = [...used].some((id) =>
      ELEMENTS.some((e) => MONSTERS[id].resist[e] === 0 || MONSTERS[id].resist[e] > 1),
    );
    assert.ok(forcing, `${map.id} has no immune/weak monster`);
  }
});

test('maps have a valid in-bounds path and at least 16 placeable cells', () => {
  for (const map of MAPS) {
    const { w, h, blocked } = map.grid;
    const blockedKeys = new Set(blocked.map(cellKey));
    assert.ok(map.path.length >= 2, map.id);
    for (const [x, y] of map.path) {
      assert.ok(x >= 0 && x < w && y >= 0 && y < h, `${map.id} path out of bounds`);
      assert.ok(!blockedKeys.has(cellKey([x, y])), `${map.id} path on blocked cell`);
    }
    for (let i = 1; i < map.path.length; i++) {
      const [ax, ay] = map.path[i - 1];
      const [bx, by] = map.path[i];
      assert.equal(Math.abs(ax - bx) + Math.abs(ay - by), 1, `${map.id} path step ${i} not adjacent`);
    }
    const pathKeys = new Set(map.path.map(cellKey));
    const placeable = w * h - blockedKeys.size - pathKeys.size;
    assert.ok(placeable >= 16, `${map.id} placeable=${placeable}`);
    assert.ok(map.lives > 0 && map.pointMultiplier > 0, map.id);
  }
});

test('passives form one tree: a single root, one existing parent per node, no cycles', () => {
  const all = Object.values(PASSIVES);
  const roots = all.filter((p) => p.parent === null);
  assert.equal(roots.length, 1, 'exactly one root');
  for (const passive of all) {
    assert.ok(passive.cost > 0 && passive.maxRank === 1, passive.id);
    assert.ok(typeof passive.desc === 'string' && passive.desc.length > 0, `${passive.id} needs a description`);
    if (passive.parent !== null) assert.ok(PASSIVES[passive.parent], `${passive.id} has missing parent ${passive.parent}`);
    const seen = new Set();
    for (let node = passive; node; node = node.parent === null ? null : PASSIVES[node.parent]) {
      assert.ok(!seen.has(node.id), `cycle at ${node.id}`);
      seen.add(node.id);
    }
    assert.ok(seen.has(roots[0].id), `${passive.id} does not reach the root`);
  }
});

test('a node never costs less than its parent, so going deeper always costs more', () => {
  for (const p of Object.values(PASSIVES)) {
    if (p.parent !== null) assert.ok(p.cost >= PASSIVES[p.parent].cost, p.id);
  }
});

test('passive effects cover the spec and can reach 4 choices', () => {
  const effects = Object.values(PASSIVES).map((p) => p.effect);
  const total = (type) =>
    Object.values(PASSIVES)
      .filter((p) => p.effect.type === type)
      .reduce((sum, p) => sum + p.effect.value, 0);
  for (const type of ['startTowers', 'choiceCount', 'rerolls', 'damagePct', 'elementDamagePct']) {
    assert.ok(effects.some((e) => e.type === type), `missing effect ${type}`);
  }
  const lightning = ['lightning1', 'lightning2', 'lightning3', 'lightning4'].map((id) => PASSIVES[id]);
  assert.ok(lightning.every(Boolean), 'lightning1..4 exist');
  assert.equal(lightning[0].parent, 'dmg1');
  lightning.slice(1).forEach((p, i) => assert.equal(p.parent, lightning[i].id));
  lightning.forEach((p, i) => {
    const fire = PASSIVES[`fire${i + 1}`];
    assert.deepEqual(p.effect, { type: 'elementDamagePct', element: 'lightning', value: fire.effect.value });
    assert.equal(p.cost, fire.cost);
    assert.equal(p.name, `전기 ${['I', 'II', 'III', 'IV'][i]}`);
  });
  assert.ok(total('choiceCount') >= 2, 'choiceCount must be able to rise from 2 to 4');
  assert.ok(total('startTowers') >= 1);
  for (const e of effects.filter((x) => x.type === 'elementDamagePct')) {
    assert.ok(ELEMENTS.includes(e.element));
  }
});
