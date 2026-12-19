import { effectOf, eventsIn } from '../events';
// Week heatmap: 7 days × 24 local hours, colour = Σ windows × confidence weight.
import { strings } from '../i18n';
import { weekGrid, type Cell } from '../model';
import { state, update } from '../state';
import { hm, wallAt } from '../time';
import { esc } from '../ui/dom';
import { iconSvg } from '../ui/icons';
import { hidePopover, showPopoverHtml } from '../ui/popover';

const RANK = ['', '①', '②', '③'];
let root: HTMLElement;
let grid: Cell[][] = [];
let builtFor = '';

export function mountWeek(el: HTMLElement) {
  root = el;
  root.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const head = t.closest<HTMLElement>('[data-col]');
    if (head) {
      const d = Number(head.dataset.col) + 1;
      update({ view: 'dial', day: d === wallAt(Date.now(), state.me).weekday ? null : d });
      return;
    }
    const cell = cellFor(t);
    if (cell) {
      const r = (t.closest('[data-cell]') as HTMLElement).getBoundingClientRect();
      showPopoverHtml(cellHtml(cell), r.right - 8, r.top, true);
    }
  });
  root.addEventListener('pointermove', (e) => {
    const cell = cellFor(e.target as HTMLElement);
    if (cell && e.pointerType === 'mouse') showPopoverHtml(cellHtml(cell), e.clientX, e.clientY);
  });
  root.addEventListener('pointerleave', () => hidePopover());
}

function cellFor(t: HTMLElement): Cell | undefined {
  const el = t.closest<HTMLElement>('[data-cell]');
  if (!el) return;
  const [c, h] = el.dataset.cell!.split('-').map(Number);
  const cell = grid[c]?.[h];
  return cell?.items.length ? cell : undefined;
}

function cellHtml(c: Cell): string {
  const t = strings[state.lang];
  const L = state.lang;
  const rows = c.items
    .map(
      (o) => `<li style="--c: var(--g-${o.p.group})">${iconSvg(o.p.icon)}<span>${esc(o.p.name[L])}</span>
        <span class="aud">${o.a.flag}</span>
        <span class="conf conf-${o.w.confidence}">${o.w.confidence}</span>${o.w.estimate ? `<span class="est-tag">${esc(t.estTag)}</span>` : ''}
        <span class="num pop-k">${hm(o.start, state.me)}–${hm(o.end, state.me)}</span>${
          o.start >= c.end ? `<span class="phase">${esc(t.phase.in)}</span>` : o.end <= c.start ? `<span class="phase">${esc(t.phase.out)}</span>` : ''
        }</li>`,
    )
    .join('');
  return `<header class="pop-head"><strong>${t.weekdays[c.col]} ${hm(c.start, state.me)}–${hm(c.end, state.me)}</strong>
      ${c.rank ? `<span class="rank">${RANK[c.rank]} ${esc(t.hottest)}</span>` : ''}</header>
    <ul class="pop-list">${rows}</ul>`;
}

function build(now: number) {
  const t = strings[state.lang];
  const today = wallAt(now, state.me);
  const heads = grid
    .map((col, i) => {
      const w = wallAt(col[12].start, state.me);
      const isToday = w.year === today.year && w.month === today.month && w.day === today.day;
      const evs = eventsIn(state, col[0].start, col[23].end);
      const tip = evs.length ? `${[...new Set(evs.map((h) => h.e.name[state.lang]))].join(' · ')} — ` : '';
      const dot = evs.length ? `<span class="wk-ev ev-${effectOf(evs[0].e.kind)}" aria-hidden="true"></span>` : '';
      return `<button class="wk-head ${isToday ? 'is-today' : ''}" data-col="${i}" title="${esc(tip + t.views.dial)}">
        <span>${esc(t.weekdays[i])}${dot}</span><span class="wk-date num">${w.month}/${w.day}</span></button>`;
    })
    .join('');
  let cells = '';
  for (let h = 0; h < 24; h++) {
    cells += `<span class="wk-hour num">${String(h).padStart(2, '0')}</span>`;
    for (let c = 0; c < 7; c++) {
      cells += `<button class="wk-cell" data-cell="${c}-${h}" style="--col: ${c}"><span class="wk-rank"></span><span class="wk-conf"></span></button>`;
    }
  }
  root.innerHTML = `
    <div class="wk-scroll"><div class="wk-grid"><span></span>${heads}${cells}</div></div>
    <div class="wk-legend"><span>${esc(t.less)}</span><span class="wk-ramp"></span><span>${esc(t.more)}</span>
      <span class="wk-legend-rank">①②③ ${esc(t.hottest)}</span></div>`;
}

export function render() {
  if (!root || state.view !== 'week') return;
  const now = Date.now();
  grid = weekGrid(state, now);
  const key = `${state.lang}|${state.me}|${grid[0][0].start}`;
  if (key !== builtFor) {
    build(now);
    builtFor = key;
  }
  const max = Math.max(...grid.flat().map((c) => c.score), 1e-9);
  for (const col of grid) {
    for (const c of col) {
      const el = root.querySelector<HTMLElement>(`[data-cell="${c.col}-${c.hour}"]`)!;
      const k = Math.sqrt(c.score / max);
      el.style.setProperty('--k', k.toFixed(3));
      el.classList.toggle('hot', k > 0.62);
      el.classList.toggle('empty', !c.items.length);
      el.classList.toggle('is-now', c.start <= now && now < c.end);
      el.querySelector('.wk-rank')!.textContent = RANK[c.rank];
      el.querySelector('.wk-conf')!.textContent = c.best ?? '';
      el.setAttribute(
        'aria-label',
        `${strings[state.lang].weekdays[c.col]} ${hm(c.start, state.me)} ${c.items.map((o) => o.p.name[state.lang]).join(', ')}`,
      );
    }
  }
}
