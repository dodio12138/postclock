// Export the current dial as a 1200×1200 PNG for social posts.
import { audienceById, GROUPS, platforms } from '../data';
import { cityName } from '../geo';
import { strings } from '../i18n';
import { visibleWindows } from '../model';
import { state } from '../state';
import { addDays, wallAt } from '../time';
import { esc } from '../ui/dom';

const SIZE = 1200;
const STYLE_PROPS = [
  'fill', 'fill-opacity', 'stroke', 'stroke-width', 'stroke-linecap', 'opacity',
  'stop-color', 'stop-opacity', 'font-size', 'font-weight', 'font-family', 'font-variant-numeric', 'filter', 'display',
];

const ICON_DOWNLOAD = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m0 0-5-5m5 5 5-5M4 17v3h16v-3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const ICON_COPY = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3" fill="none" stroke="currentColor" stroke-width="2"/></svg>';
const ICON_DONE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 5 5 9-10" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

let root: HTMLElement;

export function mountShare(el: HTMLElement) {
  root = el;
  root.addEventListener('click', async (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-share]');
    if (!b) return;
    const blob = await renderPng();
    if (b.dataset.share === 'download') {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `postclock-${fileDate()}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    } else {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      b.innerHTML = ICON_DONE;
      b.title = strings[state.lang].copied;
      setTimeout(() => render(), 1500);
    }
  });
  render();
}

export function render() {
  if (!root) return;
  const t = strings[state.lang];
  const canCopy = 'ClipboardItem' in window && !!navigator.clipboard?.write;
  root.hidden = state.view !== 'dial';
  root.innerHTML = `
    <button class="ghost icon-btn" data-share="download" title="${esc(t.saveImage)}" aria-label="${esc(t.saveImage)}">${ICON_DOWNLOAD}</button>
    ${canCopy ? `<button class="ghost icon-btn" data-share="copy" title="${esc(t.copyImage)}" aria-label="${esc(t.copyImage)}">${ICON_COPY}</button>` : ''}`;
}

function shownDate(): [number, number, number] {
  const w = wallAt(Date.now(), state.me);
  return addDays(w.year, w.month, w.day, ((state.day ?? w.weekday) - w.weekday + 7) % 7);
}

function fileDate(): string {
  const [y, m, d] = shownDate();
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/** Copy the live dial with every computed style inlined, so it renders standalone. */
function standaloneSvg(): string {
  const src = document.querySelector<SVGSVGElement>('svg.dial')!;
  const clone = src.cloneNode(true) as SVGSVGElement;
  const a = [src, ...src.querySelectorAll('*')];
  const b = [clone, ...clone.querySelectorAll('*')];
  a.forEach((el, i) => {
    const cs = getComputedStyle(el);
    const out = b[i] as SVGElement;
    const decl = STYLE_PROPS.map((p) => `${p}:${cs.getPropertyValue(p)}`);
    const inlineTransform = (el as SVGElement).style?.transform;
    if (inlineTransform) decl.push(`transform:${inlineTransform}`);
    out.setAttribute('style', decl.join(';'));
    out.removeAttribute('class');
    if (cs.display === 'none') out.remove();
  });
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('width', '1000');
  clone.setAttribute('height', '1000');
  return new XMLSerializer().serializeToString(clone);
}

function loadImage(svg: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });
}

function watermark(): string {
  return (location.host + location.pathname).replace(/\/(index\.html)?$/, '');
}

/** @param mark text for the watermark; defaults to this page's address. */
export async function renderPng(mark = watermark()): Promise<Blob> {
  const t = strings[state.lang];
  const L = state.lang;
  const css = getComputedStyle(document.documentElement);
  const v = (name: string) => css.getPropertyValue(name).trim();
  const font = getComputedStyle(document.body).fontFamily;

  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = v('--bg');
  ctx.fillRect(0, 0, SIZE, SIZE);

  // Header: title, whose time, which day, which audiences.
  const [y, m, d] = shownDate();
  const wd = t.weekdays[(state.day ?? wallAt(Date.now(), state.me).weekday) - 1];
  const date = L === 'zh' ? `${y}年${m}月${d}日 ${wd}` : `${wd} ${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = v('--text');
  ctx.font = `650 44px ${font}`;
  ctx.fillText(t.exportTitle, 60, 92);
  ctx.fillStyle = v('--muted');
  ctx.font = `400 26px ${font}`;
  ctx.fillText(t.exportSub.replace('{city}', cityName(state.me, L)).replace('{date}', date), 60, 132);
  const auds = state.aud
    .map((id) => audienceById.get(id))
    .filter((a) => a && !a.hidden)
    .map((a) => `${a!.flag} ${a!.name[L]}`)
    .join('   ');
  ctx.textAlign = 'right';
  ctx.fillText(auds, SIZE - 60, 92);
  ctx.textAlign = 'left';

  // The dial itself.
  const img = await loadImage(standaloneSvg());
  ctx.drawImage(img, 130, 150, 940, 940);

  // Legend: groups present, then reliability, then the address.
  const groups = new Set(visibleWindows(state).map((w) => platforms.find((p) => p.id === w.platform)!.group));
  let x = 60;
  const ly = 1130;
  ctx.font = `500 22px ${font}`;
  for (const g of GROUPS.filter((g) => groups.has(g))) {
    ctx.fillStyle = v(`--g-${g}`);
    ctx.beginPath();
    ctx.roundRect(x, ly - 15, 16, 16, 4);
    ctx.fill();
    ctx.fillStyle = v('--text');
    ctx.fillText(t.groups[g], x + 26, ly);
    x += 26 + ctx.measureText(t.groups[g]).width + 28;
  }
  ctx.fillStyle = v('--muted');
  ctx.font = `400 20px ${font}`;
  ctx.fillText(t.exportConf, 60, ly + 38);
  ctx.textAlign = 'right';
  ctx.fillStyle = v('--accent');
  ctx.font = `600 22px ${font}`;
  ctx.fillText(mark, SIZE - 60, ly + 38);

  return new Promise((resolve) => canvas.toBlob((b) => resolve(b!), 'image/png'));
}
