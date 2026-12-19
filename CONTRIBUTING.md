# Contributing data / 补充数据

Postclock's posting windows live in `data/`. Every window needs a source link.
Postclock 的时段数据都在 `data/` 里，每条都必须带来源链接。

**Two ways to help / 两种方式：**

- **No code:** [open a "Suggest a posting window" issue](../../issues/new?template=data.yml) with the source link. A maintainer turns it into data.
  **不写代码：** 开一个「提供一个时段」issue，贴上来源链接，维护者来录入。
- **Pull request:** edit the JSON as below. CI checks the format, time zones, sources and overlaps, and posts a coverage table in the job summary.
  **提 PR：** 按下面的格式改 JSON。CI 会检查格式、时区、来源和重叠，并在 job summary 里给出覆盖表。

## Add a window / 加一个时段

1. Add the source to `data/sources.json` (next free `id`, `title`, `url`, `year`, `type`: `official` / `research` / `experience`, optional `sample`).
2. Add the window to `data/windows/<platform>.json`:

```json
{
  "platform": "x",
  "audience": "us-east",
  "days": [2, 3, 4],
  "from": "09:00",
  "to": "13:00",
  "confidence": "B",
  "kind": "post",
  "note": { "en": "Tue–Thu mornings", "zh": "周二到周四上午" },
  "sources": [10, 11, 12]
}
```

- **Times are in the audience's local time**, not yours. Postclock converts them, DST included.
  时间按**受众当地时间**写，不是你的时间。换算和夏令时由代码处理。
- `days`: ISO weekdays of the day the window *starts* (1 = Monday). Omit for every day.
- **Crossing midnight:** write it as one window with `to` earlier than `from` (e.g. `"from": "22:00", "to": "02:00"`), or end at `"24:00"`. Don't split it in two.
  跨午夜写成一条，`to` 早于 `from`，或用 `"24:00"` 结尾，不要拆成两条。
- `confidence`: `A` official or large-sample data · `B` industry consensus, sources differ · `C` rule of thumb or a single source.
- `kind`: `post` · `launch` (Show HN, Product Hunt, Steam) · `schedule` (the platform has scheduled publishing, so you need not be online).
- `ramp` (optional): minutes of fade-in before `from` and fade-out after `to`, one number or `[before, after]`, 0–180. Activity rarely switches on at the minute, so by default the app fades over half the window's length, clamped to 30–60 minutes. Set it only when a source says otherwise; use `0` for a real cliff (Product Hunt resets at 00:01 PT, so it has `[0, 120]`).
  时段边缘默认渐入渐出（窗口长度的一半，30–60 分钟）。只有来源说明边缘是硬的或更长时才写 `ramp`；真正的「准点」写 0。
- `signals` (optional): what the sources actually measured, one entry per metric. Leave it out when a source only says "post at X" — the window then counts as one overall recommendation at its `confidence`.
  来源分开测过才写 `signals`；只说「几点发」的，不写，按整体推荐算。
  ```json
  "signals": [
    { "metric": "online", "level": "high", "confidence": "A", "sources": [12] },
    { "metric": "competition", "level": "low", "confidence": "B", "sources": [27] }
  ]
  ```
  `metric`: `online` (people active) · `engagement` (likes, replies, upvotes per post) · `competition` (how many others post then; `high` counts against the window). `level`: `high` · `mid` · `low`. The app turns these into one 0–100% strength, each signal weighted by its confidence (A 3 · B 2 · C 1).
- A new audience goes in `data/audiences.json` with one representative IANA time zone.
  Audiences without windows show "no data yet" in the app — that's where help is most welcome.

## Add a special day / 加一个特殊日子

Big sales, festivals and public holidays live in `data/events.json`, one object per line:

```json
{ "id": "steam-summer-2027", "name": { "en": "Steam Summer Sale", "zh": "Steam 夏季特卖" }, "kind": "sale",
  "audiences": ["us-west"], "platforms": ["steam"], "from": "2027-06-24", "to": "2027-07-08", "sources": [74] }
```

- `kind`: `sale`, `fest` or `shopping` (competition is up) or `holiday` (the audience is off work).
- `from` / `to`: first and last day, inclusive, in the audience's local calendar. `time` (`"10:00"`) when the platform sets a start time.
- `platforms`: only for a platform's own event. It then shows whenever that platform is picked; `audiences` names the clock it runs on.
- Use the official announcement as the source (a government notice, Steamworks). Add next year's dates once they are published; past days drop off by themselves.

特殊日子在 `data/events.json`：日期按当地日历，平台活动按平台的时钟；来源用官方公告。

## Wanted / 最缺的数据

- **India / 印度** — only one small Instagram survey so far. Most "best time to post in India" pages just convert global studies to IST; we need India-specific data (YouTube, X, LinkedIn, ShareChat, Moj).
- **South Korea / 韩国** — nothing verifiable yet. Korean studies we found report usage but not hour of day (Opensurvey, Mobileindex, WiseApp). Instagram, YouTube, TikTok and Naver Blog data especially welcome.
- Global studies written in the poster's local time (Sprout, Buffer, Hootsuite global reports) don't count for a country unless they break it out by country.
  只按发帖人当地时间写的全球研究不算某个国家的数据，除非它按国家拆分。

- Two windows for the same platform and audience must not overlap (they'd be counted twice). Merge them, or split the days.
  同一平台、同一受众的两条时段不能重叠（热力图会重复计算），合并或按天拆开。

3. Run the checks / 跑一下检查：

```bash
npm run validate
npm test
```

## Licence / 许可

Code is MIT. Data in `data/` is CC BY 4.0: by contributing you agree to release it under that licence.
