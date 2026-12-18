// Converter: "reach audience X at their time T" ↔ "if I post at my time T".
import { audienceById, audiences } from '../data';
import { strings } from '../i18n';
import { state } from '../state';
import { addDays, dstMismatch, fmtHours, hm, instantOf, parseHM, wallAt } from '../time';
import { esc } from '../ui/dom';

let root: HTMLElement;
let builtFor = '';
const input = { aud: '', aday: 0, atime: '09:00', mday: 0, mtime: '' };

export function mountConvert(el: HTMLElement) {
  root = el;
  root.addEventListener('input', (e) => {
    const t = e.target as HTMLInputElement | HTMLSelectElement;
    const k = t.dataset.c as keyof typeof input | undefined;
    if (!k) return;
    if (k === 'aday' || k === 'mday') input[k] = Number(t.value);
    else if (t.value) input[k] = t.value;
    answer();
  });
}

/** Next date (today included) with ISO weekday wd, in tz. */
function nextDate(wd: number, tz: string): [number, number, number] {
  const w = wallAt(Date.now(), tz);
  return addDays(w.year, w.month, w.day, (wd - w.weekday + 7) % 7);
}

function at(t: number, tz: string): string {
  const s = strings[state.lang];
  const w = wallAt(t, tz);
  return `${s.weekdays[w.weekday - 1]} <span class="num">${hm(t, tz)}</span> <span class="conv-date num">${w.month}/${w.day}</span>`;
}

function warn(a: string, b: string, t: number): string {
  const m = dstMismatch(a, b, t);
  if (!m) return '';
  const s = strings[state.lang];
  const abs = (x: number) => fmtHours(Math.abs(x));
  const text = s.dstWarn.replace('{now}', abs(m.now)).replace('{usual}', m.usual.map(abs).join(s.or));
  return `<p class="warn">⚠ ${esc(text)}</p>`;
}

function targets(): string[] {
  const picked = state.aud.filter((id) => !audienceById.get(id)?.hidden);
  return picked.length ? picked : audiences.filter((a) => !a.hidden).map((a) => a.id);
}

function build() {
  const s = strings[state.lang];
  const L = state.lang;
  const today = wallAt(Date.now(), state.me);
  if (!input.aud || !audienceById.has(input.aud)) input.aud = targets()[0];
  if (!input.aday) input.aday = today.weekday;
  if (!input.mday) input.mday = today.weekday;
  if (!input.mtime) input.mtime = `${String(today.hour).padStart(2, '0')}:00`;
  const days = (sel: number) =>
    s.weekdays.map((d, i) => `<option value="${i + 1}" ${i + 1 === sel ? 'selected' : ''}>${esc(d)}</option>`).join('');
  const auds = audiences
    .filter((a) => !a.hidden)
    .map((a) => `<option value="${a.id}" ${a.id === input.aud ? 'selected' : ''}>${a.flag} ${esc(a.name[L])}</option>`)
    .join('');
  root.innerHTML = `
    <div class="conv">
      <section class="conv-card">
        <p class="conv-q">${esc(s.reachA)} <select class="field" data-c="aud">${auds}</select> ${esc(s.reachB)}
          <select class="field" data-c="aday">${days(input.aday)}</select>
          <input class="field" type="time" data-c="atime" value="${input.atime}" step="900" /> ${esc(s.reachC)}</p>
        <div class="conv-a" data-out="a"></div>
      </section>
      <section class="conv-card">
        <p class="conv-q">${esc(s.postA)} <select class="field" data-c="mday">${days(input.mday)}</select>
          <input class="field" type="time" data-c="mtime" value="${input.mtime}" step="900" /> ${esc(s.postB)}
          <span class="conv-hint">${esc(s.postHint)}</span></p>
        <ul class="conv-list" data-out="b"></ul>
      </section>
    </div>`;
}

function answer() {
  const s = strings[state.lang];
  const L = state.lang;
  // A: their wall time → mine
  const a = audienceById.get(input.aud)!;
  const [ay, am, ad] = nextDate(input.aday, a.tz);
  const ta = instantOf(ay, am, ad, parseHM(input.atime), a.tz);
  root.querySelector('[data-out="a"]')!.innerHTML = `
    <p class="conv-result">→ ${esc(s.yourSide)} <strong>${at(ta, state.me)}</strong></p>
    ${warn(state.me, a.tz, ta)}`;
  // B: my wall time → everyone's
  const [my, mm, md] = nextDate(input.mday, state.me);
  const tb = instantOf(my, mm, md, parseHM(input.mtime), state.me);
  root.querySelector('[data-out="b"]')!.innerHTML = targets()
    .map((id) => {
      const x = audienceById.get(id)!;
      return `<li><span class="conv-who">${x.flag} ${esc(x.name[L])}</span><span class="conv-when">${at(tb, x.tz)}</span>${warn(state.me, x.tz, tb)}</li>`;
    })
    .join('');
}

export function render() {
  if (!root || state.view !== 'convert') return;
  const key = `${state.lang}|${state.me}|${state.aud.join()}`;
  if (key !== builtFor) {
    build();
    builtFor = key;
  }
  answer();
}
