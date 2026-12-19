import { audienceById, composition, shareOf, sources } from '../data';
import { strings } from '../i18n';
import { effectOf, platformNames, type EventHit } from '../events';
import { fmtDays, signalsOf, type Occ } from '../model';
import { state } from '../state';
import { hm, wallAt } from '../time';
import { esc } from './dom';
import { iconSvg } from './icons';

let el: HTMLDivElement | null = null;
let pinned = false;

function ensure(): HTMLDivElement {
  if (!el) {
    el = document.createElement('div');
    el.className = 'popover';
    el.setAttribute('role', 'dialog');
    el.addEventListener('pointerdown', (e) => e.stopPropagation());
    document.body.append(el);
    document.addEventListener('pointerdown', () => hidePopover(true));
    document.addEventListener('keydown', (e) => e.key === 'Escape' && hidePopover(true));
  }
  return el;
}

function rangeIn(o: Occ, tz: string, label: string, showDay: boolean): string {
  const t = strings[state.lang];
  const day = showDay ? t.weekdays[wallAt(o.start, tz).weekday - 1] + ' ' : '';
  return `<div class="pop-row"><span class="pop-k">${esc(label)}</span><span class="pop-v num">${day}${hm(o.start, tz)}–${hm(o.end, tz)}</span></div>`;
}

function rampRow(o: Occ): string {
  const t = strings[state.lang];
  const a = Math.round(o.rin / 60_000);
  const b = Math.round(o.rout / 60_000);
  const v = !a && !b ? t.rampHard : t.rampV.replace('{a}', String(a)).replace('{b}', String(b));
  return `<div class="pop-row"><span class="pop-k">${esc(t.ramp)}</span><span class="pop-v num">${esc(v)}</span></div>`;
}

/** Each metric the sources measured, or a note that they only gave an overall recommendation. */
function signalsHtml(o: Occ): string {
  const t = strings[state.lang];
  const L = state.lang;
  if (o.w.estimate) {
    const from = audienceById.get(o.w.estimate.from)!;
    const sh = shareOf(o.p.id, o.a);
    const c = composition[o.p.id];
    const share = sh
      ? `<p class="pop-conf">${esc((sh.listed ? t.shareListed : t.shareUnder).replace('{aud}', o.a.name[L]).replace('{pct}', sh.pct.toFixed(1)))}
          <a href="${esc(c.url)}" target="_blank" rel="noopener">Similarweb ${esc(c.date)}</a></p>`
      : '';
    return `<p class="pop-conf est-note">${esc(t.estNote.replace('{aud}', o.a.name[L]).replace('{from}', `${from.flag} ${from.name[L]}`))}</p>${share}`;
  }
  if (o.p.clock) return `<p class="pop-conf">${esc(t.clockNote.replace('{city}', o.a.city[L]))}</p>${overall(o)}`;
  if (!o.w.signals?.length) return overall(o);
  const rows = signalsOf(o.w)
    .map(
      (sg) => `<div class="pop-row"><span class="pop-k">${esc(t.metrics[sg.metric])}</span>
        <span class="pop-v">${esc(t.levels[sg.level])} <span class="conf conf-${sg.confidence}">${sg.confidence}</span>
        <span class="pop-k">${sg.sources.map((id) => `[${id}]`).join('')}</span></span></div>`,
    )
    .join('');
  return `${rows}<div class="pop-row"><span class="pop-k">${esc(t.strength)}</span><span class="pop-v num">${Math.round(o.strength * 100)}%</span></div>`;
}

function overall(o: Occ): string {
  const t = strings[state.lang];
  if (o.w.signals?.length) return '';
  return `<p class="pop-conf">${o.w.confidence} · ${esc(t.conf[o.w.confidence])}<br>${esc(t.overallNote)}</p>`;
}

export function popoverHtml(o: Occ): string {
  const t = strings[state.lang];
  const L = state.lang;
  const sameDay = wallAt(o.start, o.a.tz).weekday === wallAt(o.start, state.me).weekday;
  const src = o.w.sources
    .map((id) => sources.get(id))
    .filter((s) => !!s)
    .map((s) => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">[${s.id}] ${esc(s.title)}</a></li>`)
    .join('');
  const audLabel = `${o.a.flag} ${o.a.city[L]}`;
  return `
    <header class="pop-head" style="--c: var(--g-${o.p.group})">
      ${iconSvg(o.p.icon)}<strong>${esc(o.p.name[L])}</strong>
      <span class="conf conf-${o.w.confidence}" title="${esc(t.conf[o.w.confidence])}">${o.w.confidence}</span>
      ${o.w.estimate ? `<span class="est-tag">${esc(t.estTag)}</span>` : ''}
    </header>
    ${o.w.note ? `<p class="pop-note">${esc(o.w.note[L])}</p>` : ''}
    ${rangeIn(o, o.a.tz, audLabel, !sameDay)}
    ${rangeIn(o, state.me, t.yourTime, !sameDay)}
    <div class="pop-row"><span class="pop-k">${esc(fmtDays(o.w.days, t))}</span><span class="pop-v">${esc(t.kind[o.w.kind])}</span></div>
    ${rampRow(o)}
    ${signalsHtml(o)}
    ${src ? `<ul class="pop-src" aria-label="${esc(t.sources)}">${src}</ul>` : ''}
  `;
}

/** The special days touching a day, one block each: what it is, for whom, when, why it matters, sources. */
export function eventsHtml(hits: EventHit[]): string {
  const t = strings[state.lang];
  const L = state.lang;
  const date = (s: string) => {
    const [, m, d] = s.split('-').map(Number);
    return L === 'zh' ? `${m}月${d}日` : `${t.months[m - 1]} ${d}`;
  };
  const blocks = hits.map(({ e, auds }) => {
    const fx = effectOf(e.kind);
    const who = e.platforms ? platformNames(e, L).join(' · ') : auds.map((a) => `${a.flag} ${a.name[L]}`).join(' · ');
    const when = `${date(e.from)}${e.to !== e.from ? ` – ${date(e.to)}` : ''}${e.time ? ` · ${e.time} ${auds[0].city[L]}` : ''}`;
    const src = e.sources
      .map((id) => sources.get(id))
      .filter((s) => !!s)
      .map((s) => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">[${s.id}] ${esc(s.title)}</a></li>`)
      .join('');
    return `<section class="ev-block ev-${fx}">
      <header class="pop-head"><span class="ev-dot"></span><strong>${esc(e.name[L])}</strong><span class="ev-kind">${esc(t.evKind[e.kind])}</span></header>
      <div class="pop-row"><span class="pop-k">${esc(who)}</span><span class="pop-v num">${esc(when)}</span></div>
      <p class="pop-conf">${esc(t.evEffect[fx])}${e.note ? ` ${esc(e.note[L])}` : ''}</p>
      ${src ? `<ul class="pop-src" aria-label="${esc(t.sources)}">${src}</ul>` : ''}
    </section>`;
  });
  return `<p class="pop-k ev-title">${esc(t.evTitle)}</p>${blocks.join('')}`;
}

export function showPopover(o: Occ, x: number, y: number, pin = false) {
  showPopoverHtml(popoverHtml(o), x, y, pin);
}

export function showPopoverHtml(html: string, x: number, y: number, pin = false) {
  if (pinned && !pin) return;
  const p = ensure();
  p.innerHTML = html;
  p.classList.add('open');
  pinned = pin;
  const r = p.getBoundingClientRect();
  const left = Math.min(document.documentElement.clientWidth - r.width - 12, Math.max(12, x + 16));
  const top = Math.min(document.documentElement.clientHeight - r.height - 12, Math.max(12, y + 16));
  p.style.left = `${left + window.scrollX}px`;
  p.style.top = `${top + window.scrollY}px`;
}

export function hidePopover(force = false) {
  if (!el || (pinned && !force)) return;
  pinned = false;
  el.classList.remove('open');
}
