import { sources } from '../data';
import { strings } from '../i18n';
import { fmtDays, type Occ } from '../model';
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
    </header>
    ${o.w.note ? `<p class="pop-note">${esc(o.w.note[L])}</p>` : ''}
    ${rangeIn(o, o.a.tz, audLabel, !sameDay)}
    ${rangeIn(o, state.me, t.yourTime, !sameDay)}
    <div class="pop-row"><span class="pop-k">${esc(fmtDays(o.w.days, t))}</span><span class="pop-v">${esc(t.kind[o.w.kind])}</span></div>
    <p class="pop-conf">${o.w.confidence} · ${esc(t.conf[o.w.confidence])}</p>
    ${src ? `<ul class="pop-src" aria-label="${esc(t.sources)}">${src}</ul>` : ''}
  `;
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
