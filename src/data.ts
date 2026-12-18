import platformsJson from '../data/platforms.json';
import audiencesJson from '../data/audiences.json';
import sourcesJson from '../data/sources.json';
import type { Window } from './time';

export type Lang = 'en' | 'zh';
export type L10n = Record<Lang, string>;
export type Group = 'cn' | 'social' | 'video' | 'launch';

export interface Platform {
  id: string;
  name: L10n;
  icon: string;
  group: Group;
  audience?: string;
  schedule: boolean;
}

export interface Audience {
  id: string;
  name: L10n;
  city: L10n;
  flag: string;
  tz: string;
  countries: string[];
  hidden?: boolean;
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

export const GROUPS: Group[] = ['cn', 'social', 'video', 'launch'];
