/* Block Pop — particles on one full-window canvas (#fx), after the user's intro video (Downloads
 * gemini_generated_video_0dce9c1f.mp4, 2026-12-16): the logo POPS with white cotton-cloud puffs, chubby pastel 3D stars
 * and light streaks; blocks land with a little dust puff; a cleared row bursts into stars + confetti strips; fireworks
 * (thin sparkling rays) go off beside the board; little stars twinkle around. (Base: Phonics Puzzle's fx.js.)
 * Sprites are drawn once into small canvases and stamped with drawImage. Sizes are given in k = px per screen unit.
 *
 *   FX.logoPop(rect, k)   FX.dust(x, y, k)   FX.lineBurst(x0, x1, y, k)   FX.picPop(x, y, size, k)
 *   FX.firework(x, y, k)  FX.twinkle(x, y, k)  FX.starBurst(x, y, n, k)  FX.sparkles(x, y, n, r, scale)  FX.confetti(n)
 */
(function () {
  'use strict';
  const cv = document.getElementById('fx');
  const gMain = cv.getContext('2d');
  // a second layer UNDER the title logo (user 2026-12-16: "로고 앞에서 구름 파티클 터지는거 로고 뒤에서 터지게"): particles with
  // back: true draw there (the logo's clouds); it lives in #title, so it is moved to cover the window
  const cvB = document.getElementById('fxBack'), gBack = cvB ? cvB.getContext('2d') : null;
  const css = getComputedStyle(document.documentElement);
  const tok = n => css.getPropertyValue(n).trim();
  const COLORS = ['--fx-pink', '--fx-yellow', '--fx-cyan', '--fx-green', '--fx-orange', '--fx-purple'].map(tok);
  const WARM = [tok('--fx-yellow'), tok('--spark-amber'), tok('--fx-yellow')];
  const CORE = tok('--spark-core');
  // chubby stars: [light, base, rim]
  const STARS = ['yellow', 'mint', 'blue', 'purple', 'pink'].map(n => [tok(`--blk-${n}-lt`), tok(`--blk-${n}`), tok(`--blk-${n}-dk`)]);
  const STAR_Y = [tok('--blk-yellow-lt'), tok('--fx-yellow'), tok('--blk-yellow-dk')];
  const RAYS = [tok('--fx-yellow'), tok('--fx-white'), tok('--blk-mint'), tok('--fx-yellow')];
  const PUFF_LT = tok('--puff-lt'), PUFF_SH = tok('--puff-shade');
  let W = 0, H = 0, dpr = 1;
  const parts = [];
  const sprites = {};

  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = innerWidth; H = innerHeight;
    [cv, cvB].forEach(c => { if (!c) return; c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); c.style.width = W + 'px'; c.style.height = H + 'px'; });
    placeBack();
  }
  function placeBack() {
    if (!cvB) return;
    const st = document.getElementById('stage').getBoundingClientRect();
    cvB.style.left = -st.left + 'px'; cvB.style.top = -st.top + 'px';
  }
  addEventListener('resize', resize);
  resize();

  function sprite(key, size, draw) {
    if (sprites[key]) return sprites[key];
    const s = document.createElement('canvas'); s.width = s.height = size;
    draw(s.getContext('2d'), size);
    return (sprites[key] = s);
  }
  // 4-point sparkle with a glow
  const spark = col => sprite('spark' + col, 64, (c, n) => {
    const m = n / 2;
    const rg = c.createRadialGradient(m, m, 0, m, m, m);
    rg.addColorStop(0, col); rg.addColorStop(0.25, col + '88'); rg.addColorStop(1, col + '00');
    c.fillStyle = rg; c.globalAlpha = 0.55; c.beginPath(); c.arc(m, m, m, 0, 7); c.fill(); c.globalAlpha = 1;
    c.fillStyle = CORE;
    c.beginPath();
    c.moveTo(m, 4); c.quadraticCurveTo(m + 3, m - 3, n - 4, m); c.quadraticCurveTo(m + 3, m + 3, m, n - 4);
    c.quadraticCurveTo(m - 3, m + 3, 4, m); c.quadraticCurveTo(m - 3, m - 3, m, 4); c.fill();
  });
  const dot = col => sprite('dot' + col, 32, (c, n) => {
    const m = n / 2, rg = c.createRadialGradient(m, m, 0, m, m, m);
    rg.addColorStop(0, '#ffffff'); rg.addColorStop(0.3, col); rg.addColorStop(1, col + '00');
    c.fillStyle = rg; c.fillRect(0, 0, n, n);
  });
  // a chubby 3D star (the video's puffy pastel stars): rounded points, light top-left, rim, white gloss
  const star3d = (P, key) => sprite('s3d' + key, 96, (c, n) => {
    const m = n / 2, R = n * 0.4, r = R * 0.52;
    const path = (dy = 0) => {
      c.beginPath();
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r : R; c.lineTo(m + Math.cos(a) * rr, m + dy + Math.sin(a) * rr); }
      c.closePath();
    };
    c.lineJoin = 'round'; c.lineWidth = n * 0.11;
    path(n * 0.035); c.fillStyle = P[2]; c.strokeStyle = P[2]; c.fill(); c.stroke();
    path(); const gr = c.createRadialGradient(m - R * 0.3, m - R * 0.35, R * 0.1, m, m, R * 1.2);
    gr.addColorStop(0, P[0]); gr.addColorStop(0.6, P[1]); gr.addColorStop(1, P[1]);
    c.fillStyle = gr; c.strokeStyle = gr; c.fill(); c.stroke();
    c.fillStyle = 'rgba(255,255,255,.8)'; c.beginPath(); c.ellipse(m - R * 0.28, m - R * 0.3, R * 0.17, R * 0.09, -0.7, 0, 7); c.fill();
  });
  // a cotton-cloud puff: a few round lumps, white with a soft lilac shade underneath
  // a cotton cumulus like the intro video's (user 2026-12-16: "구름 모양이 이상한데 … 인트로 영상 샘플이랑 동일한 모양 맞아?"): its lobes
  // joined into ONE outline (no bubble seams), a flatter bottom with bumps rising on top, white on top fading to a soft lilac
  // shade underneath, a highlight on the upper left
  const CLOUDS = [
    [[.50, .50, .21], [.31, .58, .15], [.69, .58, .15], [.39, .41, .14], [.61, .40, .16], [.20, .65, .10], [.80, .65, .10], [.50, .66, .16]],
    [[.46, .48, .20], [.66, .52, .17], [.28, .60, .14], [.56, .36, .14], [.81, .64, .10], [.42, .66, .16], [.64, .67, .14]],
    [[.54, .47, .19], [.34, .53, .16], [.73, .56, .15], [.44, .37, .13], [.19, .64, .10], [.86, .66, .08], [.52, .66, .17], [.32, .67, .12]],
  ];
  const puff = v => sprite('puff' + v, 256, (c, n) => {
    const L = CLOUDS[v % CLOUDS.length], bottom = n * .76;
    const shape = new Path2D();
    L.forEach(([x, y, r]) => { shape.moveTo(n * (x + r), n * y); shape.arc(n * x, n * y, n * r, 0, Math.PI * 2); });
    c.save();
    c.beginPath(); c.rect(0, 0, n, bottom); c.clip();                     // (flatter underneath)
    c.filter = `blur(${(n * .006).toFixed(1)}px)`;
    const gr = c.createLinearGradient(0, n * .22, 0, bottom);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(.55, PUFF_LT); gr.addColorStop(1, PUFF_SH);
    c.fillStyle = gr; c.fill(shape);
    c.filter = 'none';
    c.clip(shape);
    const hi = c.createRadialGradient(n * .4, n * .32, n * .02, n * .42, n * .36, n * .3);
    hi.addColorStop(0, 'rgba(255,255,255,.95)'); hi.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = hi; c.fillRect(0, 0, n, n);
    const lo = c.createLinearGradient(0, n * .6, 0, bottom);
    lo.addColorStop(0, 'rgba(200,190,230,0)'); lo.addColorStop(1, 'rgba(190,178,225,.45)');
    c.fillStyle = lo; c.fillRect(0, 0, n, n);
    c.restore();
  });
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = a => a[(Math.random() * a.length) | 0];
  const anyStar = () => { const i = (Math.random() * STARS.length) | 0; return star3d(STARS[i], i); };

  /** p: {x, y, vx, vy, life (s), size (px), img, rot, vr, g (gravity px/s2), drag, grow, conf, streak: {len, w, col}} */
  function add(p) {
    parts.push(Object.assign({ t: 0, rot: 0, vr: 0, g: 0, drag: 0.9, alpha: 1, grow: 0, spin: 0, delay: 0 }, p));
    wake();
  }
  let running = false, last = 0;
  function wake() { if (!running) { running = true; last = performance.now(); requestAnimationFrame(tick); } }
  function tick(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    [gMain, gBack].forEach(c => { if (c) { c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H); } });
    if (gBack) placeBack();
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      const g = p.back && gBack ? gBack : gMain;
      if (p.delay > 0) { p.delay -= dt; continue; }
      p.t += dt;
      if (p.t >= p.life) { parts.splice(i, 1); continue; }
      const k = Math.pow(p.drag, dt * 60);
      p.vx *= k; p.vy = p.vy * k + p.g * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.rot += p.vr * dt;
      const f = p.t / p.life;
      const fadeIn = p.pop ? 0.05 : 0.12;
      const a = p.alpha * (f < fadeIn ? f / fadeIn : 1 - Math.pow((f - fadeIn) / (1 - fadeIn), p.hold ? 3 : 2));
      let s = p.size * (1 + p.grow * f) * (p.twinkle ? 0.75 + 0.25 * Math.sin(p.t * 18 + p.ph) : 1);
      if (p.pop) s *= f < 0.15 ? 0.4 + 0.6 * (f / 0.15) * 1.1 : 1;
      g.globalAlpha = Math.max(0, Math.min(1, a));
      if (p.fw) {                                      // a firework: rays from the middle, the ring keeps growing as it fades
        const e = 1 - Math.pow(1 - f, 3), r = p.R * (0.15 + 0.85 * e), r0 = r * (0.35 + 0.3 * f);
        const fa = f < 0.08 ? f / 0.08 : 1 - Math.pow((f - 0.08) / 0.92, 1.6);
        g.globalAlpha = Math.max(0, fa); g.lineCap = 'round';
        for (let k = 0; k < p.n; k++) {
          const ang = p.a0 + k * Math.PI * 2 / p.n, ca = Math.cos(ang), sa = Math.sin(ang), rr = r * p.len[k];
          g.strokeStyle = p.cols[k % p.cols.length]; g.lineWidth = p.w * (1 - f * 0.4);
          g.beginPath(); g.moveTo(p.x + ca * r0 * p.len[k], p.y + sa * r0 * p.len[k]); g.lineTo(p.x + ca * rr, p.y + sa * rr); g.stroke();
          const ts = p.tip * (1 + f * 0.6);
          g.drawImage(p.img, p.x + ca * rr - ts / 2, p.y + sa * rr - ts / 2, ts, ts);
        }
        continue;
      }
      if (p.streak) {                                  // a light ray: a tapered line along its way
        const sp = Math.hypot(p.vx, p.vy) || 1, ux = p.vx / sp, uy = p.vy / sp, L = p.streak.len * (1 - f * 0.5);
        g.strokeStyle = p.streak.col; g.lineCap = 'round';
        g.lineWidth = p.streak.w; g.beginPath(); g.moveTo(p.x - ux * L, p.y - uy * L); g.lineTo(p.x, p.y); g.stroke();
        if (p.img) g.drawImage(p.img, p.x - s / 2, p.y - s / 2, s, s);
      } else if (p.conf) {                             // confetti: a flipping paper strip
        g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.scale(1, Math.cos(p.t * p.spin));
        g.fillStyle = p.col; g.fillRect(-s / 2, -s / 5, s, s / 2.5); g.restore();
      } else {
        g.save(); g.translate(p.x, p.y); if (p.rot) g.rotate(p.rot);
        g.drawImage(p.img, -s / 2, -s / 2, s, s); g.restore();
      }
    }
    [gMain, gBack].forEach(c => { if (c) c.globalAlpha = 1; });
    if (parts.length) requestAnimationFrame(tick); else { running = false; [gMain, gBack].forEach(c => c && c.clearRect(0, 0, W, H)); }
  }

  const FX = {
    /** sparkles in a ring round a point */
    sparkles(x, y, n = 14, r = 120, scale = 1) {
      for (let i = 0; i < n; i++) {
        const a = rnd(0, Math.PI * 2), sp = rnd(r * 0.8, r * 2);
        add({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, drag: 0.92, life: rnd(0.6, 1.1), size: rnd(14, 30) * scale, img: spark(pick(WARM)), twinkle: true, ph: rnd(0, 6) });
      }
    },
    /** chubby stars flying out of a point (k = px a unit) */
    starBurst(x, y, n = 10, k = 8, power = 1) {
      for (let i = 0; i < n; i++) {
        const a = rnd(0, Math.PI * 2), sp = rnd(18, 40) * k * power;
        add({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 6 * k, g: 30 * k, drag: 0.9, life: rnd(0.7, 1.2), size: rnd(3.4, 5.8) * k, img: anyStar(), rot: rnd(-0.5, 0.5), vr: rnd(-4, 4), pop: true, hold: true });
      }
    },
    /** the logo's POP: cotton puffs round its edge, chubby stars and light streaks flying out, sparkles */
    logoPop(r, k) {
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2, ax = r.width * 0.55, ay = r.height * 0.55;
      // the big heap in the middle (Word Mashup's 'pop': a heap of puffs swallows the spot, then blows outward — user 2026-12-16
      // "가운데 큰거 같이해서 터져야 하는거 아냐? 다른 게임들에꺼 참고해봐 컴파운드나"): 9 large puffs over the logo, growing fast,
      // pushed out from the middle while they fade
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2 + rnd(-0.3, 0.3), ex = Math.cos(a), ey = Math.sin(a), rr = rnd(0.05, 0.4);
        add({ x: cx + ex * ax * rr, y: cy + ey * ay * rr * 0.8, vx: ex * rnd(16, 28) * k, vy: ey * rnd(10, 18) * k, drag: 0.9, life: rnd(0.75, 1.05), size: rnd(16, 24) * k, img: puff(i), grow: 0.45, pop: true, rot: rnd(-0.15, 0.15), back: true });
      }
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 + rnd(-0.2, 0.2), ex = Math.cos(a), ey = Math.sin(a);
        add({ x: cx + ex * ax * 0.8, y: cy + ey * ay * 0.8, vx: ex * rnd(8, 15) * k, vy: ey * rnd(6, 11) * k, drag: 0.93, life: rnd(1.0, 1.5), size: rnd(10, 16) * k, img: puff(i), grow: 0.35, pop: true, hold: true, rot: rnd(-0.15, 0.15), delay: 0.06, back: true });
      }
      for (let i = 0; i < 14; i++) {
        const a = rnd(0, Math.PI * 2), sp = rnd(24, 48) * k;
        add({ x: cx + Math.cos(a) * ax * 0.5, y: cy + Math.sin(a) * ay * 0.5, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, drag: 0.9, g: 10 * k, life: rnd(0.9, 1.4), size: rnd(4, 6.6) * k, img: anyStar(), rot: rnd(-0.6, 0.6), vr: rnd(-3, 3), pop: true, hold: true });
      }
      for (let i = 0; i < 12; i++) {
        const a = rnd(0, Math.PI * 2), sp = rnd(50, 80) * k;
        add({ x: cx + Math.cos(a) * ax * 0.45, y: cy + Math.sin(a) * ay * 0.45, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, drag: 0.88, life: rnd(0.35, 0.6), size: 1.6 * k, streak: { len: rnd(5, 9) * k, w: rnd(0.35, 0.6) * k, col: pick(RAYS) } });
      }
      FX.sparkles(cx, cy, 14, 14 * k, k / 9);
    },
    /** a block lands: a few small dust puffs rolling out sideways */
    dust(x, y, k, n = 3) {
      for (let i = 0; i < n; i++) {
        const d = i % 2 ? 1 : -1;
        add({ x: x + d * rnd(0, 1.5) * k, y: y + rnd(-0.4, 0.4) * k, vx: d * rnd(6, 14) * k, vy: -rnd(1, 4) * k, drag: 0.9, life: rnd(0.45, 0.7), size: rnd(2.6, 4.2) * k, img: puff(i), grow: 0.6, pop: true });
      }
    },
    /** a cleared row: chubby stars and confetti strips bursting up and out along it */
    lineBurst(x0, x1, y, k) {
      const w = x1 - x0;
      for (let i = 0; i < 9; i++) {
        const x = x0 + rnd(0.05, 0.95) * w, a = rnd(-Math.PI * 0.95, -Math.PI * 0.05), sp = rnd(20, 42) * k;
        add({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 46 * k, drag: 0.94, life: rnd(0.8, 1.2), size: rnd(3, 5) * k, img: anyStar(), rot: rnd(-0.5, 0.5), vr: rnd(-5, 5), pop: true, hold: true });
      }
      for (let i = 0; i < 16; i++) {
        const x = x0 + rnd(0, 1) * w, a = rnd(-Math.PI * 0.9, -Math.PI * 0.1), sp = rnd(22, 46) * k;
        add({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 40 * k, drag: 0.95, life: rnd(0.9, 1.4), size: rnd(1.6, 2.4) * k, conf: true, col: pick(COLORS), rot: rnd(0, 6), vr: rnd(-8, 8), spin: rnd(6, 12) });
      }
      for (let i = 0; i < 6; i++) add({ x: x0 + rnd(0, 1) * w, y, vx: rnd(-4, 4) * k, vy: -rnd(2, 6) * k, drag: 0.92, life: rnd(0.4, 0.7), size: rnd(1.2, 2.4) * k, img: spark(pick(WARM)), twinkle: true, ph: rnd(0, 6) });
    },
    /** a picture block pops: a ring of puffs, stars and streaks */
    picPop(x, y, size, k) {
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2, ex = Math.cos(a), ey = Math.sin(a);
        add({ x: x + ex * size * 0.4, y: y + ey * size * 0.4, vx: ex * rnd(6, 10) * k, vy: ey * rnd(6, 10) * k, drag: 0.9, life: rnd(0.6, 0.9), size: rnd(4.5, 7) * k, img: puff(i), grow: 0.4, pop: true });
      }
      FX.starBurst(x, y, 9, k, 1.1);
      for (let i = 0; i < 8; i++) {
        const a = rnd(0, Math.PI * 2), sp = rnd(45, 70) * k;
        add({ x: x + Math.cos(a) * size * 0.3, y: y + Math.sin(a) * size * 0.3, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, drag: 0.87, life: rnd(0.3, 0.5), size: 1.4 * k, streak: { len: rnd(4, 7) * k, w: 0.45 * k, col: pick(RAYS) } });
      }
    },
    /** a firework (user 2026-12-16: "터지면 크기 커지면서 사라져야"): a ring of thin rays with sparkle tips that keeps growing
     *  as it fades — no gravity, so the shape never sags — plus a few glints left floating where it was */
    firework(x, y, k, delay = 0) {
      const n = 20, cols = pick([RAYS, [tok('--fx-pink'), tok('--fx-white')], [tok('--fx-cyan'), tok('--fx-white')], [tok('--fx-yellow'), tok('--fx-orange')]]);
      add({ x, y, vx: 0, vy: 0, drag: 1, life: rnd(1.0, 1.25), size: 1, fw: true, n, cols, a0: rnd(0, Math.PI), R: rnd(13, 17) * k, w: 0.3 * k, tip: 1.6 * k,
        len: Array.from({ length: n }, (_, i) => (i % 2 ? 0.8 : 1) * rnd(0.92, 1.05)), img: spark(pick(WARM)), delay });
      for (let i = 0; i < 6; i++) { const a = rnd(0, Math.PI * 2), r = rnd(4, 11) * k; add({ x: x + Math.cos(a) * r, y: y + Math.sin(a) * r, vx: Math.cos(a) * 3 * k, vy: Math.sin(a) * 3 * k, drag: 0.95, life: rnd(0.8, 1.2), size: rnd(1, 1.8) * k, img: dot(pick(COLORS)), twinkle: true, ph: rnd(0, 6), delay: delay + 0.25 }); }
    },
    /** one small star twinkling in place (ambient) */
    twinkle(x, y, k) {
      const big = Math.random() < 0.35;
      add({ x, y, vx: 0, vy: -0.6 * k, drag: 1, life: rnd(1.0, 1.8), size: (big ? rnd(2, 3) : rnd(1.2, 2)) * k, img: big ? star3d(STAR_Y, 'y') : spark(pick(WARM)), twinkle: !big, ph: rnd(0, 6), rot: rnd(-0.3, 0.3), vr: rnd(-0.6, 0.6), pop: big });
    },
    /** confetti rain from the top of the window */
    confetti(n = 90) {
      for (let i = 0; i < n; i++) add({ x: rnd(0, W), y: rnd(-H * 0.3, -10), vx: rnd(-40, 40), vy: rnd(120, 260), drag: 0.99, g: 60, life: rnd(2.2, 3.6), size: rnd(12, 22), conf: true, col: pick(COLORS), rot: rnd(0, 6), vr: rnd(-6, 6), spin: rnd(5, 12) });
    },
    clear() { parts.length = 0; },
    count: () => parts.length,
  };
  window.FX = FX;
})();
