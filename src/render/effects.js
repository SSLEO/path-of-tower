// Short-lived visuals (bolts, damage numbers, bursts, screen flash) built from the events
// that tickRun reports. Pure data plus a draw function; nothing here changes the game rules.
import { CELL_SIZE, ELEMENT_COLOR, ELEMENT_GLOW } from './metrics.js';

const MAX_ITEMS = 400; // a huge fight must never freeze the page

const px = ([x, y]) => [x * CELL_SIZE + CELL_SIZE / 2, y * CELL_SIZE + CELL_SIZE / 2];

export function createEffects() {
  return { items: [] };
}

function sparks(count, speed) {
  return Array.from({ length: count }, () => {
    const angle = Math.random() * Math.PI * 2;
    const v = speed * (0.4 + Math.random() * 0.6);
    return { vx: Math.cos(angle) * v, vy: Math.sin(angle) * v, r: 1.5 + Math.random() * 2.5 };
  });
}

export function addEvents(fx, events) {
  for (const e of events) {
    if (e.type === 'shot') {
      const [x1, y1] = px(e.from);
      const [x2, y2] = px(e.to);
      fx.items.push({ kind: 'bolt', x1, y1, x2, y2, element: e.element, age: 0, ttl: 0.16 });
    } else if (e.type === 'hit') {
      const [x, y] = px(e.pos);
      const immune = e.damage <= 0;
      fx.items.push({
        kind: 'number',
        x: x + (Math.random() - 0.5) * 16,
        y: y - 14,
        text: immune ? '면역' : String(e.damage),
        element: immune ? null : e.element,
        age: 0,
        ttl: 0.7,
      });
      if (!immune) fx.items.push({ kind: 'spark', x, y, element: e.element, parts: sparks(4, 70), age: 0, ttl: 0.25 });
    } else if (e.type === 'kill') {
      const [x, y] = px(e.pos);
      fx.items.push({ kind: 'burst', x, y, parts: sparks(10, 110), age: 0, ttl: 0.5 });
    } else if (e.type === 'leak') {
      fx.items.push({ kind: 'flash', age: 0, ttl: 0.45 });
    }
  }
  if (fx.items.length > MAX_ITEMS) fx.items.splice(0, fx.items.length - MAX_ITEMS);
}

export function updateEffects(fx, dt) {
  for (const item of fx.items) item.age += dt;
  fx.items = fx.items.filter((item) => item.age < item.ttl);
}

const alphaOf = (item) => Math.max(0, 1 - item.age / item.ttl);

export function drawEffects(ctx, fx, width, height) {
  ctx.save();
  ctx.textAlign = 'center';
  for (const item of fx.items) {
    const a = alphaOf(item);
    const t = item.age / item.ttl;
    if (item.kind === 'bolt') {
      const color = ELEMENT_COLOR[item.element];
      const hx = item.x1 + (item.x2 - item.x1) * Math.min(1, t * 1.6);
      const hy = item.y1 + (item.y2 - item.y1) * Math.min(1, t * 1.6);
      ctx.globalAlpha = a;
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.shadowColor = color;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.moveTo(item.x1, item.y1);
      ctx.lineTo(hx, hy);
      ctx.stroke();
      ctx.fillStyle = ELEMENT_GLOW[item.element];
      ctx.beginPath();
      ctx.arc(hx, hy, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    } else if (item.kind === 'number') {
      ctx.globalAlpha = a;
      ctx.font = `bold ${item.element ? 15 : 12}px sans-serif`;
      const y = item.y - item.age * 46;
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#0b1220';
      ctx.strokeText(item.text, item.x, y);
      ctx.fillStyle = item.element ? ELEMENT_COLOR[item.element] : '#9ca3af';
      ctx.fillText(item.text, item.x, y);
    } else if (item.kind === 'spark' || item.kind === 'burst') {
      ctx.globalAlpha = a;
      ctx.fillStyle = item.kind === 'spark' ? ELEMENT_COLOR[item.element] : '#fde68a';
      for (const p of item.parts) {
        ctx.beginPath();
        ctx.arc(item.x + p.vx * item.age, item.y + p.vy * item.age, p.r * (1 - t * 0.6), 0, Math.PI * 2);
        ctx.fill();
      }
      if (item.kind === 'burst') {
        ctx.strokeStyle = '#fde68a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(item.x, item.y, 8 + t * 26, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (item.kind === 'flash') {
      ctx.globalAlpha = a * 0.35;
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(0, 0, width, height);
    }
  }
  ctx.restore();
}
