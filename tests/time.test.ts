import { describe, expect, it } from 'vitest';
import { dayBounds, hm, instantOf, slotsFor, wallAt, type Window } from '../src/time';

const win = (p: Partial<Window>): Window => ({
  platform: 'x',
  audience: 'x',
  from: '09:00',
  to: '10:00',
  confidence: 'C',
  kind: 'post',
  sources: [],
  ...p,
});

const utc = (s: string) => Date.parse(s + 'Z');

describe('instantOf / wallAt', () => {
  it('round-trips a plain time', () => {
    const t = instantOf(2026, 12, 18, 9 * 60, 'Asia/Shanghai');
    expect(new Date(t).toISOString()).toBe('2026-12-18T01:00:00.000Z');
    expect(wallAt(t, 'Asia/Shanghai').hour).toBe(9);
  });

  it('resolves a spring-forward gap to after the gap', () => {
    // London jumps 01:00 → 02:00 on 2027-03-28
    const t = instantOf(2027, 3, 28, 90, 'Europe/London');
    expect(hm(t, 'Europe/London')).toBe('02:30');
  });

  it('has 23- and 25-hour days', () => {
    const spring = dayBounds(2027, 3, 28, 'Europe/London');
    expect((spring.end - spring.start) / 3_600_000).toBe(23);
    const autumn = dayBounds(2026, 10, 25, 'Europe/London');
    expect((autumn.end - autumn.start) / 3_600_000).toBe(25);
  });
});

describe('slotsFor', () => {
  it('Beijing 09:00 is London 01:00 in winter, 02:00 in summer', () => {
    const w = win({ from: '09:00', to: '11:00' });
    const [winter] = slotsFor(w, 'Asia/Shanghai', utc('2026-12-18T00:00'), utc('2026-12-18T12:00'));
    expect(hm(winter.start, 'Europe/London')).toBe('01:00');
    expect(hm(winter.end, 'Europe/London')).toBe('03:00');
    const [summer] = slotsFor(w, 'Asia/Shanghai', utc('2027-06-15T00:00'), utc('2027-06-15T12:00'));
    expect(hm(summer.start, 'Europe/London')).toBe('02:00');
  });

  it('US East 09:00 is London 14:00, except while DST is out of step', () => {
    const w = win({ from: '09:00', to: '13:00' });
    const at = (iso: string) =>
      hm(slotsFor(w, 'America/New_York', utc(iso), utc(iso) + 86_400_000)[0].start, 'Europe/London');
    expect(at('2027-03-10T00:00')).toBe('14:00'); // both on winter time
    expect(at('2027-03-16T00:00')).toBe('13:00'); // US on DST since 03-14, UK not yet
    expect(at('2027-03-24T00:00')).toBe('13:00');
    expect(at('2027-04-06T00:00')).toBe('14:00'); // both on summer time
    expect(at('2026-10-27T00:00')).toBe('13:00'); // UK back on GMT 10-25, US not until 11-01
    expect(at('2026-11-03T00:00')).toBe('14:00');
  });

  it('crosses midnight and changes the weekday: US East Sun 20–24 = London Mon 01–05', () => {
    const w = win({ days: [7], from: '20:00', to: '24:00' });
    const s = slotsFor(w, 'America/New_York', utc('2026-12-15T00:00'), utc('2026-12-22T00:00'));
    expect(s).toHaveLength(1);
    const start = wallAt(s[0].start, 'Europe/London');
    const end = wallAt(s[0].end, 'Europe/London');
    expect([start.weekday, start.hour]).toEqual([1, 1]);
    expect([end.weekday, end.hour]).toEqual([1, 5]);
  });

  it('accepts to < from as an overnight window', () => {
    const w = win({ from: '22:00', to: '02:00' });
    const [s] = slotsFor(w, 'UTC', utc('2026-12-18T12:00'), utc('2026-12-19T12:00'));
    expect((s.end - s.start) / 3_600_000).toBe(4);
  });

  it('days follow the audience date, not the user date', () => {
    // Show HN Monday 00:00 UTC = Sunday 19:00 in New York
    const w = win({ days: [1], from: '00:00', to: '01:00' });
    const [s] = slotsFor(w, 'UTC', utc('2026-12-14T00:00'), utc('2026-12-21T00:00'));
    expect(wallAt(s.start, 'America/New_York').weekday).toBe(7);
    expect(hm(s.start, 'America/New_York')).toBe('19:00');
  });

  it('works for half- and quarter-hour zones', () => {
    const w = win({ from: '09:00', to: '11:00' });
    const [s] = slotsFor(w, 'Asia/Shanghai', utc('2026-12-18T00:00'), utc('2026-12-18T12:00'));
    expect(hm(s.start, 'Asia/Kathmandu')).toBe('06:45'); // UTC+5:45
    expect(hm(s.start, 'America/St_Johns')).toBe('21:30'); // UTC−3:30
    expect(wallAt(s.start, 'America/St_Johns').day).toBe(17);
  });

  it('includes a window already running at the start of the range', () => {
    const w = win({ from: '23:00', to: '03:00' });
    const s = slotsFor(w, 'UTC', utc('2026-12-18T01:00'), utc('2026-12-18T02:00'));
    expect(s).toHaveLength(1);
    expect(new Date(s[0].start).toISOString()).toBe('2026-12-17T23:00:00.000Z');
  });

  it('returns every day in a week range', () => {
    const s = slotsFor(win({}), 'Asia/Shanghai', utc('2026-12-14T00:00'), utc('2026-12-21T00:00'));
    expect(s).toHaveLength(7);
  });
});
