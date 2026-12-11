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

/**
 * Points of a jagged line from (x1,y1) to (x2,y2): the ends stay put, the points between are
 * pushed sideways by up to `jitter` pixels. `rng` returns [0,1) (injectable for tests).
 */
export function jaggedPoints(x1, y1, x2, y2, rng = Math.random, segments = 6, jitter = 9) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const pts = [[x1, y1]];
  for (let i = 1; i < segments; i++) {
    const t = i / segments;
    const off = (rng() * 2 - 1) * jitter;
    pts.push([x1 + dx * t + nx * off, y1 + dy * t + ny * off]);
  }
  pts.push([x2, y2]);
  return pts;
}

export function addEvents(fx, events) {
  for (const e of events) {
    const tags = Array.isArray(e.tags) ? e.tags : []; // older events carry no tags
    if (e.type === 'shot') {
      const [x1, y1] = px(e.from);
      const [x2, y2] = px(e.to);
      const bolt = { kind: 'bolt', x1, y1, x2, y2, element: e.element, age: 0, ttl: 0.16 };
      if (e.element === 'lightning') {
        bolt.points = jaggedPoints(x1, y1, x2, y2);
        bolt.ttl = 0.22;
      }
      fx.items.push(bolt);
    } else if (e.type === 'hit') {
      const [x, y] = px(e.pos);
      const immune = e.damage <= 0;
      const crit = !immune && tags.includes('crit');
      fx.items.push({
        kind: 'number',
        x: x + (Math.random() - 0.5) * 16,
        y: y - 14,
        text: immune ? '면역' : crit ? `${e.damage}!` : String(e.damage),
        element: immune ? null : e.element,
        crit,
        age: 0,
        ttl: crit ? 0.9 : 0.7,
      });
      if (!immune) fx.items.push({ kind: 'spark', x, y, element: e.element, parts: sparks(4, 70), age: 0, ttl: 0.25 });
      if (!immune && tags.includes('shock')) fx.items.push({ kind: 'shockflash', x, y, age: 0, ttl: 0.3 });
    } else if (e.type === 'blast') {
      const [x, y] = px(e.pos);
      fx.items.push({ kind: 'ring', x, y, radius: (Number(e.radius) || 0) * CELL_SIZE, age: 0, ttl: 0.4 });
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
      if (item.points) {
        const shown = Math.max(1, Math.ceil(item.points.length * Math.min(1, t * 1.6 + 0.4)));
        for (const [qx, qy] of item.points.slice(1, shown)) ctx.lineTo(qx, qy);
      } else {
        ctx.lineTo(hx, hy);
      }
      ctx.stroke();
      ctx.fillStyle = ELEMENT_GLOW[item.element];
      ctx.beginPath();
      ctx.arc(hx, hy, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    } else if (item.kind === 'number') {
      ctx.globalAlpha = a;
      ctx.font = `bold ${item.crit ? 24 : item.element ? 15 : 12}px sans-serif`;
      const y = item.y - item.age * 46;
      ctx.lineWidth = item.crit ? 4 : 3;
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
    } else if (item.kind === 'ring') {
      ctx.globalAlpha = a;
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(item.x, item.y, Math.max(1, item.radius * Math.min(1, t * 1.5)), 0, Math.PI * 2);
      ctx.stroke();
    } else if (item.kind === 'shockflash') {
      ctx.globalAlpha = a;
      ctx.fillStyle = ELEMENT_GLOW.lightning;
      ctx.beginPath();
      ctx.arc(item.x, item.y, 10 + t * 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = 'bold 18px sans-serif';
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#0b1220';
      ctx.strokeText('⚡', item.x, item.y - 18 - t * 10);
      ctx.fillStyle = ELEMENT_COLOR.lightning;
      ctx.fillText('⚡', item.x, item.y - 18 - t * 10);
    } else if (item.kind === 'flash') {
      ctx.globalAlpha = a * 0.35;
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(0, 0, width, height);
    }
  }
  ctx.restore();
}
