# v1.2 contract — support skills, lightning, armor

Everyone working on v1.2 (engine / data / ui tracks) follows this document. It is the single source of truth.
`src/data/elements.js` and `src/data/supports.js` are already final on this branch: **do not edit them**.
If something here is wrong or impossible, do the smallest sensible thing, and write it down under "Deviations" in your final report. Do not silently change the contract.

## 1. Elements
`ELEMENTS = ['fire', 'cold', 'lightning', 'physical']`, names 불 / 냉기 / 전기 / 물리 (`ELEMENT_NAMES`).
Every monster has `resist` for all four. Tower damage element = the element support's element, else physical.

## 2. Monster data (data track)
```
{ id, name, hp, speed, armor, resist:{fire,cold,lightning,physical}, look:{color,size,shape} }
```
- `armor` is a new number >= 0 on EVERY monster (0 = none). Flat damage removed from each PHYSICAL hit.
- Armor applies only to physical-element hits. Fire/cold/lightning hits, poison, bleed, burn and shock ignore it. The `armor-pierce` support makes a tower's physical hits ignore it too.
- `look.shape` stays one of: blob | dart | heavy | horned | block | ghost (the ui track draws only these).

## 3. Damage of one hit (engine track)
Inputs: tower, one target monster, mods `{damagePct, elementDamagePct}` from passives, an rng function.
1. `base = tower.def.damage x element.damageMult x heavy.damageMult x (1 + damage.value)` (missing supports count as 1 / 0).
2. Existing rules stay: multiplier = `min(2, resist[element] + weakened[element])`; passives multiply (`1 + damagePct/100`, and `1 + elementDamagePct[element]/100`).
3. Extra multipliers, all multiplicative: mark `(1 + mark)` while the target is marked; execute `(1 + bonus)` when `hpNow <= threshold x hpMax`; crit `x mult` with probability `chance` (rolled with the combat rng); shock `x shock` (=2) when the hit's element is lightning and the target has `shockLeft > 0`, and that **consumes the shock** (shockLeft = 0).
4. If the resist multiplier is 0 (immune) the damage is 0 and nothing below applies. Otherwise: if the element is physical and the tower has no `armor-pierce`, subtract `armor` from the damage and keep a minimum of 1. Then `Math.round`, never below 0, NaN -> 0.
5. A hit that deals 0 (immune) applies no status of its own (no burn on fire-immune, no bleed on physical-immune). Poison, slow, shock, mark and weaken still apply to a monster that took a hit with damage > 0; for a 0-damage hit apply only poison and weaken (they are not element-based). **Burn is blocked when `resist.fire === 0`; bleed is blocked when `resist.physical === 0`; poison is never blocked.**

## 4. Attack resolution (engine track)
Target selection order stays: split -> chain (pierce is removed). One hit per monster per attack. Then:
- `multishot`: each primary target is hit `hits` times (each x `damageMult`), the second hit is a separate calculation (a crit may roll independently). Statuses are applied once per monster per attack.
- `blast`: after the attack, every monster within `radius` cells of each directly hit monster, and not itself directly hit by this attack, takes a hit whose base is `blast.damageMult x` the base damage (step 1 of section 3, before the target's resist/armor), computed through its own resist/armor. Splash hits apply no statuses and do not trigger blast again. Each splash monster is hit at most once per attack.
- cooldown after an attack = `tower.def.cooldown x speed.cooldownMult x heavy.cooldownMult`.
- Range: `range` support still +30%.
- `resolveAttack(tower, monsters, mods)` stays pure and returns hits `{uid, damage, element, tags, statuses}`; it receives the rng as `mods.rng` (a function returning [0,1)); when absent use `() => 1` (never crits). `tags` is an array of strings from: `crit`, `shock` (the 2x was applied), `execute`, `blast` (splash hit). `statuses` is the list of status descriptors to apply to that monster (see section 5).

## 5. Statuses (engine track)
Monster status object (extends the existing one; keep existing field names):
```
status: { weakened:{[element]:v}, slow, slowLeft, poison, poisonLeft, burn, burnLeft,
          bleed, bleedLeft, shockLeft, mark, markLeft }
```
Durations: slow 2s, poison 3s, burn 3s, bleed 3s, shock 3s, mark 3s.
- **No stacking.** A new application of the same status sets its timer back to full duration and keeps the stronger value (`max`). Different channels (burn / poison / bleed) are independent and all tick together.
- Damage per second: poison = `value` flat; burn = `burn x base damage` (base from section 3 step 1, of the tower that applied it); bleed = `value x base damage`. Damage per tick = dps x min(dt, timeLeft). DoT ignores resist, armor, mods.
- `element-cold`: also applies `slow` with value `slow` (0.35). `element-fire`: `burn`. `element-lightning`: shock (shockLeft = 3s; the number 2 is the multiplier used in section 3).
- weaken (existing) now also accepts element `lightning`.
- A monster that dies from DoT counts as killed (`kill` event) like any other.

## 6. Events (engine track produces, ui track consumes)
`run.events` keeps its current shape; additions:
- `shot`: `{type:'shot', from, to, element}` (unchanged)
- `hit`: `{type:'hit', pos, damage, element, tags:[...]}` — `tags` is new (may be empty).
- `blast`: `{type:'blast', pos, radius}` — one per directly hit monster that has splash around it.
- `kill`, `leak`: unchanged.
The ui track must tolerate old events without `tags`.

## 7. Reward (engine track)
Rewards now draw from ONE pool of candidates: the tower option `tower` (weight 2, only when a free cell exists) plus every support some tower can still accept (weight 1 each). Draw `choiceCount` distinct candidates by weight using the run rng. `reward.towerChoices` is `['arrow']` when the tower candidate was drawn, else `[]`; `reward.supportChoices` holds the drawn supports. Rules otherwise unchanged (one pick only; reroll redraws everything, costs 1 reroll; if nothing is offerable the reward is skipped with `picked = true`).

## 8. Passives (data track)
Add a lightning branch exactly like fire/cold/physical: ids `lightning1..4`, parent chain `dmg1 -> lightning1 -> ... -> lightning4`, Korean names "전기 I..IV", same costs/percentages as the other element branches, effect `{type:'elementDamagePct', element:'lightning', value}`. The layout test limits are cols <= 6 and rows <= 9 (`test/treelayout.test.js`); keep them passing (raise the limits only if truly needed, and say so).

## 9. Waves and balance guide (data track)
- Map 1 (meadow) must no longer use fire-immune monsters. Its identity: **physical-immune ghosts and armored monsters** (add a new armored monster, e.g. 갑옷병 `knight`, armor 4-6, and give `brute` armor too). The way out is an element support, `heavy`, `armor-pierce` or `bleed`/poison.
- The first two waves of every map must stay beatable by the starting arrow tower: no physical-immune monster, and armor small enough that a 10-damage arrow still deals >= 4 (armor <= 6).
- Keep each map forcing a strategy (at least one immune or weak monster per map; `test/data.test.js` checks this).
- Lightning: give at least one monster a lightning weakness (resist 1.5) and one a lightning resist of 0.5 so the element matters. Every monster needs the `lightning` key.
- Point multipliers, lives (5), theme, hpScale stay as they are unless tuning demands.

## 10. UI (ui track)
- `ELEMENT_COLOR`/`ELEMENT_GLOW` in `src/render/metrics.js` get a `lightning` entry (yellow `#facc15`, glow `#fef9c3`). Fire is orange, cold light blue.
- Status indicators on monsters: burn (orange flame dots), poison (green, existing), bleed (red drops), shock (yellow zigzag ring), mark (small red/pink mark above), slow (blue ring, existing), weaken (purple dashed ring, existing).
- Effects: lightning bolts drawn jagged; `crit` hits show a bigger number with "!"; `blast` draws an expanding ring of `radius` cells; tags `shock` shows a brief yellow flash number.
- The support descriptions already come from `SUPPORTS[id].desc`; the reward panel must keep working when `towerChoices` is empty or `supportChoices` is empty.
- Tower element-colour comes from `towerElement(tower)` (core/tower.js, already exported).

## 11. Ownership (who may edit what — no overlap)
| Track | Branch | Owns |
|---|---|---|
| engine | track/engine | `src/core/tower.js`, `src/core/damage.js`, `src/core/run.js`, `src/core/draft.js`, `test/tower.test.js`, `test/damage.test.js`, `test/run.test.js`, `test/events.test.js` (the run-event tests only: keep the existing effects tests in that file untouched), `test/draft.test.js`, `test/hpscale.test.js`, new `test/supports-*.test.js` |
| data | track/data | `src/data/monsters.js`, `src/data/maps.js`, `src/data/passives.js`, `test/data.test.js`, `test/passives.test.js`, `test/save.test.js`, `test/treelayout.test.js` |
| ui | track/ui | `src/render/*`, `src/ui/*`, `src/main.js`, `index.html`, new `test/effects.test.js` |
Nobody edits: `src/data/elements.js`, `src/data/supports.js`, `src/data/towers.js`, this document, `package.json`, `tools/*` (the lead updates `tools/sim.mjs` after merging).

## 12. Working rules for every track
- Work only inside your own worktree folder, on your own branch; never switch branch, never push, never merge, never touch other worktrees.
- Test first (TDD): write the failing test, see it fail, make it pass, then run the project's whole suite. Other tracks' work is not merged yet, so some tests in files you do not own may fail until merge: name them in your report, do not "fix" them.
- Node is not on PATH by default. In Bash: `export PATH="/c/Program Files/nodejs:$PATH"`. Run tests with `npm test` (built-in `node --test`, no packages, never install anything).
- Commit on your branch with small commits; end every commit message with a blank line and `Co-Authored-By: Claude <noreply@anthropic.com>`.
- Final report: what you changed (files), test results (exact counts, plus failing tests you did not own and why), deviations from this contract, and anything you could not verify.
