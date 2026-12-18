# Source audit: what each source measured (2026-12-18)

Every cited source was opened and checked for what it actually measured: people **online**, **engagement** per post, or **competition** (how many others post). The results are in `data/windows/*.json` as `signals`. Each signal is rated no higher than its window's own confidence. Where two sources disagreed, the more cautious level was kept.

**Result:** 43 signals on 42 of 57 windows (33 engagement, 10 online). No source measured competition by hour, so no window has a competition signal yet. The other 15 windows rest on practitioner rules of thumb and stay "overall advice".

Rejected on review:
- Instagram Australia, "online": one brand's follower chart, with no data for the window's hours.
- Instagram Central Europe, competition: a global weekday/weekend posting share, not broken out by country or hour.

Fixed:
- Source 4 pointed at an unrelated Bilibili earnings note. It now points to the article quoting Bilibili's own video-podcast handbook (playback peaks on weekdays at 12:00 and 21–22; publish 2 hours earlier).
- Source 8's year was the URL's article id (2097). It was published in 2026.

## Windows the sources don't fully support

These windows were left unchanged. Each needs a decision or a better source.

| Window | Problem |
|---|---|
| youtube US East, weekdays 14–16 | SocialPilot says 2–4 PM is best; Buffer (1.8M videos) finds weekday early afternoons the weakest for long-form. Rated "medium". |
| tiktok US East, weekdays 14–18 | Hootsuite's Tuesday and Thursday peaks fall outside the window. Rated "medium". |
| youtube US East, Fri 16–18 | Buffer's Friday 4 p.m. peak is for Shorts only. |
| x US East, Sat 9–12 | Neither cited source supports it; one is gone (404). Hootsuite, which this window doesn't cite, gives Sat 8–10. |
| x US East, Tue–Thu 9–13 | Buffer and Hootsuite back 9–11; Sprout puts the peak at 12–18. |
| reddit US East, Tue/Wed 7–10 | Its only source has no method, and its own FAQ says 7–9. |
| bilibili China, 10:00–10:30 | Built on the weekday noon peak, but the window runs every day; it should probably be weekdays only. |
| Japan: x, instagram, tiktok, youtube | Every Japanese source is a guideline table or an unsourced claim. B confidence is too high. Ranges also differ (x: 7–8 / 12 / 18; tiktok 18–23; weekend instagram 9–11 or 10–12). |
| steam, Mon/Wed 10–11 PT, confidence A | Nothing measured backs the time. Steamworks only advises against weekend releases. |
| itch | No source measured timing. |
| youtube Australia, 18–20 | Agorapulse finds Australian YouTube engagement higher in the morning. |
| x Central Europe, 22–24 | Supported only for video posts and only until 23:00. Another section says mornings are best. |
| instagram Central Europe, evenings | Support comes mainly from France; another dataset favours 15:00 and 18:00 on weekdays. |
| linkedin Central Europe, Fri | Iconosquare's Friday peak is 13–16, not 14–17. |

Unopenable: sources 5 (CAPTCHA), 6 (403), 7 (timeout), 14 (gone).
