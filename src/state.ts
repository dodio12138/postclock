// Filter state <-> URL query string.
import { audiencesWithData, platforms, type Lang } from './data';
import { browserTz, isValidTz } from './geo';
import { browserLang } from './i18n';

export interface State {
  me: string; // user time zone
  meManual: boolean; // picked by hand (written to the URL)
  aud: string[];
  p: string[];
  day: number | null; // ISO weekday for the dial; null = today
  lang: Lang;
  view: View;
}

export type View = 'dial' | 'week' | 'convert';
const VIEWS: View[] = ['dial', 'week', 'convert'];

export const DEFAULT_AUD = ['cn', 'us-east', 'us-west', 'uk'];
const ALL_P = platforms.map((p) => p.id);

type Listener = (s: State, prev: State) => void;
const listeners: Listener[] = [];

export let state: State = read();

function read(): State {
  const q = new URLSearchParams(location.search);
  const me = q.get('me');
  const list = (k: string) => q.get(k)?.split(',').filter(Boolean);
  const day = Number(q.get('day'));
  const lang = q.get('lang');
  const view = q.get('view') as View;
  return {
    me: me && isValidTz(me) ? me : browserTz(),
    meManual: !!(me && isValidTz(me)),
    aud: list('aud') ?? DEFAULT_AUD.filter((a) => audiencesWithData.has(a)),
    p: (list('p') ?? ALL_P).filter((id) => ALL_P.includes(id)),
    day: day >= 1 && day <= 7 ? day : null,
    lang: lang === 'en' || lang === 'zh' ? lang : browserLang(),
    view: VIEWS.includes(view) ? view : 'dial',
  };
}

function write(s: State) {
  const q = new URLSearchParams();
  if (s.meManual) q.set('me', s.me);
  if (s.aud.join() !== DEFAULT_AUD.join()) q.set('aud', s.aud.join(','));
  if (s.p.length !== ALL_P.length) q.set('p', s.p.join(','));
  if (s.day) q.set('day', String(s.day));
  if (s.lang !== browserLang()) q.set('lang', s.lang);
  q.set('view', s.view);
  const qs = q.toString().replace(/%2F/g, '/').replace(/%2C/g, ',');
  history.replaceState(null, '', `${location.pathname}?${qs}`);
}

export function update(patch: Partial<State>) {
  const prev = state;
  state = { ...state, ...patch };
  write(state);
  for (const l of listeners) l(state, prev);
}

export function subscribe(l: Listener) {
  listeners.push(l);
}

export function init() {
  write(state);
}
