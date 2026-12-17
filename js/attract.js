/* Title attract mode (user 2026-12-17 "인트로에 게임화면을 클로즈업해서 블럭이 내려오는거를 자연스러운 모션으로 만들어줘"):
 * a close-up of a 10-wide board on the cabinet's screen that plays by itself, forever.
 * - a small greedy player picks each piece's spot (lines, holes, height, bumpiness);
 * - the piece falls in from above, turning and sliding into place on the way, picking up speed like a dropped thing;
 * - it lands with a little squash, full rows flash and pop, and the rows above settle down with a soft bounce;
 * - if the stack ever gets too high the whole board pops row by row and play starts again.
 * Attract.create(cols, rows) -> state;  Attract.draw(g, state, now, x0, y0, s, hooks)
 *   x0, y0 = the board's top-left (px), s = cell size (px); hooks = {land(cellsPx), clear(rowsPx)} for dust / bursts.
 * Uses window.Tetris (SHAPES, COLOR, TYPES) and window.Blocks (cell, group).
 */
(function () {
  'use strict';
  const T = () => window.Tetris, B = () => window.Blocks;
  const FALL_BASE = 420, FALL_PER_ROW = 70, SQUASH = 200, GAP = 140, CLEAR = 340, SETTLE = 300, RESET_ROW = 90;
  const ease = {
    inOut: p => p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2,
    outBack: p => { const c1 = 1.5, c3 = c1 + 1; return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2); },
    outBounce: p => { const n = 7.5625, d = 2.75; if (p < 1 / d) return n * p * p; if (p < 2 / d) return n * (p -= 1.5 / d) * p + .75; if (p < 2.5 / d) return n * (p -= 2.25 / d) * p + .9375; return n * (p -= 2.625 / d) * p + .984375; },
  };
  let W8 = [.76, .51, 1.0, .18, .6, 0, .25];   // [lines, total height, holes, bumpiness, max height, deep wells, noise]
  const boxN = type => 1 + Math.max(...T().SHAPES[type].flat().flat());   // the piece's turning box (I 4, O 2, others 3)

  function create(cols, rows) {
    const st = { W: cols, H: rows, grid: [], bag: [], cur: null, clear: null, settle: null, reset: null, nextAt: 0, n: 0 };
    seed(st);
    return st;
  }
  function seed(st) {
    st.grid = Array.from({ length: st.H }, () => Array(st.W).fill(null));
    // two ragged rows at the bottom, one gap each, so the first line clears come soon
    const C = ['pink', 'yellow', 'mint', 'blue', 'purple', 'peach', 'green'];
    for (let k = 0; k < 2; k++) {
      const r = st.H - 1 - k, gap = (3 + k * 4 + ((Math.random() * 3) | 0)) % st.W;
      for (let c = 0; c < st.W; c++) if (c !== gap && (k === 0 || Math.random() < .7)) st.grid[r][c] = C[(c + k * 3) % C.length];
    }
  }
  function nextType(st) {
    if (!st.bag.length) { st.bag = T().TYPES.slice(); for (let i = st.bag.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [st.bag[i], st.bag[j]] = [st.bag[j], st.bag[i]]; } }
    return st.bag.pop();
  }
  const cellsOf = (type, rot, x, y) => T().SHAPES[type][rot].map(([cx, cy]) => [x + cx, y + cy]);
  function fits(st, cells) {
    for (const [x, y] of cells) { if (x < 0 || x >= st.W || y >= st.H) return false; if (y >= 0 && st.grid[y][x]) return false; }
    return true;
  }
  /** the best spot for a type: {rot, x, y, lines} (greedy, Yiyuan Lee's weights + a pinch of noise for variety) */
  function plan(st, type) {
    let best = null;
    const rots = type === 'O' ? [0] : [0, 1, 2, 3];
    for (const rot of rots) {
      const sh = T().SHAPES[type][rot], minX = -Math.min(...sh.map(c => c[0])), maxX = st.W - 1 - Math.max(...sh.map(c => c[0]));
      for (let x = minX; x <= maxX; x++) {
        let y = -4; if (!fits(st, cellsOf(type, rot, x, y))) continue;
        while (fits(st, cellsOf(type, rot, x, y + 1))) y++;
        const cells = cellsOf(type, rot, x, y);
        if (cells.some(([, cy]) => cy < 0)) continue;
        const g = st.grid.map(r => r.slice()); cells.forEach(([cx, cy]) => { g[cy][cx] = 1; });
        const full = g.filter(r => r.every(Boolean)).length, rest = g.filter(r => !r.every(Boolean));
        while (rest.length < st.H) rest.unshift(Array(st.W).fill(null));
        const hts = [], holes = [0];
        for (let c = 0; c < st.W; c++) {
          let h = 0, seen = false;
          for (let r = 0; r < st.H; r++) { if (rest[r][c]) { if (!seen) { h = st.H - r; seen = true; } } else if (seen) holes[0]++; }
          hts.push(h);
        }
        const agg = hts.reduce((a, b) => a + b, 0), bump = hts.slice(1).reduce((a, h, i) => a + Math.abs(h - hts[i]), 0);
        const w = st.w || W8, wells = hts.reduce((a, h, i) => { const l = i ? hts[i - 1] : 99, r = i < st.W - 1 ? hts[i + 1] : 99; return a + Math.max(0, Math.min(l, r) - h - 1); }, 0);
        const score = w[0] * full - w[1] * agg - w[2] * holes[0] - w[3] * bump - w[4] * Math.max(...hts) - w[5] * wells + Math.random() * w[6];
        if (!best || score > best.score) best = { rot, x, y, score, lines: full };
      }
    }
    return best;
  }
  function spawn(st, now) {
    // a friendly randomizer (it is a show, not a test): of three different random types, the one that fits best — still
    // varied, but the stack stays low and lines keep clearing on this short board
    const cand = [];
    while (cand.length < 3) { const ty = nextType(st); if (!cand.includes(ty) && ty !== st.last) cand.push(ty); else if (!st.bag.length && cand.length) break; }
    let type = cand[0], p = plan(st, type);
    cand.slice(1).forEach(ty => { const q = plan(st, ty); if (q && (!p || q.score > p.score)) { p = q; type = ty; } });
    st.last = type;
    if (!p || Math.max(...st.grid.map((r, i) => r.some(Boolean) ? st.H - i : 0)) > st.H - 2) { startReset(st, now); return; }
    const sh = T().SHAPES[type][p.rot], top = Math.min(...sh.map(c => c[1]));
    const y0 = -(Math.max(...sh.map(c => c[1])) + 1) - 1.2;   // fully above the board's top
    const sx = Math.round((st.W - boxN(type)) / 2);           // where a real game spawns it
    const turns = p.rot === 3 ? -1 : p.rot;                    // (rot 3 = one turn the other way)
    const dist = p.y + top - y0;
    st.cur = { type, rot: p.rot, x: p.x, y: p.y, sx, y0, turns, t0: now, dur: FALL_BASE + FALL_PER_ROW * dist, c: T().COLOR[type] };
    st.n++;
  }
  function startReset(st, now) { st.cur = null; st.reset = { t0: now, rows: st.grid.map((r, i) => i).filter(i => st.grid[i].some(Boolean)).reverse() }; }

  function update(st, now, hooks, geo) {
    if (st.reset) {
      const R = st.reset, k = Math.floor((now - R.t0) / RESET_ROW);
      while ((R.done || 0) < Math.min(k, R.rows.length)) { const r = R.rows[R.done || 0]; hooks.clear && hooks.clear([r], geo); st.grid[r] = Array(st.W).fill(null); R.done = (R.done || 0) + 1; }
      if (k >= R.rows.length + 4) { st.reset = null; seed(st); st.nextAt = now + 300; }
      return;
    }
    if (st.clear && now - st.clear.t0 >= CLEAR) {
      // drop the cleared rows; the rows above settle down by as many rows as were cleared under them
      const gone = st.clear.rows, keep = [], off = [];
      st.grid.forEach((r, i) => { if (!gone.includes(i)) { keep.push(r); off.push(gone.filter(g => g > i).length); } });
      while (keep.length < st.H) { keep.unshift(Array(st.W).fill(null)); off.unshift(0); }
      st.grid = keep; st.settle = { t0: now, off }; st.clear = null; st.nextAt = now + SETTLE * .6;
    }
    if (st.settle && now - st.settle.t0 >= SETTLE) st.settle = null;
    const c = st.cur;
    if (c && now - c.t0 >= c.dur + SQUASH) {
      const cells = cellsOf(c.type, c.rot, c.x, c.y);
      cells.forEach(([x, y]) => { if (y >= 0) st.grid[y][x] = c.c; });
      st.cur = null;
      const full = st.grid.map((r, i) => r.every(Boolean) ? i : -1).filter(i => i >= 0);
      if (full.length) { st.clear = { t0: now, rows: full }; hooks.clear && hooks.clear(full, geo); }
      else st.nextAt = now + GAP;
    }
    if (c && !c.landed && now - c.t0 >= c.dur) { c.landed = true; hooks.land && hooks.land(cellsOf(c.type, c.rot, c.x, c.y), geo, st.n); }
    if (!st.cur && !st.clear && !st.reset && now >= st.nextAt) spawn(st, now);
  }

  function draw(g, st, now, x0, y0, s, hooks = {}) {
    const geo = { x0, y0, s };
    update(st, now, hooks, geo);
    // the stack (a settling row starts higher by its drop and bounces down into place)
    const sp = st.settle ? Math.min(1, (now - st.settle.t0) / SETTLE) : 1, se = ease.outBounce(sp);
    const cl = st.clear ? Math.min(1, (now - st.clear.t0) / CLEAR) : 0;
    for (let r = 0; r < st.H; r++) {
      const dy = st.settle ? -st.settle.off[r] * (1 - se) * s : 0, clearing = st.clear && st.clear.rows.includes(r);
      for (let c = 0; c < st.W; c++) {
        const col = st.grid[r][c]; if (!col) continue;
        if (clearing) {   // pop: a little swell, then shrink away, the row going white
          const k = cl < .35 ? 1 + .18 * Math.sin(cl / .35 * Math.PI / 2) : Math.max(0, 1.18 * (1 - (cl - .35) / .65));
          const cx = x0 + (c + .5) * s, cy = y0 + (r + .5) * s;
          g.save(); g.translate(cx, cy); g.scale(k, k); B().cell(g, -s / 2, -s / 2, s, col); g.restore();
        } else B().cell(g, x0 + c * s, y0 + r * s + dy, s, col);
      }
      if (clearing) {
        const a = Math.sin(Math.min(1, cl / .6) * Math.PI) * .85;
        g.fillStyle = `rgba(255,255,255,${a.toFixed(3)})`; B().rr(g, x0, y0 + r * s, st.W * s, s, s * .2); g.fill();
      }
    }
    // the falling piece: slides over and turns while it drops, speeding up; then a squash on landing
    const c = st.cur;
    if (c) {
      const t = now - c.t0, p = Math.min(1, t / c.dur);
      const fy = Math.pow(p, 1.65);                                   // (gravity-ish: slow at the top, quick at the end)
      const px = ease.inOut(Math.min(1, Math.max(0, (p - .04) / .5)));
      const pr = ease.outBack(Math.min(1, Math.max(0, p / .42)));
      const xx = c.sx + (c.x - c.sx) * px, yy = c.y0 + (c.y - c.y0) * fy;
      const n = boxN(c.type), cells = T().SHAPES[c.type][c.rot];
      const ox = x0 + xx * s, oy = y0 + yy * s, pvx = ox + n * s / 2, pvy = oy + n * s / 2;
      const ang = -c.turns * Math.PI / 2 * (1 - pr);
      let sqx = 1, sqy = 1;
      if (t > c.dur) { const q = Math.min(1, (t - c.dur) / SQUASH), w = Math.sin(q * Math.PI) * (1 - q * .4); sqx = 1 + .07 * w; sqy = 1 - .11 * w; }
      const bot = oy + (Math.max(...cells.map(q => q[1])) + 1) * s;
      g.save();
      g.translate(pvx, bot); g.scale(sqx, sqy); g.translate(-pvx, -bot);     // (squash on its foot)
      g.translate(pvx, pvy); g.rotate(ang); g.translate(-pvx, -pvy);
      B().group(g, cells, s, c.c, ox, oy);
      g.restore();
    }
  }
  window.Attract = { create, draw, setW: w => { W8 = w; } };
})();
