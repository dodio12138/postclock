// Small orthographic globe beside the audience pills (lazy-loaded with its map data).
// Selected audiences are lit, the night side is shaded live, and you can drag to spin it.
import { geoCircle, geoContains, geoGraticule10, geoOrthographic, geoPath, type GeoPermissibleObjects } from 'd3-geo';
import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import type { Feature, Geometry } from 'geojson';
import world from 'world-atlas/countries-110m.json';
import { audiences, type Audience } from '../data';
import { coords, subsolarPoint } from '../geo';
import { strings } from '../i18n';
import { state, update } from '../state';
import { ease, esc, reducedMotion } from '../ui/dom';

// ISO 3166-1 alpha-2 → numeric, for the countries named in audiences.json.
const NUMERIC: Record<string, string> = {
  CN: '156', US: '840', CA: '124', GB: '826', IE: '372', DE: '276', FR: '250', IT: '380', ES: '724',
  NL: '528', PL: '616', AT: '040', CH: '756', BE: '056', JP: '392', KR: '410', BR: '076', IN: '356', AU: '036',
};

const SIZE = 200;
const R = 92;
const NS = 'http://www.w3.org/2000/svg';
const TURN_MS = 600;

type F = Feature<Geometry, { name: string }>;
const topo = world as unknown as Topology<{ countries: GeometryCollection<{ name: string }> }>;
const countries = (feature(topo, topo.objects.countries) as unknown as { features: F[] }).features;

const projection = geoOrthographic().scale(R).translate([SIZE / 2, SIZE / 2]).clipAngle(90).precision(0.5);
const path = geoPath(projection);
let rot: [number, number] = [0, -20];

let svg: SVGSVGElement;
let sphere: SVGPathElement;
let grat: SVGPathElement;
let night: SVGPathElement;
let marks: SVGGElement;
const countryEls = new Map<F, SVGPathElement>();
let anim = 0;
let lastAud: string[] = [];

/** Audiences a country belongs to (US is split east / west by longitude). */
function audiencesOf(f: F): Audience[] {
  return audiences.filter((a) => !a.hidden && a.countries.some((c) => NUMERIC[c] === f.id));
}

function pickAudience(f: F, lon: number): Audience | undefined {
  const list = audiencesOf(f);
  if (list.length <= 1) return list[0];
  return list.find((a) => (lon > -100 ? a.id === 'us-east' : a.id === 'us-west')) ?? list[0];
}

function el<K extends keyof SVGElementTagNameMap>(tag: K, cls: string): SVGElementTagNameMap[K] {
  const e = document.createElementNS(NS, tag);
  e.setAttribute('class', cls);
  return e;
}

export function mountGlobe(slot: HTMLElement) {
  svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${SIZE} ${SIZE}`);
  svg.setAttribute('class', 'globe');
  svg.setAttribute('role', 'img');
  sphere = el('path', 'g-sphere');
  grat = el('path', 'g-grat');
  const land = el('g', 'g-land');
  for (const f of countries) {
    const p = el('path', 'g-country');
    const t = document.createElementNS(NS, 'title');
    t.textContent = f.properties.name;
    p.append(t);
    land.append(p);
    countryEls.set(f, p);
  }
  night = el('path', 'g-night');
  marks = el('g', 'g-marks');
  const rim = el('circle', 'g-rim');
  rim.setAttribute('cx', String(SIZE / 2));
  rim.setAttribute('cy', String(SIZE / 2));
  rim.setAttribute('r', String(R));
  svg.append(sphere, grat, land, night, marks, rim);
  slot.replaceChildren(svg);

  const [lat, lon] = coords(state.me, Date.now());
  rot = [-lon, -Math.max(-50, Math.min(50, lat))];
  lastAud = [...state.aud];
  bindDrag();
  draw();
  setInterval(draw, 60_000); // terminator moves ~0.25° a minute
}

function bindDrag() {
  let start: { x: number; y: number; rot: [number, number]; moved: boolean } | null = null;
  svg.addEventListener('pointerdown', (e) => {
    cancelAnimationFrame(anim);
    svg.setPointerCapture(e.pointerId);
    start = { x: e.clientX, y: e.clientY, rot: [...rot], moved: false };
  });
  svg.addEventListener('pointermove', (e) => {
    if (!start) return;
    const k = 180 / (svg.getBoundingClientRect().width || SIZE); // full width ≈ half a turn
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (Math.hypot(dx, dy) > 3) start.moved = true;
    rot = [start.rot[0] + dx * k, Math.max(-70, Math.min(70, start.rot[1] - dy * k))];
    draw();
  });
  const end = (e: PointerEvent) => {
    if (start && !start.moved) click(e);
    start = null;
  };
  svg.addEventListener('pointerup', end);
  svg.addEventListener('pointercancel', () => (start = null));
}

function click(e: PointerEvent) {
  const r = svg.getBoundingClientRect();
  const p = projection.invert?.([((e.clientX - r.left) / r.width) * SIZE, ((e.clientY - r.top) / r.height) * SIZE]);
  if (!p) return;
  const hit = [...countryEls.keys()].find((f) => geoContains(f, p));
  const a = hit && pickAudience(hit, p[0]);
  if (!a) return;
  update({ aud: state.aud.includes(a.id) ? state.aud.filter((x) => x !== a.id) : [...state.aud, a.id] });
}

function draw() {
  projection.rotate(rot);
  sphere.setAttribute('d', path({ type: 'Sphere' } as GeoPermissibleObjects) ?? '');
  grat.setAttribute('d', path(geoGraticule10()) ?? '');
  const selected = new Set(state.aud);
  const t = strings[state.lang];
  for (const [f, p] of countryEls) {
    p.setAttribute('d', path(f) ?? '');
    const auds = audiencesOf(f);
    p.classList.toggle('on', auds.some((a) => selected.has(a.id)));
    p.classList.toggle('pickable', auds.length > 0);
  }
  const [slon, slat] = subsolarPoint(Date.now());
  night.setAttribute('d', path(geoCircle().center([slon + 180, -slat]).radius(90)()) ?? '');

  // Dots: you, and each selected audience's representative city.
  const dots: string[] = [];
  const dot = (lonlat: [number, number], cls: string, label: string) => {
    const visible = path({ type: 'Point', coordinates: lonlat });
    const xy = projection(lonlat);
    if (!visible || !xy) return;
    dots.push(`<circle class="${cls}" cx="${xy[0].toFixed(1)}" cy="${xy[1].toFixed(1)}" r="${cls === 'g-me' ? 4 : 2.6}"><title>${esc(label)}</title></circle>`);
  };
  for (const a of audiences.filter((x) => !x.hidden && selected.has(x.id))) {
    const [la, lo] = coords(a.tz, Date.now());
    dot([lo, la], 'g-aud', a.name[state.lang]);
  }
  const [mla, mlo] = coords(state.me, Date.now());
  dot([mlo, mla], 'g-me', t.youAreIn);
  marks.innerHTML = dots.join('');
}

/** Turn towards an audience that was just switched on. */
function turnTo(a: Audience) {
  const [lat, lon] = coords(a.tz, Date.now());
  const from: [number, number] = [...rot];
  let dl = -lon - from[0];
  dl = ((((dl + 180) % 360) + 360) % 360) - 180; // shortest way round
  const to: [number, number] = [from[0] + dl, -Math.max(-50, Math.min(50, lat))];
  cancelAnimationFrame(anim);
  if (reducedMotion()) {
    rot = to;
    draw();
    return;
  }
  const t0 = performance.now();
  const step = (now: number) => {
    const k = ease(Math.min(1, (now - t0) / TURN_MS));
    rot = [from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k];
    draw();
    if (k < 1) anim = requestAnimationFrame(step);
  };
  anim = requestAnimationFrame(step);
}

export function updateGlobe() {
  if (!svg) return;
  const added = state.aud.find((id) => !lastAud.includes(id));
  lastAud = [...state.aud];
  const a = added && audiences.find((x) => x.id === added);
  if (a && !a.hidden) turnTo(a);
  else draw();
}
