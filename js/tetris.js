/* Block Pop — the falling-block board (pure logic, no drawing).
 * 16 x 12 visible cells (landscape) + 2 hidden rows on top. Pieces = the seven 4-cell shapes with SRS rotation and wall kicks (a turn
 * next to a wall or the floor slides the piece over instead of failing — kinder for small hands).
 * A cell is null or {c: colour key, pic?: picture id, part?: 0..3}. A PICTURE block is an O piece carrying one of the
 * lesson's word pictures over its 2 x 2 cells; when any of its rows is cleared the whole picture pops (all four cells go).
 *
 *   const B = Tetris.create()
 *   B.spawn(type, pic) -> false when it doesn't fit (top-out)      B.piece = {type, rot, x, y, pic}
 *   B.move(dx) / B.down() / B.turn(dir) -> moved?                  B.ghostY()   B.hardDrop() -> rows fallen
 *   B.lock() -> {full: [row], pics: [{id, pic, x, y}]}             B.collapse(full, picIds)
 *   B.garbage(rows) (pre-filled rows)  B.sweep() (the broom: the bottom row as a cleared line)                              B.best(type) -> {x, rot, y} (hint / demo)
 */
(function () {
  'use strict';
  // a landscape board (user 2026-12-16: "보드 칸수가 가로가 더 많아야하는거 아냐?"): 12 across, 10 down (was 10 x 16)
  const COLS = 16, ROWS = 12, HID = 2, H = ROWS + HID;   /* (16 wide between the ITEMS box and NEXT: user 2026-12-16 "16칸, 칸 크기 그대로") */   // (14 x 10 → 15 x 12, the board using nearly the whole height: user "블록 갯수 가로 세로 더 늘리고 높이는 거의 다 쓸수 있게")
  // spawn shapes in their bounding box (x right, y down); the others are made by turning
  const BASE = {
    I: { n: 4, c: [[0, 1], [1, 1], [2, 1], [3, 1]] },
    O: { n: 2, c: [[0, 0], [1, 0], [0, 1], [1, 1]] },
    T: { n: 3, c: [[1, 0], [0, 1], [1, 1], [2, 1]] },
    S: { n: 3, c: [[1, 0], [2, 0], [0, 1], [1, 1]] },
    Z: { n: 3, c: [[0, 0], [1, 0], [1, 1], [2, 1]] },
    J: { n: 3, c: [[0, 0], [0, 1], [1, 1], [2, 1]] },
    L: { n: 3, c: [[2, 0], [0, 1], [1, 1], [2, 1]] },
    B: { n: 1, c: [[0, 0]] },                       // the BOMB item (one cell; blows a 3x3 hole where it lands)
    M: { n: 1, c: [[0, 0]] },                       // the ONE-CELL item (a plain block to plug a hole)
  };
  const COLOR = { I: 'mint', O: 'yellow', T: 'purple', S: 'green', Z: 'pink', J: 'blue', L: 'peach', B: 'bomb', M: 'pink' };
  const TYPES = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];   // (the bag; B and M only come from the items)
  // SHAPES[type][rot] = [[x, y] …]; a clockwise turn in an n-box: (x, y) -> (n-1-y, x)
  const SHAPES = {};
  Object.keys(BASE).forEach(t => {
    const { n, c } = BASE[t];
    const r = [c];
    for (let k = 1; k < 4; k++) r.push(t === 'O' || t === 'B' || t === 'M' ? c : r[k - 1].map(([x, y]) => [n - 1 - y, x]));
    SHAPES[t] = r;
  });
  // SRS kicks (y down here: the wiki's table with dy negated)
  const K = (a) => a.map(([x, y]) => [x, -y]);
  const KJ = {
    '0>1': K([[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]]), '1>0': K([[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]]),
    '1>2': K([[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]]), '2>1': K([[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]]),
    '2>3': K([[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]]), '3>2': K([[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]]),
    '3>0': K([[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]]), '0>3': K([[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]]),
  };
  const KI = {
    '0>1': K([[0, 0], [-2, 0], [1, 0], [-2, -1], [1, 2]]), '1>0': K([[0, 0], [2, 0], [-1, 0], [2, 1], [-1, -2]]),
    '1>2': K([[0, 0], [-1, 0], [2, 0], [-1, 2], [2, -1]]), '2>1': K([[0, 0], [1, 0], [-2, 0], [1, -2], [-2, 1]]),
    '2>3': K([[0, 0], [2, 0], [-1, 0], [2, 1], [-1, -2]]), '3>2': K([[0, 0], [-2, 0], [1, 0], [-2, -1], [1, 2]]),
    '3>0': K([[0, 0], [1, 0], [-2, 0], [1, -2], [-2, 1]]), '0>3': K([[0, 0], [-1, 0], [2, 0], [-1, 2], [2, -1]]),
  };

  function create() {
    const B = { cols: COLS, rows: ROWS, hid: HID, grid: [], piece: null, picSeq: 0, gid: 0 };   // gid: which piece a cell came from (drawn joined)
    B.reset = () => { B.grid = Array.from({ length: H }, () => Array(COLS).fill(null)); B.piece = null; };
    B.reset();
    B.cells = (p = B.piece) => SHAPES[p.type][p.rot].map(([x, y]) => [p.x + x, p.y + y]);
    B.fits = (p) => B.cells(p).every(([x, y]) => x >= 0 && x < COLS && y < H && (y < 0 || !B.grid[y][x]));
    B.spawn = (type, pic) => {
      const n = BASE[type].n;
      const p = { type, rot: 0, x: Math.floor((COLS - n) / 2), y: HID - (type === 'I' ? 1 : 0), pic: pic || null };
      B.piece = p;
      return B.fits(p);
    };
    const tryP = (q) => { if (B.fits(q)) { B.piece = q; return true; } return false; };
    B.move = (dx) => !!B.piece && tryP({ ...B.piece, x: B.piece.x + dx });
    B.down = () => !!B.piece && tryP({ ...B.piece, y: B.piece.y + 1 });
    B.turn = (dir = 1) => {
      const p = B.piece;
      if (!p || p.type === 'O' || p.type === 'B' || p.type === 'M') return false;
      const to = (p.rot + (dir > 0 ? 1 : 3)) % 4, table = p.type === 'I' ? KI : KJ;
      for (const [dx, dy] of table[p.rot + '>' + to]) if (tryP({ ...p, rot: to, x: p.x + dx, y: p.y + dy })) return true;
      return false;
    };
    B.ghostY = (p = B.piece) => { let y = p.y; while (B.fits({ ...p, y: y + 1 })) y++; return y; };
    B.hardDrop = () => { const y0 = B.piece.y, y = B.ghostY(); B.piece = { ...B.piece, y }; return y - y0; };
    B.grounded = () => !!B.piece && !B.fits({ ...B.piece, y: B.piece.y + 1 });
    /** put the piece into the grid; returns the full rows and the pictures in them (not removed yet — see collapse) */
    B.lock = () => {
      if (B.piece.type === 'B') { const bomb = { x: B.piece.x, y: B.piece.y }; B.piece = null; return { full: [], pics: [], bomb }; }
      const p = B.piece, col = p.pic ? 'pic' : COLOR[p.type];
      const id = p.pic ? ++B.picSeq : 0;
      const g = ++B.gid;
      B.cells(p).forEach(([x, y], i) => { if (y >= 0) B.grid[y][x] = p.pic ? { c: col, pic: id, part: i, word: p.pic } : { c: col, g }; });
      B.piece = null;
      return B.scan();
    };
    B.scan = () => {
      const full = [];
      for (let y = 0; y < H; y++) if (B.grid[y].every(Boolean)) full.push(y);
      const seen = new Map();
      full.forEach(y => B.grid[y].forEach(c => { if (c && c.pic && !seen.has(c.pic)) seen.set(c.pic, c.word); }));
      const pics = [...seen].map(([id, word]) => {
        let x = COLS, yy = H;                     // the picture's top-left cell
        for (let y = 0; y < H; y++) for (let k = 0; k < COLS; k++) { const c = B.grid[y][k]; if (c && c.pic === id) { x = Math.min(x, k); yy = Math.min(yy, y); } }
        return { id, word, x, y: yy };
      });
      return { full, pics };
    };
    /** take out the full rows (rows above come down) and every cell of the popped pictures */
    B.collapse = (full, picIds = []) => {
      const ids = new Set(picIds);
      if (ids.size) B.grid.forEach(r => r.forEach((c, k) => { if (c && c.pic && ids.has(c.pic)) r[k] = null; }));
      const keep = B.grid.filter((_, y) => !full.includes(y));
      while (keep.length < H) keep.unshift(Array(COLS).fill(null));
      B.grid = keep;
    };
    /** pre-filled rows from the bottom: rows = ['xxxx..xxxx', …] top to bottom ('x' = block, '.' = empty, 'P' = a picture's
     *  2x2 corner — pics are taken in order). Each run of blocks is cut into pieces 2-3 long (a colour and a piece id each,
     *  so they are drawn joined like the leftovers of played pieces) */
    B.garbage = (rows, pics = []) => {
      const top = H - rows.length, pal = ['pink', 'purple', 'mint', 'peach', 'blue', 'yellow', 'green'];
      let pi = 0, ci = (Math.random() * pal.length) | 0;
      rows.forEach((r, i) => {
        const y = top + i;
        let left = 0, g = 0, c = '';
        [...r].forEach((ch, x) => {
          if (ch !== 'x') { left = 0; return; }
          if (left <= 0) { left = 2 + ((Math.random() * 2) | 0); g = ++B.gid; ci = (ci + 1 + ((Math.random() * 3) | 0)) % pal.length; c = pal[ci]; }
          left--;
          B.grid[y][x] = { c, g };
        });
      });
      rows.forEach((r, i) => [...r].forEach((ch, x) => {
        const y = top + i;
        if (ch === 'P' && pics[pi]) {
          const id = ++B.picSeq, word = pics[pi++];
          [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(([dx, dy], part) => { B.grid[y + dy][x + dx] = { c: 'pic', pic: id, part, word }; });
        }
      }));
    };
    /** the bomb: clear the blocks in the 3x3 round (cx, cy); a picture it touches pops whole (returned, removed by collapse) */
    B.explode = (cx, cy, r = 1) => {
      const hit = new Map();
      for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
        if (y < 0 || y >= H || x < 0 || x >= COLS) continue;
        const c = B.grid[y][x];
        if (!c) continue;
        if (c.pic) { if (!hit.has(c.pic)) hit.set(c.pic, c.word); } else B.grid[y][x] = null;
      }
      return [...hit].map(([id, word]) => {
        let x = COLS, yy = H;
        for (let y = 0; y < H; y++) for (let k = 0; k < COLS; k++) { const c = B.grid[y][k]; if (c && c.pic === id) { x = Math.min(x, k); yy = Math.min(yy, y); } }
        return { id, word, x, y: yy };
      });
    };
    /** the BROOM item: the bottom row goes (as a cleared line; rows above come down); pictures with a cell in it pop whole.
     *  null when that row is empty */
    B.sweep = () => {
      const y = H - 1;
      if (!B.grid[y].some(Boolean)) return null;
      const seen = new Map();
      B.grid[y].forEach(c => { if (c && c.pic && !seen.has(c.pic)) seen.set(c.pic, c.word); });
      const pics = [...seen].map(([id, word]) => {
        let x = COLS, yy = H;
        for (let r = 0; r < H; r++) for (let k = 0; k < COLS; k++) { const c = B.grid[r][k]; if (c && c.pic === id) { x = Math.min(x, k); yy = Math.min(yy, r); } }
        return { id, word, x, y: yy };
      });
      return { full: [y], pics };
    };
    B.height = () => { for (let y = 0; y < H; y++) if (B.grid[y].some(Boolean)) return H - y; return 0; };
    /** a good place for this piece (the hint hand and the first-game demo): lines (and pictures popped) up; holes, height,
     *  bumps down */
    B.best = (type, pic) => {
      let best = null;
      for (let rot = 0; rot < (type === 'O' ? 1 : 4); rot++) {
        for (let x = -2; x < COLS; x++) {
          const p = { type, rot, x, y: 0, pic };
          if (!B.fits(p)) continue;
          const y = B.ghostY(p), q = { ...p, y };
          const g = B.grid.map(r => r.slice());
          B.cells(q).forEach(([cx, cy]) => { if (cy >= 0) g[cy][cx] = { c: 'x', pic: pic ? -1 : 0 }; });
          let lines = 0, picPop = 0;
          for (let r = 0; r < H; r++) if (g[r].every(Boolean)) { lines++; if (g[r].some(c => c.pic)) picPop = 1; }
          const hs = [];
          let holes = 0;
          for (let cx = 0; cx < COLS; cx++) {
            let top = H;
            for (let r = 0; r < H; r++) if (g[r][cx]) { top = r; break; }
            hs.push(H - top);
            for (let r = top + 1; r < H; r++) if (!g[r][cx]) holes++;
          }
          const agg = hs.reduce((a, b) => a + b, 0) - lines * COLS;
          let bump = 0; for (let k = 1; k < COLS; k++) bump += Math.abs(hs[k] - hs[k - 1]);
          const s = lines * 0.76 + picPop * 0.9 - holes * 0.36 - agg * 0.051 - bump * 0.18 + y * 0.01;
          if (!best || s > best.s) best = { x, rot, y, s };
        }
      }
      return best;
    };
    return B;
  }

  window.Tetris = { create, TYPES, COLOR, SHAPES, COLS, ROWS, HID };
})();
