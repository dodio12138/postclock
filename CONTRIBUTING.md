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
- A new audience goes in `data/audiences.json` with one representative IANA time zone.
  Audiences without windows show "no data yet" in the app — that's where help is most welcome.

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
