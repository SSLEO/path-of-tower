import { TOWERS } from '../data/towers.js';
import { SUPPORTS } from '../data/supports.js';
import { PASSIVES } from '../data/passives.js';
import { runPoints } from '../core/run.js';

function el(tag, props = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key === 'onclick') node.addEventListener('click', value);
    else if (key === 'className') node.className = value;
    else if (key === 'disabled') node.disabled = Boolean(value);
    else node.setAttribute(key, value);
  }
  for (const child of [].concat(children)) {
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

function button(label, onclick, { disabled = false, selected = false } = {}) {
  return el('button', { onclick, disabled, className: selected ? 'sel' : '' }, label);
}

export function renderMapScreen(root, { save, maps, unlocked, onPlay, onPassives }) {
  root.replaceChildren(
    el('h2', {}, '맵 선택'),
    el('p', {}, `보유 포인트: ${save.points}`),
    button('패시브 트리', onPassives),
    el(
      'div',
      { className: 'list' },
      maps.map((map) => {
        const open = unlocked.includes(map.id);
        const cleared = save.clearedMaps.includes(map.id);
        return button(
          `${map.name}${cleared ? ' (클리어)' : ''}${open ? '' : ' (잠김)'} — 생명 ${map.lives}, 웨이브 ${map.waves.length}`,
          () => onPlay(map),
          { disabled: !open },
        );
      }),
    ),
  );
}

const NODE_W = 104;
const NODE_H = 58;
const COL_GAP = 122;
const ROW_GAP = 68;
const SVG_NS = 'http://www.w3.org/2000/svg';

/** The passive tree: nodes joined by lines, a node opens once the node before it is owned. */
export function renderPassiveScreen(root, { save, canAllocate, passiveState, layout, onAllocate, onBack }) {
  const spots = Object.fromEntries(
    Object.keys(PASSIVES).map((id) => [id, { x: layout[id].col * COL_GAP, y: layout[id].row * ROW_GAP }]),
  );
  const width = Math.max(...Object.values(spots).map((s) => s.x)) + NODE_W;
  const height = Math.max(...Object.values(spots).map((s) => s.y)) + NODE_H;

  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('width', width);
  svg.setAttribute('height', height);
  svg.setAttribute('class', 'tree-lines');
  const board = el('div', { className: 'tree', style: `width:${width}px;height:${height}px` });
  board.append(svg);

  for (const p of Object.values(PASSIVES)) {
    const state = passiveState(save, p.id);
    if (p.parent !== null) {
      const from = spots[p.parent];
      const to = spots[p.id];
      const line = document.createElementNS(SVG_NS, 'path');
      const midX = from.x + NODE_W + (COL_GAP - NODE_W) / 2;
      line.setAttribute(
        'd',
        `M${from.x + NODE_W},${from.y + NODE_H / 2} H${midX} V${to.y + NODE_H / 2} H${to.x}`,
      );
      line.setAttribute('class', state === 'owned' ? 'line owned' : 'line');
      svg.append(line);
    }
    const poor = state === 'available' && !canAllocate(save, p.id);
    const node = el(
      'button',
      {
        className: `node ${state}${poor ? ' poor' : ''}`,
        style: `left:${spots[p.id].x}px;top:${spots[p.id].y}px;width:${NODE_W}px;height:${NODE_H}px`,
        disabled: !canAllocate(save, p.id),
        onclick: () => onAllocate(p.id),
        title: `${p.name}: ${p.desc} (비용 ${p.cost})`,
      },
      [
        el('b', {}, p.name),
        el('span', {}, p.desc),
        el('i', {}, state === 'owned' ? '보유' : `비용 ${p.cost}`),
      ],
    );
    board.append(node);
  }

  root.replaceChildren(
    el('h2', {}, '패시브 트리'),
    el('p', {}, `보유 포인트: ${save.points} — 앞 노드를 사면 다음 노드가 열립니다.`),
    button('맵 선택으로', onBack),
    el('div', { className: 'tree-wrap' }, board),
  );
}

/**
 * Side panel for a run. Rebuilt only when its signature changes (see runSignature).
 */
export function renderRunPanel(root, { run, selection, earned }, h) {
  const phaseText = `${Math.max(0, run.phaseIndex + 1)} / ${run.map.waves.length}`;
  const head = el('p', {}, `${run.map.name} · 페이즈 ${phaseText} · 생명 ${run.lives}`);
  const rows = [head];

  if (run.state === 'setup') {
    rows.push(
      el(
        'p',
        {},
        run.setupLeft > 0
          ? `기본 타워(화살)를 놓으세요. 남은 개수: ${run.setupLeft} — 초록 칸을 클릭`
          : '준비 완료. 전투를 시작하세요.',
      ),
      button('전투 시작', h.onNext, { disabled: run.setupLeft > 0 }),
    );
  } else if (run.state === 'combat') {
    rows.push(el('p', {}, '전투 중…'));
  } else if (run.state === 'reward') {
    const r = run.reward;
    const towerChoices = r.towerChoices ?? [];
    const supportChoices = r.supportChoices ?? [];
    rows.push(el('p', {}, r.picked ? '선택 완료. 다음 페이즈로 넘어가세요.' : '보상: 아래 중 하나만 고를 수 있습니다.'));
    if (!r.picked) {
      const options = [
        ...towerChoices.map((id) =>
          button(`${TOWERS[id].name} 추가 설치`, () => h.onSelectTower(id), { selected: selection.tower === id }),
        ),
        ...supportChoices.map((id) =>
          button(`${SUPPORTS[id].name} — ${SUPPORTS[id].desc}`, () => h.onSelectSupport(id), {
            selected: selection.support === id,
          }),
        ),
      ];
      rows.push(el('div', { className: 'list' }, options));
      rows.push(
        el(
          'p',
          { className: 'hint' },
          selection.tower
            ? '초록 칸을 클릭해 타워를 놓으세요.'
            : selection.support
              ? '스킬을 끼울 타워를 클릭하세요. (슬롯 2칸, 원소는 타워당 1개)'
              : '하나를 고르세요.',
        ),
      );
    }
    rows.push(
      button(`리롤 (남은 ${run.rerollsLeft})`, h.onReroll, {
        disabled: run.rerollsLeft <= 0 || r.picked,
      }),
      button('다음 페이즈', h.onNext, { disabled: !r.picked }),
    );
  } else {
    const won = run.state === 'won';
    rows.push(
      el('h3', {}, won ? '클리어!' : '패배'),
      el('p', {}, won ? `획득 포인트: ${earned}` : '패배하면 포인트를 얻지 못합니다.'),
      button('맵 선택으로', h.onExit),
    );
  }
  if (run.state !== 'won' && run.state !== 'lost') rows.push(button('포기하고 나가기', h.onExit));
  root.replaceChildren(...rows);
}

export function runSignature(run, selection) {
  const r = run.reward;
  return [
    run.state,
    run.phaseIndex,
    run.lives,
    run.setupLeft,
    run.rerollsLeft,
    r ? `${(r.towerChoices ?? []).join('+')}|${(r.supportChoices ?? []).join('+')}|${r.picked}` : '-',
    selection.tower,
    selection.support,
    run.state === 'won' ? runPoints(run) : 0,
  ].join('/');
}
