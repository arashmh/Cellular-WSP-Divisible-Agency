/* behavior.js -- replays of the behaviour experiments on the goal-seeking blob.
 *
 * Every replay is drawn from frames recorded once a period from the exact dense graph
 * and embedded in behaviour/behavior-data.js (window.BH_DATA).  Nothing here needs
 * the live engine.  If window.BlobCA (js/automaton.js) is on the page, each replay also gets a
 * "run it live" button that loads the same world, the same blob and the same edits into the engine,
 * so the recorded run plays out again in the browser and can be changed by clicking.
 *
 * On DOMContentLoaded every element whose id is one of BehaviorBlog.IDS is mounted.  Add data-bh-manual
 * to an element to skip that and call BehaviorBlog.mount(id) yourself.
 */
(function () {
  'use strict';
  // the recorded frames live in behaviour/behavior-data.js; if the page did not load it, load it from next to this file
  const ME = document.currentScript && document.currentScript.src;
  let D = window.BH_DATA;
  const NS = 'http://www.w3.org/2000/svg';
  const css = (name, dflt) => {
    const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return v || dflt;
  };
  let INK, INK2, DIM, FAINT, RULE, ACC, SANS, MONO;
  function readVars() {
    INK = css('--ink', '#1b1d21'); INK2 = css('--ink2', '#4a4f57'); DIM = css('--dim', '#6b7079');
    FAINT = css('--faint', '#9aa0a8'); RULE = css('--rule', '#e4e6ea'); ACC = css('--accent', '#0f6e63');
    SANS = css('--sans', 'system-ui, sans-serif'); MONO = css('--mono', 'ui-monospace, monospace');
  }
  // the live demo's colours, so the replays look like the page
  const COL = { wall: [26, 30, 41], ground: [245, 246, 248], food: [220, 38, 38], blob: [250, 204, 21] };
  // further pieces of a broken body, in order of size after the largest
  const PIECE = [[250, 204, 21], [37, 99, 235], [5, 150, 105], [217, 70, 239], [234, 88, 12], [14, 165, 233],
    [132, 204, 22], [190, 24, 93]];
  const rgb = c => 'rgb(' + c.join(',') + ')';
  const SER = ['#0f6e63', '#c2531b', '#2b5fae', '#8a6d3b', '#b42318', '#6b7079'];

  const STYLE = `
.bh { font: 13px/1.45 var(--sans, system-ui, sans-serif); color: var(--ink, #1b1d21); }
.bh * { box-sizing: border-box; }
.bh .bh-top { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin: 0 0 8px; }
.bh .bh-seg { display: inline-flex; flex-wrap: wrap; border: 1px solid var(--rule, #e4e6ea); border-radius: 8px; overflow: hidden; }
.bh .bh-seg button { font: 500 12px/1 var(--sans, system-ui, sans-serif); border: 0; border-right: 1px solid var(--rule, #e4e6ea); background: #fff; padding: 7px 9px; cursor: pointer; color: var(--ink2, #4a4f57); }
.bh .bh-seg button:last-child { border-right: 0; }
.bh .bh-seg button.on { background: var(--accent, #0f6e63); color: #fff; }
.bh button.bh-b { font: 500 12.5px/1 var(--sans, system-ui, sans-serif); border: 1px solid var(--rule, #e4e6ea); background: #fff; color: var(--ink, #1b1d21); border-radius: 8px; padding: 7px 10px; cursor: pointer; }
.bh button.bh-b:hover { border-color: var(--faint, #9aa0a8); }
.bh button.bh-b.on { background: var(--ink, #1b1d21); border-color: var(--ink, #1b1d21); color: #fff; }
.bh button.bh-b.acc { background: var(--accent, #0f6e63); border-color: var(--accent, #0f6e63); color: #fff; }
.bh .bh-grid { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr); gap: 18px; align-items: start; }
.bh .bh-grid.one { grid-template-columns: minmax(0, 1fr); }
@media (max-width: 760px) { .bh .bh-grid { grid-template-columns: minmax(0, 1fr); } }
.bh canvas.bh-cv { width: 100%; height: auto; image-rendering: pixelated; border-radius: 8px; border: 1px solid var(--rule, #e4e6ea); display: block; background: rgb(26,30,41); cursor: default; }
.bh canvas.bh-cv.paint { cursor: crosshair; }
.bh .bh-bar { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-top: 8px; }
.bh .bh-bar input[type=range] { flex: 1; min-width: 120px; accent-color: var(--accent, #0f6e63); }
.bh .bh-stat { font: 12px/1.5 var(--mono, ui-monospace, monospace); color: var(--ink2, #4a4f57); margin-top: 6px; min-height: 2.9em; }
.bh .bh-stat b { color: var(--ink, #1b1d21); font-weight: 600; }
.bh .bh-note { font-size: 12.5px; color: var(--ink2, #4a4f57); margin: 6px 0 0; }
.bh .bh-legend { display: flex; flex-wrap: wrap; gap: 4px 12px; font-size: 11.5px; color: var(--ink2, #4a4f57); margin-top: 6px; }
.bh .bh-legend i { display: inline-block; width: 11px; height: 11px; border-radius: 3px; margin-right: 5px; vertical-align: -1px; border: 1px solid rgba(0,0,0,.08); }
.bh .bh-chk { font-size: 12px; color: var(--ink2, #4a4f57); display: inline-flex; gap: 4px; align-items: center; cursor: pointer; }
.bh svg { display: block; width: 100%; height: auto; overflow: visible; }
.bh svg text { font-family: var(--sans, system-ui, sans-serif); }
.bh .bh-ct { font: 600 11px/1.3 var(--sans, system-ui, sans-serif); letter-spacing: .08em; text-transform: uppercase; color: var(--faint, #9aa0a8); margin: 10px 0 2px; }
.bh .bh-ct:first-child { margin-top: 0; }
.bh .bh-cap { font-size: 12.5px; color: var(--ink2, #4a4f57); margin: 2px 0 8px; }
.bh-tip { position: fixed; z-index: 60; pointer-events: none; background: #fff; border: 1px solid var(--rule, #e4e6ea); border-radius: 8px; padding: 7px 9px; font: 12px/1.45 var(--sans, system-ui, sans-serif); color: var(--ink, #1b1d21); box-shadow: 0 6px 20px rgba(0,0,0,.08); max-width: 300px; display: none; }
`;
  function injectStyle() {
    if (document.getElementById('bh-style')) return;
    const s = document.createElement('style'); s.id = 'bh-style'; s.textContent = STYLE; document.head.appendChild(s);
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
  let tipEl = null;
  function tip(e, html) {
    if (!tipEl) tipEl = h('div', { class: 'bh-tip' }, document.body);
    tipEl.innerHTML = html; tipEl.style.display = 'block';
    const w = tipEl.offsetWidth, hh = tipEl.offsetHeight;
    let x = e.clientX + 14, y = e.clientY + 16;
    if (x + w > innerWidth - 8) x = e.clientX - w - 14;
    if (y + hh > innerHeight - 8) y = e.clientY - hh - 14;
    tipEl.style.left = x + 'px'; tipEl.style.top = y + 'px';
  }
  const untip = () => { if (tipEl) tipEl.style.display = 'none'; };
  function seg(parent, items, value, onChange) {
    const box = h('div', { class: 'bh-seg' }, parent);
    items.forEach(([v, label, title]) => {
      const b = h('button', title ? { title } : null, box, label);
      if (v === value) b.classList.add('on');
      b.onclick = () => { box.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); onChange(v); };
    });
    return box;
  }
  const lin = (d0, d1, r0, r1) => v => r0 + (v - d0) / ((d1 - d0) || 1) * (r1 - r0);
  function niceTicks(lo, hi, n) {
    const span = (hi - lo) || 1, raw = span / (n || 5), mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const st = [1, 2, 2.5, 5, 10].map(m => m * mag).find(m => span / m <= (n || 5)) || 10 * mag;
    const out = []; for (let v = Math.ceil(lo / st) * st; v <= hi + 1e-9; v += st) out.push(+v.toFixed(10));
    return out;
  }
  const fmt = v => (Number.isInteger(v) ? String(v) : (Math.abs(v) >= 10 ? v.toFixed(0) : v.toFixed(1)));
  function axes(svg, o) {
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
    if (o.xl) s('text', { x: (o.x0 + o.x1) / 2, y: o.y1 + 32, 'text-anchor': 'middle', 'font-size': 11.5, fill: INK2 }, g, o.xl);
    if (o.yl) s('text', { x: 11, y: (o.y0 + o.y1) / 2, transform: 'rotate(-90 11 ' + (o.y0 + o.y1) / 2 + ')', 'text-anchor': 'middle', 'font-size': 11.5, fill: INK2 }, g, o.yl);
    return g;
  }
  const pathD = pts => pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ',' + p[1].toFixed(1)).join('');
  function visible(el, cb) {
    if (!('IntersectionObserver' in window)) { cb(true); return; }
    new IntersectionObserver(es => es.forEach(e => cb(e.isIntersecting)), { threshold: 0.05 }).observe(el);
  }

  // ---------------------------------------------------------------- decoding the recorded frames
  function bits(b64, n) {                       // base64 of numpy packbits(bitorder='little') -> Uint8Array(n) of 0/1
    const raw = atob(b64), out = new Uint8Array(n);
    for (let i = 0; i < n; i++) out[i] = (raw.charCodeAt(i >> 3) >> (i & 7)) & 1;
    return out;
  }
  function decode(sc) {
    if (sc._dec) return sc._dec;
    const n = sc.H * sc.W;
    const blob = sc.blob.map(b => bits(b, n));
    const keyed = (list) => list.map(k => ({ t: k.t, m: bits(k.bits, n) }));
    sc._dec = { n, blob, walls: keyed(sc.walls), food: keyed(sc.food), eaten: sc.eatenSq ? keyed(sc.eatenSq) : null };
    return sc._dec;
  }
  const at = (keys, t) => { let k = keys[0]; for (const x of keys) if (x.t <= t) k = x; return k.m; };
  function pieces(mask, H, W) {                 // four-connected components, largest first: [[idx...], ...]
    const seen = new Uint8Array(H * W), out = [];
    for (let i = 0; i < H * W; i++) {
      if (!mask[i] || seen[i]) continue;
      const comp = [i], st = [i]; seen[i] = 1;
      while (st.length) {
        const j = st.pop(), y = (j / W) | 0, x = j % W;
        const nb = [y > 0 ? j - W : -1, y < H - 1 ? j + W : -1, x > 0 ? j - 1 : -1, x < W - 1 ? j + 1 : -1];
        for (const k of nb) if (k >= 0 && mask[k] && !seen[k]) { seen[k] = 1; comp.push(k); st.push(k); }
      }
      out.push(comp);
    }
    out.sort((a, b) => b.length - a.length);
    return out;
  }

  // ---------------------------------------------------------------- drawing one frame
  function draw(ctx, small, sc, t, opt, live) {
    const H = sc.H, W = sc.W, n = H * W;
    const sctx = small.getContext('2d');
    const id = sctx.createImageData(W, H), px = id.data;
    let walls, food, blob, recent = null;
    if (live) { walls = live.walls; food = live.food; blob = live.blob; recent = live.recent; }
    else {
      const dd = decode(sc);
      walls = at(dd.walls, t); food = at(dd.food, t); blob = dd.blob[t];
      if (opt.trail) {
        recent = new Float32Array(n);
        const span = opt.trailSpan || 40;
        for (let k = Math.max(0, t - span); k <= t; k++) {
          const b = dd.blob[k], w = 1 - (t - k) / (span + 1);
          for (let i = 0; i < n; i++) if (b[i] && w > recent[i]) recent[i] = w;
        }
      }
    }
    const col = new Array(n);
    const comps = pieces(blob, H, W);
    comps.forEach((c, k) => { const cc = PIECE[Math.min(k, PIECE.length - 1)]; c.forEach(i => { col[i] = opt.colorPieces ? cc : COL.blob; }); });
    for (let i = 0; i < n; i++) {
      let c;
      if (walls[i]) c = COL.wall;
      else if (blob[i]) c = col[i];
      else if (food[i]) c = COL.food;
      else if (recent && recent[i] > 0) {
        const a = 0.15 + 0.5 * recent[i];
        c = [Math.round(245 - a * (245 - 253)), Math.round(246 - a * (246 - 186)), Math.round(248 - a * (248 - 116))];
      } else c = COL.ground;
      px[i * 4] = c[0]; px[i * 4 + 1] = c[1]; px[i * 4 + 2] = c[2]; px[i * 4 + 3] = 255;
    }
    sctx.putImageData(id, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.drawImage(small, 0, 0, ctx.canvas.width, ctx.canvas.height);
    const cs = ctx.canvas.width / W;
    // marks: where piles were, or were put, with a label
    (sc.marks || []).forEach(m => {
      if (m.t0 !== undefined && t < m.t0 && !live) return;
      ctx.strokeStyle = m.color || 'rgba(220,38,38,.9)'; ctx.lineWidth = Math.max(1.5, cs * 0.12);
      ctx.setLineDash(m.dash ? [cs * 0.4, cs * 0.3] : []);
      ctx.strokeRect(m.x * cs - 1, m.y * cs - 1, m.w * cs + 2, m.h * cs + 2);
      ctx.setLineDash([]);
      if (m.label) {
        ctx.font = '600 ' + Math.max(10, Math.round(cs * 0.9)) + 'px ' + SANS;
        ctx.fillStyle = m.color || 'rgba(180,35,24,1)';
        const ty = m.y * cs - 4 < 12 ? (m.y + m.h) * cs + Math.max(10, cs * 0.9) + 2 : m.y * cs - 4;
        ctx.fillText(m.label, m.x * cs, ty);
      }
    });
    // centroid tracks of the pieces up to now
    if (opt.tracks && sc.tracks && !live) {
      sc.tracks.forEach((tr, k) => {
        const pts = tr.p.filter(p => p[0] <= t);
        if (pts.length < 2) return;
        ctx.strokeStyle = SER[k % SER.length]; ctx.globalAlpha = 0.85; ctx.lineWidth = Math.max(1.2, cs * 0.18);
        ctx.beginPath();
        pts.forEach((p, i) => { const X = (p[2] + 0.5) * cs, Y = (p[1] + 0.5) * cs; if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); });
        ctx.stroke(); ctx.globalAlpha = 1;
      });
    }
    return comps.length;
  }

  // ---------------------------------------------------------------- a time-series chart with a cursor
  function chart(parent, sc, keys, opts) {
    const Wd = 520, Hd = (opts.height || 150) + 12, m = { l: 44, r: 12, t: 22, b: 38 };
    const svg = s('svg', { viewBox: '0 0 ' + Wd + ' ' + Hd }, parent);
    const T = sc.T;
    const xs = lin(0, T - 1, m.l, Wd - m.r);
    let lo = Infinity, hi = -Infinity;
    keys.forEach(k => sc.series[k].forEach(v => { if (v !== null) { lo = Math.min(lo, v); hi = Math.max(hi, v); } }));
    if (opts.zero !== false) lo = Math.min(0, lo);
    if (hi === lo) hi = lo + 1;
    const ys = lin(lo, hi, Hd - m.b, m.t);
    axes(svg, { x0: m.l, x1: Wd - m.r, y0: m.t, y1: Hd - m.b, xs, ys, xt: niceTicks(0, T - 1, 6), yt: niceTicks(lo, hi, 4),
      xl: 'period (48 steps each)', yl: opts.yl || '' });
    (sc.events || []).forEach(ev => {
      const x = xs(ev.t);
      s('line', { x1: x, x2: x, y1: m.t, y2: Hd - m.b, stroke: FAINT, 'stroke-dasharray': '3 3' }, svg);
    });
    keys.forEach((k, i) => {
      const pts = []; sc.series[k].forEach((v, t) => { if (v !== null) pts.push([xs(t), ys(v)]); });
      s('path', { d: pathD(pts), fill: 'none', stroke: (opts.colors || SER)[i], 'stroke-width': 1.8, 'stroke-linejoin': 'round' }, svg);
    });
    const lg = s('g', null, svg);
    let lx = m.l + 6;
    keys.forEach((k, i) => {
      const lab = (sc.labels && sc.labels[k]) || k;
      s('rect', { x: lx, y: 6, width: 10, height: 3, fill: (opts.colors || SER)[i] }, lg);
      const tx = s('text', { x: lx + 14, y: 11, 'font-size': 10.5, fill: INK2 }, lg, lab);
      lx += 22 + lab.length * 5.6;
    });
    const cur = s('line', { x1: m.l, x2: m.l, y1: m.t, y2: Hd - m.b, stroke: INK, 'stroke-width': 1 }, svg);
    const hit = s('rect', { x: m.l, y: m.t, width: Wd - m.l - m.r, height: Hd - m.t - m.b, fill: 'transparent', style: 'cursor:pointer' }, svg);
    return {
      set(t) { const x = xs(t); cur.setAttribute('x1', x); cur.setAttribute('x2', x); },
      onPick(fn) {
        const pick = e => {
          const r = svg.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * Wd;
          fn(Math.max(0, Math.min(T - 1, Math.round((x - m.l) / (Wd - m.l - m.r) * (T - 1)))));
        };
        hit.addEventListener('click', pick);
        hit.addEventListener('mousemove', e => { if (e.buttons) pick(e); });
      },
    };
  }

  // ---------------------------------------------------------------- the replay widget
  function mountReplay(el, group) {
    const G = D.groups[group];
    el.innerHTML = ''; el.classList.add('bh');
    const top = h('div', { class: 'bh-top' }, el);
    const grid = h('div', { class: 'bh-grid' }, el);
    const left = h('div', null, grid), right = h('div', null, grid);
    const cv = h('canvas', { class: 'bh-cv' }, left);
    const small = document.createElement('canvas');
    const bar = h('div', { class: 'bh-bar' }, left);
    const play = h('button', { class: 'bh-b acc' }, bar, '▶ Play');
    const range = h('input', { type: 'range', min: 0, max: 1, value: 0, step: 1 }, bar);
    const sp = seg(bar, [[1, '1×'], [3, '3×'], [8, '8×']], 3, v => { speed = v; });
    const bar2 = h('div', { class: 'bh-bar' }, left);
    const ckP = h('label', { class: 'bh-chk' }, bar2, '<input type="checkbox" checked> colour each piece');
    const ckT = h('label', { class: 'bh-chk' }, bar2, '<input type="checkbox"> trail');
    const ckK = h('label', { class: 'bh-chk' }, bar2, '<input type="checkbox"> tracks');
    let liveBtn = null;
    if (window.BlobCA) liveBtn = h('button', { class: 'bh-b', title: 'load this world, blob and edits into the live engine (js/automaton.js)' }, bar2, 'Run it live');
    const stat = h('div', { class: 'bh-stat' }, left);
    const legend = h('div', { class: 'bh-legend' }, left);
    [[rgb(COL.wall), 'wall'], [rgb(COL.ground), 'ground'], [rgb(COL.food), 'food'], [rgb(PIECE[0]), 'blob (largest piece)'],
      [rgb(PIECE[1]), 'second piece'], [rgb(PIECE[2]), 'third'], ['rgb(250,190,120)', 'trail']].forEach(([c, t]) =>
      h('span', null, legend, '<i style="background:' + c + '"></i>' + t));
    const note = h('div', { class: 'bh-note' }, left);
    let sc = null, t = 0, playing = false, speed = 3, acc = 0, charts = [], live = null, liveTool = 'food';
    const opt = { colorPieces: true, trail: false, tracks: false };
    ckP.querySelector('input').onchange = e => { opt.colorPieces = e.target.checked; render(); };
    ckT.querySelector('input').onchange = e => { opt.trail = e.target.checked; render(); };
    ckK.querySelector('input').onchange = e => { opt.tracks = e.target.checked; render(); };

    function load(key) {
      stopLive();
      sc = D.scenarios[key];
      const px = Math.max(8, Math.floor(560 / Math.max(sc.W, sc.H)));
      cv.width = sc.W * px; cv.height = sc.H * px;
      small.width = sc.W; small.height = sc.H;
      range.max = sc.T - 1; t = 0; range.value = 0;
      right.innerHTML = '';
      h('div', { class: 'bh-ct' }, right, sc.title);
      h('div', { class: 'bh-cap' }, right, sc.caption || '');
      charts = (sc.charts || [{ keys: ['pieces'], yl: 'pieces' }, { keys: ['cells'], yl: 'cells' }]).map(c => {
        if (c.title) h('div', { class: 'bh-ct' }, right, c.title);
        const ch = chart(right, sc, c.keys, c);
        ch.onPick(v => { stopLive(); t = v; range.value = v; render(); });
        return ch;
      });
      note.innerHTML = sc.note || '';
      render();
    }
    function render() {
      if (live) return;
      const np = draw(cv.getContext('2d'), small, sc, t, opt, null);
      charts.forEach(c => c.set(t));
      const se = sc.series;
      const ev = (sc.events || []).filter(e => e.t <= t).map(e => e.text);
      stat.innerHTML = 'period <b>' + t + '</b> / ' + (sc.T - 1) + ' · cells <b>' + se.cells[t] + '</b> · pieces <b>' + np +
        '</b>' + (se.eaten ? ' · food squares eaten <b>' + se.eaten[t] + '</b>' : '') +
        (ev.length ? '<br>' + ev[ev.length - 1] : '<br>&nbsp;');
    }
    range.oninput = () => { stopLive(); t = +range.value; render(); };
    play.onclick = () => {
      if (live) { live.run = !live.run; play.textContent = live.run ? '❚❚ Pause' : '▶ Play'; return; }
      playing = !playing; play.textContent = playing ? '❚❚ Pause' : '▶ Play';
      if (playing && t >= sc.T - 1) t = 0;
    };
    let vis = false;
    visible(el, v => { vis = v; });
    let last = 0;
    function tick(now) {
      requestAnimationFrame(tick);
      if (!vis) return;
      if (live) { liveTick(); return; }
      if (!playing) return;
      if (now - last < 1000 / (6 * speed)) return;
      last = now;
      t++;
      if (t >= sc.T) { t = sc.T - 1; playing = false; play.textContent = '▶ Play'; }
      range.value = t; render();
    }
    requestAnimationFrame(tick);

    // ---- the live engine, if it is on the page
    function stopLive() {
      if (!live) return;
      live = null; cv.classList.remove('paint');
      if (liveBtn) { liveBtn.classList.remove('on'); liveBtn.textContent = 'Run it live'; }
      if (liveBar) { liveBar.remove(); liveBar = null; }
      play.textContent = playing ? '❚❚ Pause' : '▶ Play';
    }
    let liveBar = null;
    function startLive() {
      const L = sc.live, CA = window.BlobCA;
      const ca = new CA(sc.H, sc.W);
      const img = new Float32Array(sc.H * sc.W);
      for (let i = 0; i < img.length; i++) img[i] = [0, 0.5, 1][+L.img[i]];
      ca.setWorld(img, L.blob);
      live = { ca, period: 0, steps: 0, run: true, edits: L.edits || [], recent: new Float32Array(sc.H * sc.W) };
      playing = false;
      play.textContent = '❚❚ Pause';
      cv.classList.add('paint');
      liveBtn.classList.add('on'); liveBtn.textContent = 'Back to the recording';
      liveBar = h('div', { class: 'bh-bar' }, left);
      liveBar.appendChild(document.createTextNode('click the world to paint: '));
      seg(liveBar, [['food', 'food'], ['wall', 'wall'], ['ground', 'ground'], ['erase', 'erase blob'], ['blob', 'blob']], liveTool, v => { liveTool = v; });
      bar2.after(liveBar);
      applyEdits(0);
      liveDraw();
    }
    function applyEdits(p) {
      live.edits.filter(e => e.t === p).forEach(e => live.ca.paintCells(e.cells, e.tool));
    }
    function liveTick() {
      if (!live.run) return;
      const per = window.BlobCA.PER;
      const n = Math.max(1, Math.round(per * speed / 6));
      for (let k = 0; k < n; k++) {
        live.ca.step(1); live.steps++;
        if (live.steps % per === 0) { live.period++; applyEdits(live.period); }
      }
      liveDraw();
    }
    function liveDraw() {
      const ca = live.ca, n = sc.H * sc.W, w = ca.world();
      const walls = new Uint8Array(n), food = new Uint8Array(n), blob = new Uint8Array(n);
      const MP = window.BlobCA.MPIN, EAT = window.BlobCA.CH.EAT;
      for (let i = 0; i < n; i++) {
        walls[i] = w[i] > 0.1 ? 0 : 1;
        food[i] = w[i] > 0.75 && ca.state[i * window.BlobCA.C + EAT] < 0.5 * MP ? 1 : 0;
      }
      ca.cells().forEach(i => { blob[i] = 1; });
      for (let i = 0; i < n; i++) { live.recent[i] *= 0.995; if (blob[i]) live.recent[i] = 1; }
      const np = draw(cv.getContext('2d'), small, sc, 0, opt, { walls, food, blob, recent: opt.trail ? live.recent : null });
      const r = ca.read();
      stat.innerHTML = '<b>live</b> · period <b>' + live.period + '</b> · cells <b>' + r.cells + '</b> · pieces <b>' + np +
        '</b> · food squares eaten <b>' + r.eaten + '</b><br>' + (r.smells !== null ? 'the nearest pile is ' + r.smells + ' cells away by the field' : 'no pile in reach: exploring');
    }
    if (liveBtn) liveBtn.onclick = () => { if (live) { stopLive(); render(); } else startLive(); };
    function paintAt(e) {
      if (!live) return;
      const r = cv.getBoundingClientRect();
      const x = Math.floor((e.clientX - r.left) / r.width * sc.W), y = Math.floor((e.clientY - r.top) / r.height * sc.H);
      if (x <= 0 || y <= 0 || x >= sc.W - 1 || y >= sc.H - 1) return;
      const cells = liveTool === 'food' ? [[y, x], [y, x + 1], [y + 1, x], [y + 1, x + 1]].filter(([a, b]) => a < sc.H - 1 && b < sc.W - 1) : [[y, x]];
      live.ca.paintCells(cells, liveTool);
      liveDraw();
    }
    cv.addEventListener('mousedown', paintAt);
    cv.addEventListener('mousemove', e => { if (e.buttons && live && liveTool !== 'food') paintAt(e); });

    if (G.items.length > 1) seg(top, G.items.map(k => [k, D.scenarios[k].short || k]), G.items[0], load);
    load(G.items[0]);
  }

  // ---------------------------------------------------------------- charts of the sweeps
  function mountLatency(el) {
    el.innerHTML = ''; el.classList.add('bh');
    const L = D.charts.latency;
    h('div', { class: 'bh-ct' }, el, 'how long the blob takes to turn towards a new, nearer pile');
    const Wd = 640, Hd = 300, m = { l: 50, r: 150, t: 14, b: 42 };
    const svg = s('svg', { viewBox: '0 0 ' + Wd + ' ' + Hd }, el);
    const maxd = Math.max(...L.points.map(p => p.d)) + 1, maxl = Math.max(...L.points.map(p => p.lat), maxd / 4) + 1;
    const xs = lin(0, maxd, m.l, Wd - m.r), ys = lin(0, maxl, Hd - m.b, m.t);
    axes(svg, { x0: m.l, x1: Wd - m.r, y0: m.t, y1: Hd - m.b, xs, ys, xt: niceTicks(0, maxd, 6), yt: niceTicks(0, maxl, 5),
      xl: 'route from the blob to the new pile when it is painted (cells)', yl: 'periods until it turns' });
    s('path', { d: pathD([[xs(0), ys(0)], [xs(maxd), ys(maxd / 4)]]), stroke: FAINT, 'stroke-dasharray': '4 3', fill: 'none' }, svg);
    s('text', { x: xs(maxd) - 4, y: ys(maxd / 4) + 16, 'text-anchor': 'end', 'font-size': 10.5, fill: DIM }, svg, 'd / 4: when the smell of B arrives');
    s('text', { x: xs(maxd) - 4, y: ys(maxd / 4) + 29, 'text-anchor': 'end', 'font-size': 10.5, fill: DIM }, svg, '(it floods 4 squares a period)');
    if (L.fit) {
      const f = v => L.fit.intercept + L.fit.slope * v;
      s('path', { d: pathD([[xs(0), ys(f(0))], [xs(maxd), ys(f(maxd))]]), stroke: ACC, 'stroke-width': 1.3, fill: 'none', opacity: 0.7 }, svg);
    }
    const dirs = [...new Set(L.points.map(p => p.dir))];
    const shape = { 4: 'circle', 9: 'rect' };
    L.points.forEach(p => {
      const c = SER[dirs.indexOf(p.dir) % SER.length], x = xs(p.d + (p.size === 9 ? 0.18 : -0.18)), y = ys(p.lat);
      const e = p.size === 9 ? s('rect', { x: x - 3.6, y: y - 3.6, width: 7.2, height: 7.2, fill: '#fff', stroke: c, 'stroke-width': 1.6 }, svg)
        : s('circle', { cx: x, cy: y, r: 3.8, fill: c, opacity: 0.9 }, svg);
      e.addEventListener('mousemove', ev => tip(ev, '<b>' + p.dir.replace('_', ' ') + '</b>, blob of ' + p.size + '<br>route to the new pile ' + p.d +
        ' cells (old pile ' + p.dA + ')<br>turned after ' + p.lat + ' periods; ate ' + (p.first === 'B' ? 'the new pile first' : 'the old pile first')));
      e.addEventListener('mouseleave', untip);
    });
    let ly = m.t + 6;
    dirs.forEach((d, i) => {
      s('circle', { cx: Wd - m.r + 14, cy: ly + 36, r: 4, fill: SER[i % SER.length] }, svg);
      s('text', { x: Wd - m.r + 24, y: ly + 40, 'font-size': 11, fill: INK2 }, svg, d.replace('_', ' '));
      ly += 16;
    });
    s('circle', { cx: Wd - m.r + 14, cy: ly + 46, r: 4, fill: INK2 }, svg);
    s('text', { x: Wd - m.r + 24, y: ly + 50, 'font-size': 11, fill: INK2 }, svg, 'blob of 4');
    s('rect', { x: Wd - m.r + 10.4, y: ly + 58.4, width: 7.2, height: 7.2, fill: '#fff', stroke: INK2, 'stroke-width': 1.6 }, svg);
    s('text', { x: Wd - m.r + 24, y: ly + 66, 'font-size': 11, fill: INK2 }, svg, 'blob of 9');
    h('div', { class: 'bh-cap' }, el, L.caption);
  }

  function mountChoice(el) {
    el.innerHTML = ''; el.classList.add('bh');
    const C = D.charts.choice;
    h('div', { class: 'bh-ct' }, el, 'which of two piles a blob eats first');
    const Wd = 640, rowH = 26, m = { l: 150, r: 40, t: 26, b: 30 };
    const rows = C.rows, Hd = m.t + rows.length * rowH + m.b;
    const svg = s('svg', { viewBox: '0 0 ' + Wd + ' ' + Hd }, el);
    const xs = lin(0, 1, m.l, Wd - m.r);
    [0, 0.25, 0.5, 0.75, 1].forEach(v => {
      s('line', { x1: xs(v), x2: xs(v), y1: m.t - 4, y2: Hd - m.b, stroke: v === 0.5 ? FAINT : '#eef0f3' }, svg);
      s('text', { x: xs(v), y: Hd - m.b + 16, 'text-anchor': 'middle', 'font-size': 10.5, fill: DIM }, svg, Math.round(v * 100) + '%');
    });
    s('text', { x: m.l, y: 14, 'font-size': 11, fill: SER[0] }, svg, '■ the nearer pile (A) first');
    s('text', { x: m.l + 170, y: 14, 'font-size': 11, fill: SER[1] }, svg, '■ the farther pile (B) first');
    s('text', { x: m.l + 340, y: 14, 'font-size': 11, fill: INK2 }, svg, '✕ = runs that split');
    rows.forEach((r, i) => {
      const y = m.t + i * rowH;
      s('text', { x: m.l - 8, y: y + 15, 'text-anchor': 'end', 'font-size': 11, fill: INK2 }, svg, r.label);
      const fa = r.A / r.n;
      const ra = s('rect', { x: xs(0), y: y + 4, width: xs(fa) - xs(0), height: rowH - 8, fill: SER[0] }, svg);
      const rb = s('rect', { x: xs(fa), y: y + 4, width: xs(1) - xs(fa), height: rowH - 8, fill: SER[1] }, svg);
      if (r.split) s('text', { x: xs(1) + 4, y: y + 15, 'font-size': 10.5, fill: INK2 }, svg, '✕' + r.split);
      [ra, rb].forEach(e => {
        e.addEventListener('mousemove', ev => tip(ev, '<b>' + r.label + '</b><br>' + r.n + ' runs: nearer pile first in ' + r.A + ', farther in ' + r.B +
          (r.split ? '<br>' + r.split + ' split and ate both at once' : '') + (r.dirs ? '<br>first pile lay ' + r.dirs : '')));
        e.addEventListener('mouseleave', untip);
      });
    });
    h('div', { class: 'bh-cap' }, el, C.caption);
  }

  function mountCoverage(el) {
    el.innerHTML = ''; el.classList.add('bh');
    const C = D.charts.coverage;
    h('div', { class: 'bh-ct' }, el, 'exploring with nothing to smell: share of the open squares stood on');
    let world = 'open';
    const bar = h('div', { class: 'bh-top' }, el);
    seg(bar, [['open', 'empty 25 × 25 room'], ['maze', '25 × 25 maze']], world, v => { world = v; draw(); });
    const box = h('div', null, el);
    function draw() {
      box.innerHTML = '';
      const Wd = 640, Hd = 280, m = { l: 50, r: 130, t: 12, b: 42 };
      const svg = s('svg', { viewBox: '0 0 ' + Wd + ' ' + Hd }, box);
      const curves = C[world];
      const T = curves[0].mean.length;
      const xs = lin(0, T - 1, m.l, Wd - m.r), ys = lin(0, 1, Hd - m.b, m.t);
      axes(svg, { x0: m.l, x1: Wd - m.r, y0: m.t, y1: Hd - m.b, xs, ys, xt: niceTicks(0, T - 1, 6), yt: [0, 0.25, 0.5, 0.75, 1],
        yf: v => Math.round(v * 100) + '%', xl: 'period', yl: 'open squares visited' });
      curves.forEach((c, i) => {
        const col = c.label.startsWith('random') ? FAINT : SER[i % SER.length];
        if (c.lo) {
          const pts = c.lo.map((v, t) => [xs(t), ys(v)]).concat(c.hi.map((v, t) => [xs(t), ys(v)]).reverse());
          s('path', { d: pathD(pts) + 'Z', fill: col, opacity: 0.12 }, svg);
        }
        s('path', { d: pathD(c.mean.map((v, t) => [xs(t), ys(v)])), fill: 'none', stroke: col, 'stroke-width': 1.8,
          'stroke-dasharray': c.label.startsWith('random') ? '4 3' : '' }, svg);
        const yEnd = ys(c.mean[T - 1]);
        s('text', { x: Wd - m.r + 6, y: 0, 'font-size': 11, fill: col, 'data-y': yEnd }, svg, c.label);
      });
      // spread the end labels so they do not overlap
      const labs = [...svg.querySelectorAll('text[data-y]')].sort((a, b) => a.getAttribute('data-y') - b.getAttribute('data-y'));
      let prev = -1e9;
      labs.forEach(l => { let y = Math.max(+l.getAttribute('data-y') + 4, prev + 13); l.setAttribute('y', y); prev = y; });
    }
    draw();
    h('div', { class: 'bh-cap' }, el, C.caption);
  }

  // ---------------------------------------------------------------- mounting
  const IDS = {
    'bh-fragment': el => mountReplay(el, 'fragment'),
    'bh-switch': el => mountReplay(el, 'switch'),
    'bh-latency': mountLatency,
    'bh-choice': el => mountReplay(el, 'choice'),
    'bh-choice-dist': mountChoice,
    'bh-compete': el => mountReplay(el, 'compete'),
    'bh-obstacle': el => mountReplay(el, 'obstacle'),
    'bh-explore': el => mountReplay(el, 'explore'),
    'bh-coverage': mountCoverage,
  };
  function mount(id) {
    if (!D) throw new Error('behavior.js: behaviour/behavior-data.js is not loaded');
    readVars(); injectStyle();
    const el = typeof id === 'string' ? document.getElementById(id) : id;
    IDS[el.id](el);
  }
  window.BehaviorBlog = { mount, IDS: Object.keys(IDS) };
  function auto() {
    Object.keys(IDS).forEach(id => {
      const el = document.getElementById(id);
      if (el && !el.hasAttribute('data-bh-manual')) mount(el);
    });
  }
  function ready() {
    if (D) { auto(); return; }
    if (!ME) return;
    const sc = document.createElement('script');
    sc.src = ME.replace(/behavior\.js(\?.*)?$/, 'behavior-data.js');
    sc.onload = () => { D = window.BH_DATA; auto(); };
    document.head.appendChild(sc);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready); else ready();
})();
