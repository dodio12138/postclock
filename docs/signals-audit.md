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
