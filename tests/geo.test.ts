import { describe, expect, it } from 'vitest';
import { subsolarPoint } from '../src/geo';

describe('subsolarPoint', () => {
  it('is near the Tropic of Cancer at noon UTC on the June solstice', () => {
    const [lon, lat] = subsolarPoint(Date.parse('2026-06-21T12:00:00Z'));
    expect(lat).toBeCloseTo(23.44, 0);
    expect(Math.abs(lon)).toBeLessThan(1.5);
  });

  it('is near the equator and 90°E at 06:00 UTC on the March equinox', () => {
    const [lon, lat] = subsolarPoint(Date.parse('2027-03-20T06:00:00Z'));
    expect(Math.abs(lat)).toBeLessThan(0.5);
    expect(lon).toBeGreaterThan(88);
    expect(lon).toBeLessThan(93);
  });

  it('is south in December', () => {
    const [, lat] = subsolarPoint(Date.parse('2026-12-21T12:00:00Z'));
    expect(lat).toBeCloseTo(-23.44, 0);
  });
});
