import eventsJson from '../data/events.json';
import { audienceById, platformById, type Audience, type L10n } from './data';
import { addDays, instantOf } from './time';

export type EventKind = 'sale' | 'fest' | 'shopping' | 'holiday';

/** A day or run of days that is unusual for an audience or a platform: a big sale, a festival, a public holiday. */
export interface SpecialDay {
  id: string;
  name: L10n;
  kind: EventKind;
  /** Whose calendar the dates are in. A platform event lists the audience whose clock it runs on (Steam: us-west). */
  audiences: string[];
  /** Set for a platform's own event: it shows whenever one of these platforms is picked, whatever the audience. */
  platforms?: string[];
  from: string; // YYYY-MM-DD, first day
  to: string; // YYYY-MM-DD, last day (inclusive)
  /** Start time on the first day, when the platform sets one ("10:00"), in the audience's local time. */
  time?: string;
  note?: L10n;
  sources: number[];
}

export const events = eventsJson as SpecialDay[];

/** Busy: everyone posts or launches then, so competition is up. Quiet: the audience is off work and keeps other hours. */
export const effectOf = (k: EventKind): 'busy' | 'quiet' => (k === 'holiday' ? 'quiet' : 'busy');

const ymd = (s: string) => s.split('-').map(Number) as [number, number, number];

/** When the event runs for one audience, as instants. */
export function spanOf(e: SpecialDay, a: Audience): { start: number; end: number } {
  const [y0, m0, d0] = ymd(e.from);
  const [y1, m1, d1] = addDays(...ymd(e.to), 1);
  const [h, mi] = (e.time ?? '00:00').split(':').map(Number);
  return { start: instantOf(y0, m0, d0, h * 60 + mi, a.tz), end: instantOf(y1, m1, d1, 0, a.tz) };
}

export interface EventHit {
  e: SpecialDay;
  /** The audiences (picked by the user, or the platform's clock) for which it touches the range. */
  auds: Audience[];
  start: number;
  end: number;
}

/** Special days that touch [start, end) for the picked audiences and platforms, soonest first. */
export function eventsIn(s: { aud: string[]; p: string[] }, start: number, end: number, list: SpecialDay[] = events): EventHit[] {
  const hits: EventHit[] = [];
  for (const e of list) {
    const forPlatform = e.platforms?.some((p) => s.p.includes(p));
    if (e.platforms && !forPlatform) continue;
    const ids = forPlatform ? e.audiences : e.audiences.filter((a) => s.aud.includes(a));
    const auds: Audience[] = [];
    let a0 = Infinity;
    let a1 = -Infinity;
    for (const id of ids) {
      const a = audienceById.get(id);
      if (!a) continue;
      const sp = spanOf(e, a);
      if (sp.start < end && sp.end > start) {
        auds.push(a);
        a0 = Math.min(a0, sp.start);
        a1 = Math.max(a1, sp.end);
      }
    }
    if (auds.length) hits.push({ e, auds, start: a0, end: a1 });
  }
  return hits.sort((x, y) => x.start - y.start || x.e.kind.localeCompare(y.e.kind));
}

export const platformNames = (e: SpecialDay, lang: 'en' | 'zh') =>
  (e.platforms ?? []).map((p) => platformById.get(p)?.name[lang] ?? p);
