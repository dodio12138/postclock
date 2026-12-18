// Docs page: method, confidence, coverage, every window and every source — all generated from data/.
import './styles/main.css';
import { audiences, platformById, platforms, sources, windows, type Lang } from './data';
import { CONTRIBUTING_URL, ISSUE_URL, REPO_URL } from './config';
import { browserLang, strings } from './i18n';
import { fmtDays } from './model';
import { esc } from './ui/dom';
import { iconSvg } from './ui/icons';
import { applyTheme } from './ui/theme';

const TEXT = {
  zh: {
    title: '方法与来源',
    back: '← 回到发帖时钟',
    lang: 'EN',
    intro: `发帖时钟把各平台「最佳发帖时间」换算成你所在的时区。每条时段都按<strong>受众当地时间</strong>存储，显示时再换算，所以夏令时、跨午夜、星期变化都自动正确。下面的一切都由仓库里的 <code>data/</code> 生成：共 {w} 条时段、{s} 个来源。`,
    howTitle: '怎么读',
    how: [
      '时段是<strong>起点，不是定律</strong>。你账号后台的「粉丝活跃时间」永远比通用建议准。',
      '全球研究（Sprout、Buffer、Hootsuite 的总报告）按发帖人当地时间写，只有按国家拆分过的才算某个国家的数据。',
      '一个时段属于一个受众：选「美东」只看面向美东的时段。Show HN 这类全球时段（UTC）总是显示。',
    ],
    confTitle: '可靠度',
    conf: { A: '平台官方数据，或样本很大的研究（约 10 万条帖子 / 账号以上）', B: '两个以上独立来源一致', C: '单一来源或经验之谈' },
    covTitle: '覆盖情况',
    covNote: '每格是该平台面向该受众的最高可靠度；「·」是还没有数据。',
    wanted: '最缺',
    winTitle: '全部时段',
    when: '当地时间',
    srcTitle: '全部来源',
    used: '被 {n} 条时段引用',
    sample: '样本 {n}',
    type: { official: '官方', research: '研究', experience: '经验' },
    contribTitle: '补充数据',
    contrib: `知道某个受众什么时候在线？<a href="{issue}">开一个 issue</a> 贴上来源就行，或者按 <a href="{guide}">贡献指南</a> 直接提 PR，CI 会自动检查格式、时区、来源和重叠。代码 MIT，数据 CC BY 4.0。<a href="{repo}">GitHub 仓库</a>`,
  },
  en: {
    title: 'Method & sources',
    back: '← Back to Postclock',
    lang: '中',
    intro: `Postclock converts "best time to post" advice into your time zone. Every window is stored in the <strong>audience's local time</strong> and converted when shown, so DST, midnight crossings and weekday shifts come out right. Everything below is generated from <code>data/</code> in the repository: {w} windows from {s} sources.`,
    howTitle: 'How to read it',
    how: [
      'Windows are a <strong>starting point, not a law</strong>. Your own account analytics will always beat generic advice.',
      "Global studies (Sprout, Buffer, Hootsuite overall reports) are written in the poster's local time; they only count for a country when they break that country out.",
      'Each window belongs to one audience: pick "US East" and you only see windows aimed at US East. Global windows such as Show HN (UTC) always show.',
    ],
    confTitle: 'Confidence',
    conf: { A: "Platform's own data, or a large study (roughly 100k+ posts or accounts)", B: 'Two or more independent sources agree', C: 'A single source or a rule of thumb' },
    covTitle: 'Coverage',
    covNote: 'Each cell is the best confidence for that platform and audience; "·" means no data yet.',
    wanted: 'wanted',
    winTitle: 'All windows',
    when: 'Local time',
    srcTitle: 'All sources',
    used: 'cited by {n} window(s)',
    sample: 'sample {n}',
    type: { official: 'official', research: 'research', experience: 'practitioner' },
    contribTitle: 'Contribute data',
    contrib: `Know when an audience is online? <a href="{issue}">Open an issue</a> with the source, or follow the <a href="{guide}">contributing guide</a> and send a pull request — CI checks the format, time zones, sources and overlaps. Code MIT, data CC BY 4.0. <a href="{repo}">GitHub repository</a>`,
  },
};

const q = new URLSearchParams(location.search);
let lang: Lang = q.get('lang') === 'en' || q.get('lang') === 'zh' ? (q.get('lang') as Lang) : browserLang();
const WANTED = new Set(audiences.filter((a) => !a.hidden && new Set(windows.filter((w) => w.audience === a.id).map((w) => w.platform)).size < 3).map((a) => a.id));

function render() {
  const t = TEXT[lang];
  const s = strings[lang];
  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
  document.title = `${s.title} · ${t.title}`;
  document.querySelector('#brand')!.textContent = s.title;
  document.querySelector('#lang')!.textContent = t.lang;
  const auds = audiences.filter((a) => !a.hidden || windows.some((w) => w.audience === a.id));

  const cov = `<div class="doc-scroll"><table class="cov">
    <thead><tr><th></th>${auds.map((a) => `<th title="${esc(a.tz)}"><span class="flag">${a.flag}</span><br>${esc(a.name[lang])}${WANTED.has(a.id) ? `<br><span class="wanted">${t.wanted}</span>` : ''}</th>`).join('')}</tr></thead>
    <tbody>${platforms
      .map((p) => {
        const cells = auds.map((a) => {
          const best = windows.filter((w) => w.platform === p.id && w.audience === a.id).map((w) => w.confidence).sort()[0];
          return `<td>${best ? `<span class="conf conf-${best}">${best}</span>` : '<span class="dot-empty">·</span>'}</td>`;
        });
        return `<tr><th style="--c: var(--g-${p.group})">${iconSvg(p.icon)} ${esc(p.name[lang])}</th>${cells.join('')}</tr>`;
      })
      .join('')}</tbody></table></div>`;

  const byAud = auds
    .map((a) => {
      const ws = windows.filter((w) => w.audience === a.id);
      if (!ws.length) return '';
      const rows = ws
        .map((w) => {
          const p = platformById.get(w.platform)!;
          const src = w.sources.map((id) => `<a href="#src-${id}">[${id}]</a>`).join(' ');
          return `<tr><td style="--c: var(--g-${p.group})">${iconSvg(p.icon)} ${esc(p.name[lang])}</td>
            <td>${esc(fmtDays(w.days, s))}</td><td class="num">${w.from}–${w.to}</td>
            <td><span class="conf conf-${w.confidence}">${w.confidence}</span></td>
            <td class="muted">${w.note ? esc(w.note[lang]) : ''}</td><td>${src}</td></tr>`;
        })
        .join('');
      return `<h3>${a.flag} ${esc(a.name[lang])} <span class="muted">· ${esc(a.tz)}</span></h3>
        <div class="doc-scroll"><table class="wins"><thead><tr><th></th><th></th><th>${t.when}</th><th></th><th></th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`;
    })
    .join('');

  const used = (id: number) => windows.filter((w) => w.sources.includes(id)).length;
  const srcs = [...sources.values()]
    .map(
      (x) => `<li id="src-${x.id}"><span class="num muted">[${x.id}]</span> <a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.title)}</a>
        <span class="muted">${[x.year, t.type[x.type], x.sample ? t.sample.replace('{n}', x.sample.toLocaleString(lang === 'zh' ? 'zh-CN' : 'en')) : '', used(x.id) ? t.used.replace('{n}', String(used(x.id))) : ''].filter(Boolean).join(' · ')}</span></li>`,
    )
    .join('');

  document.querySelector('#doc')!.innerHTML = `
    <p><a class="back" href="./${lang !== browserLang() ? `?lang=${lang}` : ''}">${t.back}</a></p>
    <h2>${t.title}</h2>
    <p class="lead">${t.intro.replace('{w}', String(windows.length)).replace('{s}', String(sources.size))}</p>
    <h2>${t.howTitle}</h2><ul>${t.how.map((x) => `<li>${x}</li>`).join('')}</ul>
    <h2>${t.confTitle}</h2>
    <dl class="confs">${(['A', 'B', 'C'] as const).map((c) => `<div><dt><span class="conf conf-${c}">${c}</span></dt><dd>${t.conf[c]}</dd></div>`).join('')}</dl>
    <h2>${t.covTitle}</h2><p class="muted">${t.covNote}</p>${cov}
    <h2 id="contribute">${t.contribTitle}</h2>
    <p>${t.contrib.replace('{issue}', ISSUE_URL).replace('{guide}', CONTRIBUTING_URL).replace('{repo}', REPO_URL)}</p>
    <h2>${t.winTitle}</h2>${byAud}
    <h2>${t.srcTitle}</h2><ol class="srcs">${srcs}</ol>`;
}

applyTheme();
render();
document.querySelector('#lang')!.addEventListener('click', () => {
  lang = lang === 'zh' ? 'en' : 'zh';
  render();
});
