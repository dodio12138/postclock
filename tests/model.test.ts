import { describe, expect, it } from 'vitest';
import { allWindows, curveAt, curveMean, ESTIMATE_WEIGHT, occurrences, rampOf, strengthOf, visibleWindows, weekGrid } from '../src/model';
import type { Window } from '../src/time';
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
    // 13:00 only holds X's fade-in: it starts at the end of that hour.
    const x13 = grid[1][13].items.filter((o) => o.p.id === 'x');
    expect(x13.every((o) => o.start >= grid[1][13].end)).toBe(true);
  });

  it('weights by confidence and by how much of the hour is covered, fades included', () => {
    // Bilibili 10:00–10:30 Beijing (B, weight 2) covers half of London 02:00–03:00,
    // and its 30-minute fade-out fills the other half at a mean of 0.5;
    // V2EX 09:00–11:00 Beijing (C, weight 1) covers all of it on weekdays.
    const cell = grid[0][2];
    expect(cell.score).toBeCloseTo(2 * (0.5 + 0.5 * 0.5) + 1, 2);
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

describe('soft edges', () => {
  const w = (from: string, to: string, extra: Partial<Window> = {}): Window => ({
    platform: 'x', audience: 'uk', from, to, confidence: 'B', kind: 'post', sources: [1], ...extra,
  });

  it('ramps over half the window, clamped to 30–60 minutes', () => {
    expect(rampOf(w('09:00', '09:30'))).toEqual([30, 30]);
    expect(rampOf(w('09:00', '10:30'))).toEqual([45, 45]);
    expect(rampOf(w('09:00', '13:00'))).toEqual([60, 60]);
    expect(rampOf(w('22:00', '02:00'))).toEqual([60, 60]);
    expect(rampOf(w('09:00', '10:00', { ramp: [0, 120] }))).toEqual([0, 120]);
    expect(rampOf(w('09:00', '10:00', { ramp: 15 }))).toEqual([15, 15]);
  });

  it('rises smoothly to 1 in the window and back to 0', () => {
    const H = 3_600_000;
    const o = { start: 10 * H, end: 12 * H, rin: H, rout: H };
    expect(curveAt(o, 8.9 * H)).toBe(0);
    expect(curveAt(o, 9.5 * H)).toBeCloseTo(0.5);
    expect(curveAt(o, 9.25 * H)).toBeLessThan(0.25);
    expect(curveAt(o, 10 * H)).toBe(1);
    expect(curveAt(o, 11.99 * H)).toBe(1);
    expect(curveAt(o, 12.5 * H)).toBeCloseTo(0.5);
    expect(curveAt(o, 13 * H)).toBe(0);
    expect(curveMean(o, 9 * H, 10 * H)).toBeCloseTo(0.5, 1);
    // a hard edge
    expect(curveAt({ ...o, rin: 0 }, 9.99 * H)).toBe(0);
  });

  it('Product Hunt has no fade-in: before 00:01 PT is the day before', () => {
    const grid = weekGrid({ ...london, me: 'America/Los_Angeles', p: ['producthunt'], aud: ['us-west'] }, fri);
    expect(grid[1][23].score).toBe(0); // Tuesday 23:00 PT
    expect(grid[2][0].score).toBeGreaterThan(0);
    expect(grid[2][1].score).toBeGreaterThan(0); // fade-out
    expect(grid[2][1].score).toBeLessThan(grid[2][0].score);
  });

  it('heatmap hours next to a window get partial heat', () => {
    const grid = weekGrid({ ...london, p: ['x'], aud: ['us-east'] }, fri);
    const [before, inside] = [grid[1][13].score, grid[1][14].score];
    expect(before).toBeGreaterThan(0);
    expect(before).toBeLessThan(inside);
  });
});

describe('strength from signals', () => {
  const base: Window = { platform: 'x', audience: 'uk', from: '09:00', to: '10:00', confidence: 'B', kind: 'post', sources: [1] };
  it('is 1 for an overall recommendation', () => expect(strengthOf(base)).toBe(1));
  it('weights each metric by confidence; high competition counts against', () => {
    const s = strengthOf({
      ...base,
      signals: [
        { metric: 'online', level: 'high', confidence: 'A', sources: [1] },
        { metric: 'competition', level: 'high', confidence: 'C', sources: [1] },
      ],
    });
    expect(s).toBeCloseTo((3 * 1 + 1 * 0.35) / 4);
  });
});

describe('estimates for audiences without data', () => {
  const only = (p: string[], aud: string[]) => visibleWindows({ ...london, p, aud });

  it('fills itch for Central Europe from US East, in local time, rated C and weighted lower', () => {
    const ws = only(['itch'], ['eu-central']);
    expect(ws.length).toBeGreaterThan(0);
    const us = allWindows.find((w) => w.platform === 'itch' && w.audience === 'us-east' && !w.estimate)!;
    const eu = ws[0];
    expect(eu.estimate).toEqual({ from: 'us-east' });
    expect([eu.from, eu.to, eu.confidence]).toEqual([us.from, us.to, 'C']);
    expect(strengthOf(eu)).toBeCloseTo(ESTIMATE_WEIGHT);
    // 09:00 in Berlin, not 09:00 in New York
    const o = occurrences({ ...london, p: ['itch'], aud: ['eu-central'] }, Date.parse('2026-12-15T00:00:00Z'), Date.parse('2026-12-16T00:00:00Z'));
    expect(new Date(o[0].start).toISOString()).toBe('2026-12-15T08:00:00.000Z');
  });

  it('never estimates over measured data, nor for China-only platforms', () => {
    expect(only(['x'], ['us-east']).every((w) => !w.estimate)).toBe(true);
    expect(only(['v2ex', 'bilibili'], ['us-east', 'uk'])).toHaveLength(0);
    expect(only(['itch', 'x', 'instagram'], ['cn'])).toHaveLength(0); // blocked or barely used in China
  });

  it('shows platform-clock launches for any audience', () => {
    const ws = only(['producthunt', 'steam'], ['eu-central']);
    expect(ws.map((w) => w.platform).sort()).toEqual(['producthunt', 'steam']);
    expect(ws.every((w) => w.audience === 'us-west' && !w.estimate)).toBe(true);
  });
});
