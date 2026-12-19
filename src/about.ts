// Docs page: method, confidence, coverage, every window and every source — all generated from data/.
import './styles/main.css';
import { effectOf, events } from './events';
import { audiences, composition, platformById, platforms, sources, windows, type Lang } from './data';
import { CONTRIBUTING_URL, ISSUE_URL, REPO_URL } from './config';
import { browserLang, strings } from './i18n';
import { allWindows, fmtDays } from './model';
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
    edgeTitle: '边缘和强度',
    edge: [
      '活跃不会准点开关。每条时段两边默认渐入渐出，长度是时段的一半，限制在 30–60 分钟；来源说边缘是硬的就写 0，比如 Product Hunt 00:01 PT 换榜，之前发就算前一天。表盘弧线两端、热力图的相邻小时和「正当时」的进度条都按这条曲线淡入淡出。',
      '「好不好」可以拆成三件事：<strong>在线人数</strong>（有多少人在）、<strong>互动率</strong>（每条帖子拿到多少赞和回复）、<strong>同时段竞争</strong>（多少人同时在发，越多越差）。来源分开测过的，每项各记来源和可靠度，再按可靠度加权（A 3 · B 2 · C 1）合成 0–100% 的强度。',
      '某个平台没有针对某地受众的数据时，用估算补上：人按当地作息上网，所以把模板受众（多数来自跨国汇总、按当地时间统计的研究）的时段搬到该地的当地时间，可靠度记 C、权重打七折，表盘上是虚线。只在中国用的平台不估算；Product Hunt 换榜、Steam 发布这类由平台时钟决定的时段，对所有受众都一样。',
      '目前大部分来源只给「几点发」的整体建议，没有分开测，这类时段按整体推荐算、强度 100%，弹窗里会写明。分指标的数据欢迎补充。',
    ],
    covTitle: '覆盖情况',
    covNote: '每格是该平台面向该受众的最高可靠度。「≈」没有本地数据，用估算；「⏱」时间由平台时钟决定，对所有受众一样；「·」没有数据也不估算（只在中国用的平台）。',
    estLegend: '估算',
    clockLegend: '平台时钟',
    wanted: '最缺',
    winTitle: '全部时段',
    when: '当地时间',
    measured: '来源测了什么',
    srcTitle: '全部来源',
    used: '被 {n} 条时段引用',
    sample: '样本 {n}',
    type: { official: '官方', research: '研究', experience: '经验' },
    evTitle: '特殊日子',
    evNote: '大促、节展和公共假期。表盘中间和一周视图的日期上会标出来：橙色是「竞争大」（特卖、节展、购物节），蓝色是「受众放假」。只做提醒，不改时段分数。日期按当地日历，平台活动按平台自己的时间。',
    evKinds: { sale: '特卖', fest: '节展', shopping: '购物节', holiday: '假期' } as Record<string, string>,
    compTitle: '用户组成',
    compNote: '各平台网页访问量排名前五的国家（Similarweb，只算网页、不算 App）。估算的时段会在弹窗里标出该地占比，占比很低时那个平台对该地受众本来就不重要。',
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
    edgeTitle: 'Edges and strength',
    edge: [
      "Activity doesn't switch on at the minute. Each window fades in before it starts and out after it ends, by default over half its length, clamped to 30–60 minutes; a source that says the edge is hard gets 0. Product Hunt, for one, resets at 00:01 PT, so launching earlier counts for the day before. The dial's arc ends, the heatmap's neighbouring hours and the Now bars all follow this curve.",
      'How good a window is can be split into three things: <strong>people online</strong>, <strong>engagement</strong> (likes and replies per post) and <strong>competing posts</strong> (how many others post then; more is worse). Where a source measured them separately, each gets its own sources and confidence, and they combine, weighted A 3 · B 2 · C 1, into a 0–100% strength.',
      "When a platform has no data for an audience, an estimate fills in. People keep to their local clock, so the template audience's windows (mostly from studies pooled across countries, in local time) move to that audience's local time, rated C and weighted at 70%, drawn dashed on the dial. Platforms used only in China get no estimates; windows set by the platform's own clock, such as Product Hunt's daily reset or Steam's release time, hold for every audience.",
      'Most sources so far only say when to post, without measuring these separately. Such windows count as one overall recommendation at 100% strength, and the popover says so. Per-metric data is welcome.',
    ],
    covTitle: 'Coverage',
    covNote: 'Each cell is the best confidence for that platform and audience. "≈": no local data, estimated; "⏱": set by the platform\'s clock, the same for everyone; "·": no data and no estimate (platforms used in China only).',
    estLegend: 'estimate',
    clockLegend: 'platform clock',
    wanted: 'wanted',
    winTitle: 'All windows',
    when: 'Local time',
    measured: 'What sources measured',
    srcTitle: 'All sources',
    used: 'cited by {n} window(s)',
    sample: 'sample {n}',
    type: { official: 'official', research: 'research', experience: 'practitioner' },
    evTitle: 'Special days',
    evNote: 'Big sales, festivals and public holidays. They are marked in the middle of the dial and on the week view\'s dates: amber means competition is up (sales, festivals, shopping days), blue means the audience is on holiday. They are reminders only and do not change window scores. Dates follow the local calendar; platform events follow the platform\'s clock.',
    evKinds: { sale: 'sale', fest: 'festival', shopping: 'shopping', holiday: 'holiday' } as Record<string, string>,
    compTitle: 'Who uses each platform',
    compNote: "Top 5 countries by each platform's web visits (Similarweb; web only, apps not counted). An estimated window's popover shows that audience's share; a tiny share means the platform matters little there anyway.",
    contribTitle: 'Contribute data',
    contrib: `Know when an audience is online? <a href="{issue}">Open an issue</a> with the source, or follow the <a href="{guide}">contributing guide</a> and send a pull request — CI checks the format, time zones, sources and overlaps. Code MIT, data CC BY 4.0. <a href="{repo}">GitHub repository</a>`,
  },
};

/** Regional-indicator flag for an ISO country code. */
const flagOf = (iso: string) => String.fromCodePoint(...[...iso].map((ch) => 0x1f1a5 + ch.charCodeAt(0)));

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
          const est = !best && allWindows.some((w) => w.estimate && w.platform === p.id && w.audience === a.id);
          const clock = !best && p.clock;
          return `<td>${best ? `<span class="conf conf-${best}">${best}</span>` : est ? `<span class="dot-empty" title="${esc(t.estLegend)}">≈</span>` : clock ? `<span class="dot-empty" title="${esc(t.clockLegend)}">⏱</span>` : '<span class="dot-empty">·</span>'}</td>`;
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
            <td class="muted">${w.note ? esc(w.note[lang]) : ''}</td>
            <td class="muted">${(w.signals ?? []).map((g) => `${esc(s.metrics[g.metric])} ${esc(s.levels[g.level])}`).join(' · ') || esc(s.metrics.overall)}</td><td>${src}</td></tr>`;
        })
        .join('');
      return `<h3>${a.flag} ${esc(a.name[lang])} <span class="muted">· ${esc(a.tz)}</span></h3>
        <div class="doc-scroll"><table class="wins"><thead><tr><th></th><th></th><th>${t.when}</th><th></th><th></th><th>${t.measured}</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`;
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
    <h2>${t.edgeTitle}</h2><ul>${t.edge.map((x) => `<li>${x}</li>`).join('')}</ul>
    <h2>${t.covTitle}</h2><p class="muted">${t.covNote}</p>${cov}
    <h2>${t.evTitle}</h2><p class="muted">${t.evNote}</p>
    <div class="doc-scroll"><table class="wins"><tbody>${events
      .filter((e) => e.to >= new Date().toISOString().slice(0, 10)) // past ones drop off
      .sort((a, b) => a.from.localeCompare(b.from))
      .map((e) => {
        const who = e.platforms
          ? e.platforms.map((p) => platformById.get(p)?.name[lang] ?? p).join(' · ')
          : e.audiences.map((a) => audiences.find((x) => x.id === a)?.flag ?? a).join(' ');
        const when = e.to === e.from ? e.from : `${e.from} – ${e.to.slice(5)}`;
        const src = e.sources.map((id) => sources.get(id)).filter((s) => !!s)
          .map((s) => `<a href="${esc(s.url)}" target="_blank" rel="noopener">[${s.id}]</a>`).join(' ');
        return `<tr class="ev-${effectOf(e.kind)}"><td class="num">${when}${e.time ? ` · ${e.time}` : ''}</td><td><span class="ev-dot" style="display:inline-block"></span> ${esc(e.name[lang])}</td><td class="muted">${t.evKinds[e.kind]}</td><td>${who}</td><td>${src}</td></tr>`;
      })
      .join('')}</tbody></table></div>
    <h2>${t.compTitle}</h2><p class="muted">${t.compNote}</p>
    <div class="doc-scroll"><table class="wins"><tbody>${platforms
      .filter((p) => composition[p.id])
      .map((p) => {
        const c = composition[p.id];
        const top = Object.entries(c.top).map(([k, v]) => `${flagOf(k)} ${v.toFixed(1)}%`).join(' · ');
        return `<tr><td style="--c: var(--g-${p.group})">${iconSvg(p.icon)} ${esc(p.name[lang])}</td><td class="muted">${top}</td><td><a href="${esc(c.url)}" target="_blank" rel="noopener">${esc(c.date)}</a></td></tr>`;
      })
      .join('')}</tbody></table></div>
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
