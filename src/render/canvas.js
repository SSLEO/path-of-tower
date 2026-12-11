import { MONSTERS } from '../data/monsters.js';
import { SUPPORTS } from '../data/supports.js';
import { ELEMENTS, ELEMENT_NAMES } from '../data/elements.js';
import { towerElement, towerRange } from '../core/tower.js';
import { CELL_SIZE, ELEMENT_COLOR, ELEMENT_GLOW } from './metrics.js';

export { CELL_SIZE };

export function sizeCanvas(canvas, grid) {
  canvas.width = grid.w * CELL_SIZE;
  canvas.height = grid.h * CELL_SIZE;
}

const centerOf = ([x, y]) => [x * CELL_SIZE + CELL_SIZE / 2, y * CELL_SIZE + CELL_SIZE / 2];

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawGround(ctx, map) {
  const { w, h, blocked } = map.grid;
  const { ground, groundAlt } = map.theme;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? ground : groundAlt;
      ctx.fillRect(x * CELL_SIZE, y * CELL_SIZE, CELL_SIZE, CELL_SIZE);
    }
  }
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  for (const [x, y] of blocked) {
    roundRect(ctx, x * CELL_SIZE + 6, y * CELL_SIZE + 6, CELL_SIZE - 12, CELL_SIZE - 12, 10);
    ctx.fill();
  }
}

function tracePath(ctx, path) {
  ctx.beginPath();
  path.forEach((cell, i) => {
    const [x, y] = centerOf(cell);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
}

function drawPath(ctx, map) {
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  tracePath(ctx, map.path);
  ctx.strokeStyle = map.theme.pathEdge;
  ctx.lineWidth = CELL_SIZE - 8;
  ctx.stroke();
  tracePath(ctx, map.path);
  ctx.strokeStyle = map.theme.path;
  ctx.lineWidth = CELL_SIZE - 18;
  ctx.stroke();
  tracePath(ctx, map.path);
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 10]);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawGates(ctx, map, time) {
  const [sx, sy] = centerOf(map.path[0]);
  ctx.fillStyle = '#22c55e';
  ctx.beginPath();
  ctx.moveTo(sx - 10, sy - 12);
  ctx.lineTo(sx + 12, sy);
  ctx.lineTo(sx - 10, sy + 12);
  ctx.closePath();
  ctx.fill();

  const [ex, ey] = centerOf(map.path[map.path.length - 1]);
  const pulse = 1 + Math.sin(time * 4) * 0.08;
  ctx.fillStyle = '#ef4444';
  ctx.shadowColor = '#ef4444';
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.moveTo(ex, ey - 15 * pulse);
  ctx.lineTo(ex + 11 * pulse, ey);
  ctx.lineTo(ex, ey + 15 * pulse);
  ctx.lineTo(ex - 11 * pulse, ey);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
}

function drawHighlights(ctx, cells, time) {
  const a = 0.22 + Math.sin(time * 5) * 0.08;
  ctx.fillStyle = `rgba(74, 222, 128, ${a})`;
  ctx.strokeStyle = 'rgba(134, 239, 172, 0.8)';
  ctx.lineWidth = 2;
  for (const [x, y] of cells) {
    roundRect(ctx, x * CELL_SIZE + 4, y * CELL_SIZE + 4, CELL_SIZE - 8, CELL_SIZE - 8, 10);
    ctx.fill();
    ctx.stroke();
  }
}

function nearestInRange(tower, monsters) {
  const range = towerRange(tower);
  let best = null;
  let bestD = Infinity;
  for (const m of monsters) {
    const d = Math.hypot(m.pos[0] - tower.cell[0], m.pos[1] - tower.cell[1]);
    if (d <= range && d < bestD) {
      best = m;
      bestD = d;
    }
  }
  return best;
}

function drawTower(ctx, tower, monsters, time) {
  const [cx, cy] = centerOf(tower.cell);
  const element = towerElement(tower);
  const color = ELEMENT_COLOR[element];

  roundRect(ctx, cx - 25, cy - 25, 50, 50, 10);
  ctx.fillStyle = '#1f2937';
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.stroke();

  const target = nearestInRange(tower, monsters);
  const angle = target ? Math.atan2(target.pos[1] - tower.cell[1], target.pos[0] - tower.cell[0]) : -Math.PI / 2;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.fillStyle = '#4b5563';
  ctx.fillRect(2, -4, 24, 8);
  ctx.fillStyle = color;
  ctx.fillRect(20, -5, 8, 10);
  ctx.restore();

  if (element !== 'physical') {
    ctx.shadowColor = ELEMENT_GLOW[element];
    ctx.shadowBlur = 8 + Math.sin(time * 5) * 3;
  }
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(cx, cy, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath();
  ctx.arc(cx - 3, cy - 3, 4, 0, Math.PI * 2);
  ctx.fill();

  tower.supports.forEach((id, i) => {
    const sx = cx - 9 + i * 18;
    const sy = cy + 20;
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(sx, sy, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1f2937';
    ctx.font = 'bold 9px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(SUPPORTS[id].name.slice(0, 1), sx, sy + 3);
  });
}

function drawRange(ctx, tower) {
  const [cx, cy] = centerOf(tower.cell);
  const color = ELEMENT_COLOR[towerElement(tower)];
  ctx.beginPath();
  ctx.arc(cx, cy, towerRange(tower) * CELL_SIZE, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 6]);
  ctx.stroke();
  ctx.setLineDash([]);
}

function eyes(ctx, x, y, size) {
  for (const dx of [-0.35, 0.35]) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x + dx * size, y - size * 0.15, size * 0.24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.arc(x + dx * size, y - size * 0.12, size * 0.11, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawMonsterBody(ctx, look, x, y) {
  const s = look.size;
  ctx.fillStyle = look.color;
  if (look.shape === 'blob') {
    ctx.beginPath();
    ctx.ellipse(x, y + s * 0.12, s, s * 0.85, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (look.shape === 'dart') {
    ctx.beginPath();
    ctx.ellipse(x, y, s * 1.15, s * 0.7, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (look.shape === 'heavy') {
    roundRect(ctx, x - s, y - s * 0.9, s * 2, s * 1.8, 6);
    ctx.fill();
  } else if (look.shape === 'horned') {
    ctx.beginPath();
    ctx.arc(x, y, s, 0, Math.PI * 2);
    ctx.fill();
    for (const dx of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(x + dx * s * 0.35, y - s * 0.8);
      ctx.lineTo(x + dx * s * 0.8, y - s * 1.45);
      ctx.lineTo(x + dx * s * 0.85, y - s * 0.5);
      ctx.closePath();
      ctx.fill();
    }
  } else if (look.shape === 'block') {
    roundRect(ctx, x - s * 0.9, y - s * 0.9, s * 1.8, s * 1.8, 4);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(x - s * 0.9 + 3, y - s * 0.9 + 3, s * 0.7, 4);
  } else {
    const before = ctx.globalAlpha;
    ctx.globalAlpha = before * 0.88;
    ctx.beginPath();
    ctx.arc(x, y - s * 0.15, s, Math.PI, 0);
    ctx.lineTo(x + s, y + s * 0.85);
    for (let i = 3; i >= -3; i--) ctx.lineTo(x + (i * s) / 3, y + s * (i % 2 === 0 ? 0.85 : 0.5));
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = before;
  }
  eyes(ctx, x, y, s * 0.8);
}

function resistTags(def) {
  return ELEMENTS.filter((e) => (def.resist ?? {})[e] === 0 || (def.resist ?? {})[e] > 1).map((e) => ({
    element: e,
    text: `${(def.resist ?? {})[e] === 0 ? '✕' : '▲'}${ELEMENT_NAMES[e]}`,
  }));
}

// Status marks drawn behind the body: burn flame dots, bleed drops, poison bubbles.
function drawStatusesBehind(ctx, st, cx, cy, s, time) {
  if (st.burnLeft > 0) {
    ctx.fillStyle = '#f97316';
    for (let i = 0; i < 3; i++) {
      const fx = cx - s * 0.7 + i * s * 0.7;
      const fy = cy + s * 0.2 - Math.abs(Math.sin(time * 8 + i * 2)) * 8;
      ctx.beginPath();
      ctx.moveTo(fx - 3, fy + 3);
      ctx.quadraticCurveTo(fx - 3, fy - 3, fx, fy - 8);
      ctx.quadraticCurveTo(fx + 3, fy - 3, fx + 3, fy + 3);
      ctx.closePath();
      ctx.fill();
    }
  }
  if (st.bleedLeft > 0) {
    ctx.fillStyle = '#dc2626';
    for (let i = 0; i < 3; i++) {
      const dx = cx - s * 0.6 + i * s * 0.6;
      const dy = cy + s * 0.3 + ((time * 22 + i * 7) % 14);
      ctx.beginPath();
      ctx.arc(dx, dy, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(dx - 2.2, dy - 1);
      ctx.lineTo(dx, dy - 6);
      ctx.lineTo(dx + 2.2, dy - 1);
      ctx.closePath();
      ctx.fill();
    }
  }
}

// Status marks drawn over the body: shock zigzag ring and the mark symbol above the head.
function drawStatusesFront(ctx, st, cx, cy, s, time) {
  if (st.shockLeft > 0) {
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2;
    ctx.beginPath();
    const steps = 16;
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI * 2 + time * 3;
      const r = s + 7 + (i % 2 === 0 ? 3 : -3);
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.stroke();
  }
  if (st.markLeft > 0) {
    const mx = cx;
    const my = cy - s - 26;
    ctx.strokeStyle = '#f43f5e';
    ctx.fillStyle = '#fb7185';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(mx, my, 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(mx - 8, my);
    ctx.lineTo(mx + 8, my);
    ctx.moveTo(mx, my - 8);
    ctx.lineTo(mx, my + 8);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(mx, my, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Small shield with the armor number, left of the hp bar.
function drawArmorBadge(ctx, x, y, armor) {
  ctx.beginPath();
  ctx.moveTo(x - 6, y - 7);
  ctx.lineTo(x + 6, y - 7);
  ctx.lineTo(x + 6, y + 1);
  ctx.quadraticCurveTo(x + 6, y + 6, x, y + 9);
  ctx.quadraticCurveTo(x - 6, y + 6, x - 6, y + 1);
  ctx.closePath();
  ctx.fillStyle = '#64748b';
  ctx.fill();
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 9px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(armor), x, y + 3);
}

function drawMonster(ctx, m, time) {
  const def = MONSTERS[m.id];
  const [cx, baseY] = centerOf(m.pos);
  const cy = baseY + Math.sin(time * 7 + m.uid) * 2;
  const s = def.look.size;

  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(cx, baseY + s * 0.9, s * 0.9, s * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();

  const st = m.status ?? {};
  drawStatusesBehind(ctx, st, cx, cy, s, time);
  if (st.slowLeft > 0) {
    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, s + 5, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (st.poisonLeft > 0) {
    ctx.fillStyle = '#4ade80';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(cx - 8 + i * 8, cy - s - 8 - Math.abs(Math.sin(time * 6 + i)) * 4, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  drawMonsterBody(ctx, def.look, cx, cy);
  if (Object.values(st.weakened ?? {}).some((v) => v > 0)) {
    ctx.strokeStyle = '#c084fc';
    ctx.lineWidth = 2;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.arc(cx, cy, s + 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  drawStatusesFront(ctx, st, cx, cy, s, time);

  const barW = Math.max(26, s * 2);
  const ratio = Math.max(0, m.hpNow / (m.hpMax ?? def.hp));
  ctx.fillStyle = '#111827';
  ctx.fillRect(cx - barW / 2, cy - s - 14, barW, 5);
  ctx.fillStyle = ratio > 0.5 ? '#22c55e' : ratio > 0.25 ? '#eab308' : '#ef4444';
  ctx.fillRect(cx - barW / 2, cy - s - 14, barW * ratio, 5);
  const armor = def.armor > 0 ? def.armor : 0;
  if (armor > 0) drawArmorBadge(ctx, cx - barW / 2 - 9, cy - s - 11, armor);

  ctx.font = 'bold 10px sans-serif';
  ctx.textAlign = 'center';
  resistTags(def).forEach((tag, i) => {
    const y = cy + s + 12 + i * 11;
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#0b1220';
    ctx.strokeText(tag.text, cx, y);
    ctx.fillStyle = ELEMENT_COLOR[tag.element];
    ctx.fillText(tag.text, cx, y);
  });
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} run
 * @param {{highlight?: number[][], hover?: number[]|null, time?: number}} [view]
 */
export function drawRun(ctx, run, view = {}) {
  const time = view.time ?? 0;
  const { w, h } = run.map.grid;
  ctx.clearRect(0, 0, w * CELL_SIZE, h * CELL_SIZE);
  drawGround(ctx, run.map);
  drawPath(ctx, run.map);
  drawGates(ctx, run.map, time);
  drawHighlights(ctx, view.highlight ?? [], time);

  const hovered = view.hover
    ? run.towers.find((t) => t.cell[0] === view.hover[0] && t.cell[1] === view.hover[1])
    : null;
  if (hovered) drawRange(ctx, hovered);

  for (const tower of run.towers) drawTower(ctx, tower, run.monsters, time);
  for (const m of run.monsters) drawMonster(ctx, m, time);
}
