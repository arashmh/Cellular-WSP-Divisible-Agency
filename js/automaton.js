/* The goal-seeking blob automaton, run in plain JavaScript from its non-zero weights (models/model-data.js).
 *
 * One step, at every live cell (channel 0 > 0.1), exactly as the TensorFlow.js graph in
 * models/model-graph.js computes it:
 *   h1 = ReLU(3x3 conv of the 12-channel state, zero padded, + b1)        224 units (213 with weights)
 *   h2 = ReLU(h1 W2 + b2)                                                  96 units (59 with weights)
 *   channels 1..11 += (h2 W3 + b3 + noise) * fire-mask                     channel 0 (the world) never changes
 * Walls (channel 0 = 0) are not cells: they are never updated, and their neighbours read whatever is stored there
 * (which the page keeps at zero).
 *
 * The page writes exactly two things, and this file does them the way the live demo does:
 *   - painting the world (wall / ground / food) writes channel 0 and ZEROES THE REGISTERS of that cell (all but F,
 *     and F as well for a wall): a register on a cell that stops being a cell would be frozen there for good, and
 *     EAT is a register, so a pile painted on a square eaten before becomes food again;
 *   - and it COPIES THE CLOCK COUNT onto the painted cell from a cell that is awake: a cell that has been a wall
 *     has been asleep, and nothing in the automaton couples the counters.
 *   The blob brush writes F = 1 (the erase brush F = 0) and nothing else.
 *
 * Also here: seeded mazes, breadth-first search and a count of the blob's connected pieces, used only by the page
 * to lay out worlds and to report what happened, never by the cells.
 *
 * window.BlobCA is the engine API used by js/blog.js and by js/behavior.js; see README.md.
 */
(function () {
  'use strict';
  const M = window.BLOB_MODEL;
  if (!M) throw new Error('automaton.js: load js/model-data.js first');
  const C = M.channels, H1 = M.hidden1, H2 = M.hidden2, NO = M.outputs;
  const K = M.constants;
  const LV = M.levels;                                  // wall 0, ground 0.5, food 1
  const CH = {};
  M.channel_names.forEach((n, i) => { CH[n] = i; });  // IMG SC PUB SCN F MV GO CLK TRL VS MXS EAT
  const PER = M.period.PER, CU = M.period.CU;
  const BIG = K.BIG, STEP = K.STEP, TBIG = K.TBIG, MPIN = K.MPIN;
  const NBR = [[-1, 0], [1, 0], [0, -1], [0, 1]];

  // ---------------------------------------------------------------- sparse weights
  function pack(lists, idxOf) {              // sparse lists -> typed arrays, [start, end) per unit
    const start = new Int32Array(lists.length + 1);
    let n = 0;
    lists.forEach((l, i) => { start[i] = n; n += l.length; });
    start[lists.length] = n;
    const idx = new Int32Array(n), w = new Float64Array(n);
    let k = 0;
    lists.forEach(l => l.forEach(t => { idx[k] = idxOf(t); w[k] = t[t.length - 1]; k++; }));
    return { start, idx, w };
  }
  const P1 = pack(M.l1, t => t[0] * C + t[1]);    // tap * C + channel, tap = (dy+1)*3 + (dx+1)
  const P2 = pack(M.l2, t => t[0]);
  const P3 = pack(M.l3, t => t[0]);
  const B1 = Float64Array.from(M.b1), B2 = Float64Array.from(M.b2), B3 = Float64Array.from(M.b3);
  // units that can ever be non-zero (any weight or bias); the others are 0 for every input
  const U1 = Int32Array.from([...Array(H1).keys()].filter(u => P1.start[u + 1] > P1.start[u] || B1[u] !== 0));
  const U2 = Int32Array.from([...Array(H2).keys()].filter(u => P2.start[u + 1] > P2.start[u] || B2[u] !== 0));

  // ---------------------------------------------------------------- random numbers
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function gaussFrom(rand) {
    return function () {
      let u = 0, v = 0;
      while (u === 0) u = rand();
      while (v === 0) v = rand();
      return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
    };
  }

  // ---------------------------------------------------------------- the automaton
  class BlobCA {
    /* new BlobCA(h, w, {seed}) : an h x w world, all wall, every register zero */
    constructor(h, w, opts) {
      opts = typeof opts === 'number' ? { seed: opts } : (opts || {});
      this.H = h; this.W = w === undefined ? h : w;
      const n = this.H * this.W;
      this.state = new Float32Array(n * C);
      this.next = new Float32Array(n * C);
      this.patch = new Float64Array(9 * C);
      this.h1 = new Float64Array(H1);
      this.h2 = new Float64Array(H2);
      this.out = new Float64Array(NO);
      this.noise = 0;          // sigma of the Gaussian added to every register update (the page offers 0.02)
      this.fire = 1;           // share of live cells updated per step (the page always uses 1)
      this.steps = 0;
      this.rand = mulberry32(opts.seed === undefined ? 12345 : opts.seed);
      this.gauss = gaussFrom(this.rand);
    }
    get size() { return this.H * this.W; }
    idx(y, x) { return y * this.W + x; }
    inside(y, x) { return y >= 0 && x >= 0 && y < this.H && x < this.W; }
    get(y, x, ch) { return this.state[(y * this.W + x) * C + ch]; }
    set(y, x, ch, v) { this.state[(y * this.W + x) * C + ch] = v; }
    img(y, x) { return this.state[(y * this.W + x) * C]; }
    isOpen(y, x) { return this.inside(y, x) && this.state[(y * this.W + x) * C] > 0.1; }
    isBlob(y, x) { const o = (y * this.W + x) * C; return this.inside(y, x) && this.state[o] > 0.1 && this.state[o + CH.F] > 0.5; }
    /* a copy of one channel, h*w values */
    channel(ch) {
      const n = this.size, out = new Float32Array(n), s = this.state;
      for (let i = 0; i < n; i++) out[i] = s[i * C + ch];
      return out;
    }
    /* the world: channel 0 as a Float32Array h*w */
    world() { return this.channel(0); }

    /* a fresh world: channel 0 = img (Float32Array h*w of 0 / 0.5 / 1), the blob on `blob` (indices or [y,x]),
       every other register zero -- what the demo page's "New maze" does */
    setWorld(img, blob) {
      const n = this.size, s = this.state;
      s.fill(0);
      for (let i = 0; i < n; i++) s[i * C] = img[i];
      (blob || []).forEach(c => { const i = Array.isArray(c) ? c[0] * this.W + c[1] : c; s[i * C + CH.F] = 1; });
      this.steps = 0;
      return this;
    }
    /* every register zero except the world and (keepBlob) the blob -- the demo's "reset" */
    clearRegisters(keepBlob) {
      const n = this.size, s = this.state;
      for (let i = 0; i < n; i++) {
        const f = s[i * C + CH.F] > 0.5 ? 1 : 0;
        for (let c = 1; c < C; c++) s[i * C + c] = 0;
        if (keepBlob) s[i * C + CH.F] = f;
      }
      this.steps = 0;
      return this;
    }
    /* the page's own write, one cell: tool = 'wall' | 'ground' | 'food' | 'blob' | 'erase' */
    paint(y, x, tool) {
      if (!this.inside(y, x)) return;
      const i = y * this.W + x, s = this.state, n = this.size;
      if (tool === 'blob' || tool === 'erase' || tool === 'rub') { s[i * C + CH.F] = tool === 'blob' ? 1 : 0; return; }
      let ref = -1;                                       // a cell that is awake, for its clock count
      for (let k = 0; k < n; k++) if (k !== i && s[k * C] > 0.1) { ref = k; break; }
      const lv = tool === 'wall' ? LV.wall : tool === 'food' ? LV.food : LV.ground;
      s[i * C] = lv;
      for (let c = 1; c < C; c++) if (c !== CH.F || tool === 'wall') s[i * C + c] = 0;
      if (ref >= 0) s[i * C + CH.CLK] = s[ref * C + CH.CLK];
    }
    /* a four-connected line of paint, like a pointer drag */
    line(y0, x0, y1, x1, tool) {
      let y = y0, x = x0; this.paint(y, x, tool);
      while (y !== y1 || x !== x1) {
        if (Math.abs(y1 - y) >= Math.abs(x1 - x)) y += Math.sign(y1 - y); else x += Math.sign(x1 - x);
        this.paint(y, x, tool);
      }
    }
    paintCells(cells, tool) { cells.forEach(c => Array.isArray(c) ? this.paint(c[0], c[1], tool) : this.paint((c / this.W) | 0, c % this.W, tool)); }

    _gather(y, x) {
      const H = this.H, W = this.W, s = this.state, p = this.patch;
      for (let dy = 0; dy < 3; dy++) for (let dx = 0; dx < 3; dx++) {
        const yy = y + dy - 1, xx = x + dx - 1, base = (dy * 3 + dx) * C;
        if (yy < 0 || xx < 0 || yy >= H || xx >= W) { for (let c = 0; c < C; c++) p[base + c] = 0; continue; }
        const o = (yy * W + xx) * C;
        for (let c = 0; c < C; c++) p[base + c] = s[o + c];
      }
    }
    _layers() {
      const p = this.patch, h1 = this.h1, h2 = this.h2, out = this.out;
      for (let q = 0; q < U1.length; q++) {
        const u = U1[q];
        let a = B1[u];
        for (let k = P1.start[u]; k < P1.start[u + 1]; k++) a += P1.w[k] * p[P1.idx[k]];
        h1[u] = a > 0 ? a : 0;
      }
      for (let q = 0; q < U2.length; q++) {
        const u = U2[q];
        let a = B2[u];
        for (let k = P2.start[u]; k < P2.start[u + 1]; k++) a += P2.w[k] * h1[P2.idx[k]];
        h2[u] = a > 0 ? a : 0;
      }
      for (let j = 0; j < NO; j++) {
        let a = B3[j];
        for (let k = P3.start[j]; k < P3.start[j + 1]; k++) a += P3.w[k] * h2[P3.idx[k]];
        out[j] = a;
      }
    }
    /* everything one cell computes this step, without changing the state (for the inspector) */
    probe(y, x) {
      this._gather(y, x); this._layers();
      return { patch: Float64Array.from(this.patch), h1: Float64Array.from(this.h1), h2: Float64Array.from(this.h2),
               delta: Float64Array.from(this.out), live: this.img(y, x) > 0.1 };
    }
    step(n) {
      n = n === undefined ? 1 : n;
      for (let r = 0; r < n; r++) this._step();
      return this;
    }
    period(k) { return this.step(PER * (k === undefined ? 1 : k)); }
    _step() {
      const H = this.H, W = this.W, s = this.state, nx = this.next;
      nx.set(s);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const o = (y * W + x) * C;
        if (!(s[o] > 0.1)) continue;
        if (this.fire < 1 && this.rand() > this.fire) continue;
        this._gather(y, x); this._layers();
        for (let j = 0; j < NO; j++) {
          let a = this.out[j];
          if (this.noise) a += this.noise * this.gauss();
          nx[o + 1 + j] = s[o + 1 + j] + a;
        }
      }
      this.state = nx; this.next = s;
      this.steps++;
    }

    // ---------------------------------------------------------------- reading
    /* the count of the period, 0..47, read off any awake cell */
    get count() {
      const n = this.size, s = this.state;
      for (let i = 0; i < n; i++) if (s[i * C] > 0.1) return Math.round(s[i * C + CH.CLK] / CU);
      return 0;
    }
    /* the blob: F > 0.5 on an open cell. Returns flat indices */
    cells() {
      const n = this.size, s = this.state, out = [];
      for (let i = 0; i < n; i++) if (s[i * C] > 0.1 && s[i * C + CH.F] > 0.5) out.push(i);
      return out;
    }
    cellsYX() { return this.cells().map(i => [(i / this.W) | 0, i % this.W]); }
    /* how many separate, four-connected bodies the blob is in (computed by the page; no cell reads it) */
    pieces() { return BlobCA.countPieces(this.cells(), this.H, this.W); }
    /* the demo's status line, as numbers */
    read() {
      const n = this.size, s = this.state;
      let cells = 0, best = 0, going = 0, eaten = 0, food = 0;
      for (let i = 0; i < n; i++) {
        const im = s[i * C];
        if (im > 0.85) { food++; if (s[i * C + CH.EAT] > 0.5 * MPIN) eaten++; }
        if (!(im > 0.1) || s[i * C + CH.F] <= 0.5) continue;
        cells++;
        if (s[i * C + CH.SC] > best) best = s[i * C + CH.SC];
        if (s[i * C + CH.GO] > 0.5) going++;
      }
      // the field a blob cell stands in is above TBIG only if a pile holds it up; it is a distance, so
      // (BIG - it) / STEP is how far away the pile is
      return { steps: this.steps, count: this.count, cells, pieces: this.pieces(), going, eaten, food, best,
               smells: best > TBIG ? Math.round((BIG - best) / STEP) : null };
    }
    clone() {
      const c = new BlobCA(this.H, this.W);
      c.state.set(this.state); c.noise = this.noise; c.fire = this.fire; c.steps = this.steps;
      return c;
    }
  }

  // ---------------------------------------------------------------- helpers (the page's, not the cells')
  function countPieces(cells, H, W) {
    const set = new Set(cells), seen = new Set();
    let n = 0;
    for (const c of cells) {
      if (seen.has(c)) continue;
      n++;
      const stack = [c]; seen.add(c);
      while (stack.length) {
        const j = stack.pop(), y = (j / W) | 0, x = j % W;
        for (const [dy, dx] of NBR) {
          const yy = y + dy, xx = x + dx;
          if (yy < 0 || xx < 0 || yy >= H || xx >= W) continue;
          const k = yy * W + xx;
          if (set.has(k) && !seen.has(k)) { seen.add(k); stack.push(k); }
        }
      }
    }
    return n;
  }
  /* breadth-first distance through open cells from a list of sources, -1 where unreachable */
  function bfs(img, H, W, from) {
    const d = new Int32Array(H * W).fill(-1);
    let q = [].concat(from).filter(i => i >= 0);
    q.forEach(i => { d[i] = 0; });
    while (q.length) {
      const nq = [];
      for (const p of q) {
        const y = (p / W) | 0, x = p % W;
        for (const [dy, dx] of NBR) {
          const yy = y + dy, xx = x + dx;
          if (yy < 0 || xx < 0 || yy >= H || xx >= W) continue;
          const j = yy * W + xx;
          if (img[j] > 0.1 && d[j] < 0) { d[j] = d[p] + 1; nq.push(j); }
        }
      }
      q = nq;
    }
    return d;
  }
  function openRoom(H, W) {
    W = W === undefined ? H : W;
    const img = new Float32Array(H * W).fill(LV.ground);
    for (let x = 0; x < W; x++) { img[x] = LV.wall; img[(H - 1) * W + x] = LV.wall; }
    for (let y = 0; y < H; y++) { img[y * W] = LV.wall; img[y * W + W - 1] = LV.wall; }
    return img;
  }
  /* the demo's maze: carved depth-first on a lattice of pitch 3, corridors 2 wide, seeded */
  function maze(G, seed, width, pitch) {
    width = width || 2; pitch = pitch || 3;
    const rand = mulberry32(seed === undefined ? 1 : seed);
    const img = new Float32Array(G * G).fill(LV.wall);
    const nl = Math.max(1, Math.floor((G - 2 - width) / pitch) + 1);
    const at = i => 1 + pitch * i;
    const fill = (y0, x0, h, w) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (y >= 0 && x >= 0 && y < G && x < G) img[y * G + x] = LV.ground; };
    const seen = new Uint8Array(nl * nl);
    const stack = [[0, 0]]; seen[0] = 1; fill(at(0), at(0), width, width);
    while (stack.length) {
      const [y, x] = stack[stack.length - 1];
      const opts = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dy, dx]) => [y + dy, x + dx])
        .filter(([a, b]) => a >= 0 && a < nl && b >= 0 && b < nl && !seen[a * nl + b]);
      if (!opts.length) { stack.pop(); continue; }
      const [a, b] = opts[Math.floor(rand() * opts.length)];
      fill(at(a), at(b), width, width);
      const ly = at(Math.min(y, a)), lx = at(Math.min(x, b));
      if (a === y) fill(ly, lx, width, pitch + width); else fill(ly, lx, pitch + width, width);
      seen[a * nl + b] = 1; stack.push([a, b]);
    }
    for (let i = 0; i < G; i++) { img[i] = LV.wall; img[(G - 1) * G + i] = LV.wall; img[i * G] = LV.wall; img[i * G + G - 1] = LV.wall; }
    return img;
  }
  /* a side x side block at top-left i, clipped to open ground */
  function block(img, H, W, i, side) {
    const y = (i / W) | 0, x = i % W, out = [];
    for (let dy = 0; dy < side; dy++) for (let dx = 0; dx < side; dx++) {
      const yy = y + dy, xx = x + dx;
      if (yy < H && xx < W && img[yy * W + xx] > 0.1) out.push(yy * W + xx);
    }
    return out;
  }
  /* a food block and a blob block as far apart as the world allows -- what the demo's buttons do */
  function farPair(img, H, W, side) {
    side = side || 2;
    const bs = [];
    for (let y = 0; y <= H - side; y++) for (let x = 0; x <= W - side; x++) if (block(img, H, W, y * W + x, side).length === side * side) bs.push(y * W + x);
    if (!bs.length) return null;
    const far = from => { const d = bfs(img, H, W, [from]); let b = bs[0], best = -1; for (const i of bs) if (d[i] > best) { best = d[i]; b = i; } return b; };
    const f = far(bs[0]), b = far(f);
    return { food: block(img, H, W, f, side), blob: block(img, H, W, b, side) };
  }
  /* "a maze (or an open room), a pile at one end and a 2x2 blob as far away as it allows" -> a ready BlobCA */
  function newWorld(G, opts) {
    opts = opts || {};
    const img = opts.maze === false ? openRoom(G) : maze(G, opts.seed, opts.width, opts.pitch);
    const fp = farPair(img, G, G, opts.side || 2);
    fp.food.forEach(i => { img[i] = LV.food; });
    const ca = new BlobCA(G, G, { seed: opts.seed });
    ca.setWorld(img, fp.blob);
    return ca;
  }

  window.BlobCA = BlobCA;
  Object.assign(BlobCA, {
    C, H1, H2, CH, LV, PER, CU, BIG, STEP, TBIG, MPIN, K, PERIOD: M.period,
    countPieces, bfs, openRoom, maze, block, farPair, newWorld, rng: mulberry32,
  });
})();
