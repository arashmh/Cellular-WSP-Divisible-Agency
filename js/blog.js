/* Figures and interactions of the blob blog post. Plain script, no build step, works from disk.
 *
 * Needs, in this order:  models/model-data.js  js/automaton.js  js/blog.js   (then behaviour/behavior-data.js  js/behavior.js)
 *
 * Every widget is a function that fills an empty container:   BlobBlog.mountLive('blob-live')  etc.
 * On DOMContentLoaded every container with one of the default ids (BlobBlog.DEFAULT_IDS) is mounted
 * automatically; put  <div id="blob-live"></div>  in the page and it appears. See README.md.
 * The drawing helpers are exported as BlobBlog.ui so that js/behavior.js can draw in the same style.
 */
(function () {
  'use strict';
  const MODEL = window.BLOB_MODEL, FIG = window.BLOB_FIG || {};
  const CA = window.BlobCA;
  const CH = CA.CH, C = CA.C, LV = CA.LV, PER = CA.PER, CU = CA.CU;
  const BIG = CA.BIG, STEP = CA.STEP, TBIG = CA.TBIG, MPIN = CA.MPIN, KC = CA.K;
  const PD = MODEL.period, DIRS = PD.DIRS;
  const DELTA = { U: [-1, 0], D: [1, 0], L: [0, -1], R: [0, 1] };
  const ARROW = { U: '↑', D: '↓', L: '←', R: '→' };
  const DIRWORD = { U: 'up', D: 'down', L: 'left', R: 'right' };
  const NS = 'http://www.w3.org/2000/svg';
  const css = getComputedStyle(document.documentElement);
  const V = (n, d) => (css.getPropertyValue(n).trim() || d);
  const INK = V('--ink', '#1b1d21'), INK2 = V('--ink2', '#4a4f57'), DIM = V('--dim', '#6b7079'),
    FAINT = V('--faint', '#9aa0a8'), RULE = V('--rule', '#e4e6ea'), ACC = V('--accent', '#0f6e63');
  // categorical slots (checked for colour-blind separation), and the colours of the demo page
  const S1 = '#2b5fae', S2 = '#c2531b', S3 = '#0b8f7d', S4 = '#b07a10', S5 = '#7a3fe0', S6 = '#c23b7a';
  const COL = { wall: [26, 30, 41], ground: [245, 246, 248], food: [220, 38, 38], blob: [250, 204, 21],
    going: [217, 119, 6], cold: [236, 237, 240] };
  const rgbs = c => 'rgb(' + c.join(',') + ')';
  const PART_COL = { world: '#5b6b82', clock: S4, trail: S5, field: S3, worth: S1, decide: S2, follow: S6,
    handover: '#d9a400', countdown: '#8a6d3b', eating: '#dc2626', 'dead end': '#b9bcc3', unused: '#e3e5e9', other: '#999' };
  const PARTS = MODEL.parts, PART_TXT = MODEL.part_text;
  const TAPS = ['NW', 'N', 'NE', 'W', 'C', 'E', 'SW', 'S', 'SE'];
  const TAPNAME = ['up-left', 'up', 'up-right', 'left', 'itself', 'right', 'down-left', 'down', 'down-right'];
  const CHN = MODEL.channel_names;
  const fmt = v => {
    if (typeof v !== 'number' || !isFinite(v)) return String(v);
    if (Number.isInteger(v)) return v.toLocaleString('en-US');
    const a = Math.abs(v);
    if (a >= 1000) return Math.round(v).toLocaleString('en-US');
    if (a >= 10) return v.toFixed(1).replace(/\.0$/, '');
    if (a < 1e-3) return a === 0 ? '0' : v.toExponential(1);
    return (+v.toPrecision(3)).toString();
  };
  const pct = (a, b) => (100 * a / b).toFixed(1) + '%';

  // which count does what (the period, read from the program's constants)
  function phaseOf(c) {
    const b = Math.floor(c / 12), d = DIRS[b], loc = c % 12;
    if (PD.FIELD.includes(c)) return { kind: 'field', d, label: 'the field and the trail take one step' };
    if (PD.GOC.includes(c)) return { kind: 'decide', d, label: 'every blob cell decides whether it is going ' + ARROW[d] };
    if (PD.PROP[b].includes(c)) return { kind: 'follow', d, label: 'the intent travels one cell back along the body (' + ARROW[d] + ')' };
    if (PD.MOVE.includes(c)) return { kind: 'move', d, label: 'the blob moves ' + ARROW[d] };
    return { kind: 'idle', d, label: loc === 0 && c === 0 ? 'catching up (and MV counts down)' : 'catching up: PUB, VS and MXS re-read the last change' };
  }
  const PHASE_COL = { idle: '#e8eaee', field: S3, decide: S2, follow: '#e9a27c', move: '#d9a400' };

  // ---------------------------------------------------------------- styles (scoped to .bb)
  const STYLE = `
.bb { font: 13px/1.45 var(--sans, -apple-system, "Helvetica Neue", Arial, sans-serif); color: ${INK}; }
.bb * { box-sizing: border-box; }
.bb .bb-bar { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-top: 10px; }
.bb .bb-sp { flex: 1; }
.bb .pp { display: inline-grid; text-align: center; } .bb .pp > span { grid-area: 1 / 1; } .bb .pp > span.off { visibility: hidden; }
.bb button.bb-b { font-weight: 500; font-size: 12.5px; line-height: 1; font-family: inherit; border: 1px solid ${RULE}; background: #fff; color: ${INK}; border-radius: 8px; padding: 7px 10px; cursor: pointer; }
.bb button.bb-b:hover { border-color: ${FAINT}; }
.bb button.bb-b.yel { background: #fde68a; border-color: #f2c94c; color: #1b1d21; }
.bb button.bb-b.yel:hover { background: #fcd34d; border-color: #d9a91a; }
.bb button.bb-b.on { background: ${INK}; border-color: ${INK}; color: #fff; }
.bb button.bb-b.acc { background: ${ACC}; border-color: ${ACC}; color: #fff; }
.bb .bb-seg { display: inline-flex; flex-wrap: wrap; border: 1px solid ${RULE}; border-radius: 8px; overflow: hidden; }
.bb .bb-seg button { font-weight: 500; font-size: 12px; line-height: 1; font-family: inherit; border: 0; border-right: 1px solid ${RULE}; background: #fff; padding: 7px 9px; cursor: pointer; color: ${INK2}; }
.bb .bb-seg button:last-child { border-right: 0; }
.bb .bb-seg button.on { background: ${ACC}; color: #fff; }
.bb select.bb-sel { font-size: 12.5px; font-family: inherit; border: 1px solid ${RULE}; border-radius: 8px; padding: 5px 7px; background: #fff; color: ${INK}; }
.bb label.bb-l { font-size: 12px; color: ${DIM}; display: inline-flex; gap: 6px; align-items: center; }
.bb .bb-stage { position: relative; }
.bb canvas.bb-cv { width: 100%; display: block; border-radius: 10px; border: 1px solid ${RULE}; background: #fff; touch-action: none; cursor: crosshair; image-rendering: pixelated; }
.bb .bb-hud { white-space: nowrap; font: 600 12px/1.2 var(--mono, ui-monospace, Menlo, monospace); background: rgba(255,255,255,.9); border: 1px solid ${RULE}; border-radius: 7px; padding: 5px 8px; }
.bb .bb-status { display: grid; grid-template-columns: 1fr 1fr; gap: 2px 16px; margin-top: 8px; font: 12px/1.6 var(--mono, ui-monospace, Menlo, monospace); color: ${INK2}; min-height: 78px; }
.bb .bb-status b { color: ${INK}; font-weight: 700; }
.bb .bb-status .dim { color: ${FAINT}; }
@media (max-width: 560px) { .bb .bb-status { grid-template-columns: 1fr; } }
.bb .bb-legend { display: flex; flex-wrap: wrap; gap: 4px 14px; font-size: 12px; color: ${INK2}; margin-top: 8px; }
.bb .bb-legend i { display: inline-block; width: 11px; height: 11px; border-radius: 3px; margin-right: 5px; vertical-align: -1px; border: 1px solid rgba(0,0,0,.08); }
.bb-tip { position: fixed; pointer-events: none; z-index: 60; background: #fff; border: 1px solid ${RULE}; border-radius: 8px; box-shadow: 0 6px 22px rgba(0,0,0,.12); padding: 8px 11px; font: 12.5px/1.45 var(--sans, -apple-system, "Helvetica Neue", Arial, sans-serif); color: ${INK}; max-width: 360px; display: none; }
.bb-tip b { font-weight: 650; } .bb-tip .d { color: ${DIM}; }
.bb svg { display: block; width: 100%; height: auto; overflow: visible; }
.bb svg text { font-family: inherit; }
.bb .bb-grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 18px; }
@media (max-width: 760px) { .bb .bb-grid2 { grid-template-columns: 1fr; } }
.bb .bb-t { font-weight: 700; font-size: 13px; line-height: 1.3; margin: 0 0 2px; }
.bb .bb-s { font-size: 12px; color: ${DIM}; margin: 0 0 8px; }
.bb .bb-tiles { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 10px; margin-top: 12px; }
.bb .bb-tiles div { background: #fff; border: 1px solid ${RULE}; border-radius: 10px; padding: 10px 12px; font-size: 12px; color: ${DIM}; }
.bb .bb-tiles b { display: block; font-weight: 700; font-size: 22px; line-height: 1.2; color: ${INK}; }
/* inspector */
.bb.bb-insp .bb-empty { color: ${DIM}; font-style: italic; padding: 24px 6px; text-align: center; }
.bb.bb-insp h4 { font-weight: 700; font-size: 11px; line-height: 1.4; letter-spacing: .1em; text-transform: uppercase; color: ${FAINT}; margin: 12px 0 5px; }
.bb.bb-insp .bb-nb { display: grid; grid-template-columns: repeat(3, 1fr); gap: 3px; max-width: 360px; }
.bb.bb-insp .bb-nb div { border-radius: 6px; padding: 4px 3px; font: 10.5px/1.3 var(--mono, ui-monospace, Menlo, monospace); text-align: center; min-height: 58px; display: flex; flex-direction: column; justify-content: center; }
.bb.bb-insp .bb-nb .corner { opacity: .4; }
.bb.bb-insp .bb-nb .me { outline: 2px solid ${S2}; outline-offset: -2px; }
.bb.bb-insp table.bb-reg { border-collapse: collapse; width: 100%; font: 11px/1.45 var(--mono, ui-monospace, Menlo, monospace); }
.bb.bb-insp table.bb-reg td { border-bottom: 1px solid ${RULE}; padding: 2px 4px; white-space: nowrap; }
.bb.bb-insp table.bb-reg td.n { text-align: right; }
.bb.bb-insp table.bb-reg tr.ch td { color: ${INK}; font-weight: 700; background: #fff7e0; }
.bb.bb-insp .bb-units { display: grid; grid-template-columns: 1fr 1fr; gap: 1px 14px; }
.bb.bb-insp .bb-u { display: grid; grid-template-columns: 112px 1fr 64px; gap: 6px; align-items: center; font: 10.5px/1.5 var(--mono, ui-monospace, Menlo, monospace); color: ${INK2}; }
.bb.bb-insp .bb-u .bar { height: 7px; background: #f1f2f4; border-radius: 4px; overflow: hidden; }
.bb.bb-insp .bb-u .bar i { display: block; height: 100%; border-radius: 4px; }
.bb.bb-insp .bb-u .v { text-align: right; }
.bb.bb-insp .bb-say { background: #f7f8fa; border: 1px solid ${RULE}; border-radius: 8px; padding: 8px 10px; font-size: 12.5px; color: ${INK2}; }
.bb.bb-insp details { margin: 3px 0; } .bb.bb-insp summary { cursor: pointer; font-size: 12px; color: ${INK2}; }
.bb.bb-insp summary i { display: inline-block; width: 10px; height: 10px; border-radius: 3px; margin-right: 6px; vertical-align: -1px; }
@media (max-width: 760px) { .bb.bb-insp .bb-units { grid-template-columns: 1fr; } }
/* weights */
.bb.bb-w .bb-wrow { display: flex; flex-wrap: wrap; gap: 18px; align-items: flex-start; }
.bb.bb-w .bb-wbox { flex: 1 1 640px; min-width: 300px; overflow-x: auto; }
.bb.bb-w canvas { display: block; cursor: crosshair; }
.bb.bb-w .bb-side { flex: 0 1 300px; min-width: 240px; font-size: 12.5px; max-height: 640px; overflow-y: auto; }
.bb.bb-w .bb-side table { border-collapse: collapse; width: 100%; font: 11px/1.4 var(--mono, ui-monospace, Menlo, monospace); }
.bb.bb-w .bb-side td { border-bottom: 1px solid ${RULE}; padding: 2px 4px; }
/* viz */
.bb.bb-viz { position: relative; border-radius: 14px; overflow: hidden; border: 1px solid #25272b; background: #0c0d0f; height: 720px; }
.bb.bb-viz iframe { width: 100%; height: 100%; border: 0; display: block; }
.bb.bb-viz .cover { position: absolute; inset: 0; display: grid; place-items: center; text-align: center; color: #d9d6cf; font-size: 14px; background: #0c0d0f; cursor: pointer; overflow: hidden; }
.bb.bb-viz .cover .poster { position: absolute; inset: -24px; background: #0c0d0f center / cover no-repeat; filter: blur(7px) saturate(1.1); opacity: .9; transition: filter .3s, opacity .3s; }
.bb.bb-viz .cover:hover .poster { filter: blur(4px) saturate(1.15); opacity: 1; }
.bb.bb-viz .cover .card { position: relative; background: rgba(12,13,15,.72); -webkit-backdrop-filter: blur(6px); backdrop-filter: blur(6px); border: 1px solid rgba(255,255,255,.12); border-radius: 18px; padding: 24px 30px 18px; box-shadow: 0 18px 50px rgba(0,0,0,.45); max-width: calc(100% - 40px); }
.bb.bb-viz .cover b { display: block; font-size: 22px; color: #fff; margin-bottom: 6px; }
.bb.bb-viz .cover span.go { display: inline-block; margin-top: 14px; background: #facc15; color: #0c0d0f; font-weight: 700; border-radius: 8px; padding: 8px 14px; }
.bb.bb-viz .cover:hover span.go { background: #fde047; }
@media (max-width: 760px) { .bb.bb-viz { height: 600px; } }
`;
  function injectStyle() {
    if (document.getElementById('bb-style')) return;
    const st = document.createElement('style'); st.id = 'bb-style'; st.textContent = STYLE; document.head.appendChild(st);
  }

  // ---------------------------------------------------------------- small DOM / SVG helpers
  // a Play/Pause button whose width never changes: both labels sit in one grid cell, the unused one hidden
  function playLabel(btn, playing) {
    btn.innerHTML = '<span class="pp"><span' + (playing ? ' class="off"' : '') + '>▶ Play</span><span' + (playing ? '' : ' class="off"') + '>❚❚ Pause</span></span>';
  }
  function h(tag, attrs, parent, html) {
    const e = document.createElement(tag);
    if (attrs) for (const k in attrs) { if (k === 'class') e.className = attrs[k]; else if (k === 'style') e.style.cssText = attrs[k]; else e.setAttribute(k, attrs[k]); }
    if (html !== undefined) e.innerHTML = html;
    if (parent) parent.appendChild(e);
    return e;
  }
  function s(tag, attrs, parent, text) {
    const e = document.createElementNS(NS, tag);
    if (attrs) for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (text !== undefined) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  function root(id, cls) {
    injectStyle();
    const el = typeof id === 'string' ? document.getElementById(id) : id;
    if (!el) throw new Error('BlobBlog: no element #' + id);
    el.innerHTML = '';
    el.classList.add('bb');
    if (cls) cls.split(' ').forEach(c => el.classList.add(c));
    return el;
  }
  let tipEl = null;
  function tip(e, html) {
    if (!tipEl) { injectStyle(); tipEl = h('div', { class: 'bb-tip' }, document.body); }
    tipEl.innerHTML = html; tipEl.style.display = 'block';
    const w = tipEl.offsetWidth, hh = tipEl.offsetHeight;
    let x = e.clientX + 14, y = e.clientY + 16;
    if (x + w > innerWidth - 8) x = e.clientX - w - 14;
    if (y + hh > innerHeight - 8) y = e.clientY - hh - 14;
    tipEl.style.left = x + 'px'; tipEl.style.top = y + 'px';
  }
  const untip = () => { if (tipEl) tipEl.style.display = 'none'; };
  function hover(el, html) {
    el.addEventListener('mousemove', e => tip(e, typeof html === 'function' ? html(e) : html));
    el.addEventListener('mouseleave', untip);
  }
  function seg(parent, items, value, onChange) {
    const box = h('div', { class: 'bb-seg' }, parent);
    items.forEach(([v, label, title]) => {
      const b = h('button', title ? { title } : null, box, label);
      if (v === value) b.classList.add('on');
      b.onclick = () => { box.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); onChange(v); };
    });
    return box;
  }
  function legend(parent, items) {
    const l = h('div', { class: 'bb-legend' }, parent);
    items.forEach(([col, txt]) => h('span', null, l, '<i style="background:' + col + '"></i>' + txt));
    return l;
  }
  function tiles(parent, items) {
    const t = h('div', { class: 'bb-tiles' }, parent);
    items.forEach(([big, small]) => h('div', null, t, '<b>' + big + '</b>' + small));
    return t;
  }
  const lin = (d0, d1, r0, r1) => v => r0 + (v - d0) / (d1 - d0) * (r1 - r0);
  const logs = (d0, d1, r0, r1) => v => r0 + (Math.log10(v) - Math.log10(d0)) / (Math.log10(d1) - Math.log10(d0)) * (r1 - r0);
  function niceTicks(lo, hi, n) {
    const span = hi - lo, raw = span / (n || 5), mag = Math.pow(10, Math.floor(Math.log10(raw || 1)));
    const st = [1, 2, 2.5, 5, 10].map(m => m * mag).find(m => span / m <= (n || 5)) || 10 * mag;
    const out = []; for (let v = Math.ceil(lo / st) * st; v <= hi + 1e-9; v += st) out.push(+v.toFixed(10));
    return out;
  }
  function axes(svg, o) {
    // o: x0 x1 y0 y1 (pixels), xs ys (scales), xt yt (tick values), xl yl (labels), xf yf (formatters)
    const g = s('g', null, svg);
    (o.yt || []).forEach(v => {
      const y = o.ys(v);
      s('line', { x1: o.x0, x2: o.x1, y1: y, y2: y, stroke: '#eef0f3' }, g);
      s('text', { x: o.x0 - 6, y: y + 3.5, 'text-anchor': 'end', 'font-size': 10.5, fill: DIM }, g, (o.yf || fmt)(v));
    });
    (o.xt || []).forEach(v => {
      const x = o.xs(v);
      s('line', { x1: x, x2: x, y1: o.y1, y2: o.y1 + 4, stroke: FAINT }, g);
      s('text', { x, y: o.y1 + 16, 'text-anchor': 'middle', 'font-size': 10.5, fill: DIM }, g, (o.xf || fmt)(v));
    });
    s('line', { x1: o.x0, x2: o.x1, y1: o.y1, y2: o.y1, stroke: FAINT }, g);
    if (o.xl) s('text', { x: (o.x0 + o.x1) / 2, y: o.y1 + 33, 'text-anchor': 'middle', 'font-size': 11.5, fill: INK2 }, g, o.xl);
    if (o.yl) s('text', { x: 12, y: (o.y0 + o.y1) / 2, transform: 'rotate(-90 12 ' + (o.y0 + o.y1) / 2 + ')', 'text-anchor': 'middle', 'font-size': 11.5, fill: INK2 }, g, o.yl);
    return g;
  }
  const pathD = pts => pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ',' + p[1].toFixed(1)).join('');
  function visible(el, cb) {           // run cb(isVisible) when the element scrolls in or out of view
    if (!('IntersectionObserver' in window)) { cb(true); return; }
    new IntersectionObserver(es => es.forEach(e => cb(e.isIntersecting)), { threshold: 0.02 }).observe(el);
  }

  // ---------------------------------------------------------------- painting a blob world
  const mix = (a, b, t) => [0, 1, 2].map(i => Math.round(a[i] + (b[i] - a[i]) * t));
  function hsl(hh, ss, l) {
    const f = n => { const k = (n + hh / 30) % 12, a = ss * Math.min(l, 1 - l); return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); };
    return [f(0), f(8), f(4)];
  }
  const BANDS = []; for (let i = 0; i < 12; i++) BANDS.push(hsl(150, 0.40, 0.93 - 0.11 * (i / 12)));      // the demo's field rings
  const TRAIL = []; for (let i = 0; i < 16; i++) TRAIL.push(mix(COL.ground, [139, 92, 246], 0.08 + 0.42 * (i / 15)));
  const VSB = []; for (let i = 0; i < 12; i++) VSB.push(hsl(215, 0.45, 0.93 - 0.13 * (i / 12)));
  const VIEWS = [['demo', 'field + trail (as the demo)'], ['field', 'the field (SC), contour rings'], ['trail', 'the trail (TRL)'],
    ['worth', 'what a square is worth (VS)'], ['plain', 'world and blob only']];
  /* paint a BlobCA (or {state,H,W}) into a canvas. view: demo | field | trail | worth | plain; opts.going: mark GO cells */
  function paintWorld(ctx, small, ca, view, opts) {
    opts = opts || {};
    const H = ca.H, W = ca.W, st = ca.state;
    if (small.width !== W || small.height !== H) { small.width = W; small.height = H; }
    const sctx = small.getContext('2d');
    const id = sctx.createImageData(W, H), px = id.data;
    const showF = view === 'demo' || view === 'field', showT = view === 'demo' || view === 'trail';
    for (let i = 0; i < H * W; i++) {
      const o = i * C, im = st[o], sc = st[o + CH.SC], f = st[o + CH.F], trl = st[o + CH.TRL];
      const eaten = st[o + CH.EAT] > 0.5 * MPIN;
      let c;
      if (im < 0.1) c = COL.wall;
      else if (f > 0.5) c = opts.going && st[o + CH.GO] > 0.5 ? COL.going : (im > 0.85 && !eaten) ? mix(COL.blob, COL.food, 0.45) : COL.blob;
      else if (im > 0.85 && !eaten) c = COL.food;
      else if (showT && trl > STEP / 2) c = TRAIL[Math.min(15, Math.round(15 * trl / TBIG))];
      else if (showF && sc > 0) c = BANDS[((Math.round((BIG - sc) / STEP) % 12) + 12) % 12];
      else if (view === 'worth' && st[o + CH.VS] > 0) c = VSB[((Math.round((BIG - st[o + CH.VS]) / STEP) % 12) + 12) % 12];
      else c = COL.ground;
      px[i * 4] = c[0]; px[i * 4 + 1] = c[1]; px[i * 4 + 2] = c[2]; px[i * 4 + 3] = 255;
    }
    sctx.putImageData(id, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.drawImage(small, 0, 0, ctx.canvas.width, ctx.canvas.height);
  }
  const WORLD_LEGEND = [[rgbs(COL.wall), 'wall'], [rgbs(COL.ground), 'open ground'], [rgbs(COL.food), 'food'],
    [rgbs(COL.blob), 'blob (F = 1)'], ['linear-gradient(90deg,' + rgbs(TRAIL[2]) + ',' + rgbs(TRAIL[15]) + ')', 'trail: where the blob has been lately'],
    ['linear-gradient(90deg,' + rgbs(BANDS[0]) + ',' + rgbs(BANDS[11]) + ')', 'field: one ring = one cell of distance']];
  function cellTip(ca, y, x) {
    const im = ca.img(y, x);
    if (!(im > 0.1)) return '<b>wall</b> (' + y + ', ' + x + ')<br><span class="d">not a cell: never computes anything</span>';
    const g = c => ca.get(y, x, c), eaten = g(CH.EAT) > 0.5 * MPIN;
    const kind = (im > 0.85 ? (eaten ? 'eaten food' : 'food') : 'ground') + (g(CH.F) > 0.5 ? ' · blob' : '');
    const sc = g(CH.SC);
    return '<b>' + kind + '</b> (' + y + ', ' + x + ')<br>field SC ' + fmt(sc) +
      (sc > TBIG ? ' <span class="d">= a pile ' + Math.round((BIG - sc) / STEP) + ' cells away</span>' : sc > 0 ? ' <span class="d">(no pile in reach: unexplored ground)</span>' : '') +
      '<br>trail ' + fmt(g(CH.TRL)) + (g(CH.TRL) > 0 ? ' <span class="d">(left ' + Math.round((TBIG - g(CH.TRL)) / STEP) + ' updates ago)</span>' : '') +
      '<br>worth VS ' + fmt(g(CH.VS)) + ' · best beside MXS ' + fmt(g(CH.MXS)) +
      '<br>GO ' + fmt(g(CH.GO)) + ' · MV ' + fmt(g(CH.MV)) + ' · count ' + Math.round(g(CH.CLK) / CU) + '<br><span class="d">click with ⌕ Inspect to see the whole computation</span>';
  }

  // =====================================================================================================
  // 1. live blob editor   mountLive(id, {size: 31, seed: 4, maze: true, speed: 8, inspector: 'blob-inspector'})
  // =====================================================================================================
  const LIVE = [];
  function mountLive(id, opts) {
    opts = opts || {};
    const el = root(id, 'bb-live');
    const G = opts.size || 31;
    let seed = opts.seed || 4;
    let ca = null;
    const L = { G, sel: null, follow: true, listeners: [], el };
    let tool = 'insp', playing = opts.play === undefined ? true : !!opts.play, speed = opts.speed || 8, view = opts.view || 'trail', going = false, inView = true, dirty = true;
    let lastSmell = 0;

    const stage = h('div', { class: 'bb-stage' }, el);
    const cv = h('canvas', { class: 'bb-cv', width: G * 16, height: G * 16, style: 'cursor:pointer;aspect-ratio:1' }, stage);
    const ctx = cv.getContext('2d');
    const small = document.createElement('canvas');
    const status = h('div', { class: 'bb-status' }, el);
    const b1 = h('div', { class: 'bb-bar' }, el);
    const bPlay = h('button', { class: 'bb-b acc' }, b1, '❚❚ Pause');
    const bStep = h('button', { class: 'bb-b', title: 'one step of the automaton (one count of the clock)' }, b1, '+1 step');
    const bPer = h('button', { class: 'bb-b', title: 'one whole period: 48 steps' }, b1, '+1 period');
    const bRe = h('button', { class: 'bb-b yel', title: 'zero every register but the world and the blob, and start the clock again' }, b1, '↺ Reset registers');
    const bNew = h('button', { class: 'bb-b' }, b1, 'New maze');
    const bRoom = h('button', { class: 'bb-b' }, b1, 'Open room');
    h('span', { class: 'bb-sp' }, b1);
    const lsp = h('label', { class: 'bb-l' }, b1, 'Speed ');
    const sel = h('select', { class: 'bb-sel' }, lsp);
    [1, 2, 4, 8, 16, 32].forEach(v => h('option', { value: v }, sel, v + ' step' + (v > 1 ? 's' : '') + ' / frame'));
    sel.value = speed; sel.onchange = () => { speed = +sel.value; };
    const b2 = h('div', { class: 'bb-bar' }, el);
    seg(b2, [['insp', '⌕ Inspect'], ['wall', '▮ Wall'], ['ground', '⌫ Ground'], ['food', '● Food'], ['blob', '◼ Blob'], ['erase', '◻ Erase blob']], tool, v => { tool = v; cv.style.cursor = v === 'insp' ? 'pointer' : 'crosshair'; });
    h('span', { class: 'bb-sp' }, b2);
    const lv = h('label', { class: 'bb-l' }, b2, 'Show ');
    const vsel = h('select', { class: 'bb-sel' }, lv);
    VIEWS.forEach(([v, t]) => h('option', { value: v }, vsel, t));
    vsel.value = view;
    vsel.onchange = () => { view = vsel.value; dirty = true; };
    const b3 = h('div', { class: 'bb-bar' }, el);
    const tg = (label, on, set, title) => {
      const b = h('button', { class: 'bb-b' + (on ? ' on' : ''), title: title || '' }, b3, label);
      b.onclick = () => { on = !on; b.classList.toggle('on', on); set(on, b); dirty = true; };
      return b;
    };
    tg('Noise σ = 0.02', false, on => { ca.noise = on ? 0.02 : 0; }, 'add Gaussian noise to every register update, every step (as the demo\'s noise switch)');
    tg('Mark cells that say GO', false, on => { going = on; }, 'colour blob cells whose GO register is 1 amber');
    legend(el, WORLD_LEGEND);

    function setCA(c) { ca = c; L.ca = c; lastSmell = 0; pickSel(true); dirty = true; L.listeners.forEach(f => f(true)); }
    function newMaze() { setCA(CA.newWorld(G, { seed: seed++, maze: true })); }
    function openRoom() { setCA(CA.newWorld(G, { seed: seed++, maze: false })); }
    function pickSel(force) {      // the inspector follows a blob cell (the one nearest to the last one)
      if (!L.follow && !force) return;
      if (L.sel && ca.isBlob(L.sel[0], L.sel[1]) && !force) return;
      const cs = ca.cells();
      if (!cs.length) return;
      let best = cs[0], bd = 1e9;
      const [sy, sx] = L.sel || [0, 0];
      for (const i of cs) { const d = Math.abs(((i / G) | 0) - sy) + Math.abs(i % G - sx); if (d < bd) { bd = d; best = i; } }
      L.sel = [(best / G) | 0, best % G];
    }
    const cellOf = e => { const r = cv.getBoundingClientRect(); return [Math.floor((e.clientY - r.top) / r.height * G), Math.floor((e.clientX - r.left) / r.width * G)]; };
    let drawing = false, last = null;
    cv.addEventListener('pointerdown', e => {
      const [y, x] = cellOf(e);
      if (tool === 'insp') { select(y, x); return; }
      drawing = true; last = null; cv.setPointerCapture(e.pointerId); edit(e); e.preventDefault();
    });
    function edit(e) {
      const [y, x] = cellOf(e);
      if (last && (last[0] !== y || last[1] !== x)) ca.line(last[0], last[1], y, x, tool); else ca.paint(y, x, tool);
      last = [y, x]; dirty = true;
    }
    cv.addEventListener('pointermove', e => {
      if (drawing) { edit(e); return; }
      const [y, x] = cellOf(e);
      if (y < 0 || x < 0 || y >= G || x >= G) return;
      tip(e, cellTip(ca, y, x));
    });
    cv.addEventListener('pointerleave', untip);
    const stop = () => { drawing = false; last = null; };
    cv.addEventListener('pointerup', stop); cv.addEventListener('pointercancel', stop);
    function select(y, x) {
      L.sel = (y >= 0 && x >= 0 && y < G && x < G) ? [y, x] : null;
      L.follow = !!(L.sel && ca.isBlob(y, x));
      dirty = true; L.listeners.forEach(f => f(true));
    }
    L.select = select;
    function syncPlay() {
      playLabel(bPlay, playing);
      if (L.playing !== playing) { L.playing = playing; if (ca) L.listeners.forEach(f => f(true)); }   // the inspector shows the busy parts only when paused
    }
    const advance = k => { ca.step(k); pickSel(false); dirty = true; };
    bPlay.onclick = () => { playing = !playing; syncPlay(); };
    bStep.onclick = () => { playing = false; syncPlay(); advance(1); L.listeners.forEach(f => f(true)); };
    bPer.onclick = () => { playing = false; syncPlay(); advance(PER); L.listeners.forEach(f => f(true)); };
    bRe.onclick = () => { ca.clearRegisters(true); dirty = true; };
    bNew.onclick = newMaze; bRoom.onclick = openRoom;
    visible(el, v => { inView = v; });

    function readout() {
      const r = ca.read();
      if (r.best > 0) lastSmell = r.best; else if (!r.cells) lastSmell = 0;
      const sm = r.best || lastSmell, ph = phaseOf(r.count);
      const n2 = v => String(v).padStart(2, ' ');
      status.innerHTML =
        '<div>count <b>' + n2(r.count) + '</b> / ' + (PER - 1) + ' <span class="dim">· step ' + ca.steps + '</span></div>' +
        '<div>cells <b>' + n2(r.cells) + '</b> in <b>' + r.pieces + '</b> piece' + (r.pieces === 1 ? '' : 's') + (r.food ? ' · eaten <b>' + r.eaten + '</b>/' + r.food : '') + '</div>' +
        '<div>' + (sm > TBIG ? 'smells food <b>' + Math.round((BIG - sm) / STEP) + '</b> cells away' : sm > 0 ? 'no food in reach — exploring' : 'nothing to go on yet') + '</div>' +
        '<div>going <b>' + n2(r.going) + '</b> <span class="dim">' + ph.label + '</span></div>';
      L.last = r;
    }
    function draw() {
      paintWorld(ctx, small, ca, view, { going });
      if (L.sel) {
        const c = cv.width / G, [y, x] = L.sel;
        ctx.strokeStyle = 'rgba(194,83,27,.85)'; ctx.lineWidth = 2; ctx.strokeRect((x - 1) * c + 1, (y - 1) * c + 1, 3 * c - 2, 3 * c - 2);
        ctx.strokeStyle = '#c2531b'; ctx.lineWidth = 3; ctx.strokeRect(x * c + 1.5, y * c + 1.5, c - 3, c - 3);
      }
      readout();
    }
    let fc = 0;
    function frame() {
      if (inView) {
        if (playing) advance(speed);
        if (dirty) { draw(); dirty = false; if (++fc % 2 === 0 || !playing) L.listeners.forEach(f => f(false)); }
      }
      requestAnimationFrame(frame);
    }
    if (opts.ca) setCA(opts.ca); else if (opts.maze === false) openRoom(); else newMaze();
    syncPlay();
    draw();
    requestAnimationFrame(frame);
    L.api = { newMaze, openRoom, select, setCA, get ca() { return ca; }, play: v => { playing = !!v; syncPlay(); },
      setView: v => { view = v; vsel.value = v; dirty = true; }, redraw: () => { dirty = true; } };
    LIVE.push(L);
    if (opts.inspector) mountInspector(opts.inspector, { source: L });
    return L.api;
  }

  // =====================================================================================================
  // 2. cell inspector   mountInspector(id, {source}) - follows the live editor; makes its own if there is none
  // =====================================================================================================
  const CORNER_USED = (() => {     // which first-layer units read a diagonal neighbour at all
    const parts = new Set();
    MODEL.l1.forEach((terms, u) => terms.forEach(([tap]) => { if ([0, 2, 6, 8].includes(tap)) parts.add(MODEL.parts1[u]); }));
    return [...parts];
  })();
  function mountInspector(id, opts) {
    opts = opts || {};
    const el = root(id, 'bb-insp');
    let L = opts.source || LIVE[0];
    if (!L) {           // no live editor on the page: a compact one inside the inspector
      const box = h('div', { style: 'max-width:420px;margin-bottom:12px' }, el);
      mountLive(box, { size: 21, seed: 3, speed: 4 });
      L = LIVE[LIVE.length - 1];
    }
    const body = h('div', null, el);
    let lastKey = '', open = {};
    function render(force) {
      if (!L.sel) { body.innerHTML = '<div class="bb-empty">Choose <b>⌕ Inspect</b> and click a cell to see what it reads, which units fire and what it writes.</div>'; return; }
      const ca = L.ca, [y, x] = L.sel, G = L.G;
      const p = ca.probe(y, x);
      const key = y + ',' + x + ',' + ca.steps + ',' + p.patch[4 * C + CH.F] + ',' + p.patch[4 * C + CH.SC] + ',' + !!L.playing;
      if (!force && key === lastKey) return;
      lastKey = key;
      body.querySelectorAll('details').forEach(d => { open[d.dataset.k] = d.open; });
      const g = c => p.patch[4 * C + c];
      const im = g(0), cnt = Math.round(g(CH.CLK) / CU), ph = phaseOf(cnt);
      const kind = !(im > 0.1) ? 'wall' : (im > 0.85 ? (g(CH.EAT) > 0.5 * MPIN ? 'eaten food' : 'food') : 'ground') + (g(CH.F) > 0.5 ? ' · blob cell' : '');
      let out = '<div class="bb-t">Cell (' + y + ', ' + x + ') · ' + kind + ' · step ' + ca.steps + '</div><div class="bb-s">count ' + cnt + ' of the period: ' + ph.label +
        (L.follow ? ' · following this blob cell' : '') + '</div>';
      if (!(im > 0.1)) { body.innerHTML = out + '<div class="bb-empty">A wall is not a cell: it never computes, and its neighbours read its registers as the page left them (zero).</div>'; return; }
      out += '<h4>What it reads: its 3 × 3 neighbourhood</h4><div class="bb-nb">';
      for (let t = 0; t < 9; t++) {
        const q = k => p.patch[t * C + k];
        const corner = t === 0 || t === 2 || t === 6 || t === 8;
        const yy = y + ((t / 3) | 0) - 1, xx = x + (t % 3) - 1, outside = yy < 0 || xx < 0 || yy >= G || xx >= G;
        let bg = '#f4f5f7', fg = INK;
        if (!(q(0) > 0.1)) { bg = rgbs(COL.wall); fg = '#9aa0a8'; }
        else if (q(CH.F) > 0.5) { bg = rgbs(q(CH.GO) > 0.5 ? COL.going : COL.blob); }
        else if (q(0) > 0.85 && q(CH.EAT) < 0.5 * MPIN) { bg = rgbs(COL.food); fg = '#fff'; }
        const txt = !(q(0) > 0.1) ? (outside ? 'outside<br>reads 0' : 'wall') :
          'SC ' + fmt(q(CH.SC)) + '<br>VS ' + fmt(q(CH.VS)) + '<br>TRL ' + fmt(q(CH.TRL)) + '<br>F ' + fmt(q(CH.F)) + ' GO ' + fmt(q(CH.GO));
        out += '<div class="' + (corner ? 'corner' : '') + (t === 4 ? ' me' : '') + '" style="background:' + bg + ';color:' + fg + '" title="' +
          (corner ? 'a diagonal: read only by ' + CORNER_USED.join(', ') + ' units' : TAPNAME[t]) + '">' + txt + '</div>';
      }
      out += '</div><div class="bb-s" style="margin-top:4px">Faded corners: the only weights on a diagonal neighbour feed ' + CORNER_USED.join(', ') + ' units, which nothing reads.</div>';
      if (L.playing) {   // these change at every step and are unreadable while it runs: show them once paused
        body.innerHTML = out + '<div class="bb-empty" style="margin-top:12px">Pause, or press <b>+1 step</b>, to read what this cell decides, its twelve registers and which units fire.</div>';
        return;
      }
      out += '<h4>What it decides this step</h4><div class="bb-say">' + explain(p, cnt, ph) + '</div>';
      out += '<h4>Its twelve registers: now → after this step</h4><table class="bb-reg">';
      for (let c = 0; c < C; c++) {
        const now = g(c), d = c ? p.delta[c - 1] : 0, nxt = now + d, changed = Math.abs(d) > 1e-3;
        out += '<tr class="' + (changed && c !== CH.CLK ? 'ch' : '') + '" title="' + MODEL.channel_text[CHN[c]] + '"><td>' + c + ' ' + CHN[c] + '</td><td class="n">' + fmt(now) + '</td><td>→</td><td class="n">' + fmt(nxt) +
          '</td><td style="color:' + DIM + ';white-space:normal">' + (c === 0 ? 'never written by the network' : changed ? 'Δ ' + fmt(d) : '') + '</td></tr>';
      }
      out += '</table>';
      const f1 = Array.from(p.h1).filter(v => v > 0).length, f2 = Array.from(p.h2).filter(v => v > 0).length;
      out += '<h4>Which units fire: ' + f1 + ' of ' + MODEL.used1 + ' in layer 1, ' + f2 + ' of ' + MODEL.used2 + ' in layer 2</h4>';
      PARTS.forEach(part => {
        const rows = [];
        const add = (vals, names, parts, n, L) => { for (let u = 0; u < n; u++) if (parts[u] === part && vals[u] > 0) rows.push([L, u, names[u], vals[u]]); };
        add(p.h1, MODEL.names1, MODEL.parts1, MODEL.hidden1, 1); add(p.h2, MODEL.names2, MODEL.parts2, MODEL.hidden2, 2);
        if (!rows.length) return;
        out += '<details data-k="' + part + '"' + (open[part] ? ' open' : '') + '><summary><i style="background:' + PART_COL[part] + '"></i><b>' + part + '</b> · ' + rows.length + ' firing</summary><div class="bb-units">' +
          rows.map(([Ly, u, nm, v]) => {
            const w = Math.min(100, 12 + 88 * Math.log10(1 + v) / Math.log10(1 + 1e6));
            return '<div class="bb-u" title="' + PART_TXT[part] + '"><span>L' + Ly + '#' + u + ' ' + nm + '</span><span class="bar"><i style="width:' + w + '%;background:' + PART_COL[part] + '"></i></span><span class="v">' + fmt(v) + '</span></div>';
          }).join('') + '</div></details>';
      });
      body.innerHTML = out;
    }
    L.listeners.push(render);
    render(true);
    return { render };
  }
  // a plain-language reading of one cell's step, from the probe (every number comes from the network itself)
  function explain(p, cnt, ph) {
    const g = (t, c) => p.patch[t * C + c], me = c => g(4, c);
    const dl = c => p.delta[c - 1], nxt = c => me(c) + dl(c);
    const blob = me(CH.F) > 0.5, d = ph.d, [dy, dx] = DELTA[d], ta = (dy + 1) * 3 + (dx + 1), tb = (1 - dy) * 3 + (1 - dx);
    let t = '';
    if (ph.kind === 'field') {
      const nb = [[1, 'up'], [7, 'down'], [3, 'left'], [5, 'right']].filter(([q]) => g(q, 0) > 0.1);
      const best = nb.length ? nb.reduce((a, b) => g(b[0], CH.PUB) > g(a[0], CH.PUB) ? b : a) : null;
      if (me(0) > 0.85 && me(CH.EAT) < 0.5 * MPIN) t += 'An uneaten <b>food</b> square: the pin holds its field at ' + fmt(BIG) + '. ';
      else t += 'The field takes a step: SC ← max(own PUB ' + fmt(me(CH.PUB)) + (best ? ', largest neighbour PUB ' + fmt(g(best[0], CH.PUB)) + ' (' + best[1] + ')' : '') + ') − ' + STEP + ' = <b>' + fmt(nxt(CH.SC)) + '</b>' +
        (nxt(CH.SC) > TBIG ? ' — a pile ' + Math.round((BIG - nxt(CH.SC)) / STEP) + ' cells away. ' : ' — no pile in reach, so this is what forgotten ground is worth. ');
      t += 'The trail: ' + (blob ? 'pinned at ' + fmt(TBIG) + ' while the blob stands here.' : fmt(me(CH.TRL)) + ' → ' + fmt(nxt(CH.TRL)) + '.');
    } else if (ph.kind === 'decide') {
      if (!blob) t += 'Decision count for ' + ARROW[d] + ', but there is no blob here: nothing to decide. ';
      else {
        const open = g(ta, 0) > 0.1, empty = g(ta, CH.F) <= 0.5, vsA = g(ta, CH.VS), mxs = me(CH.MXS), pub = me(CH.PUB);
        const best = vsA >= mxs - KC.LAT / 2, better = mxs - pub >= KC.WANT * KC.LAT, rest = me(CH.MV) < 0.5;
        const ok = v => v ? '<span style="color:' + S3 + '">✓</span>' : '<span style="color:' + S2 + '">✗</span>';
        t += 'Is it going <b>' + DIRWORD[d] + '</b>? square ahead open ' + ok(open) + ', empty ' + ok(empty) + ', the best of the four (VS ' + fmt(vsA) + ' vs best ' + fmt(mxs) + ') ' + ok(best) +
          ', better than here (best ' + fmt(mxs) + ' vs own PUB ' + fmt(pub) + ') ' + ok(better) + ', not moved in the last two periods (MV ' + fmt(me(CH.MV)) + ') ' + ok(rest) +
          ' → GO = <b>' + fmt(Math.max(0, nxt(CH.GO))) + '</b>.';
      }
    } else if (ph.kind === 'follow') {
      if (!blob) t += 'The intent travels back along the body (' + ARROW[d] + '); no blob here. ';
      else if (me(CH.GO) > 0.5) t += 'This cell is going ' + ARROW[d] + ' and keeps its GO while the intent travels back. ';
      else t += 'The cell ahead (' + DIRWORD[d] + ') ' + (g(ta, CH.F) > 0.5 ? (g(ta, CH.GO) > 0.5 ? 'is going, so this cell follows: GO ← <b>1</b>.' : 'is blob but not going: GO stays ' + fmt(nxt(CH.GO)) + '.') : 'is not blob: GO stays ' + fmt(nxt(CH.GO)) + '.');
    } else if (ph.kind === 'move') {
      const df = dl(CH.F);
      if (df < -0.5) t += 'It said it was going ' + ARROW[d] + ': it <b>gives its F</b> to the square ahead (F ← 0).';
      else if (df > 0.5) t += 'The cell ' + DIRWORD[{ U: 'D', D: 'U', L: 'R', R: 'L' }[d]] + ' of it said it was going ' + ARROW[d] + ': this square <b>takes the F</b> (F ← 1) and MV ← 2.';
      else t += 'Move count ' + ARROW[d] + ': ' + (blob ? 'it is not going, so it stays.' : 'no cell is coming here.');
      if (blob && g(tb, CH.F) > 0.5 && g(tb, CH.GO) > 0.5 && df > -0.5) t += ' (The cell behind it is going and moves into it only if it leaves.)';
    } else {
      t += 'Nothing changes in the field or the blob on this count: PUB, VS and MXS each re-read what the step before changed, so the next decision is made out of three readings of the same field.';
      if (cnt === 0) t += ' The countdown MV comes down by one: ' + fmt(me(CH.MV)) + ' → ' + fmt(Math.max(0, nxt(CH.MV))) + '.';
    }
    if (me(0) > 0.85 && me(CH.EAT) < 0.5 * MPIN && dl(CH.EAT) > 1) t += ' <b>Eaten</b>: the blob is beside it, EAT latches at ' + fmt(MPIN) + (dl(CH.F) > 0.5 ? ' and the square becomes body.' : '.');
    return t;
  }

  // =====================================================================================================
  // 3. the period   mountPeriod(id) - the 48 counts; follows the live editor's clock if there is one
  // =====================================================================================================
  function mountPeriod(id) {
    const el = root(id, 'bb-period');
    const W = 700, cw = W / PER;
    const svg = s('svg', { viewBox: '0 0 ' + W + ' 104' }, el);
    for (let b = 0; b < 4; b++) s('text', { x: b * 12 * cw + 6 * cw, y: 12, 'text-anchor': 'middle', 'font-size': 11.5, 'font-weight': 700, fill: INK }, svg, 'direction ' + ARROW[DIRS[b]] + ' ' + DIRWORD[DIRS[b]]);
    const cells = [];
    for (let c = 0; c < PER; c++) {
      const ph = phaseOf(c);
      const r = s('rect', { x: c * cw + 1, y: 22, width: cw - 2, height: 34, rx: 3, fill: PHASE_COL[ph.kind] }, svg);
      s('text', { x: c * cw + cw / 2, y: 70, 'text-anchor': 'middle', 'font-size': 9, fill: DIM }, svg, String(c));
      hover(r, '<b>count ' + c + '</b> (clock ' + c * CU + ')<br>' + ph.label);
      cells.push(r);
    }
    const mark = s('path', { d: '', fill: INK }, svg);
    const lab = s('text', { x: 0, y: 98, 'font-size': 11, fill: INK2 }, svg, '');
    legend(el, [[PHASE_COL.idle, 'nothing changes: the readings catch up'], [PHASE_COL.field, 'the field and the trail step'], [PHASE_COL.decide, 'blob cells decide (GO)'],
      [PHASE_COL.follow, 'GO travels back along the body, 7 counts'], [PHASE_COL.move, 'the blob moves']]);
    h('div', { class: 'bb-s', style: 'margin-top:6px' }, el, 'One period is ' + PER + ' steps, the same block of twelve for each direction. The field floods four cells a period; a cell moves at most once in two periods, so the blob walks one cell in ' + 2 * PER + ' steps.');
    function tick() {
      const L = LIVE[0];
      if (L && L.ca && L.last) {
        const c = L.last.count, x = c * cw + cw / 2;
        mark.setAttribute('d', 'M' + (x - 5) + ',80 L' + (x + 5) + ',80 L' + x + ',73 Z');
        lab.setAttribute('x', Math.min(W - 260, Math.max(0, x - 40)));
        lab.textContent = 'the live blob above is on count ' + c + ': ' + phaseOf(c).label;
      }
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  // =====================================================================================================
  // 4. a walk, period by period   mountMotion(id, {size: 21, seed: 6, periods: 220})  (run live, once)
  // =====================================================================================================
  function mountMotion(id, opts) {
    opts = opts || {};
    const el = root(id, 'bb-motion');
    const G = opts.size || 21, T = opts.periods || 220;
    const ca = CA.newWorld(G, { seed: opts.seed || 6, maze: true });
    const n = G * G, img = ca.world();
    const foodCells = []; for (let i = 0; i < n; i++) if (img[i] > 0.85) foodCells.push(i);
    const startCells = ca.cells();
    const dist = CA.bfs(img, G, G, foodCells);
    const route = Math.min(...startCells.map(i => dist[i]));
    const frames = [];      // per period: Int16 field ring index, Uint8 trail, F mask, eaten mask
    const series = { cells: [], pieces: [], smell: [], eaten: [] };
    const rec = () => {
      const k = new Int16Array(n), tr = new Uint8Array(n), f = new Uint8Array(n), e = new Uint8Array(n);
      for (let i = 0; i < n; i++) {
        const o = i * C, sc = ca.state[o + CH.SC];
        k[i] = sc > 0 ? Math.round((BIG - sc) / STEP) : -1; tr[i] = Math.min(255, Math.round(255 * ca.state[o + CH.TRL] / TBIG));
        f[i] = ca.state[o] > 0.1 && ca.state[o + CH.F] > 0.5 ? 1 : 0; e[i] = ca.state[o + CH.EAT] > 0.5 * MPIN ? 1 : 0;
      }
      frames.push({ k, tr, f, e });
      const r = ca.read();
      series.cells.push(r.cells); series.pieces.push(r.pieces); series.smell.push(r.smells); series.eaten.push(r.eaten);
    };
    rec();
    const g = h('div', { class: 'bb-grid2' }, el);
    const left = h('div', null, g), right = h('div', null, g);
    const cv = h('canvas', { class: 'bb-cv', width: G * 14, height: G * 14, style: 'cursor:default;aspect-ratio:1' }, left);
    const ctx = cv.getContext('2d'), small = document.createElement('canvas');
    h('div', { class: 'bb-t' }, right, 'Smell, size and pieces, period by period');
    const sub = h('div', { class: 'bb-s' }, right, '');
    const svg = s('svg', { viewBox: '0 0 440 250' }, right);
    const X0 = 46, X1 = 405, Y0 = 12, Y1 = 196;
    const xs = lin(0, T, X0, X1);
    const ymax = Math.max(10, route + 4), ys = lin(0, ymax, Y1, Y0);
    const ys2 = lin(0, 8, Y1, Y0);
    axes(svg, { x0: X0, x1: X1, y0: Y0, y1: Y1, xs, ys, xt: niceTicks(0, T, 6), yt: niceTicks(0, ymax, 5), xl: 'period (48 steps)', yl: 'cells away from the pile' });
    s('text', { x: X1 + 30, y: (Y0 + Y1) / 2, transform: 'rotate(90 ' + (X1 + 30) + ' ' + (Y0 + Y1) / 2 + ')', 'text-anchor': 'middle', 'font-size': 11.5, fill: INK2 }, svg, 'cells / pieces');
    [0, 2, 4, 6, 8].forEach(v => s('text', { x: X1 + 6, y: ys2(v) + 3.5, 'font-size': 10.5, fill: DIM }, svg, String(v)));
    const pSm = s('path', { fill: 'none', stroke: S3, 'stroke-width': 2 }, svg);
    const pC = s('path', { fill: 'none', stroke: '#d9a400', 'stroke-width': 2 }, svg);
    const pP = s('path', { fill: 'none', stroke: S2, 'stroke-width': 1.6 }, svg);
    const cur = s('line', { y1: Y0, y2: Y1, stroke: INK, 'stroke-width': 1.2 }, svg);
    const eatL = s('line', { y1: Y0, y2: Y1, stroke: '#dc2626', 'stroke-dasharray': '3 3', opacity: 0 }, svg);
    const eatT = s('text', { y: Y0 + 10, 'font-size': 10, fill: '#dc2626' }, svg, '');
    legend(right, [[S3, 'how far the pile is, read off the field under the blob'], ['#d9a400', 'cells'], [S2, 'pieces']]);
    const bar = h('div', { class: 'bb-bar' }, el);
    const bp = h('button', { class: 'bb-b acc' }, bar, ''); playLabel(bp, false);
    const rg = h('input', { type: 'range', min: 0, max: 0, value: 0, style: 'flex:1;min-width:200px;accent-color:' + ACC }, bar);
    const lab = h('span', { class: 'bb-l', style: 'min-width:220px' }, bar);
    const view = { v: 'demo' };
    seg(bar, [['demo', 'field + trail'], ['plain', 'blob only']], 'demo', v => { view.v = v; show(); });
    let t = 0, playing = false, inView = false, built = false;
    const tmp = { H: G, W: G, state: new Float32Array(n * C) };
    function show() {
      const fr = frames[Math.min(t, frames.length - 1)];
      const st = tmp.state;
      for (let i = 0; i < n; i++) {
        const o = i * C; st[o] = img[i]; st[o + CH.SC] = fr.k[i] >= 0 ? BIG - STEP * fr.k[i] : 0; st[o + CH.TRL] = fr.tr[i] / 255 * TBIG; st[o + CH.F] = fr.f[i]; st[o + CH.EAT] = fr.e[i] ? MPIN : 0;
      }
      paintWorld(ctx, small, tmp, view.v);
      cur.setAttribute('x1', xs(t)); cur.setAttribute('x2', xs(t));
      rg.value = t;
      const sm = series.smell[t];
      lab.innerHTML = '<b>period ' + t + '</b> · ' + series.cells[t] + ' cells in ' + series.pieces[t] + ' piece' + (series.pieces[t] === 1 ? '' : 's') + ' · ' + (sm !== null ? 'pile ' + sm + ' cells away' : series.eaten[t] ? 'eaten, exploring' : 'no scent');
    }
    function curves() {
      const N = frames.length;
      pSm.setAttribute('d', pathD(series.smell.map((v, i) => [xs(i), ys(v === null ? 0 : v)]).filter((p, i) => series.smell[i] !== null)));
      pC.setAttribute('d', pathD(series.cells.map((v, i) => [xs(i), ys2(v)])));
      pP.setAttribute('d', pathD(series.pieces.map((v, i) => [xs(i), ys2(v)])));
      const ie = series.eaten.findIndex(v => v > 0);
      if (ie >= 0) { eatL.setAttribute('x1', xs(ie)); eatL.setAttribute('x2', xs(ie)); eatL.setAttribute('opacity', 1); eatT.setAttribute('x', xs(ie) + 3); eatT.textContent = 'first pile square eaten, period ' + ie; }
      rg.max = N - 1;
      sub.textContent = 'A ' + G + ' × ' + G + ' maze laid out the way the demo does it: the pile and the 2 × 2 blob as far apart as the maze allows, ' + route + ' cells by the shortest route. Computed live in your browser by js/automaton.js' + (N <= T ? ' — ' + (N - 1) + ' of ' + T + ' periods so far.' : '.');
    }
    function build() {          // a few periods per frame, so the page never stalls
      if (frames.length > T) { built = true; curves(); return; }
      const t0 = performance.now();
      while (frames.length <= T && performance.now() - t0 < 24) { ca.period(); rec(); }
      curves();
      if (!playing) { t = frames.length - 1; show(); }
      requestAnimationFrame(build);
    }
    rg.oninput = () => { t = +rg.value; playing = false; playLabel(bp, false); show(); };
    bp.onclick = () => { playing = !playing; playLabel(bp, playing); if (playing && t >= frames.length - 1) t = 0; };
    let started = false, last = 0;
    visible(el, v => { inView = v; if (v && !started) { started = true; requestAnimationFrame(build); } });
    (function loop(ts) {
      if (playing && inView && ts - last > 70) { last = ts; t = Math.min(frames.length - 1, t + 1); if (t >= frames.length - 1 && built) { playing = false; playLabel(bp, false); } show(); }
      requestAnimationFrame(loop);
    })(0);
    show(); curves();
  }

  // =====================================================================================================
  // 5. time to food against distance   mountFood(id)
  // =====================================================================================================
  function mountFood(id) {
    const el = root(id, 'bb-chart');
    const F = FIG.food, rows = F.rows;
    const kindOf = r => r.world.startsWith('open') ? (r.blob === 1 ? 'open room, 1 cell' : 'open room, 2 × 2') : r.world.startsWith('1-wide') ? 'maze, 1-wide corridors' : 'maze, 2-wide corridors';
    const KC2 = { 'open room, 1 cell': S1, 'open room, 2 × 2': S3, 'maze, 2-wide corridors': S2, 'maze, 1-wide corridors': S5 };
    const ok = rows.filter(r => r.periods);
    const xmax = Math.max(...rows.map(r => r.distance)) * 1.05, ymax = Math.max(...ok.map(r => r.periods)) * 1.08;
    const svg = s('svg', { viewBox: '0 0 700 330' }, el);
    const X0 = 60, X1 = 680, Y0 = 14, Y1 = 280, xs = lin(0, xmax, X0, X1), ys = lin(0, ymax, Y1, Y0);
    axes(svg, { x0: X0, x1: X1, y0: Y0, y1: Y1, xs, ys, xt: niceTicks(0, xmax, 8), yt: niceTicks(0, ymax, 6), xl: 'shortest route from the blob to the pile (cells)', yl: 'periods until it eats' });
    const fx = [0, xmax];
    s('path', { d: pathD(fx.map(x => [xs(x), ys(F.fit.slope * x + F.fit.intercept)])), stroke: FAINT, 'stroke-dasharray': '4 4', fill: 'none' }, svg);
    s('text', { x: xs(xmax * 0.45), y: ys(F.fit.slope * xmax * 0.45 + F.fit.intercept) + 18, 'font-size': 11, fill: DIM }, svg, 'fit: ' + F.fit.slope.toFixed(2) + ' periods per cell + ' + F.fit.intercept.toFixed(1));
    rows.forEach(r => {
      const k = kindOf(r), y = r.periods ? ys(r.periods) : Y0;
      const c = s('circle', { cx: xs(r.distance), cy: y, r: 5, fill: r.periods ? KC2[k] : '#fff', stroke: KC2[k], 'stroke-width': 1.5, opacity: 0.9 }, svg);
      hover(c, '<b>' + r.world + '</b>, blob of ' + r.blob + '<br>route ' + r.distance + ' cells → ' + (r.periods ? 'eaten after <b>' + r.periods + '</b> periods (' + (r.periods / r.distance).toFixed(2) + ' per cell)' : '<b>not eaten</b>') +
        '<br><span class="d">pieces on the way: median ' + r.pieces_median + ', at most ' + r.pieces_max + ' · cells at the end ' + r.cells + '</span>');
    });
    legend(el, Object.keys(KC2).map(k => [KC2[k], k]));
    tiles(el, [[F.reached + ' / ' + F.n, 'runs that reached and ate the pile'], [F.periods_per_cell.median.toFixed(2), 'periods per cell of route (median); ' + F.periods_per_cell.min.toFixed(2) + '–' + F.periods_per_cell.max.toFixed(2)],
      [Math.round(F.periods_per_cell.median * PER), 'steps per cell walked (median)'], ['1 cell / 2 periods', 'the speed limit: MV lets a cell move once in two periods']]);
  }

  // =====================================================================================================
  // 6. squeezing through a gap   mountSqueeze(id) - a live run in a small world, plus the measured sweep
  // =====================================================================================================
  function mountSqueeze(id) {
    const el = root(id, 'bb-squeeze');
    const Sq = FIG.squeeze, rows = Sq.rows;
    let gap = 1, side = 3, playing = true, inView = false;
    const Hh = 17, Ww = 31, WX = 15;
    const bar = h('div', { class: 'bb-bar', style: 'margin:0 0 10px' }, el);
    h('span', { class: 'bb-l' }, bar, 'gap');
    seg(bar, [[1, '1'], [2, '2'], [3, '3'], [4, '4'], [5, '5'], [0, 'no wall']], gap, v => { gap = v; reset(); });
    h('span', { class: 'bb-l', style: 'margin-left:8px' }, bar, 'blob');
    seg(bar, [[2, '2 × 2'], [3, '3 × 3'], [4, '4 × 4']], side, v => { side = v; reset(); });
    h('span', { class: 'bb-sp' }, bar);
    const bp = h('button', { class: 'bb-b acc' }, bar, ''); playLabel(bp, true);
    const br = h('button', { class: 'bb-b yel' }, bar, '↺ Restart');
    const g = h('div', { class: 'bb-grid2' }, el);
    const left = h('div', null, g), right = h('div', null, g);
    const cv = h('canvas', { class: 'bb-cv', width: Ww * 14, height: Hh * 14, style: 'cursor:default;aspect-ratio:' + Ww + '/' + Hh }, left);
    const ctx = cv.getContext('2d'), small = document.createElement('canvas');
    const live = h('div', { class: 'bb-status' }, left);
    h('div', { class: 'bb-t' }, right, 'The same run, as measured in NumPy');
    const sub = h('div', { class: 'bb-s' }, right, '');
    const svg = s('svg', { viewBox: '0 0 440 230' }, right);
    let ca, per = 0, n0 = 0;
    const X0 = 40, X1 = 420, Y0 = 10, Y1 = 180;
    function world() {
      const img = CA.openRoom(Hh, Ww);
      if (gap) { for (let y = 1; y < Hh - 1; y++) img[y * Ww + WX] = LV.wall; const y0 = (Hh >> 1) - (gap >> 1); for (let y = y0; y < y0 + gap; y++) img[y * Ww + WX] = LV.ground; }
      const fy = Hh >> 1, fx = Ww - 4; img[fy * Ww + fx] = LV.food;
      const blob = []; const by = (Hh >> 1) - (side >> 1), bx = WX - 3 - side;
      for (let i = 0; i < side; i++) for (let j = 0; j < side; j++) blob.push((by + i) * Ww + bx + j);
      ca = new CA(Hh, Ww).setWorld(img, blob); n0 = blob.length; per = 0;
    }
    const row = () => rows.find(r => r.gap === gap && r.side === side);
    function chart() {
      svg.innerHTML = '';
      const r = row(); if (!r) return;
      const ser = r.series, T = ser.diameter.length, ymax = Math.max(...ser.diameter, 12) + 1;
      const xs = lin(0, T, X0, X1), ys = lin(0, ymax, Y1, Y0);
      axes(svg, { x0: X0, x1: X1, y0: Y0, y1: Y1, xs, ys, xt: niceTicks(0, T, 6), yt: niceTicks(0, ymax, 5), xl: 'period', yl: 'cells' });
      const shade = (a, b, col) => { if (a && b) s('rect', { x: xs(a - 1), y: Y0, width: Math.max(1, xs(b) - xs(a - 1)), height: Y1 - Y0, fill: col, opacity: 0.12 }, svg); };
      shade(r.t_first, r.t_all, S2);
      s('path', { d: pathD(ser.diameter.map((v, i) => [xs(i + 1), ys(v)])), fill: 'none', stroke: S1, 'stroke-width': 2 }, svg);
      s('path', { d: pathD(ser.across.map((v, i) => [xs(i + 1), ys(v)])), fill: 'none', stroke: S3, 'stroke-width': 1.6 }, svg);
      s('path', { d: pathD(ser.pieces.map((v, i) => [xs(i + 1), ys(v)])), fill: 'none', stroke: S2, 'stroke-width': 1.6 }, svg);
      if (r.t_eat) { s('line', { x1: xs(r.t_eat), x2: xs(r.t_eat), y1: Y0, y2: Y1, stroke: '#dc2626', 'stroke-dasharray': '3 3' }, svg); s('text', { x: xs(r.t_eat) + 3, y: Y0 + 10, 'font-size': 10, fill: '#dc2626' }, svg, 'eats'); }
      chart.cur = s('line', { y1: Y0, y2: Y1, stroke: INK, 'stroke-width': 1 }, svg); chart.xs = xs;
      sub.innerHTML = side + ' × ' + side + ' blob, ' + (gap ? 'gap ' + gap + ' cell' + (gap > 1 ? 's' : '') + ' wide' : 'no wall') + ': first cell through in period <b>' + (r.t_first || '–') + '</b>, whole body through in <b>' + (r.t_all || 'not in ' + T) + '</b>' +
        (r.max_diameter_transit !== null ? ', stretched to <b>' + r.max_diameter_transit + '</b> cells end to end on the way (from ' + r.diameter_start + ')' : '') + (r.recover_periods !== undefined && r.recover_periods !== null ? ', one compact piece again ' + r.recover_periods + ' periods later' : '') + '.';
    }
    function reset() { world(); chart(); draw(); }
    function draw() {
      paintWorld(ctx, small, ca, 'demo');
      const cs = ca.cells(), across = cs.filter(i => i % Ww > WX).length;
      let dmax = 0; for (const a of cs) for (const b of cs) dmax = Math.max(dmax, Math.abs(((a / Ww) | 0) - ((b / Ww) | 0)) + Math.abs(a % Ww - b % Ww));
      const rd = ca.read();
      live.innerHTML = '<div>period <b>' + per + '</b></div><div>cells <b>' + cs.length + '</b> in <b>' + rd.pieces + '</b> piece' + (rd.pieces === 1 ? '' : 's') + '</div><div>through the wall <b>' + across + '</b> / ' + n0 + '</div><div>end to end <b>' + dmax + '</b> cells' + (rd.eaten ? ' · eaten' : '') + '</div>';
      if (chart.cur) { chart.cur.setAttribute('x1', chart.xs(per)); chart.cur.setAttribute('x2', chart.xs(per)); }
    }
    legend(right, [[S1, 'end to end: the two cells furthest apart (Manhattan)'], [S3, 'cells through the wall'], [S2, 'pieces'], ['rgba(194,83,27,.25)', 'in transit']]);
    // the sweep: every gap and size
    const sw = h('div', { style: 'margin-top:14px' }, el);
    h('div', { class: 'bb-t' }, sw, 'Every gap width and every size');
    h('div', { class: 'bb-s' }, sw, 'Periods until the first cell is through and until the whole body is; hover a point. A hollow point: not every cell got through within ' + rows[0].series.cells.length + ' periods.');
    const sv2 = s('svg', { viewBox: '0 0 700 210' }, sw);
    const gaps = [1, 2, 3, 4, 5, 0], SC_ = { 2: S1, 3: S2, 4: S3 };
    const xs2 = i => 80 + i * 105, ymax2 = Math.max(...rows.map(r => r.t_all || r.series.cells.length)) * 1.05, ys2 = lin(0, ymax2, 170, 10);
    axes(sv2, { x0: 50, x1: 690, y0: 10, y1: 170, xs: v => xs2(v), ys: ys2, xt: [0, 1, 2, 3, 4, 5], yt: niceTicks(0, ymax2, 4), xf: i => gaps[i] ? 'gap ' + gaps[i] : 'no wall', yl: 'periods' });
    [2, 3, 4].forEach((sd, k) => {
      const pts = gaps.map((gp, i) => [i, rows.find(r => r.gap === gp && r.side === sd)]);
      s('path', { d: pathD(pts.filter(p => p[1] && p[1].t_all).map(([i, r]) => [xs2(i) + (k - 1) * 12, ys2(r.t_all)])), fill: 'none', stroke: SC_[sd], 'stroke-width': 1.5, opacity: 0.6 }, sv2);
      pts.forEach(([i, r]) => {
        if (!r) return;
        const x = xs2(i) + (k - 1) * 12;
        if (r.t_first) s('line', { x1: x, x2: x, y1: ys2(r.t_first), y2: ys2(r.t_all || r.series.cells.length), stroke: SC_[sd], 'stroke-width': 1, opacity: 0.5 }, sv2);
        const c = s('circle', { cx: x, cy: ys2(r.t_all || r.series.cells.length), r: 5, fill: r.t_all ? SC_[sd] : '#fff', stroke: SC_[sd], 'stroke-width': 1.5, style: 'cursor:pointer' }, sv2);
        if (r.t_first) s('circle', { cx: x, cy: ys2(r.t_first), r: 3, fill: '#fff', stroke: SC_[sd] }, sv2);
        hover(c, '<b>' + sd + ' × ' + sd + ', ' + (r.gap ? 'gap ' + r.gap : 'no wall') + '</b><br>first through: period ' + (r.t_first || '–') + '<br>all through: ' + (r.t_all ? 'period ' + r.t_all : 'not within the run') +
          '<br>stretched to ' + (r.max_diameter_transit === null ? '–' : r.max_diameter_transit) + ' end to end (from ' + r.diameter_start + ')<br>pieces in transit: at most ' + (r.pieces_max_transit === null ? '–' : r.pieces_max_transit) +
          '<br>never fewer than ' + r.min_cells + ' cells (started with ' + r.cells + ')' + (r.t_eat ? '<br>ate the food: period ' + r.t_eat : '') + '<br><span class="d">click to run it on the left</span>');
        c.addEventListener('click', () => { gap = r.gap; side = r.side; el.querySelectorAll('.bb-seg')[0].querySelectorAll('button').forEach((b, j) => b.classList.toggle('on', [1, 2, 3, 4, 5, 0][j] === gap)); el.querySelectorAll('.bb-seg')[1].querySelectorAll('button').forEach((b, j) => b.classList.toggle('on', [2, 3, 4][j] === side)); reset(); });
      });
    });
    legend(sw, [[S1, '2 × 2 (4 cells)'], [S2, '3 × 3 (9 cells)'], [S3, '4 × 4 (16 cells)'], ['#fff', 'small ring: first cell through · big dot: whole body through']]);
    bp.onclick = () => { playing = !playing; playLabel(bp, playing); };
    br.onclick = reset;
    visible(el, v => { inView = v; });
    let acc = 0, last = 0;
    (function loop(ts) {
      if (playing && inView && ca && per < 160) {
        const t0 = performance.now();
        while (performance.now() - t0 < 20 && acc < PER) { ca.step(4); acc += 4; }
        if (acc >= PER) { acc = 0; per++; }
        if (ts - last > 30) { last = ts; draw(); }
      }
      requestAnimationFrame(loop);
    })(0);
    reset();
  }

  // =====================================================================================================
  // 7. cohesion   mountCohesion(id)
  // =====================================================================================================
  function mountCohesion(id) {
    const el = root(id, 'bb-chart');
    const Co = FIG.cohesion, shapes = Co.shapes;
    const SCOL = [S1, S3, S2, S5, S4, S6, '#5b6b82', '#d9a400'];
    let on = new Set(['2x2', '2x3', '3x3', '5x5']);
    const bar = h('div', { class: 'bb-bar', style: 'margin:0 0 6px' }, el);
    h('span', { class: 'bb-l' }, bar, 'bodies dropped in an empty ' + Co.world.split(',')[0] + ', nothing to smell:');
    shapes.forEach((sh, i) => {
      const b = h('button', { class: 'bb-b' + (on.has(sh.shape) ? ' on' : ''), style: 'border-left:4px solid ' + SCOL[i] }, bar, sh.shape.replace('x', ' × '));
      b.onclick = () => { if (on.has(sh.shape)) on.delete(sh.shape); else on.add(sh.shape); b.classList.toggle('on'); draw(); };
    });
    const svg = s('svg', { viewBox: '0 0 700 250' }, el);
    const X0 = 50, X1 = 690, Y0 = 10, Y1 = 200, T = Co.periods;
    const ymax = Math.max(...shapes.map(x => x.max)) + 1;
    const xs = lin(0, T, X0, X1), ys = lin(0, ymax, Y1, Y0);
    function draw() {
      svg.innerHTML = '';
      axes(svg, { x0: X0, x1: X1, y0: Y0, y1: Y1, xs, ys, xt: niceTicks(0, T, 8), yt: niceTicks(0, ymax, ymax > 8 ? 5 : ymax), xl: 'period', yl: 'pieces' });
      shapes.forEach((sh, i) => {
        if (!on.has(sh.shape)) return;
        const p = s('path', { d: pathD(sh.pieces.map((v, k) => [xs(k + 1), ys(v + (i - 3) * 0.04)])), fill: 'none', stroke: SCOL[i], 'stroke-width': 1.8, opacity: 0.9 }, svg);
        hover(p, '<b>' + sh.shape + '</b> (' + sh.cells + ' cells): pieces median ' + sh.median + ', at most ' + sh.max + ', in one piece ' + Math.round(100 * sh.one_piece_share) + '% of the time<br><span class="d">cells ' + sh.cells_min + '..' + sh.cells_max + ' · ' + sh.squares_visited + ' squares visited</span>');
      });
    }
    draw();
    // the summary table: median / max pieces and share of periods in one piece
    const t2 = h('div', { class: 'bb-grid2', style: 'margin-top:12px' }, el);
    const a = h('div', null, t2), b = h('div', null, t2);
    h('div', { class: 'bb-t' }, a, 'Each body over ' + T + ' periods');
    const sv3 = s('svg', { viewBox: '0 0 340 ' + (shapes.length * 24 + 26) }, a);
    const bx = lin(0, ymax, 70, 330);
    shapes.forEach((sh, i) => {
      const y = i * 24 + 4;
      s('text', { x: 62, y: y + 13, 'text-anchor': 'end', 'font-size': 11, fill: INK }, sv3, sh.shape.replace('x', ' × ') + ' (' + sh.cells + ')');
      s('line', { x1: bx(1), x2: bx(sh.max), y1: y + 9, y2: y + 9, stroke: SCOL[i], 'stroke-width': 2, opacity: 0.5 }, sv3);
      s('circle', { cx: bx(sh.median), cy: y + 9, r: 5, fill: SCOL[i] }, sv3);
      s('text', { x: bx(sh.max) + 6, y: y + 13, 'font-size': 10, fill: DIM }, sv3, Math.round(100 * sh.one_piece_share) + '% in one piece');
    });
    niceTicks(1, ymax, 5).forEach(v => s('text', { x: bx(v), y: shapes.length * 24 + 20, 'text-anchor': 'middle', 'font-size': 10, fill: DIM }, sv3, String(v)));
    h('div', { class: 'bb-s' }, a, 'Dot: median pieces; line: from 1 to the most pieces seen.');
    // ablations
    h('div', { class: 'bb-t' }, b, 'Take out the rules that hold a body together');
    const AB = Co.ablations, vars = [...new Set(AB.map(x => x.variant))];
    const sv4 = s('svg', { viewBox: '0 0 340 ' + (vars.length * 40 + 24) }, b);
    const amax = Math.max(...AB.map(x => x.max)) + 1, ax = lin(0, amax, 150, 330);
    vars.forEach((v, i) => {
      const y = i * 40 + 4;
      s('text', { x: 142, y: y + 13, 'text-anchor': 'end', 'font-size': 10.5, fill: INK }, sv4, v.length > 26 ? v.slice(0, v.indexOf('(')).trim() : v);
      ['1x6', '2x3'].forEach((sh, k) => {
        const r = AB.find(x => x.variant === v && x.shape === sh); if (!r) return;
        const yy = y + 6 + k * 14, col = k ? S2 : S1;
        s('line', { x1: ax(1), x2: ax(r.max), y1: yy, y2: yy, stroke: col, 'stroke-width': 2, opacity: 0.45 }, sv4);
        const c = s('circle', { cx: ax(r.median), cy: yy, r: 4.5, fill: col }, sv4);
        hover(c, '<b>' + v + '</b>, ' + sh + '<br>pieces: median ' + r.median + ', at most ' + r.max + ', one piece ' + Math.round(100 * r.one_piece_share) + '% of periods<br>cells ' + r.cells_min + '..' + r.cells_max);
      });
    });
    niceTicks(1, amax, 5).forEach(v => s('text', { x: ax(v), y: vars.length * 40 + 18, 'text-anchor': 'middle', 'font-size': 10, fill: DIM }, sv4, String(v)));
    legend(b, [[S1, 'a line of six'], [S2, 'a 2 × 3 block']]);
    h('div', { class: 'bb-s' }, b, 'Same runs with one rule switched off in the weights: surface tension (COH), the credit an occupied square gets back (OCC), or the intent passed back along the body. The demo\'s notes give a median of four pieces for six cells before these rules.');
  }

  // =====================================================================================================
  // 8. mass over long runs   mountMass(id)
  // =====================================================================================================
  function mountMass(id) {
    const el = root(id, 'bb-chart');
    const Ms = FIG.mass, rows = Ms.rows;
    const COLS = [S2, S1, S3];
    const svg = s('svg', { viewBox: '0 0 700 250' }, el);
    const X0 = 50, X1 = 690, Y0 = 10, Y1 = 200;
    const T = Math.max(...rows.map(r => r.periods)), ymax = Math.max(...rows.map(r => r.max)) + 2;
    const xs = lin(0, T, X0, X1), ys = lin(0, ymax, Y1, Y0);
    axes(svg, { x0: X0, x1: X1, y0: Y0, y1: Y1, xs, ys, xt: niceTicks(0, T, 8), yt: niceTicks(0, ymax, 5), xl: 'period (48 steps each)', yl: 'cells in the blob' });
    rows.forEach((r, i) => {
      const p = s('path', { d: pathD(r.cells.map((v, k) => [xs((k + 1) * r.every), ys(v)])), fill: 'none', stroke: COLS[i], 'stroke-width': 2 }, svg);
      s('path', { d: pathD(r.eaten_series.map((v, k) => [xs((k + 1) * r.every), ys(v)])), fill: 'none', stroke: COLS[i], 'stroke-width': 1, 'stroke-dasharray': '3 3', opacity: 0.7 }, svg);
      hover(p, '<b>' + r.name + '</b><br>' + r.start + ' cells → ' + r.end + ', ' + r.eaten + ' pile squares eaten<br>periods with a cell lost: <b>' + r.drops + '</b> · cells gained without eating: <b>' + r.gains_without_eating + '</b><br><span class="d">pieces: median ' + r.pieces_median + ', at most ' + r.pieces_max + '</span>');
    });
    legend(el, rows.map((r, i) => [COLS[i], r.name]).concat([['repeating-linear-gradient(90deg,#999 0 3px,#fff 3px 6px)', 'dashed: pile squares eaten']]));
    const steps = rows.reduce((a, r) => a + r.steps, 0), drops = rows.reduce((a, r) => a + r.drops, 0), gains = rows.reduce((a, r) => a + r.gains_without_eating, 0);
    tiles(el, [[steps.toLocaleString('en-US'), 'steps run, every cell every step'], [String(drops), 'periods in which a cell was lost'], [String(gains), 'cells gained without eating'],
      ['by construction', 'one decision, written once by the cell that goes and read by the cell it points at']]);
  }

  // =====================================================================================================
  // 9. robustness: noise, update share, edits   mountRobust(id)
  // =====================================================================================================
  function mountRobust(id) {
    const el = root(id, 'bb-chart');
    const N = FIG.noise, E = FIG.edits;
    const g = h('div', { class: 'bb-grid2' }, el);
    const a = h('div', null, g), b = h('div', null, g);
    h('div', { class: 'bb-t' }, a, 'Noise on every register, every step');
    h('div', { class: 'bb-s' }, a, 'The ' + N.maze + ' maze, route ' + N.distance + ' cells, four noise seeds per σ. Up to σ = 0.05 every run walks there in the same ' + N.rows[0].t_eat + '–135 periods; from 0.07 noise on the blob register can latch the pile from afar.');
    const sig = [...new Set(N.rows.map(r => r.sigma))];
    const sv = s('svg', { viewBox: '0 0 340 220' }, a);
    const X0 = 44, X1 = 330, Y0 = 10, Y1 = 170;
    const xs = i => X0 + 20 + i * (X1 - X0 - 30) / (sig.length - 1);
    const ymax = Math.max(...N.rows.map(r => r.t_eat || 0), 150) * 1.1, ys = lin(0, ymax, Y1, Y0);
    axes(sv, { x0: X0, x1: X1, y0: Y0, y1: Y1, xs: i => xs(i), ys, xt: sig.map((_, i) => i), yt: niceTicks(0, ymax, 4), xf: i => String(sig[i]), xl: 'noise σ', yl: 'periods to eat' });
    const seeds = [...new Set(N.rows.map(r => r.seed))];
    s('line', { x1: X0, x2: X1, y1: ys(N.distance), y2: ys(N.distance), stroke: FAINT, 'stroke-dasharray': '2 3' }, sv);
    s('text', { x: X1, y: ys(N.distance) - 4, 'text-anchor': 'end', 'font-size': 10, fill: DIM }, sv, 'route ' + N.distance + ' cells');
    N.rows.forEach(r => {
      const i = sig.indexOf(r.sigma), x = xs(i) + (seeds.indexOf(r.seed) - (seeds.length - 1) / 2) * 6;
      const col = r.phantom || !r.t_eat ? S2 : S1;
      const c = s('circle', { cx: x, cy: r.t_eat ? ys(r.t_eat) : Y0 + 4, r: 4.5, fill: r.phantom || !r.t_eat ? '#fff' : S1, stroke: col, 'stroke-width': 1.5 }, sv);
      hover(c, '<b>σ = ' + r.sigma + '</b>, seed ' + r.seed + '<br>' + (r.t_eat ? (r.phantom ? '<b>"eaten" after ' + r.t_eat + ' periods without being reached</b>: noise on the blob register latched the pile' : 'walked there and ate after ' + r.t_eat + ' periods') : 'not eaten in ' + r.periods + ' periods') + '<br>cells: ' + r.cells_min + '..' + r.cells_max + ' (started with 4)<br>F furthest from 0 or 1: ' + fmt(r.f_off));
    });
    legend(a, [[S1, 'walked there and ate'], ['#fff;border-color:' + S2, '"eaten" by noise before it could get there']]);
    h('div', { class: 'bb-t' }, b, 'Fewer than every cell per step');
    h('div', { class: 'bb-s' }, b, 'A 2 × 2 blob in a 13 × 13 room with each cell updated with probability p per step. A cell that skips a step is a count behind for good, and a move is two halves of one step, so the blob comes apart.');
    const sv2 = s('svg', { viewBox: '0 0 340 220' }, b);
    const FR = N.fire, T = FR[0].cells.length, ym = Math.max(...FR.map(f => Math.max(...f.cells))) + 1;
    const xs2 = lin(0, T, X0, X1), ys2 = lin(0, ym, Y1, Y0);
    axes(sv2, { x0: X0, x1: X1, y0: Y0, y1: Y1, xs: xs2, ys: ys2, xt: niceTicks(0, T, 5), yt: niceTicks(0, ym, 4), xl: 'period', yl: 'cells' });
    const FC = [INK, S1, S3, S4, S5, S2];
    FR.forEach((f, i) => {
      const p = s('path', { d: pathD(f.cells.map((v, k) => [xs2(k + 1), ys2(v + i * 0.04)])), fill: 'none', stroke: FC[i], 'stroke-width': 1.8 }, sv2);
      hover(p, '<b>p = ' + f.fire + '</b>: ' + f.start + ' cells → ' + f.end + ' after ' + T + ' periods; the open cells end on ' + f.counts_in_use[f.counts_in_use.length - 1] + ' different clock counts');
    });
    legend(b, FR.map((f, i) => [FC[i], 'p = ' + f.fire]));
    h('div', { class: 'bb-t', style: 'margin-top:14px' }, el, 'What the page writes in the middle of a run');
    tiles(el, [
      [fmt(E.clock_copy.with_copy) + ' vs ' + fmt(E.clock_copy.without), 'clock spread of a reopened cell 3 periods later, with the page\'s clock copy vs without it (one count is ' + CU + ')'],
      [E.pile_moved.reached_in === null ? 'never' : E.pile_moved.reached_in + ' periods', 'to reach a pile repainted ' + E.pile_moved.new_distance + ' cells away after ' + E.pile_moved.after_periods + ' periods'],
      [E.junk_registers.junk_periods + ' vs ' + E.junk_registers.clean_periods, 'periods to eat with every field register filled with noise of σ ' + fmt(E.junk_registers.sigma) + ', vs a clean start'],
      [E.wall_dropped.crossed ? 'crossed' : 'held', 'a wall drawn across the room in front of the blob; rubbed out, it ate ' + (E.wall_dropped.eaten_after_reopen === null ? 'never' : E.wall_dropped.eaten_after_reopen + ' periods later')],
      [E.blob_painted.before + ' + ' + (E.blob_painted.after_paint - E.blob_painted.before) + ' → ' + E.blob_painted.end, 'cells painted onto a running blob join it, and stay']]);
  }

  // =====================================================================================================
  // 10. cost   mountCost(id)
  // =====================================================================================================
  function mountCost(id) {
    const el = root(id, 'bb-chart');
    const Co = FIG.cost;
    tiles(el, [[fmt(Co.dense_macs_per_cell), 'multiply-adds per cell update, dense (as the TF.js graph runs it)'], [fmt(Co.sparse_macs_per_cell), 'non-zero weights in the three matrices: what the sparse engine on this page does'],
      [fmt(Co.live_macs_per_cell), 'of those, weights that can reach an output (the rest feed dead-end units)'], [fmt(Co.steps_per_cell_moved), 'steps for the blob to move one cell (two periods)']]);
    h('div', { class: 'bb-t', style: 'margin-top:14px' }, el, 'Which cells change on each count of one period');
    h('div', { class: 'bb-s' }, el, 'A 21 × 21 maze with a blob walking to its pile. Every open cell is computed on every step (the clock changes everywhere); the field changes on the four field counts only, the blob on the move counts only.');
    const pc = Co.per_count, open = Math.max(...pc.map(r => r.any));
    const svg = s('svg', { viewBox: '0 0 700 210' }, el);
    const X0 = 50, X1 = 690, Y0 = 10, Y1 = 170, bw = (X1 - X0) / PER;
    const ys = logs(1, open * 1.5, Y1, Y0);
    axes(svg, { x0: X0, x1: X1, y0: Y0, y1: Y1, xs: c => X0 + (c + 0.5) * bw, ys, xt: [0, 11, 23, 35, 47], yt: [1, 10, 100, 1000].filter(v => v < open * 1.5), xl: 'count of the period', yl: 'cells (log)' });
    pc.forEach(r => {
      const x = X0 + r.count * bw;
      s('rect', { x: x + 1, y: ys(r.any), width: bw - 2, height: Y1 - ys(r.any), fill: '#e8eaee' }, svg);
      if (r.field) s('rect', { x: x + 1, y: ys(r.field), width: bw - 2, height: Y1 - ys(r.field), fill: S3 }, svg);
      if (r.blob) s('rect', { x: x + 2, y: ys(r.blob), width: bw - 4, height: Y1 - ys(r.blob), fill: '#d9a400' }, svg);
      const hit = s('rect', { x, y: Y0, width: bw, height: Y1 - Y0, fill: 'transparent' }, svg);
      hover(hit, '<b>count ' + r.count + '</b>: ' + phaseOf(r.count).label + '<br>cells computed ' + r.any + ' · field changed ' + r.field + ' · blob changed ' + r.blob);
    });
    legend(el, [['#e8eaee', 'cells computed (all open cells)'], [S3, 'field SC changed'], ['#d9a400', 'blob F changed']]);
    const t = h('table', { style: 'border-collapse:collapse;font:12px/1.5 var(--mono,ui-monospace,Menlo,monospace);margin-top:10px' }, el);
    t.innerHTML = '<tr><td style="padding:2px 10px 2px 0;color:' + DIM + '">maze</td><td style="padding:2px 10px;color:' + DIM + '">open cells</td><td style="padding:2px 10px;color:' + DIM + '">cell updates per period</td><td style="padding:2px 10px;color:' + DIM + '">per cell the blob moves</td></tr>' +
      Co.rows.map(r => '<tr><td style="padding:2px 10px 2px 0">' + r.grid + ' × ' + r.grid + '</td><td style="padding:2px 10px;text-align:right">' + fmt(r.open_cells) + '</td><td style="padding:2px 10px;text-align:right">' + fmt(r.cell_updates_per_period) + '</td><td style="padding:2px 10px;text-align:right">' + fmt(r.cell_updates_per_blob_move) + '</td></tr>').join('');
  }

  // =====================================================================================================
  // 11. sparsity   mountSparsity(id)
  // =====================================================================================================
  function mountSparsity(id) {
    const el = root(id, 'bb-chart');
    const Sp = FIG.sparsity, T = Sp.tensors;
    const names = ['W1', 'b1', 'W2', 'b2', 'W3', 'b3'];
    const desc = { W1: '3×3 conv, 12 → 224', b1: 'layer-1 biases', W2: '1×1, 224 → 96', b2: 'layer-2 biases', W3: '1×1, 96 → 11', b3: 'output biases' };
    const svg = s('svg', { viewBox: '0 0 700 ' + (names.length * 34 + 30) }, el);
    const X0 = 190, X1 = 600, xs = logs(1, 50000, X0, X1);
    [1, 10, 100, 1000, 10000].forEach(v => { s('line', { x1: xs(v), x2: xs(v), y1: 0, y2: names.length * 34, stroke: '#eef0f3' }, svg); s('text', { x: xs(v), y: names.length * 34 + 16, 'text-anchor': 'middle', 'font-size': 10.5, fill: DIM }, svg, fmt(v)); });
    names.forEach((k, i) => {
      const y = i * 34 + 6, t = T[k];
      s('text', { x: X0 - 10, y: y + 15, 'text-anchor': 'end', 'font-size': 12, fill: INK }, svg, k + '  ' + desc[k]);
      s('rect', { x: X0, y, width: xs(t.size) - X0, height: 20, rx: 4, fill: '#eef0f3' }, svg);
      if (t.nonzero) s('rect', { x: X0, y, width: Math.max(3, xs(Math.max(1.2, t.nonzero)) - X0), height: 20, rx: 4, fill: S1 }, svg);
      s('text', { x: xs(t.size) + 8, y: y + 15, 'font-size': 11.5, fill: INK2 }, svg, fmt(t.nonzero) + ' / ' + fmt(t.size));
      const hit = s('rect', { x: 0, y, width: 700, height: 22, fill: 'transparent' }, svg);
      hover(hit, '<b>' + k + '</b> (' + t.shape.join(' × ') + ')<br>' + fmt(t.nonzero) + ' of ' + fmt(t.size) + ' non-zero (' + pct(t.nonzero, t.size) + ')');
    });
    h('div', { class: 'bb-s' }, el, 'Blue: non-zero numbers; grey: all numbers in the tensor (log scale). In all, ' + fmt(Sp.nonzero) + ' of ' + fmt(Sp.numbers) + ' are non-zero (' + pct(Sp.nonzero, Sp.numbers) + '), taking ' + Sp.distinct_values + ' distinct values from ' + fmt(Sp.smallest) + ' to ' + fmt(Sp.largest) + ' in size. ' +
      Sp.units_used.layer1[0] + ' of ' + Sp.units_used.layer1[1] + ' first-layer and ' + Sp.units_used.layer2[0] + ' of ' + Sp.units_used.layer2[1] + ' second-layer units carry any weight; ' + Sp.dead_end.units + ' of the first-layer ones (' + Sp.dead_end.nonzero + ' numbers) are read by nothing.');
    // by program part
    const parts = PARTS.filter(p => Sp.per_part[p]).sort((a, b) => Sp.per_part[b] - Sp.per_part[a]);
    const sv2 = s('svg', { viewBox: '0 0 700 40' }, el);
    let x = 0; const tot = Sp.nonzero;
    parts.forEach(p => {
      const w = Sp.per_part[p] / tot * 700;
      const r = s('rect', { x: x + 1, y: 4, width: Math.max(1, w - 2), height: 26, rx: 4, fill: PART_COL[p] }, sv2);
      if (w > 56) s('text', { x: x + w / 2, y: 21, 'text-anchor': 'middle', 'font-size': 10.5, fill: '#fff', 'font-weight': 600 }, sv2, p + ' ' + Sp.per_part[p]);
      hover(r, '<b>' + p + '</b>: ' + Sp.per_part[p] + ' numbers<br><span class="d">' + PART_TXT[p] + '</span>');
      x += w;
    });
    legend(el, parts.map(p => [PART_COL[p], p + ' (' + Sp.per_part[p] + ')']));
    // which channels each part reads (W1), and which part feeds which (W2)
    const g = h('div', { class: 'bb-grid2', style: 'margin-top:14px' }, el);
    const a = h('div', null, g), b = h('div', null, g);
    h('div', { class: 'bb-t' }, a, 'What each part reads (W1: non-zero weights per input channel)');
    heat(a, parts, CHN, (p, c) => Sp.w1_channel_by_part[p][c], (p, c, v) => '<b>' + p + '</b> reads <b>' + CHN[c] + '</b> with ' + v + ' weights<br><span class="d">' + MODEL.channel_text[CHN[c]] + '</span>');
    h('div', { class: 'bb-t' }, b, 'Who feeds whom (W2: layer-1 part → layer-2 part)');
    const p2 = parts.filter(p => p !== 'dead end');
    heat(b, parts, p2, (p, j) => Sp.w2_part_to_part[p][p2[j]], (p, j, v) => '<b>' + v + '</b> weights from ' + p + ' units (layer 1) to ' + p2[j] + ' units (layer 2)');
  }
  function heat(parent, rows, cols, val, tipf) {
    const cw = Math.min(26, 260 / cols.length), rh = 18, L = 78, Tp = 64;
    const svg = s('svg', { viewBox: '0 0 ' + (L + cols.length * cw + 6) + ' ' + (Tp + rows.length * rh + 4) }, parent);
    let mx = 1; rows.forEach(r => cols.forEach((_, c) => { mx = Math.max(mx, val(r, c)); }));
    cols.forEach((c, j) => s('text', { x: L + j * cw + cw / 2, y: Tp - 6, transform: 'rotate(-55 ' + (L + j * cw + cw / 2) + ' ' + (Tp - 6) + ')', 'font-size': 9.5, fill: DIM }, svg, c));
    rows.forEach((r, i) => {
      s('text', { x: L - 6, y: Tp + i * rh + 12.5, 'text-anchor': 'end', 'font-size': 10, fill: INK }, svg, r);
      cols.forEach((_, j) => {
        const v = val(r, j), t = v ? 0.15 + 0.85 * Math.log(1 + v) / Math.log(1 + mx) : 0;
        const rc = s('rect', { x: L + j * cw + 1, y: Tp + i * rh + 1, width: cw - 2, height: rh - 2, rx: 2, fill: v ? PART_COL[r] : '#f3f4f6', opacity: v ? t : 1 }, svg);
        if (v && cw > 17) s('text', { x: L + j * cw + cw / 2, y: Tp + i * rh + 12.5, 'text-anchor': 'middle', 'font-size': 8.5, fill: t > 0.55 ? '#fff' : INK, 'pointer-events': 'none' }, svg, String(v));
        if (v) hover(rc, tipf(r, j, v));
      });
    });
  }

  // =====================================================================================================
  // 12. the non-zero weights   mountWeights(id)  (canvas: 213 first-layer columns are too many for SVG cells)
  // =====================================================================================================
  function mountWeights(id) {
    const el = root(id, 'bb-w');
    const H1 = MODEL.hidden1, H2 = MODEL.hidden2, NO = MODEL.outputs;
    const u1 = [...Array(H1).keys()].filter(u => MODEL.l1[u].length || MODEL.b1[u]);
    const u2 = [...Array(H2).keys()].filter(u => MODEL.l2[u].length || MODEL.b2[u]);
    const rowsIn = []; { const set = new Set(); MODEL.l1.forEach(l => l.forEach(([t, c]) => set.add(t * C + c))); [...set].sort((a, b) => (a % C) - (b % C) || a - b).forEach(r => rowsIn.push(r)); }
    const col1 = new Map(u1.map((u, i) => [u, i])), row2 = new Map(u2.map((u, i) => [u, i])), rowI = new Map(rowsIn.map((r, i) => [r, i]));
    const W = [];
    MODEL.l1.forEach((terms, u) => terms.forEach(([tap, ch, w]) => W.push({ t: 'W1', w, tap, ch, unit1: u, part: MODEL.parts1[u] })));
    MODEL.b1.forEach((w, u) => { if (w) W.push({ t: 'b1', w, unit1: u, part: MODEL.parts1[u] }); });
    MODEL.l2.forEach((terms, u) => terms.forEach(([i, w]) => W.push({ t: 'W2', w, unit1: i, unit2: u, part: MODEL.parts2[u] })));
    MODEL.b2.forEach((w, u) => { if (w) W.push({ t: 'b2', w, unit2: u, part: MODEL.parts2[u] }); });
    MODEL.l3.forEach((terms, o) => terms.forEach(([u, w]) => W.push({ t: 'W3', w, unit2: u, out: o, part: MODEL.parts2[u] })));
    MODEL.b3.forEach((w, o) => { if (w) W.push({ t: 'b3', w, out: o, part: 'clock' }); });
    let filter = 'all', selected = null, hoverW = null;
    const bar = h('div', { class: 'bb-bar', style: 'margin:0 0 8px' }, el);
    const present = PARTS.filter(p => W.some(x => x.part === p));
    seg(bar, [['all', 'all ' + W.length]].concat(present.map(p => [p, p + ' ' + W.filter(x => x.part === p).length])), 'all', v => { filter = v; selected = null; paint(); side(); });
    const info = h('div', { class: 'bb-s', style: 'margin:0 0 6px' }, el);
    const row = h('div', { class: 'bb-wrow' }, el);
    const box = h('div', { class: 'bb-wbox' }, row);
    const sideEl = h('div', { class: 'bb-side' }, row);
    // geometry (in css px): W1 on top (rows: input tap x channel; cols: L1 units); W2 under it, sharing the columns
    // (rows: L2 units); W3 to the right of W2 (cols: the 11 written channels); biases as an extra row / column
    const cs = 4, LAB = 64, TOP = 34, GAP = 14;
    const nC1 = u1.length, nRin = rowsIn.length, nR2 = u2.length;
    const xW1 = LAB, yW1 = TOP, yB1 = yW1 + nRin * cs + 3, yW2 = yB1 + cs + GAP + 10, xB2 = LAB + nC1 * cs + 6, xW3 = xB2 + cs + GAP, yB3 = yW2 + nR2 * cs + 3;
    const Wpx = xW3 + NO * (cs + 4) + 8, Hpx = yB3 + cs + 26;
    const cv = h('canvas', { style: 'width:' + Wpx + 'px;height:' + Hpx + 'px' }, box);
    const dpr = Math.max(2, window.devicePixelRatio || 1);
    cv.width = Wpx * dpr; cv.height = Hpx * dpr;
    const ctx = cv.getContext('2d'); ctx.scale(dpr, dpr);
    const c3 = cs + 4;
    const pos = x => {
      if (x.t === 'W1') return [xW1 + col1.get(x.unit1) * cs, yW1 + rowI.get(x.tap * C + x.ch) * cs, cs, cs];
      if (x.t === 'b1') return [xW1 + col1.get(x.unit1) * cs, yB1, cs, cs];
      if (x.t === 'W2') return [xW1 + col1.get(x.unit1) * cs, yW2 + row2.get(x.unit2) * cs, cs, cs];
      if (x.t === 'b2') return [xB2, yW2 + row2.get(x.unit2) * cs, cs, cs];
      if (x.t === 'W3') return [xW3 + x.out * c3, yW2 + row2.get(x.unit2) * cs, c3 - 1, cs];
      return [xW3 + x.out * c3, yB3, c3 - 1, cs];
    };
    W.forEach(x => { x.r = pos(x); });
    const colOf = w => { const a = Math.abs(w); const t = Math.min(1, Math.log10(1 + a) / 6); return w > 0 ? 'rgba(43,95,174,' + (0.35 + 0.65 * t) + ')' : 'rgba(194,83,27,' + (0.35 + 0.65 * t) + ')'; };
    function inSel(x) {
      if (!selected) return true;
      if (selected.layer === 1) return x.unit1 === selected.u && (x.t === 'W1' || x.t === 'b1' || x.t === 'W2');
      return x.unit2 === selected.u;
    }
    function paint() {
      ctx.clearRect(0, 0, Wpx, Hpx);
      ctx.font = '600 11px ' + (V('--sans', '') || '-apple-system, Helvetica, Arial, sans-serif'); ctx.fillStyle = INK;
      ctx.fillText('W1 · 3×3 conv (rows: channel @ neighbour) → ' + nC1 + ' layer-1 units', xW1, 12);
      ctx.fillText('W2 · layer 1 → ' + nR2 + ' layer-2 units', xW1, yW2 - 14);
      ctx.fillText('W3', xW3, yW2 - 14);
      // part bands along the layer-1 columns and the layer-2 rows
      u1.forEach((u, i) => { ctx.fillStyle = PART_COL[MODEL.parts1[u]]; ctx.fillRect(xW1 + i * cs, TOP - 8, cs, 5); ctx.fillRect(xW1 + i * cs, yW2 - 8, cs, 5); });
      u2.forEach((u, i) => { ctx.fillStyle = PART_COL[MODEL.parts2[u]]; ctx.fillRect(LAB - 8, yW2 + i * cs, 5, cs); });
      ctx.fillStyle = '#f4f5f7';
      ctx.fillRect(xW1, yW1, nC1 * cs, nRin * cs); ctx.fillRect(xW1, yB1, nC1 * cs, cs);
      ctx.fillRect(xW1, yW2, nC1 * cs, nR2 * cs); ctx.fillRect(xB2, yW2, cs, nR2 * cs);
      ctx.fillRect(xW3, yW2, NO * c3, nR2 * cs); ctx.fillRect(xW3, yB3, NO * c3, cs);
      ctx.font = '9px ui-monospace, Menlo, monospace'; ctx.fillStyle = DIM; ctx.textAlign = 'right';
      // one label per channel group, at its middle, skipped when it would touch the one above
      const groups = []; rowsIn.forEach((r, i) => { const ch = r % C; if (!groups.length || groups[groups.length - 1].ch !== ch) groups.push({ ch, a: i, b: i }); else groups[groups.length - 1].b = i; });
      let lastY = -99;
      groups.forEach(g => { const y = yW1 + (g.a + g.b + 1) / 2 * cs + 3; if (y - lastY >= 9) { ctx.fillText(CHN[g.ch], LAB - 4, y); lastY = y; } ctx.fillStyle = '#e1e3e7'; ctx.fillRect(LAB - 2, yW1 + g.a * cs, 1, (g.b - g.a + 1) * cs - 1); ctx.fillStyle = DIM; });
      ctx.fillText('b1', LAB - 4, yB1 + 4); ctx.fillText('b3', xW3 - 3, yB3 + 4);
      ctx.textAlign = 'center';
      CHN.slice(1).forEach((c, o) => { ctx.save(); ctx.translate(xW3 + o * c3 + c3 / 2, yW2 - 3); ctx.rotate(-Math.PI / 2); ctx.textAlign = 'left'; ctx.fillText(c, 0, 3); ctx.restore(); });
      ctx.textAlign = 'left';
      let n = 0;
      W.forEach(x => {
        const on = (filter === 'all' || x.part === filter) && inSel(x);
        if (on) n++;
        ctx.globalAlpha = on ? 1 : 0.1; ctx.fillStyle = colOf(x.w);
        ctx.fillRect(x.r[0], x.r[1], x.r[2] - (x.r[2] > cs ? 0 : 0.5), x.r[3] - 0.5);
      });
      ctx.globalAlpha = 1;
      if (hoverW) { ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.strokeRect(hoverW.r[0] - 1, hoverW.r[1] - 1, hoverW.r[2] + 2, hoverW.r[3] + 2); }
      info.textContent = 'showing ' + n + ' of ' + W.length + ' non-zero numbers · hover to read one, click to follow its unit · blue positive, orange negative, darker = larger';
    }
    const at = (mx, my) => W.find(x => mx >= x.r[0] && mx < x.r[0] + x.r[2] && my >= x.r[1] && my < x.r[1] + x.r[3]);
    const colAt = mx => { const i = Math.floor((mx - xW1) / cs); return i >= 0 && i < nC1 ? u1[i] : null; };
    const rowAt = my => { const i = Math.floor((my - yW2) / cs); return i >= 0 && i < nR2 ? u2[i] : null; };
    cv.addEventListener('mousemove', e => {
      const r = cv.getBoundingClientRect(), mx = (e.clientX - r.left) * Wpx / r.width, my = (e.clientY - r.top) * Hpx / r.height;
      const x = at(mx, my);
      if (x !== hoverW) { hoverW = x; paint(); }
      if (x) tip(e, describe(x));
      else if (my < TOP && colAt(mx) !== null) tip(e, 'layer-1 unit ' + colAt(mx) + ' <b>' + MODEL.names1[colAt(mx)] + '</b> · ' + MODEL.parts1[colAt(mx)]);
      else if (mx < LAB && rowAt(my) !== null) tip(e, 'layer-2 unit ' + rowAt(my) + ' <b>' + MODEL.names2[rowAt(my)] + '</b> · ' + MODEL.parts2[rowAt(my)]);
      else untip();
    });
    cv.addEventListener('mouseleave', () => { untip(); hoverW = null; paint(); });
    cv.addEventListener('click', e => {
      const r = cv.getBoundingClientRect(), mx = (e.clientX - r.left) * Wpx / r.width, my = (e.clientY - r.top) * Hpx / r.height;
      const x = at(mx, my);
      if (x) selected = (x.t === 'W1' || x.t === 'b1') ? { layer: 1, u: x.unit1 } : { layer: 2, u: x.unit2 !== undefined ? x.unit2 : null };
      else if (my < TOP && colAt(mx) !== null) selected = { layer: 1, u: colAt(mx) };
      else if (mx < LAB && rowAt(my) !== null) selected = { layer: 2, u: rowAt(my) };
      else selected = null;
      if (selected && selected.u === null) selected = null;
      paint(); side();
    });
    const tapWord = t => t === 4 ? 'the cell itself' : 'the ' + TAPNAME[t] + ' neighbour';
    function describe(x) {
      const n1 = u => 'L1#' + u + ' <b>' + MODEL.names1[u] + '</b>', n2 = u => 'L2#' + u + ' <b>' + MODEL.names2[u] + '</b>';
      let t = '';
      if (x.t === 'W1') t = '<b>W1</b>: ' + CHN[x.ch] + ' of ' + tapWord(x.tap) + ' → ' + n1(x.unit1);
      else if (x.t === 'b1') t = '<b>b1</b>: bias of ' + n1(x.unit1);
      else if (x.t === 'W2') t = '<b>W2</b>: ' + n1(x.unit1) + ' → ' + n2(x.unit2);
      else if (x.t === 'b2') t = '<b>b2</b>: bias of ' + n2(x.unit2);
      else if (x.t === 'W3') t = '<b>W3</b>: ' + n2(x.unit2) + ' → Δ' + CHN[x.out + 1];
      else t = '<b>b3</b>: constant added to Δ' + CHN[x.out + 1] + ' every step (the clock ticks by ' + CU + ')';
      return t + '<br>weight <b>' + fmt(x.w) + '</b><br><span class="d">part: ' + x.part + ' — ' + (PART_TXT[x.part] || '') + '</span>';
    }
    function side() {
      if (!selected) {
        sideEl.innerHTML = '<div class="bb-t">' + W.length + ' non-zero numbers out of ' + fmt(MODEL.total) + '</div>' +
          '<div class="bb-s">' + MODEL.used1 + ' of ' + H1 + ' first-layer and ' + MODEL.used2 + ' of ' + H2 + ' second-layer units carry weights; the rest are zero and are not drawn. Click a square or a coloured band to follow one unit.</div>' +
          present.map(p => '<div style="margin:6px 0"><span style="display:inline-block;width:10px;height:10px;border-radius:3px;background:' + PART_COL[p] + ';margin-right:6px"></span><b>' + p + '</b> (' + W.filter(x => x.part === p).length + '): ' + PART_TXT[p] + '</div>').join('');
        return;
      }
      const L1s = selected.layer === 1, u = selected.u, nm = L1s ? MODEL.names1[u] : MODEL.names2[u], part = L1s ? MODEL.parts1[u] : MODEL.parts2[u];
      const inc = W.filter(x => L1s ? (x.unit1 === u && (x.t === 'W1' || x.t === 'b1')) : (x.unit2 === u && (x.t === 'W2' || x.t === 'b2')));
      const outw = W.filter(x => L1s ? (x.unit1 === u && x.t === 'W2') : (x.unit2 === u && x.t === 'W3'));
      const src = x => x.t === 'W1' ? CHN[x.ch] + ' @ ' + TAPS[x.tap] : x.t === 'W2' ? 'L1#' + x.unit1 + ' ' + MODEL.names1[x.unit1] : 'bias';
      const dst = x => x.t === 'W2' ? 'L2#' + x.unit2 + ' ' + MODEL.names2[x.unit2] : 'Δ' + CHN[x.out + 1];
      sideEl.innerHTML = '<div class="bb-t">Layer ' + selected.layer + ' unit ' + u + ': ' + (nm || '(unused)') + '</div>' +
        '<div class="bb-s">' + part + ' — ' + (PART_TXT[part] || '') + '</div>' +
        '<b>In</b> (' + inc.length + ')<table>' + inc.map(x => '<tr><td>' + src(x) + '</td><td style="text-align:right">' + fmt(x.w) + '</td></tr>').join('') + '</table>' +
        '<div style="height:8px"></div><b>Out</b> (' + outw.length + ')' + (outw.length ? '' : ' — <i>nothing reads this unit</i>') + '<table>' + outw.map(x => '<tr><td>' + dst(x) + '</td><td style="text-align:right">' + fmt(x.w) + '</td></tr>').join('') + '</table>' +
        '<div style="margin-top:8px"><button class="bb-b">Show all</button></div>';
      sideEl.querySelector('button').onclick = () => { selected = null; paint(); side(); };
    }
    legend(el, present.map(p => [PART_COL[p], p]));
    paint(); side();
  }

  // =====================================================================================================
  // 13. the 3D network visualisation (iframe, loads on click)   mountViz(id, {src: '../viz/index.html', poster: '../assets/viz_cover.jpg'})
  // =====================================================================================================
  function mountViz(id, opts) {
    opts = opts || {};
    const el = root(id, 'bb-viz');
    const poster = opts.poster === undefined ? '../assets/viz_cover.jpg' : opts.poster;
    const cover = h('div', { class: 'cover' }, el, (poster ? '<div class="poster" style="background-image:url(' + poster + ')"></div>' : '') +
      '<div class="card"><b>Inside one cell, in 3D</b>The ' + MODEL.used1 + ' + ' + MODEL.used2 + ' units, the ' + fmt(MODEL.nonzero) + ' non-zero weights,<br>the clock, and a blob walking a maze beside them.<br><span class="go">▶ Load the network</span><div style="font-size:12px;opacity:.6;margin-top:10px">loads three.js from jsDelivr</div></div>');
    cover.onclick = () => { const f = h('iframe', { src: opts.src || '../viz/index.html', title: 'blob automaton network', loading: 'lazy' }); el.appendChild(f); cover.remove(); };
  }

  // ---------------------------------------------------------------- registry and auto-mount
  const DEFAULT_IDS = {
    'blob-live': mountLive, 'blob-inspector': mountInspector, 'fig-period': mountPeriod, 'fig-motion': mountMotion,
    'fig-food': mountFood, 'fig-squeeze': mountSqueeze, 'fig-cohesion': mountCohesion, 'fig-mass': mountMass,
    'fig-robust': mountRobust, 'fig-cost': mountCost, 'fig-sparsity': mountSparsity, 'weight-explorer': mountWeights,
    'blob-viz': mountViz,
  };
  const ui = { h, s, root, tip, untip, hover, seg, legend, tiles, lin, logs, niceTicks, axes, pathD, visible, fmt,
    paintWorld, cellTip, phaseOf, injectStyle, COL, PART_COL, WORLD_LEGEND, VIEWS, colors: { INK, INK2, DIM, FAINT, RULE, ACC, S1, S2, S3, S4, S5, S6 } };
  window.BlobBlog = { mountLive, mountInspector, mountPeriod, mountMotion, mountFood, mountSqueeze, mountCohesion,
    mountMass, mountRobust, mountCost, mountSparsity, mountWeights, mountViz, DEFAULT_IDS, live: LIVE, ui };
  function auto() {
    Object.keys(DEFAULT_IDS).forEach(k => {
      const e = document.getElementById(k);
      if (e && !e.dataset.bbManual && !e.classList.contains('bb')) {
        try { DEFAULT_IDS[k](k, k === 'blob-live' && document.getElementById('blob-inspector') ? {} : undefined); }
        catch (err) { console.error('BlobBlog: ' + k, err); }
      }
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', auto); else auto();
})();
