import { audienceById, audiences, platformById, platforms, windows, type Audience, type Platform } from './data';
import type { State } from './state';
import { addDays, instantOf, parseHM, slotsFor, wallAt, type Signal, type Window } from './time';
import type { Strings } from './i18n';

export interface Occ {
  key: string; // stable per window, e.g. "x#0"
  w: Window;
  p: Platform;
  a: Audience;
  start: number; // core window, exactly as the sources give it
  end: number;
  rin: number; // ms of fade-in before start
  rout: number; // ms of fade-out after end
  strength: number; // 0–1, from the signals
}

const MIN = 60_000;
export const MAX_RAMP = 180;

/** Fade-in and fade-out in minutes. Default: half the window's length, clamped to 30–60. */
export function rampOf(w: Window): [number, number] {
  if (Array.isArray(w.ramp)) return w.ramp;
  if (typeof w.ramp === 'number') return [w.ramp, w.ramp];
  let len = parseHM(w.to) - parseHM(w.from);
  if (len <= 0) len += 24 * 60;
  const r = Math.min(60, Math.max(30, Math.round(len / 2)));
  return [r, r];
}

/** The signals a window rests on; without any, its own confidence as one overall recommendation. */
export function signalsOf(w: Window): (Signal | { metric: 'overall'; level: 'high'; confidence: Window['confidence']; sources: number[] })[] {
  return w.signals?.length ? w.signals : [{ metric: 'overall', level: 'high', confidence: w.confidence, sources: w.sources }];
}

const FAVOUR = { high: 1, mid: 0.65, low: 0.35 } as const;

/** 0–1: how good the window is, averaging what each signal says, weighted by its confidence. */
export function strengthOf(w: Window): number {
  let sum = 0;
  let wsum = 0;
  for (const sg of signalsOf(w)) {
    const level = sg.metric === 'competition' ? ({ high: 'low', mid: 'mid', low: 'high' } as const)[sg.level] : sg.level;
    sum += WEIGHT[sg.confidence] * FAVOUR[level];
    wsum += WEIGHT[sg.confidence];
  }
  return (wsum ? sum / wsum : 1) * (w.estimate ? ESTIMATE_WEIGHT : 1);
}

const smooth = (x: number) => x * x * (3 - 2 * x);

/** 0–1 at instant t: rises smoothly through the fade-in, 1 in the window, falls through the fade-out. Not scaled by strength. */
export function curveAt(o: Pick<Occ, 'start' | 'end' | 'rin' | 'rout'>, t: number): number {
  if (t >= o.start && t < o.end) return 1;
  if (t < o.start) return o.rin && t >= o.start - o.rin ? smooth((t - (o.start - o.rin)) / o.rin) : 0;
  return o.rout && t < o.end + o.rout ? smooth(1 - (t - o.end) / o.rout) : 0;
}

/** Mean of curveAt over [a, b), by 12 samples. */
export function curveMean(o: Pick<Occ, 'start' | 'end' | 'rin' | 'rout'>, a: number, b: number): number {
  const n = 12;
  let s = 0;
  for (let i = 0; i < n; i++) s += curveAt(o, a + ((i + 0.5) * (b - a)) / n);
  return s / n;
}

/** Where t sits relative to the window. */
export function phaseAt(o: Occ, t: number): 'before' | 'in' | 'core' | 'out' | 'after' {
  if (t < o.start - o.rin) return 'before';
  if (t < o.start) return 'in';
  if (t < o.end) return 'core';
  if (t < o.end + o.rout) return 'out';
  return 'after';
}

/** Estimates weigh this much of a measured window of the same confidence. */
export const ESTIMATE_WEIGHT = 0.7;

/**
 * Windows for audiences that have none for a platform. People keep to their local clock, so the
 * template audience's windows (mostly from studies pooled across countries, in local time) are
 * moved to the other audience's local time: rated C, without the template's per-metric signals.
 * Not for platforms used in one country only, nor for ones whose windows follow the platform's clock.
 */
function estimates(): Window[] {
  const out: Window[] = [];
  for (const p of platforms) {
    if (!p.template || p.audience || p.clock) continue;
    const base = windows.filter((w) => w.platform === p.id && w.audience === p.template);
    for (const a of audiences) {
      if (a.hidden || a.noEstimates || windows.some((w) => w.platform === p.id && w.audience === a.id)) continue;
      for (const w of base)
        out.push({ ...w, audience: a.id, confidence: 'C', signals: undefined, estimate: { from: p.template } });
    }
  }
  return out;
}

/** Measured windows plus estimates. */
export const allWindows: Window[] = [...windows, ...estimates()];

export const windowKey = new Map<Window, string>();
{
  const n = new Map<string, number>();
  for (const w of allWindows) {
    const i = n.get(w.platform) ?? 0;
    n.set(w.platform, i + 1);
    windowKey.set(w, w.estimate ? `${w.platform}~${w.audience}#${i}` : `${w.platform}#${i}`);
  }
}

/** Windows for the chosen platforms and audiences; global and platform-clock windows always count. */
export function visibleWindows(s: State): Window[] {
  return allWindows.filter(
    (w) => s.p.includes(w.platform) && (w.audience === 'global' || platformById.get(w.platform)?.clock || s.aud.includes(w.audience)),
  );
}

export function occurrences(s: State, from: number, to: number): Occ[] {
  const out: Occ[] = [];
  for (const w of visibleWindows(s)) {
    const a = audienceById.get(w.audience)!;
    const p = platformById.get(w.platform)!;
    const [ri, ro] = rampOf(w);
    const rin = ri * MIN;
    const rout = ro * MIN;
    const strength = strengthOf(w);
    for (const sl of slotsFor(w, a.tz, from - MAX_RAMP * MIN, to + MAX_RAMP * MIN))
      if (sl.end + rout > from && sl.start - rin < to) out.push({ key: windowKey.get(w)!, w, p, a, ...sl, rin, rout, strength });
  }
  return out.sort((x, y) => x.start - y.start || x.p.id.localeCompare(y.p.id));
}

const pad = (n: number) => String(n).padStart(2, '0');

/** "1 小时 12 分" / "1h 12m"; rounds up to the minute. */
export function fmtDuration(ms: number, t: Strings, lang: 'en' | 'zh'): string {
  const mins = Math.max(0, Math.ceil(ms / 60_000));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (lang === 'zh') {
    if (h >= 24) return `${Math.floor(h / 24)} 天 ${h % 24} 小时`;
    return h ? `${h} ${t.hour} ${m} ${t.minute}` : `${m} ${t.minute}`;
  }
  if (h >= 24) return `${Math.floor(h / 24)}d ${h % 24}h`;
  return h ? `${h}${t.hour} ${m}${t.minute}` : `${m}${t.minute}`;
}

/** "01:39:12" countdown. */
export function fmtClock(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
}

/** "周一到周五" / "周二、周三" / "每天". */
export function fmtDays(days: number[] | undefined, t: Strings): string {
  if (!days || days.length === 7) return t.everyDay;
  const d = [...days].sort();
  if (d.join() === '1,2,3,4,5') return t.weekdaysRange;
  const contiguous = d.length > 2 && d.every((x, i) => i === 0 || x === d[i - 1] + 1);
  if (contiguous) return `${t.weekdays[d[0] - 1]}${t.rangeSep}${t.weekdays[d[d.length - 1] - 1]}`;
  return d.map((x) => t.weekdays[x - 1]).join(t.daysSep);
}

export const WEIGHT = { A: 3, B: 2, C: 1 } as const;

export interface Cell {
  col: number; // 0 = Monday
  hour: number;
  start: number;
  end: number;
  score: number; // Σ weight × strength × mean intensity over the hour
  items: Occ[]; // windows touching this hour, fade-in and fade-out included
  best: 'A' | 'B' | 'C' | null;
  rank: number; // 1–3 for the hottest cells, else 0
}

/** Monday 00:00 of the week containing t, in tz, as a calendar date. */
export function weekStartDate(t: number, tz: string): [number, number, number] {
  const w = wallAt(t, tz);
  return addDays(w.year, w.month, w.day, 1 - w.weekday);
}

/** 7 × 24 grid of the user's local week (Mon–Sun), built from the same occurrences as the dial. */
export function weekGrid(s: State, t: number): Cell[][] {
  const [y, m, d] = weekStartDate(t, s.me);
  const [ey, em, ed] = addDays(y, m, d, 7);
  const occs = occurrences(s, instantOf(y, m, d, 0, s.me), instantOf(ey, em, ed, 0, s.me));
  const grid: Cell[][] = [];
  for (let col = 0; col < 7; col++) {
    const [cy, cm, cd] = addDays(y, m, d, col);
    const column: Cell[] = [];
    for (let hour = 0; hour < 24; hour++) {
      const start = instantOf(cy, cm, cd, hour * 60, s.me);
      const end = instantOf(cy, cm, cd, (hour + 1) * 60, s.me);
      const items = occs.filter((o) => o.start - o.rin < end && o.end + o.rout > start);
      let score = 0;
      let best: Cell['best'] = null;
      for (const o of items) {
        if (end > start) score += WEIGHT[o.w.confidence] * o.strength * curveMean(o, start, end);
        if (o.start < end && o.end > start && (!best || o.w.confidence < best)) best = o.w.confidence;
      }
      column.push({ col, hour, start, end, score, items, best, rank: 0 });
    }
    grid.push(column);
  }
  grid
    .flat()
    .filter((c) => c.score > 0)
    .sort((a, b) => b.score - a.score || a.start - b.start)
    .slice(0, 3)
    .forEach((c, i) => (c.rank = i + 1));
  return grid;
}
