import platformsJson from '../data/platforms.json';
import audiencesJson from '../data/audiences.json';
import sourcesJson from '../data/sources.json';
import compositionJson from '../data/composition.json';
import type { Window } from './time';

export type Lang = 'en' | 'zh';
export type L10n = Record<Lang, string>;
export type Group = 'cn' | 'social' | 'video' | 'launch';

export interface Platform {
  id: string;
  name: L10n;
  icon: string;
  group: Group;
  audience?: string; // home audience: the platform is only used there (Chinese platforms)
  schedule: boolean;
  /** Its windows are set by the platform's own clock (a daily reset, a release time) and hold for every audience. */
  clock?: boolean;
  /** Audience whose windows stand in, in local time, for audiences with no data of their own. */
  template?: string;
}

export interface Audience {
  id: string;
  name: L10n;
  city: L10n;
  flag: string;
  tz: string;
  countries: string[];
  hidden?: boolean;
  /** Most foreign platforms are blocked or barely used here, so none are estimated for it. */
  noEstimates?: boolean;
}

export interface Source {
  id: number;
  title: string;
  url: string;
  more?: string[];
  year?: number;
  sample?: number;
  type: 'official' | 'research' | 'experience';
}

const windowFiles = import.meta.glob<Window[]>('../data/windows/*.json', { eager: true, import: 'default' });

export const platforms = platformsJson as Platform[];
export const audiences = audiencesJson as Audience[];
export const sources = new Map((sourcesJson as Source[]).map((s) => [s.id, s]));
export const windows: Window[] = Object.keys(windowFiles)
  .sort()
  .flatMap((k) => windowFiles[k]);

export const platformById = new Map(platforms.map((p) => [p.id, p]));
export const audienceById = new Map(audiences.map((a) => [a.id, a]));

/** Audiences that have at least one window. */
export const audiencesWithData = new Set(windows.map((w) => w.audience));

export interface Composition {
  metric: string;
  date: string;
  url: string;
  top: Record<string, number>; // ISO country → % of the platform's web visits
}
/** Where each platform's users are, by share of web visits (top 5 countries only). */
export const composition = compositionJson as Record<string, Composition>;

/** Share of a platform's traffic from an audience's countries: a number, or the cap it sits under when it isn't in the top 5. */
export function shareOf(platform: string, audience: Audience): { pct: number; listed: boolean } | null {
  const c = composition[platform];
  if (!c) return null;
  const hits = audience.countries.filter((k) => k in c.top);
  if (hits.length) return { pct: hits.reduce((s, k) => s + c.top[k], 0), listed: true };
  return { pct: Math.min(...Object.values(c.top)), listed: false };
}

export const GROUPS: Group[] = ['cn', 'social', 'video', 'launch'];
