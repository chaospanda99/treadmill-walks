import * as maplibregl from './maplibre-gl.mjs';
import { CITIES } from './walks.js';
import { classroom } from './class.js';

/* ---------- things you may want to tune ---------- */
const NATURAL_MPH = 3.0;   // treadmill speed at which the video plays at its real speed
const SKIP = 30;           // seconds for the left and right arrows
const INTRO = 75;          // most of these videos open with a preview montage, so a new walk starts after it
const FILL = 1.3;          // how much wider than 16:9 the video area may be before black bars are better than cropping. Try 2 on an ultrawide to always fill it
const STREET_ZOOM = 16.4;

const $ = id => document.getElementById(id);
const body = document.body;
const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const clock = s => { s = Math.floor(s); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s % 60).padStart(2, '0'); };
const length = s => { const m = Math.round(s / 60); return m < 60 ? m + 'm' : Math.floor(m / 60) + 'h ' + String(m % 60).padStart(2, '0') + 'm'; };

/* ---------- saved progress, kept in this browser ---------- */
const KEY = 'treadmill-walks';
let S = { mph: 3.0, mood: 'lively', sharp: true, muted: false, city: 'Tokyo', walks: {}, miles: {}, days: {}, mine: [] };
try { S = { ...S, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };
const today = () => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].join('-'); };

/* ---------- the library ---------- */
const TAGWORDS = { n: 'night', x: 'nightlife party going out', b: 'beach', f: 'fashion shopping style', r: 'rain rainy', s: 'snow snowy winter', c: 'christmas holidays' };
const MOODS = [['lively', 'Lively', 'bxf'], ['all', 'All', ''], ['beach', 'Beach', 'b'], ['night', 'Night', 'nx'], ['rain', 'Rain', 'r'], ['snow', 'Snow', 's']];
const toWalk = w => ({ id: w[0], label: w[1], secs: w[2], tags: w[3], by: w[4], at: w[5], mine: w[6] });
const cities = CITIES.map(c => ({ name: c[0], country: c[1], lat: c[2], lon: c[3], tz: c[4], walks: c[5].map(toWalk) }));
function addMine(m) {
  let c = cities.find(c => plain(c.name) === plain(m.city));
  if (!c) cities.push(c = { name: m.city, country: m.country || '', lat: m.lat, lon: m.lon, tz: null, walks: [], mine: true });
  if (!c.walks.some(w => w.id === m.id)) c.walks.unshift({ id: m.id, label: m.label, secs: S.walks[m.id]?.dur || 0, tags: '', by: '', mine: true });
  return c;
}
S.mine.forEach(addMine);
const broken = new Set();
const has = (w, tags) => !tags || [...tags].some(t => w.tags.includes(t));
const moodTags = () => MOODS.find(m => m[0] === S.mood)?.[2] ?? '';
const inMood = () => cities.filter(c => c.walks.some(w => !broken.has(w.id) && (has(w, moodTags()) || w.mine)));

let cur = cities.find(c => c.name === S.city) || cities[0];
let pick = 0, query = '', matches = [], list = [];

/* ---------- search ---------- */
const words = w => plain(w.label + ' ' + [...w.tags].map(t => TAGWORDS[t]).join(' '));
function search(q) {
  const s = plain(q.trim()); if (!s) return [];
  const parts = s.split(/\s+/);
  return cities.map(c => {
    const n = plain(c.name), k = plain(c.country); let r = 0;
    if (n.startsWith(s)) r = 100; else if (n.split(/[\s-]+/).some(p => p.startsWith(s))) r = 80;
    else if (k.startsWith(s)) r = 60;
    else {
      const all = n + ' ' + k;
      const best = Math.max(0, ...c.walks.map(w => { const t = (words(w) + ' ' + all).split(/[\s,]+/); return parts.every(p => t.some(x => x.startsWith(p))) ? 40 : 0; }));
      r = best;
    }
    return [r - (r === 40 ? 0 : 0), c];
  }).filter(x => x[0]).sort((a, b) => b[0] - a[0]).map(x => x[1]);
}
function order(c) {
  const t = moodTags(), q = plain(query.trim()).split(/\s+/).filter(Boolean);
  const cityHit = !q.length || plain(c.name + ' ' + c.country).includes(q.join(' '));
  const score = w => (w.mine ? 4 : 0) + (!cityHit && q.some(p => words(w).split(/[\s,]+/).some(x => x.startsWith(p))) ? 3 : 0) + (t && has(w, t) ? 2 : 0);
  return c.walks.filter(w => !broken.has(w.id)).map((w, i) => [score(w), i, w]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).map(x => x[2]).slice(0, 9);
}

/* ---------- sun, for local daylight and the night side of the globe ---------- */
const R = Math.PI / 180;
function sun(d = new Date()) {
  const n = d / 864e5 + 2440587.5 - 2451545, L = (280.46 + .9856474 * n) % 360, g = (357.528 + .9856003 * n) * R;
  const l = (L + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * R, e = 23.439 * R;
  const dec = Math.asin(Math.sin(e) * Math.sin(l)), ra = Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l)) / R;
  const gmst = (18.697374558 + 24.06570982441908 * n) % 24 * 15;
  return { dec, lon: ((ra - gmst) % 360 + 540) % 360 - 180 };
}
function sunUp(c) { const s = sun(), h = (c.lon - s.lon) * R; return Math.sin(c.lat * R) * Math.sin(s.dec) + Math.cos(c.lat * R) * Math.cos(s.dec) * Math.cos(h) > -.0145; }
function nightShape() {
  const s = sun(), pole = s.dec > 0 ? -90 : 90, ring = [];
  for (let x = -180; x <= 180; x += 3) ring.push([x, clamp(Math.atan(-Math.cos((x - s.lon) * R) / Math.tan(s.dec)) / R, -89, 89)]);
  return { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[...ring, [180, pole], [-180, pole], ring[0]]] } };
}
const localTime = c => c.tz ? new Date().toLocaleTimeString('en-US', { timeZone: c.tz, hour: 'numeric', minute: '2-digit' }).toLowerCase() : '';

/* ---------- the globe ---------- */
const road = (id, cls, min, w) => ({ id, type: 'line', source: 'om', 'source-layer': 'transportation', minzoom: min, filter: ['match', ['get', 'class'], cls, true, false], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#a9c0f7', 'line-width': ['interpolate', ['exponential', 1.6], ['zoom'], min, .4, 14, w, 18, w * 9] } });
const SIZE = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--size')) || 1; // set in style.css
const empty = { type: 'FeatureCollection', features: [] };
const style = {
  version: 8, projection: { type: 'globe' }, glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
  sources: { om: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' }, night: { type: 'geojson', data: nightShape() }, trail: { type: 'geojson', data: empty }, pins: { type: 'geojson', data: empty } },
  layers: [
    { id: 'land', type: 'background', paint: { 'background-color': ['interpolate', ['linear'], ['zoom'], 5, '#ffffff', 13, '#dfe8fd'] } },
    { id: 'park', type: 'fill', source: 'om', 'source-layer': 'park', minzoom: 9, paint: { 'fill-color': '#c6d7fb' } },
    { id: 'water', type: 'fill', source: 'om', 'source-layer': 'water', paint: { 'fill-color': '#0c3db4' } },
    { id: 'border', type: 'line', source: 'om', 'source-layer': 'boundary', filter: ['all', ['==', ['get', 'admin_level'], 2], ['!=', ['get', 'maritime'], 1]], maxzoom: 9, paint: { 'line-color': '#9db8f5', 'line-width': 1 } },
    road('small', ['minor', 'service', 'path', 'pedestrian', 'track'], 12, 1.4), road('mid', ['secondary', 'tertiary'], 9, 2.2), road('main', ['motorway', 'trunk', 'primary'], 6, 3),
    { id: 'towers', type: 'fill-extrusion', source: 'om', 'source-layer': 'building', minzoom: 13, paint: { 'fill-extrusion-color': ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 8], 0, '#ffffff', 60, '#dbe6ff', 200, '#7fa2f5'], 'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 13, 0, 14.5, ['coalesce', ['get', 'render_height'], 8]], 'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0], 'fill-extrusion-opacity': .95 } },
    { id: 'night', type: 'fill', source: 'night', maxzoom: 8, paint: { 'fill-color': '#0b2f96', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 5, .62, 8, 0], 'fill-antialias': false } },
    { id: 'trail', type: 'line', source: 'trail', maxzoom: 9, layout: { 'line-cap': 'round' }, paint: { 'line-color': '#ffd60a', 'line-width': 4, 'line-dasharray': [.1, 2.2] } },
    { id: 'pins', type: 'circle', source: 'pins', maxzoom: 11, paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 1, 3.5 * SIZE, 4, 7 * SIZE], 'circle-color': ['case', ['get', 'walked'], '#ffd60a', '#1450d2'], 'circle-stroke-width': 2.5, 'circle-stroke-color': ['case', ['get', 'walked'], '#061a52', '#ffffff'], 'circle-opacity': ['case', ['get', 'on'], 1, .25], 'circle-stroke-opacity': ['case', ['get', 'on'], 1, .25] } },
    { id: 'names', type: 'symbol', source: 'pins', maxzoom: 11, filter: ['all', ['get', 'on'], ['!', ['get', 'here']]], layout: { 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Bold'], 'text-size': 15 * SIZE, 'text-variable-anchor': ['left', 'right', 'top', 'bottom'], 'text-radial-offset': .8, 'text-justify': 'auto' }, paint: { 'text-color': '#061a52', 'text-halo-color': '#ffffff', 'text-halo-width': 2 } },
    { id: 'here', type: 'circle', source: 'pins', maxzoom: 11, filter: ['get', 'here'], paint: { 'circle-radius': 15 * SIZE, 'circle-color': '#ffd60a', 'circle-stroke-width': 5, 'circle-stroke-color': '#061a52' } },
  ],
};
let map = null, mapOK = false;
const views = () => innerWidth > 760 ? { left: $('panel').getBoundingClientRect().width, top: 0, right: 0, bottom: 0 } : { left: 0, top: 0, right: 0, bottom: innerHeight * .6 };
function gap(a, b) { const f = (a.lat - b.lat) * R / 2, g = (a.lon - b.lon) * R / 2; return 2 * Math.asin(Math.sqrt(Math.sin(f) ** 2 + Math.cos(a.lat * R) * Math.cos(b.lat * R) * Math.sin(g) ** 2)) / R; }
function seat(c) { // how close to stand: nearer where cities crowd together
  const near = cities.filter(o => o !== c).map(o => gap(c, o)).sort((a, b) => a - b)[2] || 30;
  const z = clamp(Math.log2(300 / clamp(near, 4, 60)) - 1.7, 2.1, 3.5) + Math.log2(clamp(innerHeight / 950, .7, 1.6));
  return { center: [c.lon, clamp(c.lat, -58, 66)], zoom: z + Math.log2(Math.cos(clamp(c.lat, -58, 66) * R)), pitch: 0, bearing: 0, padding: views() };
}
function pins() {
  if (!mapOK) return; const on = new Set(query ? matches : inMood());
  map.getSource('pins').setData({ type: 'FeatureCollection', features: cities.map((c, i) => ({ type: 'Feature', properties: { i, name: c.name, walked: !!S.miles[c.name], on: on.has(c), here: c === cur }, geometry: { type: 'Point', coordinates: [c.lon, c.lat] } })) });
}
function arc(a, b, n = 60) {
  const v = c => [Math.cos(c.lat * R) * Math.cos(c.lon * R), Math.cos(c.lat * R) * Math.sin(c.lon * R), Math.sin(c.lat * R)], p = v(a), q = v(b), w = gap(a, b) * R, out = []; let last = null;
  for (let i = 0; i <= n; i++) {
    const t = i / n, s = Math.sin((1 - t) * w) / Math.sin(w), u = Math.sin(t * w) / Math.sin(w), x = p.map((k, j) => k * s + q[j] * u);
    let lon = Math.atan2(x[1], x[0]) / R; if (last !== null) { while (lon - last > 180) lon -= 360; while (lon - last < -180) lon += 360; } last = lon;
    out.push([lon, Math.asin(clamp(x[2], -1, 1)) / R]);
  }
  return out;
}
let trailRun = 0;
function trail(a, b, ms) {
  if (!mapOK || still || gap(a, b) < 1) return; const run = ++trailRun, pts = arc(a, b), t0 = performance.now(), src = map.getSource('trail');
  const put = c => src.setData(c.length > 1 ? { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: c } } : empty);
  (function step(now) {
    if (run !== trailRun) return; const t = (now - t0) / ms;
    if (t < 1) put(pts.slice(0, Math.ceil(clamp(t, 0, 1) * pts.length)));
    else if (t < 2) put(pts.slice(Math.floor((t - 1) * pts.length))); else return put([]);
    requestAnimationFrame(step);
  })(t0);
}
try {
  map = new maplibregl.Map({ container: 'map', style, center: [cur.lon - 70, 12], zoom: 1.1, keyboard: false, attributionControl: { compact: false }, doubleClickZoom: false, maxPitch: 75 });
  map.on('load', () => { mapOK = true; pins(); $('map').classList.add('on'); if (body.dataset.mode === 'map') map.easeTo({ ...seat(cur), duration: still ? 0 : 2600 }); });
  for (const l of ['pins', 'names']) {
    map.on('click', l, e => { if (body.dataset.mode === 'map') { query = ''; go(cities[e.features[0].properties.i]); } });
    map.on('mouseenter', l, () => map.getCanvas().style.cursor = 'pointer'); map.on('mouseleave', l, () => map.getCanvas().style.cursor = '');
  }
  setInterval(() => { if (mapOK && body.dataset.mode === 'map') { map.getSource('night').setData(nightShape()); sub(); } }, 60000);
  addEventListener('resize', () => { if (mapOK && body.dataset.mode === 'map') map.jumpTo(seat(cur)); });
} catch (e) { console.warn('No map in this browser', e); map = null; }

/* ---------- the panel ---------- */
function sub() {
  if (query && !matches.length) return $('sub').textContent = 'Nothing on the map for that yet';
  const t = localTime(cur), extra = query && matches.length > 1 ? `. Match ${matches.indexOf(cur) + 1} of ${matches.length}, arrows for more` : '';
  $('sub').innerHTML = `<b>${esc(query ? cur.name + (cur.country && cur.country !== cur.name ? ', ' + cur.country : '') : cur.country)}</b>${t ? `, ${t}, ${sunUp(cur) ? 'daytime' : 'night'} there` : ''}${extra}`;
}
let frame = 0, heroId = '';
function hero() {
  const w = list[pick]; $('hero').style.display = w ? '' : 'none'; if (!w) return;
  const p = S.walks[w.id]; $('heroLabel').textContent = p?.t > 150 ? `Pick up where you left off, ${length(p.t)} in` : w.label;
  if (heroId !== w.id) { heroId = w.id; frame = 0; nextFrame(); }
}
function nextFrame() { // stills taken from the video itself, not its cover art
  if (!heroId || body.dataset.mode !== 'map') return;
  const id = heroId, a = $('heroA'), b = $('heroB'), [show, hide] = a.classList.contains('on') ? [b, a] : [a, b];
  const img = new Image(); img.onload = () => { if (id !== heroId) return; show.src = img.src; show.classList.add('on'); hide.classList.remove('on'); };
  img.onerror = () => { if (!img.src.includes('hqdefault')) img.src = `https://i.ytimg.com/vi/${id}/hqdefault.jpg`; };
  img.src = `https://i.ytimg.com/vi/${id}/maxres${frame % 3 + 1}.jpg`; frame++;
}
setInterval(nextFrame, 3200);
function draw() {
  $('moods').innerHTML = '<kbd>Tab</kbd>' + MOODS.map(m => `<button type="button" tabindex="-1" data-mood="${m[0]}" aria-pressed="${m[0] === S.mood}">${m[1]}</button>`).join('');
  const h = $('place'), none = query && !matches.length; h.textContent = query || cur.name; h.className = (query ? 'q ' : '') + ((query || cur.name).length > 11 ? 'long' : '');
  list = none ? [] : order(cur);
  const best = list.map((w, i) => [S.walks[w.id]?.last || 0, i]).filter(x => x[0] && !S.walks[list[x[1]].id].done).sort((a, b) => b[0] - a[0])[0];
  pick = best ? best[1] : 0;
  $('walks').innerHTML = none
    ? `<li class="none">Find one on YouTube, copy its link, then press + here to put it on your map.<button type="button" data-do="yt"><kbd>Enter</kbd> Search YouTube for 4K walks in ${esc(query)}</button></li>`
    : list.map((w, i) => {
      const p = S.walks[w.id], f = p && p.dur ? clamp(p.t / p.dur, 0, 1) : 0;
      return `<li class="${i === pick ? 'pick' : ''}"><button type="button" class="w" tabindex="-1" data-w="${i}"><kbd>${i + 1}</kbd><span class="n">${esc(w.label)}${p?.t > 150 ? `<span class="p"><i style="width:${f * 100}%"></i></span>` : ''}</span><span class="t">${w.secs ? length(w.secs) : ''}</span></button>${w.mine ? `<button type="button" class="x" tabindex="-1" data-drop="${esc(w.id)}">Remove</button>` : ''}</li>`;
    }).join('');
  sub(); hero(); stats(); pins();
  $('kLess').textContent = cls.progress() ? `Lessons, ${cls.progress()} of ${cls.total} done` : 'Lessons';
}
function stats() {
  const all = Object.values(S.miles).reduce((a, b) => a + b, 0), n = Object.keys(S.miles).length, d = S.days[today()] || 0;
  $('stats').innerHTML = `<b>${d.toFixed(2)}</b><span>miles today</span>` + (all > d + .005 ? `<span>${all.toFixed(1)} miles in ${n} ${n === 1 ? 'city' : 'cities'}</span>` : '');
}
function go(c, ms) {
  if (!c) return; const from = cur; cur = c; S.city = c.name; save(); draw();
  if (map && mapOK && from !== c) { const d = gap(from, c), t = still ? 0 : ms || clamp(420 + d * 9, 500, 1500); trail(from, c, t); map.easeTo({ ...seat(c), duration: t }); }
}
function hop(dx, dy) {
  if (query) { if (matches.length) go(matches[(matches.indexOf(cur) + (dx + -dy > 0 ? 1 : -1) + matches.length) % matches.length]); return; }
  let best = null, low = 1e9;
  for (const c of inMood()) {
    if (c === cur) continue;
    let x = c.lon - cur.lon; x = (x + 540) % 360 - 180; if (dx) x = dx > 0 && x < 0 ? x + 360 : dx < 0 && x > 0 ? x - 360 : x; // sideways always goes round the world
    x *= Math.cos((c.lat + cur.lat) / 2 * R); const y = c.lat - cur.lat, along = dx ? x * dx : y * dy, off = Math.abs(dx ? y : x);
    if (along < .4) continue; const cost = along + off * 2.1 + (off > along ? (off - along) * 4 : 0);
    if (dy && off > along * 4) continue;
    if (cost < low) low = cost, best = c;
  }
  best ? go(best) : say(dy > 0 ? 'Nothing further north' : 'Nothing further south', 1400);
}
function type(q) {
  query = q; matches = search(q); if (!q) return draw();
  if (matches.length && matches[0] !== cur) go(matches[0], 900); else draw();
}
function mood(m) { S.mood = m; query = ''; const ok = inMood(); save(); ok.includes(cur) ? draw() : go(ok.slice().sort((a, b) => gap(cur, a) - gap(cur, b))[0]); }
function surprise() { query = ''; const o = inMood().filter(c => c !== cur && gap(c, cur) > 15); go(o[Math.floor(Math.random() * o.length)], 2400); }
const running = () => [1, 3].includes(yt?.getPlayerState?.()); // playing, or loading and about to
let toastT; function say(t, ms = 3500) { $('toast').textContent = t; $('toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('on'), ms); }

/* ---------- the walk ---------- */
let yt = null, ready = null, now = null, playing = false, landed = false, miles = 0, secs = 0, tick = 0, stalls = [], quiet = 0;
const api = () => ready ||= new Promise((ok, no) => { window.onYouTubeIframeAPIReady = ok; const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; s.onerror = () => { ready = null; no(); }; document.head.append(s); });
api().catch(() => {});
const rate = () => clamp(Math.round(S.mph / NATURAL_MPH * 20) / 20, .25, 2);
function fit() { // drawing the player at 4K size and shrinking it is what makes YouTube send the 4K stream
  const f = $('stage').querySelector('iframe'); if (!f) return; const W = $('stage').clientWidth, H = $('stage').clientHeight, r = W / H / (16 / 9);
  const w = r > .6 && r < FILL ? Math.max(W, H * 16 / 9) : Math.min(W, H * 16 / 9), b = S.sharp ? Math.max(3840, w) : w, k = w / b;
  f.style.width = b + 'px'; f.style.height = b * 9 / 16 + 'px'; f.style.transform = `scale(${k}) translate(-50%,-50%)`;
}
addEventListener('resize', fit);
async function start(c, w) {
  if (!w) return; const jump = !now || now.c !== c; query = '';
  stuck = false; now = { c, w }; cur = c; S.city = c.name; landed = false; quiet = Date.now() + 9000; stalls = [];
  const lead = w.mine || w.secs < 1500 ? 0 : INTRO, p = S.walks[w.id] ||= { t: lead, dur: w.secs }; p.last = Date.now(); if (p.done) { p.t = lead; p.done = false; } save();
  $('wLabel').textContent = w.label; $('wPlace').textContent = where(); document.title = w.label + ', ' + c.name; bar();
  const [lat, lon] = w.at || [c.lat, c.lon];
  let dive = Promise.resolve();
  if (jump && map && mapOK) {
    body.dataset.mode = 'dive'; trailRun++; map.getSource('trail').setData(empty);
    const o = { center: [lon, lat], zoom: STREET_ZOOM, pitch: 66, bearing: -40 + Math.random() * 80, padding: { left: 0, top: 0, right: 0, bottom: 0 } };
    if (still) map.jumpTo(o); else dive = new Promise(ok => { map.flyTo({ ...o, duration: 5200, curve: 1.25, essential: true }); setTimeout(ok, 5300); });
  } else body.dataset.mode = 'walk';
  try { await api(); } catch { body.dataset.mode = 'map'; draw(); home(); return say('Could not reach YouTube. Check the internet connection and try again.', 6000); }
  if (now?.w !== w) return;
  const opt = { videoId: w.id, startSeconds: p.t > INTRO + 5 ? p.t - 3 : p.t };
  if (yt?.loadVideoById) { vol = volTo = 0; yt.setVolume(0); yt.loadVideoById(opt); }
  else yt = new YT.Player('yt', {
    videoId: w.id, width: '100%', height: '100%',
    playerVars: { autoplay: 1, controls: 0, disablekb: 1, fs: 0, rel: 0, playsinline: 1, iv_load_policy: 3, start: Math.floor(opt.startSeconds), origin: location.origin },
    events: { onReady: () => { fit(); yt.setVolume(0); S.muted ? yt.mute() : yt.unMute(); yt.playVideo(); }, onStateChange: state, onError: fail },
  });
  fit(); const begun = now; await dive;
  for (let i = 0; i < 40 && !playing && now === begun; i++) await new Promise(r => setTimeout(r, 200)); // hold over the streets until the picture is ready
  if (now !== begun) return; body.dataset.mode = 'walk'; landed = true; volume(1);
  if (!cls.live) setTimeout(() => { if (now && landed) cls.begin(); }, 3500);
}
let vol = 0, volTo = 0, talking = false; // the street drops back while the lesson is speaking
const volume = to => volTo = to ? (talking ? 24 : 100) : 0;
setInterval(() => { if (vol !== volTo) { vol += clamp(volTo - vol, -9, 5); yt?.setVolume?.(vol); } }, 60);
const where = () => { const t = now && localTime(now.c), q = QUAL[yt?.getPlaybackQuality?.()]; return now.c.name + (t ? `, ${t} there` : '') + (q ? `, in ${q}` : ''); };
function state(e) {
  const P = YT.PlayerState; playing = e.data === P.PLAYING;
  if (playing) { yt.unloadModule?.('captions'); yt.setPlaybackRate(rate()); const p = S.walks[now?.w.id]; if (p) p.dur = yt.getDuration() || p.dur; tick = performance.now(); }
  if (e.data === P.BUFFERING && Date.now() > quiet && S.sharp) {
    stalls = [...stalls.filter(t => Date.now() - t < 90000), Date.now()];
    if (stalls.length > 3) { S.sharp = false; fit(); stalls = []; say('The connection kept stalling, so I dropped out of 4K. Press Q to put it back.', 5000); }
  }
  if (e.data === P.ENDED && now) { S.walks[now.w.id].done = true; next(); }
  $('cPause').textContent = e.data === P.PAUSED ? 'Play' : 'Pause'; bar();
}
let tries = 0, misses = 0, stuck = false, smooth = 0;
function fail(e) {
  if (!now) return; const w = now.w;
  if ([2, 100, 101, 150].includes(e?.data)) { // really gone, or its owner turned embedding off
    broken.add(w.id); if (++misses > 3) return giveUp(); say(`${w.label} isn't available any more. Moving on to the next walk.`, 5000); return next();
  }
  if (++tries > 4) return giveUp(); // anything else is a hiccup, so pick up at the same spot
  if (tries === 2 && S.walks[w.id].t <= INTRO + 5) S.walks[w.id].t = 0;
  if (tries === 3 && S.sharp) { S.sharp = false; fit(); }
  setTimeout(() => now?.w === w && retry(), 500 * tries);
}
function retry() { stuck = false; quiet = Date.now() + 9000; const p = S.walks[now.w.id]; yt.loadVideoById({ videoId: now.w.id, startSeconds: Math.max(0, p.t) }); }
function giveUp() { stuck = true; playing = false; $('cPause').textContent = 'Play'; say('YouTube stopped sending the video. Check the connection, then press Space to try again.', 9000); }
function next() {
  const l = order(now.c), i = l.indexOf(now.w); keep();
  if (l[i + 1]) return start(now.c, l[i + 1]);
  const o = inMood().filter(c => c !== now.c).sort((a, b) => gap(now.c, a) - gap(now.c, b)); const c = o.find(c => !order(c).some(w => S.walks[w.id])) || o[0]; if (c) start(c, order(c)[0]);
}
function keep() { if (now && yt?.getCurrentTime) { const t = yt.getCurrentTime(), id = yt.getVideoData?.()?.video_id; if (t > 1 && id === now.w.id) S.walks[now.w.id].t = t; } save(); }
function home() { if (map && mapOK) still ? map.jumpTo(seat(cur)) : map.flyTo({ ...seat(cur), duration: 3600, curve: 1.25, essential: true }); }
function exit() {
  if (body.dataset.mode === 'map') return; cls.stop(); keep(); volume(0); setTimeout(() => { if (!now) yt?.pauseVideo?.(); }, 700); playing = false; now = null; stalls = [];
  body.dataset.mode = 'map'; document.title = 'Treadmill Walks'; draw(); home();
  if (miles >= .01) say(`Nice walk. ${miles.toFixed(2)} miles in ${clock(secs)}.`, 6000); miles = secs = 0;
}
let bigT; function big(t, ms = 900) { $('big').textContent = t; $('big').classList.add('on'); clearTimeout(bigT); bigT = setTimeout(() => $('big').classList.remove('on'), ms); }
function speed(d) { S.mph = clamp(Math.round((S.mph + d) * 10) / 10, .5, 6); yt?.setPlaybackRate?.(rate()); big(S.mph.toFixed(1) + ' mph'); save(); bar(); }
function skip(s) { if (!yt?.seekTo) return; quiet = Date.now() + 6000; const t = clamp(yt.getCurrentTime() + s, 0, yt.getDuration() - 2); yt.seekTo(t, true); big((s > 0 ? '+' : '−') + (Math.abs(s) >= 60 ? Math.abs(s) / 60 + ' min' : Math.abs(s) + ' sec'), 700); }
function jump(f) { if (yt?.seekTo) { quiet = Date.now() + 6000; yt.seekTo(yt.getDuration() * f, true); } }
const QUAL = { highres: '8K', hd2880: '5K', hd2160: '4K', hd1440: '1440p', hd1080: '1080p', hd720: '720p', large: '480p', medium: '360p', small: '240p', tiny: '144p' };
function bar() {
  $('wMiles').textContent = miles.toFixed(2); $('wTime').textContent = clock(secs); $('wSpeed').textContent = S.mph.toFixed(1); $('cMute').textContent = S.muted ? 'Unmute' : 'Mute';
  $('cClass').textContent = cls.live ? 'Class off' : 'Class on'; if (now) { const w = where(); if ($('wPlace').textContent !== w) $('wPlace').textContent = w; }
  if (yt?.getDuration) $('track').firstElementChild.style.width = clamp(yt.getCurrentTime() / (yt.getDuration() || 1), 0, 1) * 100 + '%';
}
let beat = 0;
setInterval(() => { // miles only count while the picture is moving
  if (!now || !landed) return; const t = performance.now(), d = Math.min((t - tick) / 1000, 3); tick = t;
  if (playing) {
    if (++smooth > 15) tries = misses = 0; if (yt.getCurrentTime() > 1) S.walks[now.w.id].t = yt.getCurrentTime();
    const m = d * S.mph / 3600, was = Math.floor(miles); miles += m; secs += d; S.miles[now.c.name] = (S.miles[now.c.name] || 0) + m; S.days[today()] = (S.days[today()] || 0) + m;
    if (Math.floor(miles) > was) big(`Mile ${Math.floor(miles)}`, 4000);
  }
  else smooth = 0;
  bar(); if (++beat % 5 === 0) keep();
}, 1000);
addEventListener('pagehide', keep);

const cls = classroom({ S, save, duck: on => { talking = on; if (landed && now) volume(1); }, layout: () => { fit(); setTimeout(fit, 750); }, big: t => big(t), miles: () => miles });

/* ---------- adding your own ---------- */
const ytId = s => (s.match(/(?:v=|youtu\.be\/|\/(?:embed|live|shorts)\/)([\w-]{11})/) || [])[1];
function openAdd(link = '') { $('aMsg').textContent = ''; $('aLink').value = link; $('aCity').value = matches.length || !query ? '' : query; $('aName').value = ''; $('add').showModal(); (link ? $('aCity') : $('aLink')).focus(); }
$('aNo').onclick = () => $('add').close();
$('add').querySelector('form').addEventListener('submit', async e => {
  e.preventDefault(); const id = ytId($('aLink').value), name = $('aCity').value.trim(); if (!id) return $('aMsg').textContent = "That doesn't look like a YouTube video link.";
  const m = { id, city: name, label: $('aName').value.trim() || 'My walk in ' + name }; let c = cities.find(c => plain(c.name) === plain(name));
  if (c) m.city = c.name; else {
    $('aMsg').textContent = 'Finding it on the map…';
    try { const r = (await (await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&accept-language=en&limit=1&q=' + encodeURIComponent(name))).json())[0]; if (!r) return $('aMsg').textContent = `I couldn't find ${name}. Try adding the country.`; m.lat = +r.lat; m.lon = +r.lon; m.country = r.address?.country || ''; }
    catch { return $('aMsg').textContent = 'The place lookup is not answering. Try again in a moment.'; }
  }
  S.mine = [...S.mine.filter(x => x.id !== id), m]; c = addMine(m); save(); $('add').close(); query = ''; matches = []; cur === c ? draw() : go(c); say(`Added to ${c.name}.`);
});
function drop(id) { S.mine = S.mine.filter(m => m.id !== id); for (const c of cities) c.walks = c.walks.filter(w => !(w.mine && w.id === id)); const i = cities.findIndex(c => c.mine && !c.walks.length); if (i >= 0) { const [g] = cities.splice(i, 1); if (g === cur) cur = cities[0]; } save(); draw(); home(); }

/* ---------- keyboard first, mouse as backup ---------- */
async function full() { try { if (document.fullscreenElement) await document.exitFullscreen(); else { await document.documentElement.requestFullscreen(); await navigator.keyboard?.lock?.(['Escape']); } } catch {} }
const DO = {
  surprise, full, exit, next: () => now && next(), add: () => openAdd(), pause: () => { if (stuck) { tries = misses = 0; cls.hold(false); return retry(); } const p = running(); p ? yt.pauseVideo() : yt?.playVideo?.(); cls.hold(p); },
  lesson: () => { cls.toggle(); bar(); }, lessons: () => { if (now && running()) DO.pause(); cls.openList(); }, back: () => { cls.jump(-1); resume(); }, ahead: () => { cls.jump(1); resume(); }, caps: () => cls.caps(),
  mute() { S.muted = !S.muted; S.muted ? yt?.mute?.() : yt?.unMute?.(); big(S.muted ? 'Muted' : 'Sound on'); save(); bar(); },
  sharp() { S.sharp = !S.sharp; quiet = Date.now() + 8000; fit(); big(S.sharp ? '4K' : 'Auto quality'); save(); },
  yt: () => open('https://www.youtube.com/results?search_query=' + encodeURIComponent(query + ' 4k walking tour'), '_blank'),
};
const resume = () => { if (now && !running()) yt?.playVideo?.(); $('board').classList.remove('held'); };
function choose(i) { const l = cls.choose(i); if (now) { cls.start(); resume(); } else { draw(); say(`${l.name} will play on your next walk. Pick a city and press Enter.`, 4500); } }
function shut() { $('toc').close(); if (now && !running()) DO.pause(); }
$('tocNo').onclick = shut; $('toc').addEventListener('cancel', e => { e.preventDefault(); shut(); });
addEventListener('keydown', e => {
  if ($('toc').open) {
    const f = { ArrowDown: () => cls.move(1), ArrowUp: () => cls.move(-1), Enter: () => choose(), Escape: shut, '/': shut, o: () => open(cls.link(), '_blank') }[e.key]; if (f && !e.ctrlKey && !e.metaKey) { e.preventDefault(); f(); } return;
  }
  if ($('add').open || e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key, stop = () => { e.preventDefault(); return true; };
  if (body.dataset.mode !== 'map') {
    if (k === 'Escape' || k === 'Backspace') return stop(), exit(); if (body.dataset.mode === 'dive') return stop();
    const f = { ' ': DO.pause, k: DO.pause, ArrowUp: () => speed(.1), ArrowDown: () => speed(-.1), ArrowLeft: () => skip(e.shiftKey ? -300 : -SKIP), ArrowRight: () => skip(e.shiftKey ? 300 : SKIP), n: DO.next, m: DO.mute, q: DO.sharp, f: full, l: DO.lesson, c: DO.caps, ',': DO.back, '.': DO.ahead, '/': DO.lessons, 1: () => cls.answer(0), 2: () => cls.answer(1), 3: () => cls.answer(2) }[k.length === 1 ? k.toLowerCase() : k];
    if (f) { stop(); if (!e.repeat || k.startsWith('Arrow')) f(); } return;
  }
  const a = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[k]; if (a) return stop(), hop(...a);
  if (k === 'Enter') return stop(), query && !matches.length ? DO.yt() : start(cur, list[pick]);
  if (k === 'Tab') { stop(); const i = MOODS.findIndex(m => m[0] === S.mood); return mood(MOODS[(i + (e.shiftKey ? MOODS.length - 1 : 1)) % MOODS.length][0]); }
  if (k === 'Escape') return stop(), type(''); if (k === 'Backspace') return stop(), type(query.slice(0, -1));
  if (k === '/') return stop(), DO.lessons(); if (k === '+' || k === '=') return stop(), openAdd(); if (k === '0') return stop(), surprise();
  if (/^[1-9]$/.test(k)) { stop(); if (list[k - 1]) start(cur, list[k - 1]); return; }
  if (k === ' ' && !query) return stop(), start(cur, list[pick]);
  if (k.length === 1 && /[\p{L} '-]/u.test(k)) { stop(); if (query.length < 24) type(query + k); }
});
addEventListener('click', e => {
  const t = e.target.closest('[data-do],[data-mood],[data-w],[data-drop],[data-ans],[data-lesson],#hero'); if (!t) return; t.blur?.();
  if (t.id === 'hero') start(cur, list[pick]); else if (t.dataset.do) DO[t.dataset.do](); else if (t.dataset.ans) cls.answer(+t.dataset.ans); else if (t.dataset.lesson) choose(+t.dataset.lesson); else if (t.dataset.mood) mood(t.dataset.mood); else if (t.dataset.drop) drop(t.dataset.drop); else start(cur, list[t.dataset.w]);
});
$('track').addEventListener('click', e => jump(e.clientX / $('track').clientWidth));
addEventListener('paste', e => { if ($('add').open || body.dataset.mode !== 'map') return; const s = e.clipboardData.getData('text'); if (ytId(s)) { e.preventDefault(); openAdd(s.trim()); } });
addEventListener('blur', () => setTimeout(() => { if (document.activeElement?.tagName === 'IFRAME') { document.activeElement.blur(); focus(); } }, 1500)); // clicking the video must not steal the keyboard
if (location.hostname === 'localhost') { const ping = () => fetch('ping').catch(() => {}); ping(); setInterval(ping, 30000); }

draw();
window.__walks = { S, cities, cls, get yt() { return yt; }, get map() { return map; }, go, hop, start, exit };
