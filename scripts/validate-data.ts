// Checks data/*.json: format, valid time zones, sources exist, no duplicate windows.
// Run: npm run validate
import { appendFileSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = join(import.meta.dirname, '..', 'data');
const read = (f: string) => JSON.parse(readFileSync(join(dir, f), 'utf8'));
const errors: string[] = [];
const fail = (m: string) => errors.push(m);

const platforms: { id: string; group: string; audience?: string; clock?: boolean; template?: string }[] = read('platforms.json');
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
const WEEK = 7 * 1440;
type Span = { at: string; key: string; spans: [number, number][]; w: Record<string, unknown> };
const all: Span[] = [];
const toMin = (hm: string) => {
  const [h, m] = hm.split(':').map(Number);
  return h * 60 + m;
};
/** Minutes-of-week intervals a window covers (audience local time), overnight and Sunday→Monday wrap included. */
function weekSpans(w: Record<string, unknown>): [number, number][] {
  const from = toMin(String(w.from));
  let to = toMin(String(w.to));
  if (to <= from) to += 1440;
  const days = (w.days as number[] | undefined) ?? [1, 2, 3, 4, 5, 6, 7];
  const out: [number, number][] = [];
  for (const d of days) {
    const a = (d - 1) * 1440 + from;
    const b = (d - 1) * 1440 + to;
    if (b <= WEEK) out.push([a, b]);
    else out.push([a, WEEK], [0, b - WEEK]);
  }
  return out;
}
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
    if (w.ramp !== undefined) {
      const r = Array.isArray(w.ramp) ? (w.ramp as unknown[]) : [w.ramp, w.ramp];
      if (r.length !== 2 || r.some((x) => !Number.isInteger(x) || (x as number) < 0 || (x as number) > 180))
        fail(`${at}: ramp must be minutes 0–180, or [before, after]`);
    }
    if (w.signals !== undefined) {
      const sg = w.signals as Record<string, unknown>[];
      if (!Array.isArray(sg) || !sg.length) fail(`${at}: signals must be a non-empty list (or leave it out)`);
      else
        sg.forEach((x, j) => {
          const sat = `${at}.signals[${j}]`;
          if (!['online', 'engagement', 'competition'].includes(x.metric as string)) fail(`${sat}: metric must be online, engagement or competition`);
          if (!['high', 'mid', 'low'].includes(x.level as string)) fail(`${sat}: level must be high, mid or low`);
          if (!['A', 'B', 'C'].includes(x.confidence as string)) fail(`${sat}: confidence must be A, B or C`);
          const ss = x.sources as number[];
          if (!Array.isArray(ss) || !ss.length) fail(`${sat}: needs at least one source`);
          else for (const s of ss) if (!sIds.has(s)) fail(`${sat}: source ${s} not in sources.json`);
          if (sg.findIndex((y) => y.metric === x.metric) !== j) fail(`${sat}: metric ${x.metric} listed twice`);
        });
    }
    const key = JSON.stringify([w.platform, w.audience, w.days ?? null, w.from, w.to]);
    if (seen.has(key)) fail(`${at}: duplicates ${seen.get(key)}`);
    seen.set(key, at);
    if (HM.test(String(w.from)) && HM.test(String(w.to))) all.push({ at, key: `${w.platform}|${w.audience}`, spans: weekSpans(w), w });
  });
}

// Overlapping windows for the same platform and audience would be counted twice in the heatmap: merge them instead.
for (let i = 0; i < all.length; i++) {
  for (let j = i + 1; j < all.length; j++) {
    const a = all[i];
    const b = all[j];
    if (a.key !== b.key) continue;
    const hit = a.spans.some(([a0, a1]) => b.spans.some(([b0, b1]) => a0 < b1 && b0 < a1));
    if (hit) fail(`${b.at}: overlaps ${a.at} (same platform and audience) — merge them or split the days`);
  }
}

// Estimate templates must be an audience with windows for that platform; home-only and clock platforms take none.
for (const p of platforms) {
  if (!p.template) continue;
  if (p.audience || p.clock) fail(`platforms.json ${p.id}: template makes no sense with audience or clock`);
  else if (!all.some((x) => x.key === `${p.id}|${p.template}`)) fail(`platforms.json ${p.id}: template ${p.template} has no windows`);
}

// Coverage table for the CI job summary: platforms × audiences, best confidence in each cell.
// Special days: data/events.json
const KINDS = ['sale', 'fest', 'shopping', 'holiday'];
const events: Record<string, unknown>[] = read('events.json');
const evIds = new Set<string>();
const isDate = (v: unknown) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) && new Date(`${v}T00:00:00Z`).toISOString().startsWith(v);
for (const e of events) {
  const at = `events.json: ${e.id}`;
  if (typeof e.id !== 'string' || !e.id) fail('events.json: an event has no id');
  else if (evIds.has(e.id)) fail(`${at}: duplicate id`);
  else evIds.add(e.id);
  const name = e.name as Record<string, string> | undefined;
  if (!name?.en || !name?.zh) fail(`${at}: name needs en and zh`);
  if (!KINDS.includes(e.kind as string)) fail(`${at}: kind must be one of ${KINDS.join(', ')}`);
  if (!isDate(e.from) || !isDate(e.to)) fail(`${at}: from and to must be YYYY-MM-DD dates`);
  else if ((e.to as string) < (e.from as string)) fail(`${at}: to is before from`);
  if (e.time !== undefined && !/^([01]\d|2[0-3]):[0-5]\d$/.test(e.time as string)) fail(`${at}: time must be HH:MM`);
  const au = e.audiences as string[] | undefined;
  if (!Array.isArray(au) || !au.length) fail(`${at}: needs audiences`);
  else for (const a of au) if (!aIds.has(a)) fail(`${at}: unknown audience ${a}`);
  if (e.platforms !== undefined) {
    const ps = e.platforms as string[];
    if (!Array.isArray(ps) || !ps.length) fail(`${at}: platforms must be a non-empty list`);
    else for (const x of ps) if (!pIds.has(x)) fail(`${at}: unknown platform ${x}`);
  }
  const ss = e.sources as number[] | undefined;
  if (!Array.isArray(ss) || !ss.length) fail(`${at}: needs at least one source`);
  else for (const x of ss) if (!sIds.has(x)) fail(`${at}: source ${x} not in sources.json`);
}

const summary = process.env.GITHUB_STEP_SUMMARY;
if (summary) {
  const auds = audiences.filter((a) => a.id !== 'global').map((a) => a.id);
  const best = (p: string, a: string) =>
    all.filter((x) => x.key === `${p}|${a}`).map((x) => String(x.w.confidence)).sort()[0] ?? '';
  const rows = platforms
    .map((p) => `| ${p.id} | ${auds.map((a) => best(p.id, a) || '·').join(' | ')} |`)
    .join('\n');
  appendFileSync(
    summary,
    `### Data coverage\n\nBest confidence per platform and audience (· = no data).\n\n| | ${auds.join(' | ')} |\n|---|${auds.map(() => '---').join('|')}|\n${rows}\n\n` +
      (errors.length ? `### ❌ ${errors.length} problem(s)\n\n${errors.map((e) => `- ${e}`).join('\n')}\n` : '✅ Data checks passed.\n'),
  );
}

if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log(`data ok: ${platforms.length} platforms, ${audiences.length} audiences, ${seen.size} windows, ${events.length} special days, ${sources.length} sources`);
