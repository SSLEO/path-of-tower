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

export function renderPassiveScreen(root, { save, canAllocate, onAllocate, onBack }) {
  root.replaceChildren(
    el('h2', {}, '패시브 트리'),
    el('p', {}, `보유 포인트: ${save.points}`),
    button('맵 선택으로', onBack),
    el(
      'div',
      { className: 'list' },
      Object.values(PASSIVES).map((p) => {
        const rank = save.allocated[p.id] ?? 0;
        const needs = p.requires.length ? ` / 선행: ${p.requires.map((r) => PASSIVES[r].name).join(', ')}` : '';
        return button(`${p.name} ${rank}/${p.maxRank} (비용 ${p.cost})${needs}`, () => onAllocate(p.id), {
          disabled: !canAllocate(save, p.id),
          selected: rank > 0,
        });
      }),
    ),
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
    rows.push(el('p', {}, '페이즈 보상: 타워 1개 설치 + 보조 스킬 1개'));
    if (!r.towerPlaced) {
      rows.push(el('p', {}, '① 설치할 타워를 고른 뒤, 초록 칸을 클릭'));
      rows.push(
        el(
          'div',
          { className: 'row' },
          r.towerChoices.map((id) =>
            button(`${TOWERS[id].name}`, () => h.onSelectTower(id), { selected: selection.tower === id }),
          ),
        ),
      );
    } else {
      rows.push(el('p', {}, '① 타워 설치 완료'));
    }
    if (!r.supportPicked) {
      rows.push(el('p', {}, '② 보조 스킬을 고른 뒤, 끼울 타워를 클릭'));
      rows.push(
        el(
          'div',
          { className: 'row' },
          r.supportChoices.map((id) =>
            button(SUPPORTS[id].name, () => h.onSelectSupport(id), { selected: selection.support === id }),
          ),
        ),
      );
    } else {
      rows.push(el('p', {}, '② 보조 스킬 선택 완료'));
    }
    rows.push(
      button(`리롤 (남은 ${run.rerollsLeft})`, h.onReroll, {
        disabled: run.rerollsLeft <= 0 || (r.towerPlaced && r.supportPicked),
      }),
      button('다음 페이즈', h.onNext, { disabled: !(r.towerPlaced && r.supportPicked) }),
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
    r ? `${r.towerChoices.join('+')}|${r.supportChoices.join('+')}|${r.towerPlaced}|${r.supportPicked}` : '-',
    selection.tower,
    selection.support,
    run.state === 'won' ? runPoints(run) : 0,
  ].join('/');
}
