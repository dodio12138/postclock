// Time-zone maths. Everything works on absolute instants (ms since epoch);
// wall-clock values are only produced at the edges via Intl.

export interface Window {
  platform: string;
  audience: string;
  days?: number[]; // ISO weekday of the audience's local start date, 1 = Mon
  from: string; // "HH:MM" audience local time
  to: string; // "HH:MM"; "24:00" or a value <= from means it ends the next day
  confidence: 'A' | 'B' | 'C';
  kind: 'post' | 'launch' | 'schedule';
  note?: { en: string; zh: string };
  sources: number[];
  /** Minutes of fade-in before `from` and fade-out after `to`; one number for both. Default: half the window, 30–60. */
  ramp?: number | [number, number];
  /** What the sources measured, metric by metric. Absent = one overall recommendation at `confidence`. */
  signals?: Signal[];
  /** Set on windows the app estimates for an audience with no data: copied from `from`'s windows in local time. */
  estimate?: { from: string };
}

export type Metric = 'online' | 'engagement' | 'competition';

export interface Signal {
  metric: Metric;
  /** The measured level: for competition, high is bad. */
  level: 'high' | 'mid' | 'low';
  confidence: 'A' | 'B' | 'C';
  sources: number[];
  note?: { en: string; zh: string };
}

export interface Slot {
  start: number;
  end: number;
}

export interface Wall {
  year: number;
  month: number; // 1–12
  day: number;
  hour: number;
  minute: number;
  weekday: number; // ISO, 1 = Mon
}

const DAY = 86_400_000;
const fmtCache = new Map<string, Intl.DateTimeFormat>();

function partsFormatter(tz: string): Intl.DateTimeFormat {
  let f = fmtCache.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
      weekday: 'short',
    });
    fmtCache.set(tz, f);
  }
  return f;
}

const WEEKDAYS: Record<string, number> = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };

/** Wall-clock reading of an instant in a time zone. */
export function wallAt(t: number, tz: string): Wall & { second: number } {
  const p: Record<string, string> = {};
  for (const { type, value } of partsFormatter(tz).formatToParts(new Date(t))) p[type] = value;
  return {
    year: +p.year,
    month: +p.month,
    day: +p.day,
    hour: +p.hour % 24,
    minute: +p.minute,
    second: +p.second,
    weekday: WEEKDAYS[p.weekday],
  };
}

/** Offset of tz from UTC at instant t, in ms (London summer = +3 600 000). */
export function offsetAt(t: number, tz: string): number {
  const w = wallAt(t, tz);
  const asUtc = Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute, w.second);
  return asUtc - Math.floor(t / 1000) * 1000;
}

/**
 * The instant at which the wall clock in tz reads the given date and time.
 * Times inside a spring-forward gap resolve to the moment after the gap;
 * ambiguous fall-back times resolve to the earlier instant.
 */
export function instantOf(year: number, month: number, day: number, minutes: number, tz: string): number {
  const naive = Date.UTC(year, month - 1, day) + minutes * 60_000;
  const o1 = offsetAt(naive - 12 * 3_600_000, tz);
  const o2 = offsetAt(naive + 12 * 3_600_000, tz);
  if (o1 === o2) return naive - o1;
  // An offset change happens near this date: try both offsets.
  const a = naive - o1; // reading with the earlier offset
  const b = naive - o2;
  const okA = offsetAt(a, tz) === o1;
  const okB = offsetAt(b, tz) === o2;
  if (okA && okB) return Math.min(a, b);
  if (okA) return a;
  if (okB) return b;
  return Math.max(a, b); // in the gap: first valid instant after it
}

export function parseHM(s: string): number {
  const [h, m] = s.split(':').map(Number);
  return h * 60 + m;
}

/** ISO weekday (1 = Mon) of a calendar date. */
export function isoWeekday(year: number, month: number, day: number): number {
  const d = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return d === 0 ? 7 : d;
}

/** Calendar date + n days. */
export function addDays(y: number, m: number, d: number, n: number): [number, number, number] {
  const t = new Date(Date.UTC(y, m - 1, d) + n * DAY);
  return [t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate()];
}

/**
 * Every occurrence of a window that overlaps [rangeStart, rangeEnd),
 * as exact absolute intervals (not clipped to the range).
 * Built one audience-local day at a time, so DST is always right.
 */
export function slotsFor(w: Window, audienceTz: string, rangeStart: number, rangeEnd: number): Slot[] {
  const from = parseHM(w.from);
  let to = parseHM(w.to);
  if (to <= from) to += 24 * 60; // crosses midnight
  const first = wallAt(rangeStart, audienceTz);
  let [y, m, d] = addDays(first.year, first.month, first.day, -1); // a window may start yesterday
  const out: Slot[] = [];
  for (let i = 0; i < 400; i++) {
    const startDay = instantOf(y, m, d, 0, audienceTz);
    if (startDay >= rangeEnd) break;
    if (!w.days || w.days.includes(isoWeekday(y, m, d))) {
      const start = instantOf(y, m, d, from, audienceTz);
      const [ey, em, ed] = to >= 24 * 60 ? addDays(y, m, d, 1) : [y, m, d];
      const end = instantOf(ey, em, ed, to % (24 * 60), audienceTz);
      if (end > rangeStart && start < rangeEnd) out.push({ start, end });
    }
    [y, m, d] = addDays(y, m, d, 1);
  }
  return out;
}

/** Start and end instants of a local calendar day in tz (23 or 25 hours on DST days). */
export function dayBounds(y: number, m: number, d: number, tz: string): Slot {
  const [ny, nm, nd] = addDays(y, m, d, 1);
  return { start: instantOf(y, m, d, 0, tz), end: instantOf(ny, nm, nd, 0, tz) };
}

/** "HH:MM" of an instant in tz. */
export function hm(t: number, tz: string): string {
  const w = wallAt(t, tz);
  return `${String(w.hour).padStart(2, '0')}:${String(w.minute).padStart(2, '0')}`;
}

/**
 * If the gap between two zones at t differs from both its January and July
 * values, their DST switches are out of step this week. Returns the gap now
 * and the usual gap(s) in ms (a minus b), or null when nothing is unusual.
 */
export function dstMismatch(a: string, b: string, t: number): { now: number; usual: number[] } | null {
  const gap = (x: number) => offsetAt(x, a) - offsetAt(x, b);
  const y = new Date(t).getUTCFullYear();
  const jan = gap(Date.UTC(y, 0, 15));
  const jul = gap(Date.UTC(y, 6, 15));
  const now = gap(t);
  if (now === jan || now === jul) return null;
  return { now, usual: [...new Set([jan, jul])].sort((p, q) => p - q) };
}

/** "5", "−3:30", "5:45" for an offset in ms. */
export function fmtHours(ms: number): string {
  const sign = ms < 0 ? '−' : '';
  const mins = Math.round(Math.abs(ms) / 60_000);
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${sign}${h}${m ? ':' + String(m).padStart(2, '0') : ''}`;
}
