import { MONSTERS } from '../data/monsters.js';
import { SUPPORTS } from '../data/supports.js';
import { towerElement } from '../core/tower.js';
import { ELEMENTS } from '../data/elements.js';

export const CELL_SIZE = 64;
const ELEMENT_COLOR = { fire: '#ef4444', cold: '#38bdf8', physical: '#d1d5db' };
const ELEMENT_LABEL = { fire: '불', cold: '냉기', physical: '물리' };

export function sizeCanvas(canvas, grid) {
  canvas.width = grid.w * CELL_SIZE;
  canvas.height = grid.h * CELL_SIZE;
}

function center([x, y]) {
  return [x * CELL_SIZE + CELL_SIZE / 2, y * CELL_SIZE + CELL_SIZE / 2];
}

function monsterTag(def) {
  const parts = [];
  for (const e of ELEMENTS) {
    if (def.resist[e] === 0) parts.push(`✕${ELEMENT_LABEL[e]}`);
    else if (def.resist[e] > 1) parts.push(`▲${ELEMENT_LABEL[e]}`);
  }
  return parts.join(' ');
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} run
 * @param {{highlight?: number[][]}} [view]
 */
export function drawRun(ctx, run, view = {}) {
  const { w, h, blocked } = run.map.grid;
  ctx.clearRect(0, 0, w * CELL_SIZE, h * CELL_SIZE);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      ctx.fillStyle = '#1f2937';
      ctx.fillRect(x * CELL_SIZE, y * CELL_SIZE, CELL_SIZE, CELL_SIZE);
      ctx.strokeStyle = '#374151';
      ctx.strokeRect(x * CELL_SIZE + 0.5, y * CELL_SIZE + 0.5, CELL_SIZE - 1, CELL_SIZE - 1);
    }
  }
  for (const [x, y] of blocked) {
    ctx.fillStyle = '#111827';
    ctx.fillRect(x * CELL_SIZE, y * CELL_SIZE, CELL_SIZE, CELL_SIZE);
  }
  for (const [x, y] of run.map.path) {
    ctx.fillStyle = '#4b5563';
    ctx.fillRect(x * CELL_SIZE + 2, y * CELL_SIZE + 2, CELL_SIZE - 4, CELL_SIZE - 4);
  }
  ctx.fillStyle = '#e5e7eb';
  ctx.font = '12px sans-serif';
  ctx.textAlign = 'center';
  const start = center(run.map.path[0]);
  const end = center(run.map.path[run.map.path.length - 1]);
  ctx.fillText('시작', start[0], start[1] + 4);
  ctx.fillText('끝', end[0], end[1] + 4);

  for (const [x, y] of view.highlight ?? []) {
    ctx.fillStyle = 'rgba(34, 197, 94, 0.28)';
    ctx.fillRect(x * CELL_SIZE + 2, y * CELL_SIZE + 2, CELL_SIZE - 4, CELL_SIZE - 4);
  }

  for (const tower of run.towers) {
    const [cx, cy] = center(tower.cell);
    ctx.fillStyle = ELEMENT_COLOR[towerElement(tower)];
    ctx.fillRect(cx - 22, cy - 22, 44, 44);
    ctx.fillStyle = '#111827';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(tower.def.name.slice(0, 2), cx, cy + 4);
    tower.supports.forEach((id, i) => {
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(cx - 8 + i * 16, cy + 17, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#111827';
      ctx.font = '8px sans-serif';
      ctx.fillText(SUPPORTS[id].name.slice(0, 1), cx - 8 + i * 16, cy + 20);
    });
  }

  for (const m of run.monsters) {
    const def = MONSTERS[m.id];
    const [cx, cy] = center(m.pos);
    ctx.fillStyle = '#a3e635';
    ctx.beginPath();
    ctx.arc(cx, cy, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#111827';
    ctx.fillRect(cx - 14, cy - 20, 28, 4);
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(cx - 14, cy - 20, 28 * Math.max(0, m.hpNow / (m.hpMax ?? def.hp)), 4);
    const tag = monsterTag(def);
    if (tag) {
      ctx.fillStyle = '#fde68a';
      ctx.font = '10px sans-serif';
      ctx.fillText(tag, cx, cy + 25);
    }
  }
}
