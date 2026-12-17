/* Block Pop — drawing the jelly blocks (the look of the user's mock-ups: soft pastel cubes with a rounded top, a light
 * rim, a darker bottom lip and a gloss spot). Each colour x size is drawn once into a small canvas and stamped.
 * Colours come from CSS variables (--blk-<name>, --blk-<name>-lt, --blk-<name>-dk in css/style.css).
 *
 *   Blocks.cell(ctx, x, y, s, colour, alpha)          one cell, top-left (x, y), size s
 *   Blocks.picture(ctx, x, y, s, img, t)              a 2x2 picture block (s = one cell), t = time for its shimmer
 *   Blocks.piece(ctx, type, cx, cy, s)                a whole piece centred on (cx, cy) (HOLD / NEXT / title), joined
 *   Blocks.group(ctx, cells, s, colour, ox, oy)       any set of cells drawn as ONE joined shape (a piece on the board)
 *   Blocks.grid(ctx, x, y, cols, rows, s)             the empty board's cells
 */
(function () {
  'use strict';
  const css = getComputedStyle(document.documentElement);
  const v = n => css.getPropertyValue(n).trim();
  const NAMES = ['pink', 'yellow', 'mint', 'blue', 'purple', 'peach', 'green', 'pic', 'stone'];
  const PAL = {};
  NAMES.forEach(n => { PAL[n] = { base: v(`--blk-${n}`), lt: v(`--blk-${n}-lt`), dk: v(`--blk-${n}-dk`) }; });
  const GLOSS = v('--blk-gloss'), SLOT = v('--slot'), SLOT_LT = v('--slot-lt'), SLOT_LINE = v('--slot-line');
  const cache = new Map();
  // the light pillow in the middle of a cube (user 2026-12-16: "가운데 박스 흰색 투명도 조금 낮추면 블럭이 좀더 진해보일까?"): 1 → 0.45 → 0.25
  const PILLOW = 0.25;   // (0.45 → 0.25: user "25%로 더 낮춰줘")
  // corner radius of an empty board slot (x cell); the 2x2 picture block uses the same, so the slots under it never peek out
  // at its corners (user 2026-12-17 "이미지 카드 라운드와 실제 블럭영역의 라운드가 안맞는데 실제 블럭영역에 맞게"; it was 0.42)
  const SLOT_R = 0.18;

  function rr(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  /** one puffy jelly cube s x s (device px) into its own canvas — the blocks of the user's logo: rounded corners, a darker
   *  rim, light from the top, a pillow of light, a gloss, a thick darker side underneath. It fills the WHOLE cell, so cubes
   *  of a piece sit together with no gap (user 2026-12-16: "블럭들 하나로 싼 박스를 빼고 블럭들이 붙으면 될거같은데 틈없이") */
  function sprite(name, s) {
    const key = name + '|' + s;
    if (cache.has(key)) return cache.get(key);
    const c = document.createElement('canvas'); c.width = c.height = s;
    const g = c.getContext('2d'), P = PAL[name] || PAL.pink;
    const r = s * 0.22, lip = s * 0.09, fh = s - lip, lw = Math.max(1, s * 0.045);
    // the thick side
    g.fillStyle = P.dk; rr(g, 0, lip, s, s - lip, r); g.fill();
    // the face: light top -> colour
    const gr = g.createLinearGradient(0, 0, 0, fh);
    gr.addColorStop(0, P.lt); gr.addColorStop(0.45, P.base); gr.addColorStop(1, P.base);
    g.fillStyle = gr; rr(g, 0, 0, s, fh, r); g.fill();
    // shade low on the face (rounder)
    const sh = g.createLinearGradient(0, fh * 0.55, 0, fh);
    sh.addColorStop(0, P.dk + '00'); sh.addColorStop(1, P.dk + '66');
    g.fillStyle = sh; rr(g, 0, 0, s, fh, r); g.fill();
    // a pillow of light
    const pi = s * 0.14, gi = g.createRadialGradient(s * 0.42, fh * 0.32, s * 0.03, s * 0.5, fh * 0.46, s * 0.5);
    gi.addColorStop(0, P.lt); gi.addColorStop(0.6, P.lt + '99'); gi.addColorStop(1, P.lt + '00');
    g.globalAlpha = PILLOW; g.fillStyle = gi; rr(g, pi, pi * 0.8, s - pi * 2, fh - pi * 2, r * 0.7); g.fill(); g.globalAlpha = 1;
    // the darker rim (inside the edge)
    g.strokeStyle = P.dk; g.globalAlpha = 0.6; g.lineWidth = lw; rr(g, lw / 2, lw / 2, s - lw, fh - lw / 2, r - lw / 2); g.stroke();
    // gloss
    g.fillStyle = GLOSS; g.globalAlpha = 0.85;
    g.beginPath(); g.ellipse(s * 0.28, fh * 0.21, s * 0.13, s * 0.065, -0.55, 0, Math.PI * 2); g.fill();
    g.globalAlpha = 0.55; g.beginPath(); g.arc(s * 0.47, fh * 0.15, s * 0.035, 0, Math.PI * 2); g.fill();
    g.globalAlpha = 1;
    cache.set(key, c);
    return c;
  }
  function cell(g, x, y, s, name, alpha = 1) {
    const S = Math.max(4, Math.round(s * dpr()));
    if (alpha !== 1) g.globalAlpha = alpha;
    g.drawImage(sprite(name, S), x, y, s, s);
    if (alpha !== 1) g.globalAlpha = 1;
  }
  const dpr = () => Math.min(2.5, window.devicePixelRatio || 1);

  /** the outline of joined cells (user 2026-12-16: "블럭이 다 낱개로 떨어져있는데 모양대로 붙어있게"): one path for all of a
   *  piece's cells — sides that meet another cell of the piece are flush, outer corners round, inner corners notched — so
   *  the piece fills as ONE shape with no seams. cells = [[cx, cy] …] in cells, origin (ox, oy), cell size s */
  function outline(cells, s, ox = 0, oy = 0) {
    const set = new Set(cells.map(([x, y]) => x + ',' + y)), has = (x, y) => set.has(x + ',' + y);
    const m = s * 0.05, r = s * 0.2, P = new Path2D();
    for (const [cx, cy] of cells) {
      const x = ox + cx * s, y = oy + cy * s;
      const N = has(cx, cy - 1), S = has(cx, cy + 1), W = has(cx - 1, cy), E = has(cx + 1, cy);
      // [corner x, y, inward x, y, horizontal side joined, vertical side joined, diagonal, arrive along the vertical side, way out]
      const C = [[x, y, 1, 1, N, W, has(cx - 1, cy - 1), true, 1, 0], [x + s, y, -1, 1, N, E, has(cx + 1, cy - 1), false, 0, 1],
        [x + s, y + s, -1, -1, S, E, has(cx + 1, cy + 1), true, -1, 0], [x, y + s, 1, -1, S, W, has(cx - 1, cy + 1), false, 0, -1]];
      P.moveTo(x + (W ? 0 : m), y + s / 2);
      for (const [px, py, sx, sy, Hj, Vj, D, vFirst, dx, dy] of C) {
        if (!Hj && !Vj) { const qx = px + sx * m, qy = py + sy * m; P.arcTo(qx, qy, qx + dx * s, qy + dy * s, r); }
        else if (Hj && Vj && D) P.lineTo(px, py);
        else if (Hj && Vj) { const a = [px, py + sy * m], b = [px + sx * m, py + sy * m], c = [px + sx * m, py]; (vFirst ? [a, b, c] : [c, b, a]).forEach(q => P.lineTo(q[0], q[1])); }
        else if (Hj) P.lineTo(px + sx * m, py);
        else P.lineTo(px, py + sy * m);
      }
      P.closePath();
    }
    return P;
  }
  /** a piece (or what is left of one): its cubes side by side with no gap — no shape wrapped round them */
  function group(g, cells, s, name, ox = 0, oy = 0, alpha = 1) {
    // top rows first, so a cube's thick side never hides the face of the cube under it
    cells.slice().sort((a, b) => a[1] - b[1]).forEach(([cx, cy]) => cell(g, ox + cx * s, oy + cy * s, s, name, alpha));
  }
  /** cells of a grid joined by piece id: {key: [[x, y] …]} from a list of {x, y, key, c} */
  function groups(list) {
    const m = new Map();
    list.forEach(o => { if (!m.has(o.key)) m.set(o.key, { c: o.c, cells: [] }); m.get(o.key).cells.push([o.x, o.y]); });
    return [...m.values()];
  }
  /** the 2x2 picture block: a cream cushion with a candy rim and the word's picture on it */
  function picture(g, x, y, s, img, t = 0, alpha = 1) {
    const S = s * 2, P = PAL.pic, m = s * 0.06, w = S - 2 * m, r = s * SLOT_R;
    g.save(); g.globalAlpha = alpha;
    // (no pink lip under it any more: user 2026-12-16 "이미지 블럭 밑에 핑크 면 그림자 빼줘")
    const gr = g.createLinearGradient(0, y + m, 0, y + m + w);
    gr.addColorStop(0, P.lt); gr.addColorStop(1, P.base);
    g.fillStyle = gr; rr(g, x + m, y + m, w, w, r); g.fill();
    // inner white card (a touch less round than the block round it)
    const pad = s * 0.2;
    g.fillStyle = GLOSS; rr(g, x + m + pad, y + m + pad, w - 2 * pad, w - 2 * pad, r * 0.7); g.fill();
    if (img && img.complete && img.naturalWidth) {
      const box = w - 2 * pad - s * 0.16, k = Math.min(box / img.naturalWidth, box / img.naturalHeight);
      const iw = img.naturalWidth * k, ih = img.naturalHeight * k;
      g.drawImage(img, x + S / 2 - iw / 2, y + S / 2 - ih / 2, iw, ih);
    }
    // gloss + a little twinkle that walks round the rim
    g.fillStyle = GLOSS; g.globalAlpha = 0.8 * alpha;
    g.beginPath(); g.ellipse(x + m + w * 0.2, y + m + w * 0.1, w * 0.1, w * 0.045, -0.5, 0, Math.PI * 2); g.fill();
    const a = t * 1.6, tx = x + S / 2 + Math.cos(a) * w * 0.46, ty = y + S / 2 + Math.sin(a) * w * 0.44;
    g.globalAlpha = (0.55 + 0.45 * Math.sin(t * 5)) * alpha;
    star(g, tx, ty, s * 0.16);
    g.restore();
  }
  function star(g, x, y, r) {
    g.beginPath();
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, rr2 = i % 2 ? r * 0.28 : r; g.lineTo(x + Math.cos(a) * rr2, y + Math.sin(a) * rr2); }
    g.closePath(); g.fill();
  }
  /** the bomb item: a round navy-purple bomb with a gloss, a fuse and a flickering spark */
  function bomb(g, x, y, s, t = 0, alpha = 1) {
    const cx = x + s * 0.48, cy = y + s * 0.56, r = s * 0.4;
    g.save(); g.globalAlpha = alpha;
    const gr = g.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r * 1.05);
    gr.addColorStop(0, '#8f7fc4'); gr.addColorStop(0.55, '#4b3f7a'); gr.addColorStop(1, '#2c2450');
    g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#6d5fa6'; rr(g, cx + r * 0.35, cy - r * 1.05, r * 0.5, r * 0.42, r * 0.12); g.fill();
    g.strokeStyle = '#c9a56a'; g.lineWidth = s * 0.06; g.lineCap = 'round';
    g.beginPath(); g.moveTo(cx + r * 0.6, cy - r * 1.05); g.quadraticCurveTo(cx + r * 0.95, cy - r * 1.55, cx + r * 1.15, cy - r * 1.3); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.8)'; g.beginPath(); g.ellipse(cx - r * 0.38, cy - r * 0.38, r * 0.22, r * 0.12, -0.6, 0, Math.PI * 2); g.fill();
    const fl = 0.7 + 0.3 * Math.sin(t * 22);
    g.fillStyle = '#ffd84f'; g.globalAlpha = alpha * fl; star(g, cx + r * 1.15, cy - r * 1.32, s * 0.2 * fl);
    g.fillStyle = '#fff6c2'; star(g, cx + r * 1.15, cy - r * 1.32, s * 0.1);
    g.restore();
  }
  /** a whole piece centred on (cx, cy) */
  function piece(g, type, cx, cy, s, pic, t, alpha = 1) {
    if (pic) { picture(g, cx - s, cy - s, s, pic, t, alpha); return; }
    if (type === 'B') { bomb(g, cx - s / 2, cy - s / 2, s, t, alpha); return; }
    const cells = Tetris.SHAPES[type][0];
    const xs = cells.map(c => c[0]), ys = cells.map(c => c[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs) + 1, y0 = Math.min(...ys), y1 = Math.max(...ys) + 1;
    const ox = cx - (x1 - x0) * s / 2 - x0 * s, oy = cy - (y1 - y0) * s / 2 - y0 * s;
    group(g, cells, s, Tetris.COLOR[type], ox, oy, alpha);
  }
  function grid(g, x, y, cols, rows, s) {
    g.fillStyle = SLOT_LINE; g.fillRect(x, y, cols * s, rows * s);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const px = x + c * s, py = y + r * s, m = s * 0.06;
      const gr = g.createLinearGradient(0, py, 0, py + s);
      gr.addColorStop(0, SLOT_LT); gr.addColorStop(1, SLOT);
      g.fillStyle = gr; rr(g, px + m, py + m, s - 2 * m, s - 2 * m, s * SLOT_R); g.fill();
    }
  }
  window.Blocks = { cell, picture, piece, grid, rr, star, PAL, outline, group, groups, bomb, SLOT_R };
})();
