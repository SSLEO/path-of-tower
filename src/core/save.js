import { PASSIVES } from '../data/passives.js';
import { MAPS } from '../data/maps.js';
import { runPoints } from './run.js';

const KEY = 'path-of-tower-save';
const VERSION = 1;

export const defaultSave = () => ({ version: VERSION, points: 0, allocated: {}, clearedMaps: [] });

function sanitize(parsed) {
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) return defaultSave();
  if (parsed.version !== VERSION) return defaultSave();
  const points = Number.isFinite(parsed.points) && parsed.points >= 0 ? Math.floor(parsed.points) : 0;
  const allocated = {};
  if (parsed.allocated && typeof parsed.allocated === 'object' && !Array.isArray(parsed.allocated)) {
    for (const [id, rank] of Object.entries(parsed.allocated)) {
      if (PASSIVES[id] && Number.isFinite(rank) && rank >= 1) {
        allocated[id] = Math.min(Math.floor(rank), PASSIVES[id].maxRank);
      }
    }
  }
  // A node is only valid when every ancestor up to the root is owned too.
  for (const id of Object.keys(allocated)) {
    for (let node = PASSIVES[id].parent; node !== null; node = PASSIVES[node].parent) {
      if (!allocated[node]) {
        delete allocated[id];
        break;
      }
    }
  }
  const known = new Set(MAPS.map((m) => m.id));
  const clearedMaps = Array.isArray(parsed.clearedMaps)
    ? [...new Set(parsed.clearedMaps.filter((id) => known.has(id)))]
    : [];
  return { version: VERSION, points, allocated, clearedMaps };
}

/** Some browsers throw just from reading window.localStorage; progress then lasts until the tab closes. */
export function safeStorage(win) {
  try {
    if (win.localStorage) return win.localStorage;
  } catch {
    // fall through to the in-memory store
  }
  const memory = new Map();
  return {
    getItem: (key) => (memory.has(key) ? memory.get(key) : null),
    setItem: (key, value) => void memory.set(key, String(value)),
  };
}

export function loadSave(storage) {
  try {
    const raw = storage.getItem(KEY);
    if (raw === null || raw === undefined) return defaultSave();
    return sanitize(JSON.parse(raw));
  } catch {
    return defaultSave();
  }
}

/** @returns {boolean} false when the storage refused the write */
export function writeSave(storage, save) {
  try {
    storage.setItem(KEY, JSON.stringify(save));
    return true;
  } catch {
    return false;
  }
}

/** Pays a finished run exactly once. Unfinished runs are left alone and can be awarded later. */
export function awardRun(save, run) {
  if (run.awarded) return save;
  if (run.state !== 'won' && run.state !== 'lost') return save;
  run.awarded = true;
  if (run.state === 'lost') return save;
  const clearedMaps = save.clearedMaps.includes(run.map.id) ? save.clearedMaps : [...save.clearedMaps, run.map.id];
  return { ...save, points: save.points + runPoints(run), clearedMaps };
}

/** A map opens only when every earlier map is unlocked and cleared. */
export function unlockedMaps(save) {
  const unlocked = [];
  for (let i = 0; i < MAPS.length; i++) {
    if (i > 0 && !save.clearedMaps.includes(MAPS[i - 1].id)) break;
    unlocked.push(MAPS[i].id);
  }
  return unlocked;
}
