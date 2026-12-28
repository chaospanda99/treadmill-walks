// The classroom. Speaks the lessons, fills the board, asks the questions, and remembers where you stopped.
import { LESSONS } from './lessons.js';
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

/* ---------- drawings for the board ---------- */
const svg = (h, s) => `<svg viewBox="0 0 400 ${h}" role="img">${s}</svg>`;
const T = (x, y, t, c = '', a = 'middle') => `<text x="${x}" y="${y}" text-anchor="${a}" class="${c}">${esc(t)}</text>`;
const dots = (cx, cy, c, n = 11) => Array.from({ length: n }, (_, i) => { const a = i * 2.4, r = 9 * Math.sqrt(i); return `<circle cx="${cx + Math.cos(a) * r * 1.5}" cy="${cy + Math.sin(a) * r}" r="6" class="${c}"/>`; }).join('');
const arrow = (x1, y1, x2, y2, c = 'go') => { const a = Math.atan2(y2 - y1, x2 - x1), p = d => `${x2 - 15 * Math.cos(a + d)},${y2 - 15 * Math.sin(a + d)}`; return `<line x1="${x1}" y1="${y1}" x2="${x2 - 9 * Math.cos(a)}" y2="${y2 - 9 * Math.sin(a)}" class="ln ${c}"/><polygon points="${x2},${y2} ${p(.5)} ${p(-.5)}" class="hd ${c}"/>`; };
const FIG = {
  stack: (...r) => `<dl class="stack">${r.map(x => `<div><dt>${esc(x[0])}</dt><dd>${esc(x[1])}</dd></div>`).join('')}</dl>`,
  bars: (...r) => r.map(x => `<div class="hb"><span>${esc(x[0])}</span><i style="width:${x[1] * .62}%"></i><b>${x[1]}</b></div>`).join(''),
  next: (w, c) => `<div class="toks">${w.map(x => `<span>${esc(x)}</span>`).join('')}<span class="q">?</span></div>` + c.map(x => `<div class="hb"><span>${esc(x[0])}</span><i style="width:${x[1] * .72}%"></i></div>`).join('') + '<small>An example. Longer means more likely.</small>',
  swap: (...r) => r.map(x => `<div class="sw"><span>${esc(x[0])}</span><b>${esc(x[1])}</b></div>`).join(''),
  grid: (w, on, n) => { const cw = 400 / w.length; let s = ''; for (let l = 0; l < n; l++) w.forEach((_, c) => { const hit = on.some(o => o[0] === l && o[1] === c); s += `<rect x="${c * cw + 4}" y="${(n - 1 - l) * 30 + 2}" width="${cw - 8}" height="24" rx="5" class="${hit ? 'on' : 'off'}"/>`; }); w.forEach((t, c) => { s += T(c * cw + cw / 2, n * 30 + 20, t); }); return svg(n * 30 + 30, s) + '<small>Words along the bottom, layers going up.</small>'; },
  ring: (...d) => { const p = i => { const a = i / 7 * 2 * Math.PI - Math.PI / 2; return [200 + 88 * Math.cos(a), 118 + 88 * Math.sin(a)]; }; const [a, b] = [p(1), p(4)]; return svg(236, `<circle cx="200" cy="118" r="88" class="ln thin"/><path d="M${a} A88 88 0 0 1 ${b}" class="ln go"/><line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" class="ln no"/>` + d.map((t, i) => { const [x, y] = p(i), k = 1.27; return `<circle cx="${x}" cy="${y}" r="9" class="on"/>` + T(200 + (x - 200) * k, 124 + (y - 118) * k * .98, t); }).join('')); },
  dots: () => svg(170, dots(110, 78, 'on') + dots(290, 78, 'yo') + T(110, 160, 'into French') + T(290, 160, 'into Spanish')),
  steer: () => svg(170, dots(95, 78, 'off') + dots(305, 78, 'on') + arrow(110, 78, 292, 78) + T(95, 160, 'English') + T(305, 160, 'French')),
  dag: () => { const b = (x, y, t, c = 'off') => `<rect x="${x - 44}" y="${y - 20}" width="88" height="40" rx="8" class="${c}"/>` + T(x, y + 7, t, c === 'on' ? 'w' : ''); return svg(232, arrow(50, 190, 88, 134, 'dk') + arrow(150, 190, 112, 134, 'dk') + arrow(250, 190, 288, 134, 'dk') + arrow(350, 190, 312, 134, 'dk') + arrow(100, 94, 176, 44, 'dk') + arrow(300, 94, 224, 44, 'dk') + b(200, 24, 'yes / no', 'on') + b(100, 114, 'same?', 'yo') + b(300, 114, 'same?', 'yo') + ['A', 'A', 'B', 'B'].map((t, i) => b(50 + i * 100, 210, t)).join('')); },
  patch: () => { const row = (y, n, f, out, t) => T(0, y + 25, t, 'dim', 'start') + n.map((v, i) => `<rect x="${92 + i * 52}" y="${y}" width="46" height="38" rx="7" class="${f(i)}"/>`).join('') + T(330, y + 26, '→') + T(372, y + 27, out, 'big'); return svg(150, row(4, [0, 0, 0, 0], i => i > 1 ? 'yo' : 'off', '7', 'base') + row(104, [0, 0, 0, 0], i => i > 1 ? 'yo' : 'on', '7', 'source') + arrow(219, 100, 219, 46) + arrow(271, 100, 271, 46)) + '<small>Base has 1 and 3, source has 2 and 7. Two neurons are pasted in, and 3 becomes 7.</small>'; },
  commute: () => { const b = (x, y, t, c) => `<rect x="${x - 78}" y="${y - 24}" width="156" height="48" rx="8" class="${c}"/>` + T(x, y + 7, t, c === 'on' ? 'w' : ''); return svg(214, arrow(90, 74, 90, 134, 'dk') + arrow(310, 74, 310, 134, 'dk') + b(90, 48, 'swap 4 neurons', 'on') + b(310, 48, 'swap 1 box', 'yo') + b(90, 160, 'answer', 'off') + b(310, 160, 'answer', 'off') + T(200, 170, '= ?', 'big') + T(90, 16, 'Network') + T(310, 16, 'Algorithm') + T(200, 208, 'If they always match, it is an abstraction.', 'dim')); },
  rotate: () => { const pts = [[-70, -58], [-46, -44], [-30, -22], [-8, -12], [12, 6], [30, 32], [52, 40], [72, 62]].map(p => `<circle cx="${200 + p[0]}" cy="${105 + p[1]}" r="7" class="on"/>`).join(''); return svg(214, `<g class="ln thin"><line x1="200" y1="8" x2="200" y2="202"/><line x1="90" y1="105" x2="310" y2="105"/></g><g class="turn">${arrow(200, 105, 318, 105)}<line x1="200" y1="105" x2="90" y2="105" class="ln go"/></g>` + pts + T(318, 98, 'neuron', 'dim', 'start') + T(300, 208, 'the idea')); },
  shapes: () => svg(120, `<rect x="42" y="16" width="86" height="86" style="fill:#1450d2"/><circle cx="200" cy="59" r="45" style="fill:#1450d2"/><rect x="272" y="16" width="86" height="86" style="fill:#1f9d55"/>`),
  sae: () => { const col = (x, n, on, h) => Array.from({ length: n }, (_, i) => `<circle cx="${x}" cy="${100 + (i - (n - 1) / 2) * h}" r="7" class="${on(i) ? 'on' : 'off'}"/>`).join(''); return svg(226, `<polygon points="60,64 190,8 190,192 60,136" class="fan"/><polygon points="340,64 210,8 210,192 340,136" class="fan"/>` + col(50, 5, () => 1, 18) + Array.from({ length: 11 }, (_, i) => `<circle cx="200" cy="${100 + (i - 5) * 18}" r="7" class="${i === 2 || i === 7 ? 'yo' : 'off'}"/>`).join('') + col(350, 5, () => 1, 18) + T(50, 218, 'in') + T(200, 218, 'wide, mostly silent') + T(350, 218, 'rebuilt')); },
};

const box = (x, y, w, t, c = 'off', h = 44) => `<rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="8" class="${c}"/>` + String(t).split('|').map((l, i, a) => T(x, y + 7 + (i - (a.length - 1) / 2) * 20, l, c === 'on' ? 'w' : '')).join('');
Object.assign(FIG, {
  flow: (...n) => `<div class="flow">${n.map((x, i) => `<span class="${x[1] || ''}" style="animation-delay:${.3 + i * .5}s">${esc(x[0])}</span>`).join('')}</div>`,
  vs: (...c) => `<div class="vs">${c.map((x, i) => `<div style="animation-delay:${.3 + i * .5}s"><b>${esc(x[0])}</b>${x.slice(1).map(l => `<span>${esc(l)}</span>`).join('')}</div>`).join('')}</div>`,
  road: (...n) => { const w = 400 / n.length; return svg(118, `<path d="M0 78H400" class="ln road"/><path d="M8 78H392" class="ln dash"/>` + n.map((t, i) => `<circle cx="${w * (i + .5)}" cy="78" r="13" class="yo"/>` + T(w * (i + .5), 38, t)).join('')); },
  ids: (...n) => `<div class="ids">${n.map(x => `<div><span>${esc(x[0])}</span><b>${x[1]}</b></div>`).join('')}</div><small>What you type, and what the model gets.</small>`,
  loop: (...n) => svg(236, `<circle cx="200" cy="118" r="80" class="ln thin"/>` + [[128, 62, 122, 70], [272, 62, 280, 70], [274, 172, 266, 180], [126, 172, 120, 164]].map((a, i) => i === 0 ? arrow(118, 84, 140, 60) : i === 1 ? arrow(262, 62, 284, 86) : i === 2 ? arrow(282, 154, 260, 176) : arrow(138, 176, 116, 152)).join('') + box(200, 36, 124, n[0], 'on', 56) + box(334, 118, 124, n[1], 'yo', 56) + box(200, 202, 124, n[2], 'on', 56) + box(66, 118, 124, n[3], 'yo', 56)),
  curve: () => svg(206, `<path d="M40 14V166H392" class="ln thin"/><path d="M42 164C120 160 120 44 205 40H388" class="ln bl"/><path d="M42 164C120 160 120 44 205 40" class="ln go draw" pathLength="1"/><circle cx="330" cy="40" r="11" class="rd"/>` + T(330, 22, 'you are here, flat') + T(150, 194, 'turn the knob') + T(118, 90, 'it did', '', 'end') + T(118, 110, 'matter here', '', 'end')),
  probe: () => svg(196, dots(110, 62, 'on') + dots(292, 116, 'yo') + `<line x1="250" y1="6" x2="152" y2="178" class="ln no"/>` + T(110, 128, 'French') + T(292, 182, 'Spanish') + T(262, 22, 'the probe', '', 'start')),
  profx: () => { const blob = (x, y, c) => Array.from({ length: 11 }, (_, i) => `<circle cx="${x + (i - 5) * 13}" cy="${y - (i - 5) * 9 + (i % 2 ? 7 : -7)}" r="6" class="${c}"/>`).join(''); return svg(216, `<path d="M34 8V176H392" class="ln thin"/>` + blob(140, 122, 'off') + blob(268, 74, 'on') + arrow(140, 122, 92, 48, 'no') + arrow(140, 122, 262, 76) + T(96, 34, 'the classifier says', '', 'start') + T(300, 146, 'the averages say', '', 'middle') + T(212, 204, 'assignments turned in') + T(22, 90, 'grade').replace('<text', '<text transform="rotate(-90 22 90)"')); },
  check: (...n) => n.map((x, i) => `<div class="ck ${x[1] ? 'ok' : 'bad'}" style="animation-delay:${.3 + i * .5}s"><svg viewBox="0 0 24 24">${x[1] ? '<path d="M5 13l5 5L20 6"/>' : '<path d="M6 6l12 12M18 6L6 18"/>'}</svg><span>${esc(x[0])}</span></div>`).join(''),
  net: () => { const L = [[4, 40], [6, 150], [6, 260], [2, 370]], y = (n, i) => 98 + (i - (n - 1) / 2) * 32; let s = ''; for (let l = 0; l < 3; l++) for (let i = 0; i < L[l][0]; i++) for (let j = 0; j < L[l + 1][0]; j++) s += `<line x1="${L[l][1]}" y1="${y(L[l][0], i)}" x2="${L[l + 1][1]}" y2="${y(L[l + 1][0], j)}" class="hair"/>`; return svg(212, s + L.map(([n, x], k) => Array.from({ length: n }, (_, i) => `<circle cx="${x}" cy="${y(n, i)}" r="12" class="${k === 1 && i < 3 ? 'yo' : 'on'}"/>`).join('')).join('') + T(40, 208, 'letters') + T(205, 208, 'neurons') + T(370, 208, 'answer')); },
  pairnet: () => svg(200, arrow(60, 146, 92, 74, 'dk') + arrow(132, 146, 100, 74, 'dk') + box(96, 52, 74, 'step', 'yo') + box(50, 160, 74, 'in') + box(142, 160, 74, 'in') + T(96, 16, 'Algorithm') + T(212, 112, '=?', 'big') + (() => { let s = ''; for (let a = 0; a < 5; a++) for (let b = 0; b < 5; b++) for (let k = 0; k < 2; k++) s += `<line x1="${268 + a * 30}" y1="${168 - k * 58}" x2="${268 + b * 30}" y2="${110 - k * 58}" class="hair"/>`; for (let k = 0; k < 3; k++) for (let a = 0; a < 5; a++) s += `<circle cx="${268 + a * 30}" cy="${168 - k * 58}" r="9" class="on"/>`; return s; })() + T(328, 16, 'Network')),
  med: () => svg(190, arrow(104, 122, 156, 62) + arrow(244, 62, 296, 122) + arrow(112, 150, 288, 150, 'dk') + box(200, 38, 120, 'mediator', 'yo') + box(56, 148, 104, 'input', 'on') + box(344, 148, 104, 'output', 'on') + T(200, 178, 'direct', 'dim') + T(82, 82, 'indirect', 'dim')),
  heads: (n, k) => svg(76, Array.from({ length: n }, (_, i) => `<circle cx="${15 + i * 26.4}" cy="28" r="${i === k ? 13 : 10}" class="${i === k ? 'yo' : 'off'}"/>` + (i === k ? T(15 + i * 26.4, 68, 'head ' + k) : '')).join('')) + '<small>Fifteen heads in one layer. One does nearly all the carrying.</small>',
  score: (a, n) => svg(64, Array.from({ length: n }, (_, i) => `<rect x="${i * 40 + 3}" y="6" width="34" height="34" rx="7" class="${i < a ? 'on' : 'rd'}"/><path d="${i < a ? `M${i * 40 + 11} 24l7 7 12-15` : `M${i * 40 + 13} 16l14 14m0-14l-14 14`}" class="ln wh"/>`).join('')) + `<small>An example. ${a} of ${n} swaps agree, so the score is ${a / n * 100} percent.</small>`,
  ptr: () => { const w = [['Alice', 40], ['and', 112], ['Bob', 180], ['Bob', 290], ['gave', 362]]; return svg(158, w.map((x, i) => box(x[1], 118, i === 1 ? 54 : 66, x[0], i === 2 ? 'yo' : 'off')).join('') + T(236, 124, '…') + box(290, 32, 190, 'note, look at word 3', 'on') + `<path d="M196 34C168 36 176 60 178 84" class="ln go"/><polygon points="179,95 170,79 188,79" class="hd go"/>` + `<path d="M290 94V58" class="ln thin"/>`); },
  dials: (...n) => n.map(x => `<div class="dl ${x[2] ? 'hot' : ''}"><span>${esc(x[0])}</span><i><b style="--to:${x[1]}%"></b></i></div>`).join('') + '<small>Turn one, and the others stay put.</small>',
  heat: (...n) => `<div class="toks">${n.map(x => `<span style="background:color-mix(in srgb,var(--go) ${x[1] * 100}%,#eef2fd)">${esc(x[0])}</span>`).join('')}</div><small>Brighter means the neuron fires harder.</small>`,
  superpos: () => { const a = [12, 74, 128, 205, 262, 318]; return svg(226, `<path d="M200 8V218M80 113H320" class="ln thin"/>` + a.map((d, i) => arrow(200, 113, 200 + 92 * Math.cos(d * Math.PI / 180), 113 - 92 * Math.sin(d * Math.PI / 180), i % 2 ? 'go' : 'bl')).join('') + T(326, 119, 'neuron 1', 'dim', 'start') + T(210, 16, 'neuron 2', 'dim', 'start')) + '<small>Two neurons, six ideas, each with its own direction.</small>'; },
});

/* ---------- the narration, one file of clips per lesson ---------- */
const clips = fetch('voice.json').then(r => r.json()).then(at => {
  const held = {}, load = f => held[f] ||= fetch(`voice/${f}.bin`).then(r => r.ok ? r.blob() : null).catch(() => null).then(b => { if (!b) delete held[f]; return b; });
  load('common'); if (location.hostname === 'localhost') Object.keys(at.files).forEach(load); // on your own computer, keep them all ready
  return async n => {
    if (!at[n]) return null; const f = n.includes('-') ? n.split('-')[0] : 'common', all = await load(f); if (!all) return null;
    const tag = all.size - at.files[f]; // saving a file can add a content credentials label (AI-generated audio) to its first clip, which moves the rest along
    return URL.createObjectURL(all.slice(at[n][0] && at[n][0] + tag, at[n][1] + tag, 'audio/mpeg'));
  };
}).catch(() => () => null);

/* ---------- running a lesson ---------- */
export function classroom({ S, save, duck, layout, big, miles }) {
  const C = S.cls = { on: true, at: { l: 0, s: 0 }, done: {}, caps: true, ...(S.cls || {}) };
  const steps = LESSONS.map(l => l.beats.flatMap((b, bi) => [...b.points.map((_, i) => ({ b: bi, i })), ...(b.ask ? [{ b: bi, ask: true }] : [])]));
  const words = l => l.beats.reduce((n, b) => n + b.points.reduce((m, p) => m + p[1].split(' ').length, 0) + (b.ask ? 60 : 0), 0);
  let live = false, halted = false, audio = null, asking = null, run = 0, score = [0, 0], from = 0;
  const pause = ms => new Promise(ok => { const id = run; let left = ms, t = Date.now(); const own = setInterval(() => { const n = Date.now(); if (!halted) left -= n - t; t = n; if (left <= 0 || id !== run) { clearInterval(own); ok(); } }, 100); });
  function caption(text, frac) {
    if (!C.caps || !text) return $('cap').classList.remove('on');
    const parts = text.match(/[^.?!]+[.?!]+/g) || [text]; let at = 0, k = 0; const total = text.length;
    for (; k < parts.length - 1; k++) { at += parts[k].length; if (at / total > frac) break; }
    if ($('cap').textContent !== parts[k].trim()) $('cap').textContent = parts[k].trim(); $('cap').classList.add('on');
  }
  async function speak(name, text, cap = text) { // the recording, or the browser's own voice if a clip is missing
    const id = run, url = await (await clips)(name); if (id !== run) return; duck(true);
    return new Promise(ok => {
      const end = () => { if (url) URL.revokeObjectURL(url); caption(''); duck(false); ok(); };
      const aloud = () => {
        const u = new SpeechSynthesisUtterance(text), v = speechSynthesis.getVoices().filter(v => v.lang.startsWith('en')); u.voice = v.find(v => /natural|google us/i.test(v.name)) || v[0] || null;
        const t0 = Date.now(), guess = text.length * 62, iv = setInterval(() => id === run ? caption(cap, (Date.now() - t0) / guess) : (clearInterval(iv), speechSynthesis.cancel(), ok()), 200);
        u.onend = u.onerror = () => { clearInterval(iv); if (id === run) end(); }; speechSynthesis.speak(u);
      };
      if (!url) return aloud();
      const a = audio = new Audio(url); a.ontimeupdate = () => id === run && caption(cap, a.currentTime / (a.duration || 1e9)); a.onended = () => id === run && end(); a.onerror = () => id === run && aloud();
      if (!halted) a.play().catch(() => {});
    });
  }
  function board(html, cls = '') { const b = $('board'); $('bBody').className = cls; $('bBody').innerHTML = html; $('bBody').querySelector('li.is')?.scrollIntoView({ block: 'nearest' }); if (!b.classList.contains('on')) { b.classList.add('on'); document.body.classList.add('class'); layout(); } }
  function head(l, bi) { $('bNum').textContent = l.id; $('bName').textContent = l.name; $('bDots').innerHTML = l.beats.map((_, i) => `<i class="${i < bi ? 'was' : i === bi ? 'is' : ''}"></i>`).join(''); }
  const beatHTML = (b, upto) => `<h2>${esc(b.h)}</h2>${b.fig ? `<figure>${FIG[b.fig[0]](...b.fig.slice(1))}</figure>` : ''}<ul>${b.points.map((p, i) => `<li class="${i > upto ? 'later' : i === upto ? 'is' : ''}">${esc(p[0])}</li>`).join('')}</ul>`;
  const askHTML = (q, pick = -2) => `<h2 class="ask">${esc(q[0])}</h2><ol>${q[1].map((a, i) => `<li><button type="button" data-ans="${i}" class="${pick === -2 ? '' : i === q[2] ? 'yes' : i === pick ? 'nope' : 'dull'}"><kbd>${i + 1}</kbd><span>${esc(a)}</span></button></li>`).join('')}</ol>${pick === -2 ? '<div id="clock"><i></i></div>' : `<p class="why">${esc(q[3])}</p>`}`;
  async function play() {
    const id = ++run; live = true; const L = LESSONS[C.at.l], st = steps[C.at.l]; if (C.at.s === 0) { score = [0, 0]; from = miles(); }
    let lastBeat = -1;
    if (C.at.s === 0) { head(L, 0); board(`<p class="of">${esc(L.of)}</p><h2 class="open">${esc(L.name)}</h2><p class="of">About ${Math.round(words(L) / 150)} minutes. Stanford CS 221M.</p>`, 'title'); await pause(3200); if (id !== run) return; }
    while (C.at.s < st.length) {
      const s = st[C.at.s], b = L.beats[s.b], name = `${L.id}-${s.b}`; save(); head(L, s.b);
      if (!s.ask) {
        if (s.b !== lastBeat) { lastBeat = s.b; board(beatHTML(b, s.i), 'beat'); await pause(700); if (id !== run) return; } else board(beatHTML(b, s.i), 'beat still');
        await speak(`${name}-${s.i}`, b.points[s.i][1]); if (id !== run) return; await pause(550);
      } else {
        board(askHTML(b.ask), 'quiz'); lastBeat = -1; let done; const got = new Promise(r => done = r); asking = v => { asking = null; done(v); };
        const spoken = speak(name + '-q', `Quick check. ${b.ask[0]} One. ${b.ask[1][0]}. Two. ${b.ask[1][1]}. Three. ${b.ask[1][2]}.`, '');
        spoken.then(async () => { if (id !== run || !asking) return; $('clock')?.classList.add('go'); await pause(15000); if (id === run && asking) asking(-1); });
        const v = await got; if (id !== run) return; audio?.pause(); caption('');
        score[1]++; if (v === b.ask[2]) score[0]++; board(askHTML(b.ask, v), 'quiz');
        await speak(v === b.ask[2] ? 'right' : v < 0 ? 'late' : 'wrong', v === b.ask[2] ? "That's it." : v < 0 ? "Here's the answer." : 'Not quite.', ''); if (id !== run) return;
        await speak(name + '-w', b.ask[3], ''); if (id !== run) return; await pause(900);
      }
      if (id !== run) return; C.at.s++;
    }
    C.done[L.id] = true; const nl = LESSONS.findIndex((x, i) => i > C.at.l && !C.done[x.id]), left = nl < 0 ? LESSONS.findIndex(x => !C.done[x.id]) : nl; const m = Math.max(0, miles() - from);
    C.at = { l: left < 0 ? 0 : left, s: 0 }; save(); head(L, L.beats.length);
    const stat = `${score[1] ? `${score[0]} of ${score[1]} right` : ''}${m >= .01 ? `${score[1] ? ', ' : ''}${m.toFixed(2)} miles walked` : ''}`;
    if (left < 0) { board(`<h2 class="open">That's the whole course</h2><p class="of">${stat}</p><p class="why">All ${LESSONS.length} lessons, done on foot. Press <kbd>/</kbd> any time to hear one again.</p>`, 'title'); C.on = false; save(); await pause(15000); if (id === run) stop(); return; }
    board(`<h2 class="open">Lesson ${esc(L.id)} done</h2><p class="of">${stat}</p><p class="why">Enjoy the street for a minute. Up next is ${esc(LESSONS[left].name)}.</p><p class="why"><kbd>.</kbd> Start it now</p>`, 'title');
    asking = () => { asking = null; play(); }; asking.rest = true; await pause(60000); if (id === run) { asking = null; play(); }
  }
  function hush() { run++; asking = null; audio?.pause(); audio = null; speechSynthesis?.cancel?.(); caption(''); duck(false); }
  function stop() { hush(); live = false; halted = false; $('board').classList.remove('on'); document.body.classList.remove('class'); layout(); save(); }
  function jump(d) { // a comma goes back a point, a period skips ahead
    if (!live) return; if (asking?.rest) return d > 0 ? asking() : 0; const st = steps[C.at.l]; hush(); halted = false;
    if (C.at.s + d >= st.length) C.at.s = st.length; else C.at.s = Math.max(0, C.at.s + d); play();
  }
  let sel = 0;
  const rows = () => { $('tocList').innerHTML = LESSONS.map((l, i) => `<li><button type="button" data-lesson="${i}" class="${i === sel ? 'sel' : ''}"><b>${esc(l.id)}</b><span>${esc(l.name)}<small>${esc(l.of)}</small></span><em>${C.done[l.id] ? 'Done' : i === C.at.l && C.at.s ? 'Partway' : Math.round(words(l) / 150) + ' min'}</em></button></li>`).join(''); $('tocLink').href = LESSONS[sel].link; };
  const api = {
    get live() { return live; }, get asking() { return !!asking && !asking.rest; }, get on() { return C.on; }, stop, jump,
    begin() { if (C.on && !live) { halted = false; play(); } },
    toggle() { if (live) { C.on = false; stop(); big('Class off'); } else { C.on = true; save(); halted = false; play(); } },
    hold(p) { if (!live) return; halted = p; p ? (audio?.pause(), speechSynthesis?.pause?.()) : (audio?.play().catch(() => {}), speechSynthesis?.resume?.()); $('board').classList.toggle('held', p); },
    answer(i) { if (asking && !asking.rest) asking(i); },
    caps() { C.caps = !C.caps; save(); if (!C.caps) caption(''); big(C.caps ? 'Captions on' : 'Captions off'); },
    progress: () => Object.keys(C.done).length, total: LESSONS.length, upNext: () => LESSONS[C.at.l],
    openList() { sel = C.at.l; rows(); $('toc').showModal(); }, move(d) { sel = (sel + d + LESSONS.length) % LESSONS.length; rows(); $('tocList').querySelector('.sel').scrollIntoView({ block: 'nearest' }); },
    choose(i = sel) { $('toc').close(); if (C.at.l !== i || C.done[LESSONS[i].id]) C.at = { l: i, s: C.at.l === i ? C.at.s : 0 }; C.on = true; save(); hush(); return LESSONS[i]; },
    start() { halted = false; play(); }, link: () => LESSONS[sel].link,
  };
  return api;
}
