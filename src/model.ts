import { audienceById, platformById, windows, type Audience, type Platform } from './data';
import type { State } from './state';
import { slotsFor, type Window } from './time';
import type { Strings } from './i18n';

export interface Occ {
  key: string; // stable per window, e.g. "x#0"
  w: Window;
  p: Platform;
  a: Audience;
  start: number;
  end: number;
}

export const windowKey = new Map<Window, string>();
{
  const n = new Map<string, number>();
  for (const w of windows) {
    const i = n.get(w.platform) ?? 0;
    n.set(w.platform, i + 1);
    windowKey.set(w, `${w.platform}#${i}`);
  }
}

export function visibleWindows(s: State): Window[] {
  return windows.filter((w) => s.p.includes(w.platform) && (w.audience === 'global' || s.aud.includes(w.audience)));
}

export function occurrences(s: State, from: number, to: number): Occ[] {
  const out: Occ[] = [];
  for (const w of visibleWindows(s)) {
    const a = audienceById.get(w.audience)!;
    const p = platformById.get(w.platform)!;
    for (const sl of slotsFor(w, a.tz, from, to)) out.push({ key: windowKey.get(w)!, w, p, a, ...sl });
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
