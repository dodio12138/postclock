// Checks data/*.json: format, valid time zones, sources exist, no duplicate windows.
// Run: npm run validate
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = join(import.meta.dirname, '..', 'data');
const read = (f: string) => JSON.parse(readFileSync(join(dir, f), 'utf8'));
const errors: string[] = [];
const fail = (m: string) => errors.push(m);

const platforms: { id: string; group: string }[] = read('platforms.json');
const audiences: { id: string; tz: string }[] = read('audiences.json');
const sources: { id: number; url: string }[] = read('sources.json');
const pIds = new Set(platforms.map((p) => p.id));
const aIds = new Set(audiences.map((a) => a.id));
const sIds = new Set(sources.map((s) => s.id));

for (const a of audiences) {
  try {
    new Intl.DateTimeFormat('en', { timeZone: a.tz });
  } catch {
    fail(`audiences.json: ${a.id} has invalid time zone ${a.tz}`);
  }
}
for (const s of sources) if (!/^https?:\/\//.test(s.url)) fail(`sources.json: ${s.id} has no URL`);

const HM = /^([01]\d|2[0-3]):[0-5]\d$|^24:00$/;
const seen = new Map<string, string>();
for (const f of readdirSync(join(dir, 'windows'))) {
  const list = read(join('windows', f));
  if (!Array.isArray(list)) {
    fail(`${f}: must be an array`);
    continue;
  }
  list.forEach((w: Record<string, unknown>, i: number) => {
    const at = `windows/${f}[${i}]`;
    if (`${w.platform}.json` !== f) fail(`${at}: platform "${w.platform}" does not match file name`);
    if (!pIds.has(w.platform as string)) fail(`${at}: unknown platform ${w.platform}`);
    if (!aIds.has(w.audience as string)) fail(`${at}: unknown audience ${w.audience}`);
    if (!HM.test(String(w.from)) || w.from === '24:00') fail(`${at}: bad from ${w.from}`);
    if (!HM.test(String(w.to))) fail(`${at}: bad to ${w.to}`);
    if (w.from === w.to) fail(`${at}: empty window`);
    if (w.days !== undefined) {
      const d = w.days as number[];
      if (!Array.isArray(d) || !d.length || d.some((x) => !Number.isInteger(x) || x < 1 || x > 7)) fail(`${at}: days must be ISO weekdays 1–7`);
    }
    if (!['A', 'B', 'C'].includes(w.confidence as string)) fail(`${at}: confidence must be A, B or C`);
    if (!['post', 'launch', 'schedule'].includes(w.kind as string)) fail(`${at}: kind must be post, launch or schedule`);
    const src = w.sources as number[];
    if (!Array.isArray(src) || !src.length) fail(`${at}: needs at least one source`);
    else for (const s of src) if (!sIds.has(s)) fail(`${at}: source ${s} not in sources.json`);
    const key = JSON.stringify([w.platform, w.audience, w.days ?? null, w.from, w.to]);
    if (seen.has(key)) fail(`${at}: duplicates ${seen.get(key)}`);
    seen.set(key, at);
  });
}

if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log(`data ok: ${platforms.length} platforms, ${audiences.length} audiences, ${seen.size} windows, ${sources.length} sources`);
