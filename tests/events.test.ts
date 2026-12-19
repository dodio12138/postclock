import { describe, expect, it } from 'vitest';
import { eventsIn, spanOf, type SpecialDay } from '../src/events';
import { audienceById } from '../src/data';
import { dayBounds } from '../src/time';

const xmas: SpecialDay = { id: 'x', name: { en: 'Christmas', zh: '圣诞节' }, kind: 'holiday', audiences: ['uk'], from: '2026-12-25', to: '2026-12-25', sources: [1] };
const sale: SpecialDay = { id: 's', name: { en: 'Sale', zh: '特卖' }, kind: 'sale', audiences: ['us-west'], platforms: ['steam'], from: '2026-12-18', to: '2027-01-04', time: '10:00', sources: [1] };
const day = (iso: string, tz: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return dayBounds(y, m, d, tz);
};

describe('special days', () => {
  it('runs in the audience\'s own calendar', () => {
    const sp = spanOf(xmas, audienceById.get('uk')!);
    expect(new Date(sp.start).toISOString()).toBe('2026-12-25T00:00:00.000Z');
    expect(new Date(sp.end).toISOString()).toBe('2026-12-26T00:00:00.000Z');
  });

  it('touches two Tokyo days, because London\'s Christmas ends at 09:00 on the 26th there', () => {
    const s = { aud: ['uk'], p: [] };
    const hit = (iso: string) => eventsIn(s, day(iso, 'Asia/Tokyo').start, day(iso, 'Asia/Tokyo').end, [xmas]).length;
    expect([hit('2026-12-24'), hit('2026-12-25'), hit('2026-12-26'), hit('2026-12-27')]).toEqual([0, 1, 1, 0]);
  });

  it('shows a holiday only for picked audiences', () => {
    const b = day('2026-12-25', 'Europe/London');
    expect(eventsIn({ aud: ['us-east'], p: [] }, b.start, b.end, [xmas])).toHaveLength(0);
  });

  it('shows a platform event whenever the platform is picked, from its start time', () => {
    const s = { aud: ['cn'], p: ['steam'] };
    expect(eventsIn({ aud: ['cn'], p: ['x'] }, 0, 4e12, [sale])).toHaveLength(0);
    const [h] = eventsIn(s, 0, 4e12, [sale]);
    expect(new Date(h.start).toISOString()).toBe('2026-12-18T18:00:00.000Z'); // 10:00 PT
    expect(new Date(h.end).toISOString()).toBe('2027-01-05T08:00:00.000Z');
  });
});

describe('the special-day data', () => {
  it('has the Steam Winter Sale on 19 Dec 2026 for anyone with Steam picked', () => {
    const b = day('2026-12-19', 'Europe/London');
    expect(eventsIn({ aud: [], p: ['steam'] }, b.start, b.end).map((h) => h.e.id)).toContain('steam-winter-2026');
  });

  it('has Chinese New Year 2027 only for a China audience', () => {
    const b = day('2027-02-08', 'Asia/Shanghai');
    expect(eventsIn({ aud: ['cn'], p: [] }, b.start, b.end).map((h) => h.e.id)).toContain('cn-spring-festival-2027');
    expect(eventsIn({ aud: ['uk'], p: [] }, b.start, b.end).map((h) => h.e.id)).not.toContain('cn-spring-festival-2027');
  });
});
