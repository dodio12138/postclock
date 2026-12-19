// The 24-hour dial: one circle is one local day, midnight at the top, clockwise.
import { arc as d3arc } from 'd3-shape';
import * as SunCalc from 'suncalc';
import { platforms, type Platform } from '../data';
import { coords } from '../geo';
import { strings } from '../i18n';
import { curveAt, occurrences, visibleWindows, type Occ } from '../model';
import { state, update } from '../state';
import { addDays, dayBounds, hm, instantOf, wallAt } from '../time';
import { ease, esc, reducedMotion } from '../ui/dom';
import { iconPath } from '../ui/icons';
import { effectOf, eventsIn, type EventHit } from '../events';
import { eventsHtml, hidePopover, showPopover, showPopoverHtml } from '../ui/popover';

const NS = 'http://www.w3.org/2000/svg';
const TAU = Math.PI * 2;
const R_OUT = 372; // outermost platform ring
const R_IN = 112; // innermost limit
const R_SUN0 = 388;
const R_SUN1 = 404;
const R_TICK = 412;
const TWEEN_MS = 300;

interface Geo {
  b0: number; // fade-in starts
  a0: number; // core window
  a1: number;
  b1: number; // fade-out ends
  r0: number;
  r1: number;
}

type Ramp = { path: SVGPathElement; grad: SVGLinearGradientElement; stops: SVGStopElement[] };
const STOPS = 6;
let gradSeq = 0;

interface ArcItem {
  occ: Occ;
  g: SVGGElement;
  path: SVGPathElement;
  rampIn: Ramp;
  rampOut: Ramp;
  label: SVGTextElement;
  from: Geo;
  to: Geo;
  cur: Geo;
  leaving: boolean;
}

type Band = { a0: number; a1: number; r0: number; r1: number };
/** Core arcs that fade into a ramp have square ends; a hard edge keeps its rounded corner. */
const flatGen = d3arc<Band>()
  .innerRadius((d) => d.r0)
  .outerRadius((d) => d.r1)
  .startAngle((d) => d.a0)
  .endAngle((d) => d.a1);
const arcGen = d3arc<Band>()
  .innerRadius((d) => d.r0)
  .outerRadius((d) => d.r1)
  .startAngle((d) => d.a0)
  .endAngle((d) => d.a1)
  .cornerRadius(4)
  .padAngle(0);

const svgEl = <K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number> = {}) => {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return el;
};

let svg: SVGSVGElement;
let layers: Record<'sun' | 'ticks' | 'rings' | 'sweep' | 'arcs' | 'icons' | 'hand' | 'center', SVGGElement>;
let dayRow: HTMLElement;
let hand: SVGGElement;
let sweep: SVGPathElement;
let centerTime: SVGTextElement;
let centerSub: SVGTextElement;
let centerEv: SVGTextElement;
let dayEvents: EventHit[] = [];
let emptyNote: SVGTextElement;
const arcs = new Map<string, ArcItem>();
let bounds = { start: 0, end: 1 };
let isToday = true;
let anim = 0;
let lastHandAngle = -1;
let iconEls = new Map<string, SVGGElement>();

export function mountDial(container: HTMLElement) {
  container.innerHTML = `
    <div class="dial-wrap"><svg class="dial" viewBox="-460 -460 920 920" role="img"></svg></div>
    <div class="days" role="tablist"></div>`;
  svg = container.querySelector('svg')!;
  dayRow = container.querySelector('.days')!;
  const defs = svgEl('defs');
  defs.innerHTML = `
    <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
      <feGaussianBlur stdDeviation="6" result="b"/>
      <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>`;
  svg.append(defs);
  layers = {} as typeof layers;
  for (const k of ['sun', 'ticks', 'rings', 'sweep', 'arcs', 'icons', 'hand', 'center'] as const) {
    layers[k] = svgEl('g', { class: `l-${k}` });
    svg.append(layers[k]);
  }
  sweep = svgEl('path', { class: 'sweep' });
  layers.sweep.append(sweep);
  hand = svgEl('g', { class: 'hand' });
  hand.append(
    svgEl('line', { x1: 0, y1: -R_IN + 18, x2: 0, y2: -R_TICK - 6 }),
    svgEl('circle', { cx: 0, cy: -R_TICK - 6, r: 6 }),
  );
  layers.hand.append(hand);
  centerTime = svgEl('text', { class: 'c-time num', y: 10, 'text-anchor': 'middle' });
  centerSub = svgEl('text', { class: 'c-sub', y: 40, 'text-anchor': 'middle' });
  emptyNote = svgEl('text', { class: 'c-empty', y: -40, 'text-anchor': 'middle' });
  centerEv = svgEl('text', { class: 'c-ev', y: 72, 'text-anchor': 'middle', tabindex: 0, role: 'button' });
  layers.center.append(centerTime, centerSub, emptyNote, centerEv);
  const openEvents = (x: number, y: number) => dayEvents.length && showPopoverHtml(eventsHtml(dayEvents), x, y, true);
  centerEv.addEventListener('pointerdown', (e) => e.stopPropagation());
  centerEv.addEventListener('click', (e) => openEvents(e.clientX, e.clientY));
  centerEv.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    const r = centerEv.getBoundingClientRect();
    openEvents(r.left, r.bottom);
  });

  dayRow.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-day]');
    if (!b) return;
    const d = Number(b.dataset.day);
    update({ day: d === todayWeekday() ? null : d });
  });

  layers.arcs.addEventListener('pointermove', (e) => {
    const item = itemFor(e.target);
    if (item && e.pointerType === 'mouse') showPopover(item.occ, e.clientX, e.clientY);
  });
  layers.arcs.addEventListener('pointerleave', () => hidePopover());
  layers.arcs.addEventListener('pointerdown', (e) => {
    const item = itemFor(e.target);
    if (item) {
      e.stopPropagation();
      showPopover(item.occ, e.clientX, e.clientY, true);
    }
  });
  layers.arcs.addEventListener('keydown', (e) => {
    const item = itemFor(e.target);
    if (item && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      const r = (e.target as Element).getBoundingClientRect();
      showPopover(item.occ, r.left, r.top, true);
    }
  });

  render(false);
  requestAnimationFrame(frame);
}

function itemFor(t: EventTarget | null): ArcItem | undefined {
  const g = (t as Element | null)?.closest?.('[data-key]');
  return g ? arcs.get((g as SVGGElement).dataset.key!) : undefined;
}

function todayWeekday(): number {
  return wallAt(Date.now(), state.me).weekday;
}

/** The date shown: today, or the next date (within 7 days) with the chosen weekday. */
function shownDate(): [number, number, number] {
  const w = wallAt(Date.now(), state.me);
  const target = state.day ?? w.weekday;
  return addDays(w.year, w.month, w.day, (target - w.weekday + 7) % 7);
}

const angleOf = (t: number) => ((t - bounds.start) / (bounds.end - bounds.start)) * TAU;

function polar(a: number, r: number): [number, number] {
  return [Math.sin(a) * r, -Math.cos(a) * r];
}

/** Ring radii for each platform that has any visible window. */
function ringLayout(): Map<string, { r0: number; r1: number; p: Platform }> {
  const ids = new Set(visibleWindows(state).map((w) => w.platform));
  const ps = platforms.filter((p) => ids.has(p.id));
  const n = Math.max(ps.length, 1);
  const gap = 3;
  const w = Math.min(24, (R_OUT - R_IN) / n - gap);
  const m = new Map<string, { r0: number; r1: number; p: Platform }>();
  ps.forEach((p, i) => {
    const r1 = R_OUT - i * (w + gap);
    m.set(p.id, { r0: r1 - w, r1, p });
  });
  return m;
}

/** Full redraw for the current state; arcs tween to their new shape. */
export function render(animate = true) {
  const t = strings[state.lang];
  const [y, m, d] = shownDate();
  bounds = dayBounds(y, m, d, state.me);
  dayEvents = eventsIn(state, bounds.start, bounds.end);
  const today = wallAt(Date.now(), state.me);
  isToday = y === today.year && m === today.month && d === today.day;

  renderDays(today.weekday);
  renderSun(y, m, d);
  renderTicks(y, m, d);

  const rings = ringLayout();
  // ring tracks
  layers.rings.replaceChildren(
    ...[...rings.values()].map(({ r0, r1, p }) =>
      svgEl('path', {
        class: 'track',
        d: arcGen({ a0: 0, a1: TAU, r0, r1 })!,
        style: `--c: var(--g-${p.group})`,
      }),
    ),
  );
  renderIcons(rings);

  // arcs
  const occs = occurrences(state, bounds.start, bounds.end);
  const seen = new Map<string, number>();
  const next = new Map<string, { occ: Occ; geo: Geo }>();
  for (const o of occs) {
    const ring = rings.get(o.p.id);
    if (!ring) continue;
    const n = seen.get(o.key) ?? 0;
    seen.set(o.key, n + 1);
    const clamp = (t: number) => angleOf(Math.min(bounds.end, Math.max(bounds.start, t)));
    next.set(`${o.key}@${n}`, {
      occ: o,
      geo: { b0: clamp(o.start - o.rin), a0: clamp(o.start), a1: clamp(o.end), b1: clamp(o.end + o.rout), r0: ring.r0, r1: ring.r1 },
    });
  }
  const instant = !animate || reducedMotion();

  for (const [key, item] of arcs) {
    if (!next.has(key)) {
      const mid = (item.cur.a0 + item.cur.a1) / 2;
      item.from = { ...item.cur };
      item.to = { ...item.cur, b0: mid, a0: mid, a1: mid, b1: mid };
      item.leaving = true;
    }
  }
  for (const [key, { occ, geo }] of next) {
    let item = arcs.get(key);
    if (!item) {
      const g = svgEl('g', { 'data-key': key, tabindex: 0, role: 'button' });
      const path = svgEl('path', { class: 'arc' });
      const label = svgEl('text', { class: 'arc-label', 'text-anchor': 'middle', dy: '0.35em' });
      const rampIn = makeRamp();
      const rampOut = makeRamp();
      g.append(rampIn.grad, rampOut.grad, rampIn.path, rampOut.path, path, label);
      layers.arcs.append(g);
      const mid = (geo.a0 + geo.a1) / 2;
      const start = { ...geo, b0: mid, a0: mid, a1: mid, b1: mid };
      item = { occ, g, path, rampIn, rampOut, label, from: start, to: geo, cur: start, leaving: false };
      arcs.set(key, item);
    } else {
      item.from = { ...item.cur };
      item.to = geo;
      item.leaving = false;
      item.occ = occ;
    }
    item.g.classList.toggle('est', !!occ.w.estimate);
    item.g.setAttribute('style', `--c: var(--g-${occ.p.group}); --o: calc(var(--o-${occ.w.confidence}) * ${occ.strength.toFixed(2)})`);
    item.g.setAttribute(
      'aria-label',
      `${occ.p.name[state.lang]} ${occ.a.name[state.lang]} ${hm(occ.start, state.me)}–${hm(occ.end, state.me)} ${occ.w.confidence}`,
    );
    item.label.textContent = occ.w.confidence;
  }

  emptyNote.textContent = next.size ? '' : t.noWindowsDay;
  tween(instant);
  updateLive();
  updateCenter();
}

function tween(instant: boolean) {
  cancelAnimationFrame(anim);
  const t0 = performance.now();
  const step = (now: number) => {
    const k = instant ? 1 : ease(Math.min(1, (now - t0) / TWEEN_MS));
    for (const [key, it] of arcs) {
      const f = it.from;
      const g = it.to;
      const lerp = (key: keyof Geo) => f[key] + (g[key] - f[key]) * k;
      it.cur = { b0: lerp('b0'), a0: lerp('a0'), a1: lerp('a1'), b1: lerp('b1'), r0: lerp('r0'), r1: lerp('r1') };
      drawArc(it);
      if (k === 1 && it.leaving) {
        it.g.remove();
        arcs.delete(key);
      }
    }
    if (k < 1) anim = requestAnimationFrame(step);
  };
  if (instant) step(t0);
  else anim = requestAnimationFrame(step);
}

function makeRamp(): Ramp {
  const id = `ramp-${++gradSeq}`;
  const grad = svgEl('linearGradient', { id, gradientUnits: 'userSpaceOnUse' });
  const stops = Array.from({ length: STOPS }, (_, i) => svgEl('stop', { offset: (i / (STOPS - 1)).toFixed(3), class: 'ramp-stop' }));
  grad.append(...stops);
  return { path: svgEl('path', { class: 'arc ramp', style: `fill: url(#${id})` }), grad, stops };
}

const timeOf = (a: number) => bounds.start + (a / TAU) * (bounds.end - bounds.start);

/** A short arc filled with a gradient along its chord, its opacity following the window's curve. */
function drawRamp(r: Ramp, occ: Occ, a0: number, a1: number, r0: number, r1: number) {
  if (a1 - a0 < 1e-4) {
    r.path.setAttribute('d', '');
    return;
  }
  r.path.setAttribute('d', flatGen({ a0, a1, r0, r1 })!);
  const rm = (r0 + r1) / 2;
  const [x1, y1] = polar(a0, rm);
  const [x2, y2] = polar(a1, rm);
  r.grad.setAttribute('x1', x1.toFixed(1));
  r.grad.setAttribute('y1', y1.toFixed(1));
  r.grad.setAttribute('x2', x2.toFixed(1));
  r.grad.setAttribute('y2', y2.toFixed(1));
  r.stops.forEach((st, i) => {
    const a = a0 + ((a1 - a0) * i) / (STOPS - 1);
    st.setAttribute('stop-opacity', curveAt(occ, Math.min(Math.max(timeOf(a), occ.start - occ.rin), occ.end + occ.rout - 1)).toFixed(3));
  });
}

function drawArc(it: ArcItem) {
  const c = it.cur;
  const soft = it.occ.rin > 0 || it.occ.rout > 0;
  it.path.setAttribute('d', c.a1 - c.a0 > 1e-4 ? (soft ? flatGen : arcGen)(c)! : '');
  drawRamp(it.rampIn, it.occ, c.b0, c.a0, c.r0, c.r1);
  drawRamp(it.rampOut, it.occ, c.a1, c.b1, c.r0, c.r1);
  const len = (c.a1 - c.a0) * ((c.r0 + c.r1) / 2);
  const [x, y] = polar((c.a0 + c.a1) / 2, (c.r0 + c.r1) / 2);
  it.label.setAttribute('x', x.toFixed(1));
  it.label.setAttribute('y', y.toFixed(1));
  it.label.style.opacity = len > 30 && c.r1 - c.r0 > 11 ? '' : '0';
}

function renderDays(todayWd: number) {
  const t = strings[state.lang];
  const sel = state.day ?? todayWd;
  dayRow.innerHTML = t.weekdaysShort
    .map((s, i) => {
      const d = i + 1;
      return `<button data-day="${d}" role="tab" aria-selected="${d === sel}" class="${d === todayWd ? 'is-today' : ''}" title="${esc(t.weekdays[i])}">${esc(s)}</button>`;
    })
    .join('');
}

function renderSun(y: number, m: number, d: number) {
  const noon = instantOf(y, m, d, 12 * 60, state.me);
  const [lat, lon] = coords(state.me, noon);
  const times = SunCalc.getTimes(new Date(noon), lat, lon);
  const rise = times.sunrise?.getTime() ?? NaN;
  const set = times.sunset?.getTime() ?? NaN;
  const els: SVGElement[] = [svgEl('path', { class: 'night', d: arcGen({ a0: 0, a1: TAU, r0: R_SUN0, r1: R_SUN1 })! })];
  if (Number.isFinite(rise) && Number.isFinite(set)) {
    const a0 = angleOf(Math.max(rise, bounds.start));
    const a1 = angleOf(Math.min(set, bounds.end));
    if (a1 > a0) els.push(svgEl('path', { class: 'day', d: arcGen({ a0, a1, r0: R_SUN0, r1: R_SUN1 })! }));
  } else if (SunCalc.getPosition(new Date(noon), lat, lon).altitude > 0) {
    els.push(svgEl('path', { class: 'day', d: arcGen({ a0: 0, a1: TAU, r0: R_SUN0, r1: R_SUN1 })! }));
  }
  layers.sun.replaceChildren(...els);
}

function renderTicks(y: number, m: number, d: number) {
  const els: SVGElement[] = [];
  for (let h = 0; h < 24; h++) {
    const a = angleOf(instantOf(y, m, d, h * 60, state.me));
    const major = h % 3 === 0;
    const [x1, y1] = polar(a, R_TICK);
    const [x2, y2] = polar(a, R_TICK + (major ? 10 : 5));
    els.push(svgEl('line', { class: major ? 'tick major' : 'tick', x1, y1, x2, y2 }));
    if (major) {
      const [tx, ty] = polar(a, R_TICK + 28);
      const txt = svgEl('text', { class: 'hour num', x: tx, y: ty, 'text-anchor': 'middle', dy: '0.35em' });
      txt.textContent = String(h).padStart(2, '0');
      els.push(txt);
    }
  }
  layers.ticks.replaceChildren(...els);
}

function renderIcons(rings: ReturnType<typeof ringLayout>) {
  const nextEls = new Map<string, SVGGElement>();
  for (const [id, { r0, r1, p }] of rings) {
    let g = iconEls.get(id);
    if (!g) {
      g = svgEl('g', { class: 'ring-icon' });
      g.append(svgEl('circle', { r: 10 }), svgEl('path', { d: iconPath(p.icon), transform: 'translate(-7 -7) scale(0.5833)' }));
      g.setAttribute('style', `--c: var(--g-${p.group})`);
      const title = svgEl('title');
      g.append(title);
      layers.icons.append(g);
    }
    g.querySelector('title')!.textContent = p.name[state.lang];
    const r = (r0 + r1) / 2;
    const [x, y] = polar(-0.11, r);
    g.style.transform = `translate(${x}px, ${y}px) scale(${Math.min(1.1, (r1 - r0) / 17)})`;
    nextEls.set(id, g);
  }
  for (const [id, g] of iconEls) if (!nextEls.has(id)) g.remove();
  iconEls = nextEls;
}

function updateLive() {
  const now = Date.now();
  for (const it of arcs.values()) it.g.classList.toggle('live', !it.leaving && it.occ.start <= now && now < it.occ.end);
}

function updateCenter() {
  const t = strings[state.lang];
  const now = Date.now();
  const [y, m, d] = shownDate();
  const wd = t.weekdays[(state.day ?? wallAt(now, state.me).weekday) - 1];
  centerTime.textContent = isToday ? hm(now, state.me) : wd;
  centerSub.textContent = isToday ? `${wd} · ${t.today}` : `${m}/${d}${y !== wallAt(now, state.me).year ? `/${y}` : ''}`;
  const first = dayEvents[0];
  // New Year in four audiences is one name on the dial; the popover still lists each.
  const names = [...new Set(dayEvents.map((h) => h.e.name[state.lang]))];
  centerEv.textContent = first ? `⚑ ${names[0]}${names.length > 1 ? ` +${names.length - 1}` : ''}` : '';
  centerEv.setAttribute('class', `c-ev ${first ? `ev-${effectOf(first.e.kind)}` : ''}`);
  centerEv.setAttribute('aria-label', names.join(', '));
}

let lastMinute = -1;
function frame() {
  const now = Date.now();
  const minute = Math.floor(now / 60_000);
  if (minute !== lastMinute) {
    const dayChanged = now >= bounds.end || now < bounds.start;
    lastMinute = minute;
    if (dayChanged && state.day === null) render(true);
    updateLive();
    updateCenter();
  }
  hand.style.display = isToday ? '' : 'none';
  sweep.style.display = isToday ? '' : 'none';
  if (isToday) {
    // Smooth: angle from the exact instant. Reduced motion: jump once a minute.
    const tNow = reducedMotion() ? minute * 60_000 : now;
    const a = angleOf(tNow);
    if (Math.abs(a - lastHandAngle) > 0.0002) {
      lastHandAngle = a;
      hand.setAttribute('transform', `rotate(${((a * 180) / Math.PI).toFixed(3)})`);
      sweep.setAttribute('d', a > 0.001 ? arcGen({ a0: 0, a1: a, r0: R_IN, r1: R_SUN1 })! : '');
    }
  }
  requestAnimationFrame(frame);
}
