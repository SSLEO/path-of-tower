import { MAPS } from './data/maps.js';
import { createRng } from './core/rng.js';
import {
  createRun,
  placeTower,
  pickSupport,
  rerollReward,
  startNextPhase,
  tickRun,
  runPoints,
  freeCells,
} from './core/run.js';
import { buildModifiers, canAllocate, allocate, passiveState } from './core/passives.js';
import { layoutTree } from './core/treelayout.js';
import { PASSIVES } from './data/passives.js';
import { loadSave, writeSave, awardRun, unlockedMaps, safeStorage } from './core/save.js';
import { clampDt } from './core/time.js';
import { canAttach } from './core/tower.js';
import { cellFromPoint } from './core/grid.js';
import { CELL_SIZE, sizeCanvas, drawRun } from './render/canvas.js';
import { createEffects, addEvents, updateEffects, drawEffects } from './render/effects.js';
import { renderMapScreen, renderPassiveScreen, renderRunPanel, runSignature } from './ui/screens.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const screenEl = document.getElementById('screen');
const panelEl = document.getElementById('panel');

const storage = safeStorage(window);
let save = loadSave(storage);
let run = null;
let selection = { tower: null, support: null };
let lastSignature = '';
let lastTime = 0;
let rafId = 0;
let earned = 0;
let fx = createEffects();
let hover = null;
let clock = 0;

function persist() {
  if (!writeSave(storage, save)) console.warn('저장 실패: 브라우저 저장소를 쓸 수 없습니다.');
}

function showMenu(view) {
  cancelAnimationFrame(rafId);
  run = null;
  canvas.style.display = 'none';
  panelEl.style.display = 'none';
  screenEl.style.display = 'block';
  if (view === 'passives') {
    renderPassiveScreen(screenEl, {
      save,
      canAllocate,
      passiveState,
      layout: layoutTree(PASSIVES),
      onAllocate: (id) => {
        save = allocate(save, id);
        persist();
        showMenu('passives');
      },
      onBack: () => showMenu('maps'),
    });
  } else {
    renderMapScreen(screenEl, {
      save,
      maps: MAPS,
      unlocked: unlockedMaps(save),
      onPlay: startRun,
      onPassives: () => showMenu('passives'),
    });
  }
}

function startRun(map) {
  run = createRun(map, buildModifiers(save), createRng((Date.now() ^ (Math.random() * 0xffffffff)) >>> 0));
  selection = { tower: null, support: null };
  earned = 0;
  lastSignature = '';
  fx = createEffects();
  hover = null;
  sizeCanvas(canvas, map.grid);
  screenEl.style.display = 'none';
  canvas.style.display = 'block';
  panelEl.style.display = 'block';
  lastTime = performance.now();
  rafId = requestAnimationFrame(loop);
}

function highlightCells() {
  if (!run) return [];
  if (run.state === 'setup') return freeCells(run);
  if (run.state === 'reward' && run.reward) {
    if (run.reward.picked) return [];
    if (selection.tower) return freeCells(run);
    if (selection.support) return run.towers.filter((t) => canAttach(t, selection.support)).map((t) => t.cell);
  }
  return [];
}

function finishIfOver() {
  if ((run.state === 'won' || run.state === 'lost') && !run.awarded) {
    earned = runPoints(run);
    save = awardRun(save, run);
    persist();
  }
}

function refreshPanel() {
  const sig = runSignature(run, selection);
  if (sig === lastSignature) return;
  lastSignature = sig;
  renderRunPanel(panelEl, { run, selection, earned }, {
    onSelectTower: (id) => {
      selection = { tower: id, support: null };
    },
    onSelectSupport: (id) => {
      selection = { tower: null, support: id };
    },
    onReroll: () => {
      rerollReward(run);
      selection = { tower: null, support: null };
    },
    onNext: () => {
      if (startNextPhase(run)) selection = { tower: null, support: null };
    },
    onExit: () => showMenu('maps'),
  });
}

function loop(now) {
  if (!run) return;
  const dt = clampDt((now - lastTime) / 1000);
  lastTime = now;
  clock += dt;
  tickRun(run, dt);
  addEvents(fx, run.events);
  run.events = []; // consumed: outside combat tickRun does not clear them
  updateEffects(fx, dt);
  finishIfOver();
  drawRun(ctx, run, { highlight: highlightCells(), hover, time: clock });
  drawEffects(ctx, fx, canvas.width, canvas.height);
  refreshPanel();
  rafId = requestAnimationFrame(loop);
}

function cellAt(event) {
  const rect = canvas.getBoundingClientRect();
  const px = (event.clientX - rect.left) * (canvas.width / rect.width);
  const py = (event.clientY - rect.top) * (canvas.height / rect.height);
  return cellFromPoint(px, py, run.map.grid, CELL_SIZE);
}

canvas.addEventListener('pointermove', (event) => {
  hover = run ? cellAt(event) : null;
});
canvas.addEventListener('pointerleave', (event) => {
  if (event.pointerType === 'touch') return; // a tap lifts the finger: keep the range preview shown
  hover = null;
});

canvas.addEventListener('click', (event) => {
  if (!run) return;
  const cell = cellAt(event);
  if (!cell) return;
  hover = cell; // touch screens have no hover: a tap also shows that tower's range

  if (run.state === 'setup') {
    placeTower(run, 'arrow', cell);
  } else if (run.state === 'reward' && run.reward) {
    if (selection.tower && placeTower(run, selection.tower, cell)) {
      selection.tower = null;
    } else if (selection.support) {
      const index = run.towers.findIndex((t) => t.cell[0] === cell[0] && t.cell[1] === cell[1]);
      if (index >= 0 && pickSupport(run, selection.support, index)) selection.support = null;
    }
  }
});

showMenu('maps');
