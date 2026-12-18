import { describe, expect, it } from 'vitest';
import { occurrences, weekGrid } from '../src/model';
import { dayBounds, dstMismatch, fmtHours } from '../src/time';
import type { State } from '../src/state';

const london: State = {
  me: 'Europe/London',
  meManual: false,
  aud: ['cn', 'us-east', 'us-west', 'uk'],
  p: ['v2ex', 'bilibili', 'xiaohongshu', 'douyin', 'x', 'bluesky', 'reddit', 'instagram', 'youtube', 'tiktok', 'hn', 'producthunt', 'steam', 'itch'],
  day: null,
  lang: 'en',
  view: 'week',
};

const fri = Date.parse('2026-12-18T17:38:00Z');

describe('weekGrid', () => {
  const grid = weekGrid(london, fri);

  it('is 7 × 24, Monday first', () => {
    expect(grid).toHaveLength(7);
    expect(grid.every((c) => c.length === 24)).toBe(true);
    expect(new Date(grid[0][0].start).toISOString()).toBe('2026-12-14T00:00:00.000Z');
  });

  it('agrees with the dial: each day holds exactly the dial’s occurrences', () => {
    for (let col = 0; col < 7; col++) {
      const { start, end } = { start: grid[col][0].start, end: grid[col][23].end };
      const dial = new Set(occurrences(london, start, end).map((o) => `${o.key}@${o.start}`));
      const week = new Set(grid[col].flatMap((c) => c.items.map((o) => `${o.key}@${o.start}`)));
      expect(week).toEqual(dial);
    }
  });

  it('puts X on Tuesday 14:00 London (09:00 New York)', () => {
    expect(grid[1][14].items.map((o) => o.p.id)).toContain('x');
    expect(grid[1][13].items.map((o) => o.p.id)).not.toContain('x');
  });

  it('weights by confidence and by how much of the hour is covered', () => {
    // Bilibili 10:00–10:30 Beijing (B, weight 2) covers half of London 02:00–03:00;
    // V2EX 09:00–11:00 Beijing (C, weight 1) covers all of it on weekdays.
    const cell = grid[0][2];
    expect(cell.score).toBeCloseTo(2 * 0.5 + 1);
  });

  it('ranks exactly three hottest cells', () => {
    const ranked = grid.flat().filter((c) => c.rank).sort((a, b) => a.rank - b.rank);
    expect(ranked.map((c) => c.rank)).toEqual([1, 2, 3]);
    const max = Math.max(...grid.flat().map((c) => c.score));
    expect(ranked[0].score).toBe(max);
  });

  it('handles a 25-hour day', () => {
    const g = weekGrid(london, Date.parse('2026-10-25T12:00:00Z')); // Sunday, clocks go back
    const sun = g[6];
    const b = dayBounds(2026, 10, 25, 'Europe/London');
    expect(sun[0].start).toBe(b.start);
    expect(sun[23].end).toBe(b.end);
  });
});

describe('dstMismatch', () => {
  it('flags the weeks when London and New York switch apart', () => {
    const m = dstMismatch('Europe/London', 'America/New_York', Date.parse('2027-03-20T12:00:00Z'));
    expect(m && fmtHours(m.now)).toBe('4');
    expect(m?.usual.map(fmtHours)).toEqual(['5']);
  });

  it('stays quiet in normal weeks and for zones without DST', () => {
    expect(dstMismatch('Europe/London', 'America/New_York', Date.parse('2027-06-20T12:00:00Z'))).toBeNull();
    expect(dstMismatch('Europe/London', 'Asia/Shanghai', Date.parse('2027-03-20T12:00:00Z'))).toBeNull();
  });

  it('formats odd offsets', () => {
    expect(fmtHours(-3.5 * 3_600_000)).toBe('−3:30');
    expect(fmtHours(5.75 * 3_600_000)).toBe('5:45');
  });
});
