import { describe, expect, it } from 'vitest';
import { audiences, sources, windows } from '../src/data';

// v0.3 bar from docs/DEVELOPMENT.md: each new audience has sourced windows on ≥ 3 platforms.
const MEETS_BAR = ['jp', 'eu-central', 'br', 'au-east', 'uk'];
// Searched for and not found yet (see CONTRIBUTING): shown as partial / "no data yet" in the app.
const KNOWN_GAPS = ['in', 'kr'];

const platformsFor = (a: string) => new Set(windows.filter((w) => w.audience === a).map((w) => w.platform));

describe('data coverage', () => {
  it.each(MEETS_BAR)('%s has sourced windows on at least 3 platforms', (a) => {
    expect(platformsFor(a).size).toBeGreaterThanOrEqual(3);
  });

  it('lists every audience either as meeting the bar, a known gap, or an original v0.1 audience', () => {
    const v01 = ['cn', 'us-east', 'us-west', 'uk', 'global'];
    for (const a of audiences) expect([...MEETS_BAR, ...KNOWN_GAPS, ...v01]).toContain(a.id);
  });

  it('cites a known source on every window', () => {
    for (const w of windows) {
      expect(w.sources.length).toBeGreaterThan(0);
      for (const s of w.sources) expect(sources.has(s)).toBe(true);
    }
  });
});
