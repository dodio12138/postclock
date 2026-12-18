// Audience capsules and grouped platform chips.
import { audiences, audiencesWithData, GROUPS, platforms, windows } from '../data';
import { ISSUE_URL } from '../config';
import { strings } from '../i18n';
import { state, update } from '../state';
import { esc } from '../ui/dom';
import { iconSvg } from '../ui/icons';

let root: HTMLElement;
let audEl: HTMLElement;
let platEl: HTMLElement;
const open = new Set<string>(GROUPS);
let globe: Promise<typeof import('./globe')> | null = null;

/** The globe and its map data load on their own, after the first paint. */
function loadGlobe(slot: HTMLElement) {
  globe = import('./globe');
  globe.then((m) => m.mountGlobe(slot)).catch(() => slot.remove());
}

export function updateGlobe() {
  globe?.then((m) => m.updateGlobe());
}

export function mountFilters(el: HTMLElement) {
  root = el;
  root.innerHTML = `
    <section class="filter-block">
      <h2 class="label" data-label="aud"></h2>
      <div class="aud-row"><div class="aud-main"></div><div class="globe-slot" aria-hidden="false"></div></div>
    </section>
    <section class="filter-block">
      <h2 class="label" data-label="p"></h2>
      <div class="plat-main"></div>
    </section>`;
  audEl = root.querySelector('.aud-main')!;
  platEl = root.querySelector('.plat-main')!;
  const slot = root.querySelector<HTMLElement>('.globe-slot')!;
  if ('requestIdleCallback' in window) requestIdleCallback(() => loadGlobe(slot));
  else setTimeout(() => loadGlobe(slot), 200);
  root.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const aud = t.closest<HTMLElement>('[data-aud]');
    if (aud) {
      const id = aud.dataset.aud!;
      update({ aud: state.aud.includes(id) ? state.aud.filter((a) => a !== id) : [...state.aud, id] });
      return;
    }
    const p = t.closest<HTMLElement>('[data-p]');
    if (p) {
      const id = p.dataset.p!;
      update({ p: state.p.includes(id) ? state.p.filter((x) => x !== id) : [...state.p, id] });
      return;
    }
    const all = t.closest<HTMLElement>('[data-group-all]');
    if (all) {
      e.preventDefault(); // don't also fold the group
      const ids = platforms.filter((x) => x.group === all.dataset.groupAll).map((x) => x.id);
      const allOn = ids.every((id) => state.p.includes(id));
      update({ p: allOn ? state.p.filter((id) => !ids.includes(id)) : [...new Set([...state.p, ...ids])] });
    }
  });
  root.addEventListener('toggle', (e) => {
    const d = e.target as HTMLDetailsElement;
    if (d.dataset.group) d.open ? open.add(d.dataset.group) : open.delete(d.dataset.group);
  }, true);
  render();
}

/** Platforms that have a window for the selected audiences. */
function reachable(id: string): boolean {
  return windows.some((w) => w.platform === id && (w.audience === 'global' || state.aud.includes(w.audience)));
}

export function render() {
  const t = strings[state.lang];
  const L = state.lang;
  const missing = audiences.filter((a) => state.aud.includes(a.id) && !audiencesWithData.has(a.id));

  const audHtml = audiences
    .filter((a) => !a.hidden)
    .map((a) => {
      const on = state.aud.includes(a.id);
      const has = audiencesWithData.has(a.id);
      return `<button class="pill ${has ? '' : 'nodata'}" data-aud="${a.id}" aria-pressed="${on}" title="${esc(a.city[L])} · ${esc(a.tz)}">
        <span class="flag">${a.flag}</span>${esc(a.name[L])}</button>`;
    })
    .join('');

  const groupsHtml = GROUPS.map((g) => {
    const ps = platforms.filter((p) => p.group === g);
    const allOn = ps.every((p) => state.p.includes(p.id));
    return `<details data-group="${g}" ${open.has(g) ? 'open' : ''} style="--c: var(--g-${g})">
      <summary><span class="swatch"></span>${esc(t.groups[g])}
        <button class="ghost small" data-group-all="${g}" aria-pressed="${allOn}">${esc(t.allOff)}</button></summary>
      <div class="chips">${ps
        .map(
          (p) => `<button class="chip ${reachable(p.id) ? '' : 'unreachable'}" data-p="${p.id}" aria-pressed="${state.p.includes(p.id)}">
            ${iconSvg(p.icon)}${esc(p.name[L])}</button>`,
        )
        .join('')}</div>
    </details>`;
  }).join('');

  root.querySelector('[data-label="aud"]')!.textContent = t.audience;
  root.querySelector('[data-label="p"]')!.textContent = t.platforms;
  audEl.innerHTML = `
    <div class="pills">${audHtml}</div>
    ${missing.length ? `<p class="nodata-note">${missing.map((a) => `${a.flag} ${esc(a.name[L])}`).join('、')} — ${esc(t.noData)} <a href="${ISSUE_URL}" target="_blank" rel="noopener">↗</a></p>` : ''}`;
  platEl.innerHTML = groupsHtml;
}
