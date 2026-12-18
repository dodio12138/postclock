// "Now": what is live, what is next, and the next few windows.
import { allTimeZones, browserTz, cityName, isValidTz } from '../geo';
import { strings } from '../i18n';
import { curveAt, fmtClock, fmtDuration, occurrences, phaseAt, type Occ } from '../model';
import { state, update } from '../state';
import { hm, wallAt } from '../time';
import { esc } from '../ui/dom';
import { iconSvg } from '../ui/icons';
import { showPopover } from '../ui/popover';

const H = 3_600_000;
let root: HTMLElement;
let occs: Occ[] = [];
let signature = '';
let editingTz = false;

export function mountNow(el: HTMLElement) {
  root = el;
  root.addEventListener('click', onClick);
  refresh();
}

/** Recompute windows (on state change or every minute). */
export function refresh() {
  const now = Date.now();
  occs = occurrences(state, now - 2 * 24 * H, now + 9 * 24 * H);
  signature = '';
  tick();
}

function onClick(e: Event) {
  const target = e.target as HTMLElement;
  if (target.closest('[data-tz]')) {
    editingTz = true;
    signature = '';
    tick();
    const input = root.querySelector<HTMLInputElement>('#tz-input');
    input?.focus();
    input?.select();
    return;
  }
  if (target.closest('[data-tz-auto]')) {
    editingTz = false;
    update({ me: browserTz(), meManual: false });
    return;
  }
  const item = target.closest<HTMLElement>('[data-occ]');
  if (item) {
    const o = occs[Number(item.dataset.occ)];
    const r = item.getBoundingClientRect();
    if (o) showPopover(o, r.left, r.bottom - 8, true);
    e.stopPropagation();
  }
}

function tzEditor(): string {
  const t = strings[state.lang];
  const opts = allTimeZones()
    .map((z) => `<option value="${z}">`)
    .join('');
  return `<span class="tz-edit">
    <input id="tz-input" class="field" list="tz-list" value="${esc(state.me)}" placeholder="${esc(t.tzPlaceholder)}" autocomplete="off" spellcheck="false" />
    <datalist id="tz-list">${opts}</datalist>
    <button class="ghost" data-tz-auto>${esc(t.auto)}</button>
  </span>`;
}

function bindTzEditor() {
  const input = root.querySelector<HTMLInputElement>('#tz-input');
  if (!input) return;
  const commit = () => {
    const v = input.value.trim();
    editingTz = false;
    if (v && v !== state.me && isValidTz(v)) update({ me: v, meManual: v !== browserTz() });
    else {
      signature = '';
      tick();
    }
  };
  input.addEventListener('change', commit);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') commit();
    if (e.key === 'Escape') {
      editingTz = false;
      signature = '';
      tick();
    }
  });
  input.addEventListener('blur', () => setTimeout(() => editingTz && commit(), 150));
}

function when(o: Occ, now: number): string {
  const t = strings[state.lang];
  const a = wallAt(o.start, state.me);
  const b = wallAt(now, state.me);
  const sameDay = a.year === b.year && a.month === b.month && a.day === b.day;
  return `${sameDay ? '' : `<span class="wd">${t.weekdays[a.weekday - 1]}</span> `}${hm(o.start, state.me)}`;
}

function badge(o: Occ): string {
  const t = strings[state.lang];
  return `<span class="conf conf-${o.w.confidence}" title="${esc(t.conf[o.w.confidence])}">${o.w.confidence}</span>`;
}

function audTag(o: Occ): string {
  return `<span class="aud" title="${esc(o.a.name[state.lang])}">${o.a.flag}</span>`;
}

function kindTag(o: Occ): string {
  if (o.w.estimate) return `<span class="est-tag">${esc(strings[state.lang].estTag)}</span>`;
  if (o.w.kind === 'post') return '';
  return `<span class="kind kind-${o.w.kind}">${esc(strings[state.lang].kind[o.w.kind])}</span>`;
}

/** Where the window's core sits along the card's bar, which spans fade-in to fade-out. */
function barStops(o: Occ): string {
  const total = o.rin + (o.end - o.start) + o.rout;
  return `--p0: ${((o.rin / total) * 100).toFixed(1)}%; --p1: ${(((o.rin + o.end - o.start) / total) * 100).toFixed(1)}%`;
}

/** Current strength, 0–1: the window's curve now times how good the window is. */
const level = (o: Occ, now: number) => curveAt(o, now) * o.strength;

function render(now: number, live: Occ[], next: Occ[]) {
  const t = strings[state.lang];
  const L = state.lang;
  const w = wallAt(now, state.me);
  const idx = (o: Occ) => occs.indexOf(o);
  const hero = next[0];

  const liveHtml = live.length
    ? `<h2 class="label">${esc(t.liveNow)}</h2><div class="cards">${live
        .map(
          (o) => `<button class="card live-card phase-${phaseAt(o, now)}" data-occ="${idx(o)}" style="--c: var(--g-${o.p.group}); ${barStops(o)}">
            <span class="card-top">${iconSvg(o.p.icon)}<strong>${esc(o.p.name[L])}</strong>${audTag(o)}${badge(o)}<span class="pct num" data-pct="${idx(o)}" title="${esc(t.strength)}"></span></span>
            ${o.w.note ? `<span class="card-note">${esc(o.w.note[L])}</span>` : ''}
            <span class="bar"><span class="bar-fill" data-progress="${idx(o)}"></span></span>
            <span class="card-left num"><span data-left="${idx(o)}"></span>${kindTag(o)}</span>
          </button>`,
        )
        .join('')}</div>`
    : `<p class="nothing">${esc(t.nothingNow)}</p>`;

  const heroHtml = hero
    ? `<button class="hero ${live.length ? 'compact' : ''}" data-occ="${idx(hero)}" style="--c: var(--g-${hero.p.group})">
        <span class="label">${esc(t.next)}</span>
        <span class="hero-line"><span class="hero-time num">${when(hero, now)}</span>
          ${iconSvg(hero.p.icon)}<span class="hero-name">${esc(hero.p.name[L])}</span>${audTag(hero)}${badge(hero)}</span>
        <span class="hero-cd num" data-countdown="${idx(hero)}" aria-live="off"></span>
      </button>`
    : '';

  const list = next.slice(1, 13);
  const listHtml = list.length
    ? `<h2 class="label">${esc(t.upNext)}</h2><ol class="upcoming">${list
        .map(
          (o) => `<li><button data-occ="${idx(o)}" style="--c: var(--g-${o.p.group})">
            <span class="up-time num">${when(o, now)}</span>
            ${iconSvg(o.p.icon)}<span class="up-name">${esc(o.p.name[L])}</span>${audTag(o)}${badge(o)}${kindTag(o)}
            <span class="up-in num" data-in="${idx(o)}"></span>
          </button></li>`,
        )
        .join('')}</ol>`
    : '';

  root.innerHTML = `
    <div class="whereami">
      <span>${esc(t.youAreIn)}</span>
      ${editingTz ? tzEditor() : `<button class="tz" data-tz title="${esc(state.me)}">${esc(cityName(state.me, L))}</button>`}
      <span class="dot">·</span>
      <span class="clock num"><span data-weekday>${t.weekdays[w.weekday - 1]}</span> <span data-clock></span></span>
    </div>
    <div class="live">${liveHtml}</div>
    ${heroHtml}
    ${listHtml}`;
  if (editingTz) bindTzEditor();
}

/** Called every second. Rebuilds only when the set of live/next windows changes. */
export function tick() {
  if (!root) return;
  const now = Date.now();
  // Live = anything with weight right now, fade-in and fade-out included; strongest first.
  const live = occs
    .filter((o) => o.start - o.rin <= now && now < o.end + o.rout)
    .sort((a, b) => Number(phaseAt(b, now) === 'core') - Number(phaseAt(a, now) === 'core') || level(b, now) - level(a, now));
  const next = occs.filter((o) => o.start - o.rin > now);
  const sig = `${state.lang}|${state.me}|${editingTz}|${live.map((o) => o.key + o.start + phaseAt(o, now)).join()}|${next
    .slice(0, 13)
    .map((o) => o.key + o.start)
    .join()}|${wallAt(now, state.me).weekday}`;
  if (sig !== signature) {
    signature = sig;
    render(now, live, next);
  }
  const t = strings[state.lang];
  const clock = root.querySelector('[data-clock]');
  if (clock) clock.textContent = hm(now, state.me);
  for (const o of live) {
    const i = occs.indexOf(o);
    const from = o.start - o.rin;
    const total = o.end + o.rout - from;
    const fill = root.querySelector<HTMLElement>(`[data-progress="${i}"]`);
    if (fill) fill.style.clipPath = `inset(0 ${(100 - ((now - from) / total) * 100).toFixed(2)}% 0 0)`;
    const pct = root.querySelector(`[data-pct="${i}"]`);
    if (pct) pct.textContent = `${Math.round(level(o, now) * 100)}%`;
    const left = root.querySelector(`[data-left="${i}"]`);
    const ph = phaseAt(o, now);
    if (left)
      left.textContent =
        ph === 'in'
          ? t.warming.replace('{d}', fmtDuration(o.start - now, t, state.lang))
          : ph === 'out'
            ? t.cooling.replace('{d}', fmtDuration(o.end + o.rout - now, t, state.lang))
            : t.left.replace('{d}', fmtDuration(o.end - now, t, state.lang));
  }
  for (const el of root.querySelectorAll<HTMLElement>('[data-in]')) {
    const o = occs[Number(el.dataset.in)];
    el.textContent = t.in.replace('{d}', fmtDuration(o.start - now, t, state.lang));
  }
  const cd = root.querySelector<HTMLElement>('[data-countdown]');
  if (cd) {
    const o = occs[Number(cd.dataset.countdown)];
    const ms = o.start - now;
    const words = t.in.replace('{d}', fmtDuration(ms, t, state.lang));
    setDigits(cd, ms < 24 * H ? fmtClock(ms) : '', words);
  }
}

/** Countdown whose digits roll when they change. */
function setDigits(el: HTMLElement, clock: string, words: string) {
  let w = el.querySelector('.cd-words');
  let d = el.querySelector('.cd-digits');
  if (!w || !d) {
    el.innerHTML = '<span class="cd-words"></span><span class="cd-digits" aria-hidden="true"></span>';
    w = el.querySelector('.cd-words')!;
    d = el.querySelector('.cd-digits')!;
  }
  if (w.textContent !== words) w.textContent = words;
  const spans = d.children;
  if (spans.length !== clock.length) {
    d.innerHTML = [...clock].map((c) => `<span class="${c === ':' ? 'sep' : 'dg'}">${c}</span>`).join('');
    return;
  }
  [...clock].forEach((c, i) => {
    const s = spans[i] as HTMLElement;
    if (s.textContent !== c) {
      s.textContent = c;
      s.classList.remove('roll');
      void s.offsetWidth; // restart animation
      s.classList.add('roll');
    }
  });
}
