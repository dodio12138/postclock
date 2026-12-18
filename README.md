# Postclock

[![The Postclock dial: the hand sweeps a London morning, and the rings reshape as audiences are added and removed](docs/dial.gif)](https://dodio12138.github.io/postclock/)

**[Open Postclock →](https://dodio12138.github.io/postclock/)** · [Method & sources](https://dodio12138.github.io/postclock/about.html)

**When to post, in your time zone.** Open it and it tells you which platforms are in a good posting window right now, when the next one starts, and draws the day as a 24-hour dial.

Best-time-to-post articles are written in the poster's local time. If you live in London and want Beijing or New York to see your post, you have to convert time zones, DST and weekdays yourself (Beijing Monday 09:00 = London Monday 01:00 = New York Sunday 20:00). Postclock does that for you.

- **Now** — what is live, how long is left, and a countdown to the next window.
- **Dial** — one circle is your local day; each ring is a platform; arc brightness is how reliable the advice is (A / B / C). Windows fade in and out instead of switching on and off.
- **Week** — a 7 × 24 heatmap of your local week; the three hottest hours are marked ①②③.
- **Convert** — "reach New York at Tue 09:00" → your time, and "if I post now" → everyone's time, with a warning in the weeks when DST is out of step.
- **Share image** — export the dial as a 1200 × 1200 PNG, ready for X.
- **Audience** — "where I am" and "who I want to reach" are separate choices: China, US East/West, UK, Central Europe, Japan, Korea, Brazil, India and eastern Australia.
- **Strength** — where sources say what they measured (people online, engagement, competition), each window gets a strength from those signals, weighted by how reliable each one is.
- **Estimates** — a platform with no data for an audience is not dropped: its best-known windows are moved to that audience's local time, drawn dashed and weighted lower, with that country's share of the platform's users next to them.
- **Globe** — a small draggable globe lights your audiences and shades the night side live.
- **Dark and light** — follows your system, or pick one.
- **Shareable** — every filter is in the URL; the recipient sees the same filters in *their* time zone.

No backend, no accounts, no tracking. Every window is labelled with its sources and confidence; C means rule of thumb. 79 windows from 73 sources, each one checked against what the source actually says.

```bash
npm install
npm run dev       # local dev server
npm test          # time-zone tests
npm run validate  # data checks
npm run build     # static site in dist/
```

Data: see [CONTRIBUTING.md](CONTRIBUTING.md) — or just [suggest a window](https://github.com/dodio12138/postclock/issues/new?template=data.yml) with a source link. Code MIT, data CC BY 4.0.

---

## 中文

**发帖时钟**：打开就告诉你，此刻哪些平台正在推荐时段、下一个好时段几点开始、还有多久，并把一天画成 24 小时表盘。还有一周热力图、时区换算器（夏令时不同步的那几周会提醒）、可直接发 X 的分享图，以及暗色和亮色两套主题。时段按受众当地时间存，按你所在的时区显示，夏令时自动处理。时段边缘渐入渐出；来源测了在线人数、互动还是竞争，就按这些信号算出时段强度。某个平台在某地没有数据时，按当地时间估算并画成虚线，旁边标出该地占这个平台用户的比例。每条时段都标可靠度和来源（79 个时段、73 个来源，逐条核对过）。

开发文档见 [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md)，补数据见 [CONTRIBUTING.md](CONTRIBUTING.md)。
