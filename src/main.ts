import './styles/main.css';
import { browserLang, strings } from './i18n';
import { init, state, subscribe, update, type View } from './state';
import { $, esc } from './ui/dom';
import { hidePopover } from './ui/popover';
import { applyTheme, currentTheme, themeIcon, toggleTheme, watchSystemTheme } from './ui/theme';
import { render as renderConvert, mountConvert } from './views/convert';
import { mountDial, render as renderDial } from './views/dial';
import { mountFilters, render as renderFilters, updateGlobe } from './views/filters';
import { mountNow, refresh as refreshNow, tick } from './views/now';
import { mountShare, render as renderShare } from './views/share';
import { mountWeek, render as renderWeek } from './views/week';

const VIEWS: View[] = ['dial', 'week', 'convert'];

function renderChrome() {
  const t = strings[state.lang];
  document.documentElement.lang = state.lang === 'zh' ? 'zh-CN' : 'en';
  document.title = `${t.title} · ${t.tagline}`;
  $('#brand').textContent = t.title;
  $('#lang').textContent = t.langSwitch;
  $('#footer-text').textContent = t.footer;
  const about = $<HTMLAnchorElement>('#about-link');
  about.textContent = t.about;
  about.href = `about.html${state.lang !== browserLang() ? `?lang=${state.lang}` : ''}`;
  const themeBtn = $('#theme');
  themeBtn.innerHTML = themeIcon();
  const label = t.theme[currentTheme() === 'dark' ? 'light' : 'dark'];
  themeBtn.title = label;
  themeBtn.setAttribute('aria-label', label);
}

function renderTabs() {
  const t = strings[state.lang];
  $('#tabs').innerHTML = VIEWS.map(
    (v) => `<button role="tab" data-view="${v}" aria-selected="${state.view === v}">${esc(t.views[v])}</button>`,
  ).join('');
  for (const el of document.querySelectorAll<HTMLElement>('.view')) el.hidden = el.dataset.view !== state.view;
}

applyTheme();
init();
renderChrome();
renderTabs();
mountNow($('#now'));
mountDial($('#dial'));
mountWeek($('#week'));
mountConvert($('#convert'));
mountShare($('#share'));
mountFilters($('#filters'));
renderWeek();
renderConvert();

$('#lang').addEventListener('click', () => update({ lang: state.lang === 'zh' ? 'en' : 'zh' }));
$('#theme').addEventListener('click', () => {
  toggleTheme();
  renderChrome();
});
$('#tabs').addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('[data-view]');
  if (b) update({ view: b.dataset.view as View });
});
watchSystemTheme(renderChrome);

subscribe((s, prev) => {
  hidePopover(true);
  if (s.lang !== prev.lang) renderChrome();
  renderTabs();
  renderShare();
  refreshNow();
  renderFilters();
  updateGlobe();
  renderDial(s.me === prev.me && s.view === prev.view);
  renderWeek();
  renderConvert();
});

setInterval(tick, 1000);
setInterval(() => {
  refreshNow();
  renderWeek();
}, 60_000);
