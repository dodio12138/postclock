# Source audit: what each source measured (2026-12-18)

Every cited source was opened and checked for what it actually measured: people **online**, **engagement** per post, or **competition** (how many others post). The results are in `data/windows/*.json` as `signals`. Each signal is rated no higher than its window's own confidence. Where two sources disagreed, the more cautious level was kept.

**Result:** 43 signals on 42 of 57 windows (33 engagement, 10 online). No source measured competition by hour, so no window has a competition signal yet. The other 15 windows rest on practitioner rules of thumb and stay "overall advice".

Rejected on review:
- Instagram Australia, "online": one brand's follower chart, with no data for the window's hours.
- Instagram Central Europe, competition: a global weekday/weekend posting share, not broken out by country or hour.

Fixed:
- Source 4 pointed at an unrelated Bilibili earnings note. It now points to the article quoting Bilibili's own video-podcast handbook (playback peaks on weekdays at 12:00 and 21–22; publish 2 hours earlier).
- Source 8's year was the URL's article id (2097). It was published in 2026.

## Windows the sources didn't fully support

### Fixed (2026-12-18)

| Window | Change | Why |
|---|---|---|
| bilibili China, 10:00–10:30 and 19:00–20:00 | Weekdays only | The handbook's 12:00 and 21–22 peaks are weekday peaks. |
| bilibili China, weekends | New: 08:00–09:00, B | The handbook's weekend peak is 10–11, and it says to publish 2 hours early. |
| x US East, Tue–Thu | 09:00–13:00 → 09:00–11:00 | Buffer and Hootsuite agree on 9–11. |
| x US East, Saturday | 09:00–12:00 → 08:00–10:00; source 14 (gone) → Hootsuite | Hootsuite gives Saturday 8–10. The other cited source gives no time. |
| x Central Europe | 22:00–24:00 → 22:00–23:00 | The data covers 22–23 only. |
| Japan: x, instagram, tiktok | B → C | All Japanese sources are guideline tables or unsourced claims. |
| x Japan, evening | 20:00–22:00 → 18:00–22:00 | Sources 44 and 46 both start at 18:00. |
| instagram Japan, weekday evening | 20:00–22:00 → 19:00–22:00 | Source 48 says 19–22. |
| instagram Japan, weekends | 10:00–11:00 → 09:00–12:00 | Sources 47 (9–11) and 48 (10–12). |
| steam, Mon/Wed 10–11 PT | A → B | Nothing measured; two sources agree on weekday mornings PT. |
| youtube Australia, 18–20 | Added "engagement low" (C, Agorapulse) | Agorapulse's data finds Australian YouTube engagement higher in the morning; the window's own source has no data. Shows at 35% strength. |

### Left as is

| Window | Why |
|---|---|
| youtube US East, weekdays 14–16; tiktok US East, weekdays 14–18 | Sources conflict, so they're already rated "medium" (65%). |
| youtube US East, Fri 16–18 | Supported for Shorts, which its note already says. |
| reddit US East, Tue/Wed 7–10 | Its only source has no method and gives both 7–9 and 7–10. Already C. |
| tiktok Japan, 21–23 | It's the overlap of all three sources (18–23, 21–23, 20–25). Now C. |
| itch | No source measured timing; already C, and its note says so. |
| instagram Central Europe, evenings | Backed by 900k French posts; the dissenting section's dataset is unidentified. |
| linkedin Central Europe, Tue–Fri 14–17 | Only Friday differs (13–16), and it overlaps. |

Unopenable: sources 5 (CAPTCHA), 6 (403), 7 (timeout), 14 (gone).

## Country coverage search (2026-12-18)

A search for time-of-day data specific to each missing platform × audience pair.

**Found and added:**
- **UK:** Sprout Social UK (230M+ UK engagements) for Instagram, Facebook, LinkedIn, TikTok and X, backed in part by Comscore's UK panel (via IAB UK) and Dash Social's UK brands. YouTube UK comes from one practitioner guide (C).
- **India, LinkedIn:** MagicPost, 220k Indian posts. Rated B because it is a single vendor.
- **Japan, Facebook:** comnico plus a 2015 Klout study (Tokyo).
- **Korea, YouTube:** Statistics Korea's 2024 time-use survey. It covers video watching in general, so it is rated C.

**Nothing exists** for US West on any platform: US studies pool local time across the country. There is also nothing for Central Europe on Bluesky, Reddit, TikTok or itch; Korea on X, Instagram, Facebook, TikTok, Reddit, Bluesky or LinkedIn; Brazil on Bluesky, Reddit, LinkedIn or YouTube; India on X, Facebook, YouTube, Reddit or Bluesky; Japan on Bluesky, Reddit, LinkedIn or itch; and Australia on Bluesky or Reddit. Korean market reports (Nasmedia, Opensurvey, Mezzomedia) keep their hourly breakdowns out of public summaries.

**Those pairs use estimates.** Each platform has a template audience (`template` in `platforms.json`). Its windows move to the other audience's local time, rated C, without the template's signals, and weighted at 70%. China gets no estimates, because most of these platforms are blocked or barely used there. Product Hunt and Steam are set by the platform for worldwide users (`clock`), so their windows show for every audience.

**User composition** (`data/composition.json`): each platform's top 5 countries by web visits, from Similarweb (Nov 2026). An estimate's popover shows the audience's share, or says it is below the fifth country's. Web traffic undercounts app-heavy platforms (Instagram, TikTok, Facebook).

Possible next steps: count hourly Bluesky posts by language from the public firehose (Japanese, Portuguese), and use Statistics Korea's raw time-use data for hourly social media use.
