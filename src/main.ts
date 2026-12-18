import './styles/main.css';
import { strings } from './i18n';
import { init, state, subscribe, update } from './state';
import { $ } from './ui/dom';
import { hidePopover } from './ui/popover';
import { mountDial, render as renderDial } from './views/dial';
import { mountFilters, render as renderFilters } from './views/filters';
import { mountNow, refresh as refreshNow, tick } from './views/now';

function renderChrome() {
  const t = strings[state.lang];
  document.documentElement.lang = state.lang === 'zh' ? 'zh-CN' : 'en';
  document.title = `${t.title} · ${t.tagline}`;
  $('#brand').textContent = t.title;
  $('#lang').textContent = t.langSwitch;
  $('#footer-text').textContent = t.footer;
}

init();
renderChrome();
mountNow($('#now'));
mountDial($('#dial'));
mountFilters($('#filters'));

$('#lang').addEventListener('click', () => update({ lang: state.lang === 'zh' ? 'en' : 'zh' }));

subscribe((s, prev) => {
  hidePopover(true);
  if (s.lang !== prev.lang) renderChrome();
  refreshNow();
  renderFilters();
  renderDial(s.me === prev.me);
});

setInterval(tick, 1000);
setInterval(refreshNow, 60_000);
