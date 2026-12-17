/* Block Pop — the game.
 * Title (the user's logo drops and floats, a jelly block wall with three pieces bobbing over it, START) → START: the
 * first game of a visit opens with a short demo (the hand taps the pads, a picture block drops into the gap, two lines
 * and two pictures pop; SKIP) → play.
 * Play = a falling-block board (js/tetris.js, 10 x 16) after the user's mock-up: HOLD + SCORE / LEVEL / WORDS on the
 * left, NEXT x3 on the right. PICTURE BLOCKS are 2 x 2 blocks carrying a word of the lesson (FPR K Lessons 1-10,
 * js/words.js — the lesson's sound words, pack pictures); every third piece is one, and the board starts with a couple
 * of pre-built rows that hold one. Clear a row through a picture and it POPS: the picture grows into a word card, the pack
 * says "/m/ /m/ moon", the child says the word (phonics-api first, on-device whisper only when the server can't; JUMP
 * skips — no star; can't judge — no star). Pop the level's number of words (WORDS n/N) = LEVEL CLEAR; the blocks reaching
 * the top ends the game early (the cost).
 * Levels are never picked (phonics common rule): 6 steps in a lesson (faster fall, more words, more pre-built rows), a good
 * game (cleared + 2 stars) goes up, past step 6 on to the next lesson at step 1; two poor games in a row go one step down.
 * Tutor = voice only (EN/KO by the title toggle), praise only at the moments that matter.
 */
(function () {
  'use strict';
  const $ = s => document.querySelector(s);
  const app = $('#app'), stage = $('#stage'), S = window.Sound, Q = new URLSearchParams(location.search);
  const PP = window.PhonicsProgress, GAME_ID = 'block-pop', SAVE_KEY = 'bp.level.v1';
  const LESSONS = window.BP_WORDS.lessons, LAST = LESSONS.length;
  const lessonOf = n => LESSONS[Math.min(LAST, Math.max(1, Math.round(+n) || 1)) - 1];
  const PH = {};
  LESSONS.forEach(L => L.words.forEach(w => { PH[w.w] = w.ph; }));
  const FAST = Q.has('fast');
  const wait = ms => new Promise(r => setTimeout(r, FAST ? Math.min(ms, 60) : ms));
  // the game steps inside a lesson: fall = ms a row, goal = words to pop, rows = the pre-built rows ('x' block, '.' gap,
  // 'P' a picture's top-left, 'p' the rest of it), first = the first piece is a picture block that fits the gap
  const STEPS = [   // (16-wide rows for the 16 x 12 board; up to 4 pre-built rows)
    { fall: 1050, goal: 4, rows: ['xxxxxxPp..xxxxxx', 'xxxxxxpp..xxxxxx'], first: true },
    { fall: 950, goal: 4, rows: ['xxx..xxxxxxxPpxx', 'xxx..xxxxxxxppxx'], first: true },
    { fall: 850, goal: 5, rows: ['x.xxxxxx..xxxxx.', 'xxxxxxPp..xxxxxx', 'xxxxxxpp..xxxxxx'], first: true },
    { fall: 750, goal: 5, rows: ['xxx.xxxxxxxxxxxx', 'xxx.xPpxxxxxxxxx', 'xxx.xppxxxxxxxxx'] },
    { fall: 660, goal: 6, rows: ['x.xxxxxxxxxxx...', 'x.xPpxxxxxxxx...', 'xxxppxxxxxxxxxx.', 'xxxxxxxxxxxxxxx.'] },
    { fall: 580, goal: 6, rows: ['..xxxxxxxxxxxx.x', '..xxPpxxxxxxxx.x', 'xxxxppxxxxxxxx.x', 'xxxxxxxxxxxxxx.x'] },
  ];
  const LOCK_MS = 650, DAS = 210, ARR = 70, PIC_EVERY = 3, HINT_MS = 5000;   // (hint: hands off for 5 s while the piece is still high)
  const B = Tetris.create();
  const E = {
    board: $('#board'), frame: $('#frame'), hold: $('#hold'), holdCv: $('#holdCv'), next: [...document.querySelectorAll('#next canvas')],
    score: $('#vScore'), level: $('#vLevel'), wordsN: $('#vWordsN'), wordsG: $('#vWordsG'), pops: $('#pops'),
    card: $('#card'), cardImg: $('#cardImg'), cardWord: $('#cardWord'), mic: $('#btnMic'), jump: $('#btnJump'),
    result: $('#result'), resTitle: $('#resTitle'), resPics: $('#resPics'), resScore: $('#resScore'), paused: $('#paused'),
    hand: $('#hand'), banner: $('#banner'), logo: $('#logo'), start: $('#btnStart'), titleCv: $('#titleBlocks'),
  };
  const G = {
    mode: 'title', tok: 0, lesson: 1, step: 0, score: 0, lines: 0, popped: [], ok: 0, goal: 4, hold: null, held: false,
    queue: [], bag: [], sincePic: 0, deck: [], lockT: 0, lockResets: 0, acc: 0, soft: false, paused: false, clearing: null,
    taught: false, idleAt: 0, hintShown: false, demo: false, listening: false, jumped: false, poor: 0,
    items: { bomb: 0, swap: 0, slow: 0, broom: 0, mono: 0 }, itemNext: (Math.random() * 5) | 0, itemTold: false, slowLeft: 0,   // (items: kept for the visit)
  };
  const alive = tok => tok === G.tok;
  const u = () => stage.getBoundingClientRect().height / 100;
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const restartAnim = (el, cls) => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };
  // pictures (one Image per word)
  const IMG = new Map();
  const img = w => { if (!IMG.has(w.w)) { const i = new Image(); i.src = w.img; IMG.set(w.w, i); } return IMG.get(w.w); };

  // ── save: {lesson, step, poor} (+ the shared phonics.progress record) ──────────────────────────────────────────────
  function loadRun() {
    let r = {};
    try { r = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}') || {}; } catch (e) { r = {}; }
    let lesson = Math.min(LAST, Math.max(1, +r.lesson || 1)), step = Math.min(STEPS.length - 1, Math.max(0, +r.step || 0));
    const ql = +Q.get('lesson');
    if (ql >= 1 && ql <= LAST && !loadRun.done) { if (ql !== lesson) { lesson = ql; step = 0; } }
    const qs = +(Q.get('step') || Q.get('level'));
    if (qs >= 1 && !loadRun.done) step = Math.min(STEPS.length - 1, qs - 1);
    loadRun.done = true;
    return { lesson, step, poor: +r.poor || 0 };
  }
  function saveRun() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify({ lesson: G.lesson, step: G.step, poor: G.poor })); } catch (e) { /* storage off */ }
  }
  const levelNo = () => (G.lesson - 1) * STEPS.length + G.step + 1;

  // ── title ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
  const WALL = ['uyomppo', 'ugoopbo', 'ugggbbo', 'ppmuuyo', 'ppmmuyy'];
  const WC = { p: 'pink', y: 'yellow', m: 'mint', b: 'blue', u: 'purple', o: 'peach', g: 'green' };
  // the wall's pieces: same-colour cells that touch are one piece (drawn joined, dropping in together)
  const WALL_PIECES = (() => {
    const seen = new Set(), out = [];
    WALL.forEach((row, r) => [...row].forEach((ch, c) => {
      if (!WC[ch] || seen.has(r + ',' + c)) return;
      const cells = [], st = [[c, r]]; seen.add(r + ',' + c);
      while (st.length) {
        const [x, y] = st.pop(); cells.push([x, y]);
        [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => {
          const X = x + dx, Y = y + dy;
          if (WALL[Y] && WALL[Y][X] === ch && !seen.has(Y + ',' + X)) { seen.add(Y + ',' + X); st.push([X, Y]); }
        });
      }
      out.push({ c: WC[ch], cells, bottom: Math.max(...cells.map(q => q[1])), left: Math.min(...cells.map(q => q[0])) });
    }));
    return out;
  })();
  function fitCanvas(cv) {
    const r = cv.getBoundingClientRect(), d = Math.min(2.5, devicePixelRatio || 1);
    const w = Math.max(1, Math.round(r.width * d)), h = Math.max(1, Math.round(r.height * d));
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; return true; }
    return false;
  }
  // the title's intro, after the user's intro video (gemini_generated_video_0dce9c1f.mp4): the logo POPS (cotton puffs,
  // chubby stars, light streaks) → the block wall drops in row by row from the bottom, a dust puff as each row lands →
  // the bottom row flashes and bursts into stars + confetti → the three pieces pop in and bob → START pops in with a
  // firework either side → fireworks now and then, little stars twinkling round the logo and the wall
  // the title's arcade cabinet (user 2026-12-16: "배경에 있는 기계랑 … 정말 동일한 모양으로 … 기계 높이 커도 돼. 로고 밑으로"):
  // assets/img/cabinet.webp — a Figma AI picture of a cabinet like the room's (tools/cut_cabinet.py) — 79 u tall, its marquee
  // tucked under the logo; the block wall plays on its screen (js/cabinet.js = the glass as fractions of the picture).
  // Units = stage u, canvas-relative (the canvas is 50 u x 83 u).
  const CABI = new Image(); CABI.src = 'assets/img/cabinet.webp';
  const GLASS = new Image(); GLASS.src = 'assets/img/cabinet_glass.png';   // the CRT glass's exact edge (soft alpha)
  /** the CRT glass outline: |x/a|^n + |y/b|^n = 1 over a w x h box, inset px */
  function glassPath(w, h, n, inset = 0) {
    const P = new Path2D(), a = w / 2 - inset, b = h / 2 - inset, e = 2 / n;
    for (let i = 0; i <= 240; i++) {
      const th = i / 240 * Math.PI * 2, c = Math.cos(th), s = Math.sin(th);
      const x = w / 2 + Math.sign(c) * Math.pow(Math.abs(c), e) * a, y = h / 2 + Math.sign(s) * Math.pow(Math.abs(s), e) * b;
      i ? P.lineTo(x, y) : P.moveTo(x, y);
    }
    P.closePath();
    return P;
  }
  const CABD = window.BP_CABINET || { w: 738, h: 1334, screen: [.194, .199, .806, .457] };
  const LOGO_TOP_U = 5.6, LOGO_W_U = 78;          // (= css #logo top / width)
  const CV_W = 72, CV_H = 126, CV_C = CV_W / 2;   // the canvas in u (#titleBlocks)
  const CAB = (() => {
    const h = 120, w = h * CABD.w / CABD.h, x0 = (CV_W - w) / 2, y0 = 3, f = CABD.screen;   // (bigger again, cut at the bottom: user "더 키워서 … 밑에 잘려도 돼", "더 키우면 안돼?"; the logo's foot overlaps the bezel's top)
    return { x0, x1: x0 + w, y0, w, h, foot: y0 + h, scr: [x0 + f[0] * w, y0 + f[1] * h, x0 + f[2] * w, y0 + f[3] * h] };
  })();
  function drawCabinet(g, U) {
    const sh = g.createRadialGradient(CV_C * U, CAB.foot * U, 0, CV_C * U, CAB.foot * U, CAB.w * 0.62 * U);
    sh.addColorStop(0, 'rgba(150,110,140,.34)'); sh.addColorStop(1, 'rgba(150,110,140,0)');
    g.fillStyle = sh; g.beginPath(); g.ellipse(CV_C * U, (CAB.foot - .3) * U, CAB.w * 0.62 * U, 2.6 * U, 0, 0, Math.PI * 2); g.fill();
    if (CABI.complete && CABI.naturalWidth) g.drawImage(CABI, CAB.x0 * U, CAB.y0 * U, CAB.w * U, CAB.h * U);
    const [sx0, sy0, sx1, sy1] = CAB.scr;
    return { sx0, sy0, sx1, sy1 };
  }
  const INTRO = { logo: 250, cab: 420, wall: 1000, row: 170, fall: 280, flash: 2450, float: 2650, start: 2850, idle: 3400 };
  function introReset() { G.intro = { t0: performance.now() - (FAST ? 9000 : 0), landed: new Set(), done: {}, fw: 0, tw: 0, side: 1 }; }
  function drawTitle(t) {
    const cv = E.titleCv;
    fitCanvas(cv);
    if (!G.intro) introReset();
    const I = G.intro, T = t - I.t0, once = (k, at) => (T >= at && !I.done[k]) ? (I.done[k] = true) : false;
    const g = cv.getContext('2d'), W = cv.width, H = cv.height, U = H / CV_H;
    const rect = cv.getBoundingClientRect(), d = W / Math.max(1, rect.width), k = u();
    const sx = x => rect.left + x / d, sy = y => rect.top + y / d;
    g.clearRect(0, 0, W, H);
    // the logo pops
    if (once('logo', INTRO.logo)) { E.logo.className = 'pop'; setTimeout(() => { if (G.mode === 'title' && E.logo.className === 'pop') E.logo.className = 'float'; }, 700); }
    if (once('logoFx', INTRO.logo + 90)) {   // (the logo grows out of the cloud)
      // Word Mashup's burst (js/mashup3d.js, behind the logo) around the logo's resting box; no WebGL -> the 2D one
      const st = stage.getBoundingClientRect(), lw = E.logo.offsetWidth, lh = E.logo.offsetHeight;
      if (window.BPMashup) BPMashup.logo(st.left + st.width / 2, st.top + LOGO_TOP_U * k + lh / 2, lw);
      else FX.logoPop(E.logo.getBoundingClientRect(), k);
      S.sfx('pop');
    }
    // the cabinet pops up from the floor
    const cp = Math.min(1, (T - INTRO.cab) / 450);
    if (cp <= 0) return;
    if (once('cabFx', INTRO.cab + 200)) { [CAB.x0 - 1, CAB.x1 + 1].forEach(x => FX.dust(sx(x * U), Math.min(innerHeight - 2 * k, sy(CAB.foot * U)), k, 4)); S.sfx('lock'); }
    const cs = cp < 1 ? 1 + 1.6 * Math.pow(cp - 1, 3) + 0.6 * Math.pow(cp - 1, 2) : 1;
    g.save(); g.translate(CV_C * U, CAB.foot * U); g.scale(cs, cs); g.translate(-CV_C * U, -CAB.foot * U);
    const scr = drawCabinet(g, U);
    // the screen: the board's slots, the wall dropping in piece by piece, three pieces bobbing over it
    // (user 2026-12-16 "가운데 화면에 맞춰 다시 게임화면 넣어줘"): the screen is drawn on its own canvas and cut to the glass's
    // shape (a superellipse fitted to it, glassPath), so it fills the CRT edge to edge; 9 columns across the glass, the 7-wide
    // wall in the middle on the bottom row
    const SR = { x: scr.sx0 * U, y: scr.sy0 * U, w: (scr.sx1 - scr.sx0) * U, h: (scr.sy1 - scr.sy0) * U };
    if (!I.scv) I.scv = document.createElement('canvas');
    if (I.scv.width !== Math.ceil(SR.w) || I.scv.height !== Math.ceil(SR.h)) { I.scv.width = Math.ceil(SR.w); I.scv.height = Math.ceil(SR.h); }
    const sg = I.scv.getContext('2d');
    sg.setTransform(1, 0, 0, 1, 0, 0); sg.globalCompositeOperation = 'source-over'; sg.clearRect(0, 0, I.scv.width, I.scv.height);
    sg.setTransform(1, 0, 0, 1, -SR.x, -SR.y);
    // the game screen in miniature (user 2026-12-16: "인트로도 게임화면 넣어줘"): the aqua screen, the ITEMS list box on the left,
    // the 16 x 12 board (the wall drops in on its bottom rows), the NEXT tray + the controller on the right — as in the game
    // (the score is on the game cabinet's marquee, not on the screen)
    const BC = Tetris.COLS, BR = Tetris.ROWS, cols = WALL[0].length, rows = WALL.length;
    // fitted to the part of the glass the logo leaves open (user "게임화면 제대로 맞게 넣어줘"): side columns .15 of the width,
    // the board as big as that space allows, everything centred in the open part
    // (the logo's bottom from its CSS box — top LOGO_TOP_U, 66 u wide, 1400 x 679 — minus the canvas's top 4 u: steady while it floats)
    const openTop = SR.y;   // (the whole glass — the logo may overlap its top: user "게임 화면까지 내리지말고 로고랑 겹쳐져도돼")
    const VA = { x: SR.x, y: openTop, w: SR.w, h: SR.y + SR.h - openTop };
    const m = VA.w * .055, colW = VA.w * .14, lcolW = colW * 17 / 21.9, gap = VA.w * .02, fp = VA.w * .015;   // (margin clear of the glass's rounded edge)
    const s = Math.min((VA.w - 2 * m - lcolW - colW - 2 * gap - 2 * fp) / BC, (VA.h - 2 * m - 2 * fp) / BR);
    const fw = BC * s + fp * 2, fh = BR * s + fp * 2, fx0 = VA.x + (VA.w - fw - 2 * gap - colW - lcolW) / 2 + lcolW + gap, fy0 = VA.y + (VA.h - fh) / 2;
    const gx0 = fx0 + fp, gy0 = fy0 + fp;
    const x0 = gx0 + Math.floor((BC - cols) / 2) * s, y0 = gy0 + (BR - rows) * s;
    {
    const g = sg;
    const css = getComputedStyle(document.documentElement), cv_ = n => css.getPropertyValue(n).trim();
    g.fillStyle = cv_('--aq-lt'); g.fillRect(SR.x, SR.y, SR.w, SR.h);
    const plate = (x, y, w, h, r) => { const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, cv_('--tray-1')); gr.addColorStop(.45, cv_('--tray-3')); gr.addColorStop(1, cv_('--tray-4')); g.fillStyle = gr; Blocks.rr(g, x, y, w, h, r); g.fill(); };
    // board frame + grid
    plate(fx0, fy0, fw, fh, s * .7);
    if (!I.gridCv || I.gridCv.width !== Math.round(BC * s)) { I.gridCv = document.createElement('canvas'); I.gridCv.width = Math.round(BC * s); I.gridCv.height = Math.round(BR * s); Blocks.grid(I.gridCv.getContext('2d'), 0, 0, BC, BR, s); }
    g.drawImage(I.gridCv, gx0, gy0);
    const ly = fy0, ball = (x, y, r, c1, c2) => { const gr = g.createRadialGradient(x - r * .3, y - r * .4, r * .1, x, y, r); gr.addColorStop(0, c1); gr.addColorStop(1, c2); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); };
    g.textAlign = 'center'; g.textBaseline = 'middle';
    // NEXT tray + controller (right)
    const rx = fx0 + fw + gap, rw = colW;
    const nh = fh * .69;   // (the game's NEXT: 51.2 of the column's 74.4 u)
    plate(rx, ly, rw, nh, s * .6);
    g.fillStyle = cv_('--tray-ink'); g.font = `800 ${(s * .7).toFixed(1)}px 'Baloo 2', sans-serif`; g.fillText('NEXT', rx + rw / 2, ly + s * .75);
    g.fillStyle = cv_('--well-2'); Blocks.rr(g, rx + rw * .12, ly + s * 1.5, rw * .76, nh - s * 2, s * .45); g.fill();
    [['T', .34], ['O', .6], ['L', .84]].forEach(([tp, f]) => Blocks.piece(g, tp, rx + rw / 2, ly + nh * f, s * .5));
    const bl = (x, y) => ball(x, y, s * .62, cv_('--blk-blue-lt'), cv_('--blk-blue-dk')), cx = rx + rw / 2, cy0 = fy0 + fh - s * 2;
    ball(cx, cy0, s * .62, cv_('--pink-2'), cv_('--pink'));   // (turn = pink, as in the game)
    bl(cx - s * 1.35, cy0 + s * 1.3); bl(cx, cy0 + s * 1.3); bl(cx + s * 1.35, cy0 + s * 1.3);
    // ITEMS list box (left): tab + well, five jelly icons down it with their counts
    const lx = fx0 - gap - lcolW, lw = lcolW, ih = fh - s * .9, iy0 = ly + s * .9;
    plate(lx, iy0, lw, ih, s * .6);
    g.fillStyle = cv_('--tray-ink'); g.font = `800 ${(s * .55).toFixed(1)}px 'Baloo 2', sans-serif`; g.fillText('ITEMS', lx + lw / 2, iy0 + s * .7);
    g.fillStyle = cv_('--well-2'); Blocks.rr(g, lx + lw * .12, iy0 + s * 1.4, lw * .76, ih - s * 1.9, s * .45); g.fill();
    const IC = [['#ffbe8a', '#e2683a', 2], ['#d4b8fa', '#8a62cf', 1], [cv_('--mint-2'), cv_('--mint-dk'), 1], [cv_('--gold'), cv_('--gold-dk'), 0], [cv_('--pink-2'), cv_('--pink'), 0]];
    IC.forEach(([c1, c2, n], i) => {
      const yy = iy0 + s * 1.4 + (ih - s * 1.9) * (i + .5) / IC.length;
      const br = Math.min(s * .62, lw * .22), bx = lx + lw / 2, by = yy;
      { const gr = g.createLinearGradient(0, by - br, 0, by + br); gr.addColorStop(0, c1); gr.addColorStop(1, c2); g.fillStyle = gr; Blocks.rr(g, bx - br, by - br, br * 2, br * 2, br * .56); g.fill(); }
      if (n) { g.fillStyle = '#ffffff'; g.beginPath(); g.arc(bx + br * .8, by - br * .75, s * .26, 0, Math.PI * 2); g.fill(); g.fillStyle = cv_('--pink'); g.beginPath(); g.arc(bx + br * .8, by - br * .75, s * .2, 0, Math.PI * 2); g.fill(); }
    });
    g.save(); g.beginPath(); g.rect(gx0, gy0, BC * s, BR * s); g.clip();   // (pieces fall inside the mini board only)
    WALL_PIECES.forEach((pc, i) => {
      const p = (T - INTRO.wall - (rows - 1 - pc.bottom) * INTRO.row - pc.left * 24) / INTRO.fall;
      if (p <= 0) return;
      const top = Math.min(...pc.cells.map(q => q[1]));
      let dy = 0;
      if (p < 1) dy = -(1 - p * p) * ((top + 1.5) * s + (y0 - scr.sy0 * U));
      else { const q = (p - 1) * INTRO.fall / 140; if (q < 1) dy = -Math.sin(q * Math.PI) * s * 0.12; }
      Blocks.group(g, pc.cells, s, pc.c, x0, y0 + dy);
      if (p >= 1 && !I.landed.has(i)) {
        I.landed.add(i);
        if (!FAST) {
          const bx = pc.cells.filter(q => q[1] === pc.bottom).map(q => q[0]);
          FX.dust(sx(x0 + (Math.min(...bx) + (Math.max(...bx) + 1)) * s / 2), sy(y0 + (pc.bottom + 1) * s), k * 0.6, 2);
          if (i % 2 === 0) S.sfx('lock');
        }
      }
    });
    g.restore();
    // the bottom row flashes and bursts
    const fl = (T - INTRO.flash) / 420;
    if (fl > 0 && fl < 1) { g.fillStyle = `rgba(255,255,255,${(0.85 * Math.sin(fl * Math.PI)).toFixed(3)})`; Blocks.rr(g, x0, y0 + (rows - 1) * s, cols * s, s, s * 0.2); g.fill(); }
    if (once('flash', INTRO.flash + 80)) { FX.lineBurst(sx(x0), sx(x0 + cols * s), sy(y0 + (rows - 0.5) * s), k); S.sfx('line', 1); }
    // three pieces pop in over the wall and bob
    const FL = [{ t: 'T', c: 'pink', x: .27, y: .2, r: .3, ph: 0 }, { t: 'J', c: 'blue', x: .5, y: .15, r: -.2, ph: 1.6 }, { t: 'Z', c: 'purple', x: .73, y: .21, r: .45, ph: 3.1 }];
    FL.forEach((f, i) => {
      const p = Math.min(1, (T - INTRO.float - i * 130) / 380);
      if (p <= 0) return;
      const sc = p < 1 ? 1 + 1.7 * Math.pow(p - 1, 3) + 0.7 * Math.pow(p - 1, 2) : 1;
      const fx = gx0 + BC * s * (.25 + f.x * .5), fy = gy0 + BR * s * (f.y * 1.25);
      if (once('float' + i, INTRO.float + i * 130)) FX.dust(sx(fx), sy(fy), k * 0.6, 3);
      const bob = Math.sin(t / 700 + f.ph) * s * 0.25, rot = f.r + Math.sin(t / 900 + f.ph) * 0.06, ss = s * 0.95;
      g.save(); g.translate(fx, fy + bob); g.rotate(rot); g.scale(sc, sc);
      Blocks.group(g, Tetris.SHAPES[f.t][0], ss, f.c, -1.5 * ss, -1 * ss);
      g.restore();
    });
    // (no inner shadow / vignette any more: they read as a black empty band round the screen — user "상하좌우 아직도 검은색 빈 영역";
    // the screen now fills the glass up to the grey bezel; only the glare stays)
    const gl = g.createLinearGradient(SR.x, SR.y, SR.x + SR.w * .7, SR.y + SR.h * .8);
    gl.addColorStop(0, 'rgba(255,255,255,.34)'); gl.addColorStop(.28, 'rgba(255,255,255,.08)'); gl.addColorStop(.32, 'rgba(255,255,255,0)');
    g.fillStyle = gl; g.fillRect(SR.x, SR.y, SR.w, SR.h);
    }
    sg.setTransform(1, 0, 0, 1, 0, 0);
    // cut to the glass: a smooth superellipse fitted to it (js/cabinet.js n) — vector, so the edge is smooth at any size
    // (user 2026-12-16: "화면안에 테두리 매끄럽게"; the pixel mask it replaces looked ragged when scaled up)
    // cut to the glass's EXACT edge: its own soft alpha mask (tools/cut_cabinet.py) drawn at the picture's scale — the superellipse
    // was 1-2 px off the bezel here and there (user "회색 테두리와 게임 화면 테두리가 아직 완벽하게 맞지가 않아"); the curve is the
    // fallback while the mask loads
    sg.globalCompositeOperation = 'destination-in';
    if (GLASS.complete && GLASS.naturalWidth) sg.drawImage(GLASS, 0, 0, I.scv.width, I.scv.height);
    else { sg.fillStyle = '#000'; sg.fill(glassPath(I.scv.width, I.scv.height, CABD.n || 4.1, -0.005 * I.scv.width)); }
    sg.globalCompositeOperation = 'source-over';
    g.drawImage(I.scv, SR.x, SR.y);
    g.restore();   // (cabinet scale)
    // START pops in with a firework either side of the cabinet
    if (once('start', INTRO.start)) {
      E.start.classList.add('in');
      FX.firework(sx((CAB.x0 - 7) * U), sy(34 * U), k); FX.firework(sx((CAB.x1 + 7) * U), sy(30 * U), k, 0.18);
      S.sfx('sparkle');
    }
    // then: a firework now and then (alternate sides), little stars twinkling round the logo and the cabinet
    if (T > INTRO.idle && !FAST) {
      if (t > I.fw) {
        I.fw = t + 2400 + Math.random() * 900; I.side = -I.side;
        const fx = I.side < 0 ? sx((CAB.x0 - 5 - Math.random() * 10) * U) : sx((CAB.x1 + 5 + Math.random() * 10) * U);
        FX.firework(fx, sy((16 + Math.random() * 36) * U), k);
      }
      if (t > I.tw) {
        I.tw = t + 380 + Math.random() * 300;
        const lr = E.logo.getBoundingClientRect();
        if (Math.random() < 0.45) FX.twinkle(lr.left + lr.width * (Math.random() < 0.5 ? Math.random() * 0.12 : 0.88 + Math.random() * 0.12), lr.top + lr.height * (0.15 + Math.random() * 0.7), k);
        else FX.twinkle(sx((Math.random() < 0.5 ? CAB.x0 - 1 - Math.random() * 5 : CAB.x1 + 1 + Math.random() * 5) * U), sy((20 + Math.random() * 50) * U), k);
      }
    }
  }
  function showTitle() {
    G.tok++; G.mode = 'title'; G.paused = false; G.demo = false; G.clearing = null; G.soft = false; S.stopVoice(); S.setListening(false); hideHand();
    clearTimeout(G.hintT); E.card.className = ''; E.result.classList.remove('show'); E.paused.classList.remove('show');
    app.classList.remove('game-on', 'explain', 'leaving'); app.classList.add('title-on');
    E.logo.className = 'wait'; E.start.classList.remove('in', 'hit');
    introReset();
  }

  // ── START ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
  async function startGame() {
    if (G.mode !== 'title') return;
    S.unlock(); S.startBgm(); S.sfx('start'); S.stopVoice();
    if (window.STT) STT.preload();
    G.mode = 'starting';
    const tok = ++G.tok;
    const r = E.start.getBoundingClientRect();
    FX.starBurst(r.left + r.width / 2, r.top + r.height / 2, 12, u(), 1.2); FX.dust(r.left + r.width / 2, r.top + r.height, u(), 4);
    restartAnim(E.start, 'hit');
    // the microphone: asked once now (the child's words later need it); not waiting blocks nothing
    if (!Q.has('fake')) Mic.open(S.ctx).then(st => { if (st === 'denied') console.warn('mic denied: words get no stars'); });
    await wait(180);
    E.logo.className = 'leave'; app.classList.add('leaving'); S.sfx('whoosh');
    await wait(480);
    if (!alive(tok)) return;
    const run = loadRun();
    G.lesson = run.lesson; G.step = run.step; G.poor = run.poor;
    app.classList.remove('title-on', 'leaving'); app.classList.add('game-on');
    sizeBoard();
    if (!G.taught && !Q.has('nodemo')) { G.taught = true; await demo(tok); if (!alive(tok)) return; }
    newRound(tok);
  }

  // ── a round ────────────────────────────────────────────────────────────────────────────────────────────────────────────
  const L = () => lessonOf(G.lesson);
  function deal() { G.deck = shuffle(L().words); }
  function nextWord() { if (!G.deck.length) deal(); return G.deck.shift(); }
  function fromBag() { if (!G.bag.length) G.bag = shuffle(Tetris.TYPES); return { type: G.bag.shift() }; }
  function makeItem() {
    if (++G.sincePic >= PIC_EVERY) { G.sincePic = 0; return { type: 'O', pic: nextWord() }; }
    let it = fromBag();
    if (it.type === 'O' && G.sincePic === PIC_EVERY - 1) it = fromBag();       // (no plain O right before a picture one)
    return it;
  }
  function fillQueue() { while (G.queue.length < 4) G.queue.push(makeItem()); }
  function setupBoard(step, pics) {
    B.reset();
    const st = STEPS[step], flip = Math.random() < 0.5;
    const rows = st.rows.map(r => flip ? flipRow(r) : r);
    B.garbage(rows, pics);
  }
  // mirror a row: a picture's 'Pp' pair stays in reading order
  const flipRow = r => [...r].reverse().join('').replace(/pP/g, 'Pp');
  function newRound(tok) {
    S.resetPop();
    const st = STEPS[G.step];
    G.mode = 'play'; G.paused = false; G.score = 0; G.lines = 0; G.popped = []; G.ok = 0; G.goal = st.goal; G.hold = null; G.held = false;
    G.queue = []; G.bag = []; G.sincePic = 0; G.acc = 0; G.lockT = 0; G.soft = false; G.clearing = null; G.hintShown = false; G.jumpTold = false;
    G.hintSaid = false; G.sayTold = false; G.demoPics = null; hideHand(); E.card.className = '';
    praise.any = false; praise.run = 0;
    deal();
    L().words.forEach(img);
    if (S.preload) S.preload(['s:' + L().sound, ...L().words.map(w => 'w:' + w.w)]);
    setupBoard(G.step, [nextWord()]);
    if (st.first) G.queue.push({ type: 'O', pic: nextWord() });
    fillQueue();
    G.slowLeft = 0; paintSlow();   // (a SLOW still running ends with the game)
    paintHud(); paintHold(); paintNext(true); paintItems();
    E.wordsG.textContent = G.goal;
    spawnNext();
    G.idleAt = performance.now();
  }
  function spawnNext() {
    fillQueue();
    const it = G.queue.shift();
    fillQueue();
    paintNext(true);
    G.held = false;
    G.acc = 0; G.lockT = 0; G.lockResets = 0;
    if (!B.spawn(it.type, it.pic)) { topOut(); return false; }
    G.idleAt = performance.now(); G.hintShown = false;
    return true;
  }
  function holdPiece() {
    if (!E.hold) return;                        // (HOLD removed from the screen; kept here in case it comes back)
    if (G.mode !== 'play' || G.paused || G.held || !B.piece || G.demo || B.piece.type === 'B') return;
    const cur = { type: B.piece.type, pic: B.piece.pic };
    S.sfx('hold'); restartAnim(E.hold, 'flash');
    if (G.hold) { const h = G.hold; G.hold = cur; B.spawn(h.type, h.pic); }
    else { G.hold = cur; spawnNext(); }
    G.held = true; E.hold.classList.add('used');
    paintHold(); poke();
  }

  // ── input ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
  const canAct = () => G.mode === 'play' && !G.paused && !!B.piece && !G.demo;
  function act(k, demo) {
    if (!demo && !canAct()) return false;
    if (!B.piece) return false;
    let ok = false;
    if (k === 'left' || k === 'right') { ok = B.move(k === 'left' ? -1 : 1); S.sfx(ok ? 'move' : 'nope'); }
    else if (k === 'turn' || k === 'turnL') { ok = B.turn(k === 'turn' ? 1 : -1); S.sfx(ok ? 'turn' : 'nope'); }
    else if (k === 'drop') { const n = B.hardDrop(); if (!G.demo) addScore(n * 2); S.sfx('hard'); restartAnim(E.frame, 'shake'); if (n > 0) landDust(); lockPiece(); return true; }
    if (ok && B.grounded() && G.lockResets < 15) { G.lockT = 0; G.lockResets++; }
    if (!demo) poke();
    return ok;
  }
  function poke() { G.idleAt = performance.now(); if (G.hintOn) hideHint(); }
  const KEYS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'turn', KeyX: 'turn', KeyZ: 'turnL', Space: 'drop' };
  addEventListener('keydown', e => {
    if (e.code === 'Enter' && G.mode === 'title') { startGame(); return; }
    if ((e.code === 'KeyP' || e.code === 'Escape') && (G.mode === 'play' || G.paused)) { togglePause(); e.preventDefault(); return; }
    if (e.code === 'ArrowDown') { if (canAct()) { G.soft = true; poke(); } e.preventDefault(); return; }
    const k = KEYS[e.code];
    if (!k) return;
    e.preventDefault();
    if (e.repeat && (k === 'drop' || k === 'turn' || k === 'turnL')) return;
    act(k);
  });
  addEventListener('keyup', e => { if (e.code === 'ArrowDown') G.soft = false; });
  // pads: ◀ ▶ repeat while held
  document.querySelectorAll('.pad .key').forEach(b => {
    let t1 = 0, t2 = 0;
    const stop = () => { clearTimeout(t1); clearInterval(t2); b.classList.remove('down'); };
    b.addEventListener('pointerdown', e => {
      e.preventDefault(); b.classList.add('down');
      const k = b.dataset.k;
      act(k);
      if (k === 'left' || k === 'right') t1 = setTimeout(() => { t2 = setInterval(() => act(k), ARR); }, DAS);
    });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => b.addEventListener(ev, stop));
  });
  if (E.hold) E.hold.addEventListener('pointerdown', e => { e.preventDefault(); holdPiece(); });
  // the board: tap = turn, drag sideways = move, drag down = soft drop, a quick flick down = drop
  (function boardTouch() {
    let st = null;
    E.board.addEventListener('pointerdown', e => {
      if (!canAct()) return;
      e.preventDefault(); E.board.setPointerCapture(e.pointerId);
      st = { x: e.clientX, y: e.clientY, t: performance.now(), mx: 0, my: 0, moved: false };
    });
    E.board.addEventListener('pointermove', e => {
      if (!st || !canAct()) return;
      const cs = E.board.getBoundingClientRect().width / Tetris.COLS;
      const dx = e.clientX - st.x, dy = e.clientY - st.y;
      while (dx - st.mx * cs > cs * 0.8) { st.mx++; act('right'); st.moved = true; }
      while (dx - st.mx * cs < -cs * 0.8) { st.mx--; act('left'); st.moved = true; }
      while (dy - st.my * cs > cs) { st.my++; if (B.down()) { addScore(1); S.sfx('soft'); } st.moved = true; poke(); }
    });
    const up = e => {
      if (!st) return;
      const dt = performance.now() - st.t, dy = e.clientY - st.y, dx = e.clientX - st.x;
      const cs = E.board.getBoundingClientRect().width / Tetris.COLS;
      if (canAct()) {
        if (dy > cs * 2.2 && dt < 260 && Math.abs(dy) > Math.abs(dx) * 1.5) act('drop');
        else if (!st.moved && dt < 350 && Math.hypot(dx, dy) < cs * 0.6) act('turn');
      }
      st = null;
    };
    E.board.addEventListener('pointerup', up);
    E.board.addEventListener('pointercancel', () => { st = null; });
  })();

  // ── the loop ───────────────────────────────────────────────────────────────────────────────────────────────────────────
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(60, now - last); last = now;
    if (G.mode === 'title') drawTitle(now);
    else if (app.classList.contains('game-on')) {
      if (G.mode === 'play' && !G.paused && B.piece && !G.demo) {
        let fall = STEPS[G.step].fall;
        if (G.slowLeft > 0) { G.slowLeft -= dt; fall *= 2.5; paintSlow(); }
        G.acc += G.soft ? dt * 14 : dt;
        while (G.acc >= fall && B.piece) {
          G.acc -= fall;
          if (B.down()) { if (G.soft) { addScore(1); S.sfx('soft'); } } else break;
        }
        if (B.piece && B.grounded()) { G.lockT += dt; if (G.lockT >= LOCK_MS) lockPiece(); } else G.lockT = 0;
        if (!G.hintShown && now - G.idleAt > HINT_MS && B.piece && B.piece.y < Tetris.HID + Tetris.ROWS * 0.5) showHint();
      }
      drawBoard(now);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  function lockPiece() {
    if (!B.piece) return;
    hideHint();
    const r = B.lock();
    if (r.bomb) { explodeAt(r.bomb); return; }
    S.sfx('lock');
    if (r.full.length) {
      G.mode = 'clear';
      G.clearing = { rows: r.full, pics: r.pics, t0: performance.now() };
      S.sfx('line', r.full.length);
      if (!G.demo) {
        G.lines += r.full.length;
        addScore([0, 100, 300, 500, 800][Math.min(4, r.full.length)] * (G.step + 1));
      }
      lineFx(r.full);
      const tok = G.tok;
      setTimeout(() => finishClear(tok), FAST ? 60 : 360);
    } else if (!G.demo) spawnNext();
  }
  async function finishClear(tok) {
    if (!alive(tok) || !G.clearing) return;
    const { rows, pics } = G.clearing;
    // where each picture is on screen, before the rows come down
    const rect = E.board.getBoundingClientRect(), cs = rect.width / Tetris.COLS;
    const at = pics.map(p => ({ ...p, sx: rect.left + p.x * cs, sy: rect.top + (p.y - Tetris.HID) * cs, ss: cs * 2 }));
    B.collapse(rows, pics.map(p => p.id));
    G.clearing = null;
    for (const p of at) { popFx(p); }
    if (G.demo) { G.demoPics = at; return; }
    if (at.length) {
      G.mode = 'word';
      for (const p of at) {
        await wordTurn(tok, p);
        if (!alive(tok)) return;
      }
      if (G.popped.length >= G.goal) { levelClear(tok); return; }
    }
    G.mode = 'play';
    spawnNext();
  }
  function topOut() {
    if (G.demo) return;
    G.mode = 'over'; B.piece = null;
    S.sfx('full'); restartAnim(E.frame, 'shake');
    const tok = G.tok;
    banner('OOPS!');
    S.say('t:full');
    setTimeout(() => { if (alive(tok)) gameEnd(false); }, FAST ? 100 : 2000);
  }

  // ── score + HUD ────────────────────────────────────────────────────────────────────────────────────────────────────────
  function addScore(n) { if (!n) return; G.score += n; E.score.textContent = G.score.toLocaleString('en-US'); }
  function paintHud() {
    E.score.textContent = G.score.toLocaleString('en-US');
    E.level.textContent = levelNo();
    E.wordsN.textContent = G.popped.length;
  }
  function bump(el) { restartAnim(el, 'bump'); }
  function paintMini(cv, it, scale = 1) {
    fitCanvas(cv);
    const g = cv.getContext('2d'); g.clearRect(0, 0, cv.width, cv.height);
    if (!it) return;
    // (a picture fills more of its slot: 2.4 cells of height, was 3 — user 2026-12-16 "다음 블럭에 나오는 이미지 크기 조금 키워줄수 없어?")
    const s = (it.pic ? Math.min(cv.width / 2.6, cv.height / 2.4) : Math.min(cv.width / 4.6, cv.height / 3)) * scale;
    Blocks.piece(g, it.type, cv.width / 2, cv.height / 2, s, it.pic ? img(it.pic) : null, performance.now() / 1000);
  }
  function paintHold() { if (E.holdCv) paintMini(E.holdCv, G.hold); }
  function paintNext(anim) {
    E.next.forEach((cv, i) => {
      paintMini(cv, G.queue[i], i ? 0.9 : 1);
      if (anim) restartAnim(cv.parentNode, 'in');
    });
  }
  // the NEXT / HOLD pictures twinkle: repaint them now and then (cheap)
  setInterval(() => { if (G.mode !== 'title' && app.classList.contains('game-on')) { E.next.forEach((cv, i) => { if (G.queue[i] && G.queue[i].pic) paintMini(cv, G.queue[i], i ? 0.9 : 1); }); if (G.hold && G.hold.pic) paintHold(); } }, 120);

  // ── drawing the board ──────────────────────────────────────────────────────────────────────────────────────────────────
  let gridCv = null;
  function sizeBoard() {
    fitCanvas(E.board);
    const cs = E.board.width / Tetris.COLS;
    gridCv = document.createElement('canvas'); gridCv.width = E.board.width; gridCv.height = E.board.height;
    Blocks.grid(gridCv.getContext('2d'), 0, 0, Tetris.COLS, Tetris.ROWS, cs);
    paintHold(); paintNext(false);
  }
  addEventListener('resize', () => { if (app.classList.contains('game-on')) sizeBoard(); });
  function drawBoard(now) {
    const cv = E.board;
    if (!gridCv || gridCv.width !== cv.width) sizeBoard();
    const g = cv.getContext('2d'), cs = cv.width / Tetris.COLS, HID = Tetris.HID, t = now / 1000;
    g.clearRect(0, 0, cv.width, cv.height);
    g.drawImage(gridCv, 0, 0);
    const clr = G.clearing, rows = clr ? clr.rows : [], cf = clr ? Math.min(1, (now - clr.t0) / 360) : 0;
    const popIds = new Set(clr ? clr.pics.map(p => p.id) : []);
    // settled cells: each piece (what is left of it) drawn as one joined shape; the rows being cleared cell by cell
    const settled = [];
    for (let y = HID; y < B.grid.length; y++) {
      if (rows.includes(y)) continue;
      for (let x = 0; x < Tetris.COLS; x++) { const c = B.grid[y][x]; if (c && !c.pic) settled.push({ x, y: y - HID, key: c.g || (c.c + x + ',' + y), c: c.c }); }
    }
    Blocks.groups(settled).forEach(gr => Blocks.group(g, gr.cells, cs, gr.c));
    for (let y = HID; y < B.grid.length; y++) {
      const inClear = rows.includes(y);
      for (let x = 0; x < Tetris.COLS; x++) {
        const c = B.grid[y][x];
        if (!c) continue;
        const px = x * cs, py = (y - HID) * cs;
        if (c.pic) {
          if (c.part !== 0) continue;
          const pop = popIds.has(c.pic), k = pop ? 1 + 0.25 * Math.sin(cf * Math.PI) : 1;
          g.save(); g.translate(px + cs, py + cs); g.scale(k, k);
          Blocks.picture(g, -cs, -cs, cs, img(c.word), t, pop ? 1 - cf * 0.6 : 1);
          g.restore();
          continue;
        }
        if (inClear) {
          const k = 1 - cf * 0.6;
          g.save(); g.translate(px + cs / 2, py + cs / 2); g.scale(k, k);
          Blocks.cell(g, -cs / 2, -cs / 2, cs, c.c, 1 - cf * 0.8);
          g.restore();
        }
      }
      if (inClear) { g.fillStyle = `rgba(255,255,255,${(0.75 * Math.sin(cf * Math.PI)).toFixed(3)})`; g.fillRect(0, (y - HID) * cs, cv.width, cs); }
    }
    // hint: where this piece could go
    if (G.hintOn && G.hintAt && B.piece) {
      const h = G.hintAt, q = { ...B.piece, rot: h.rot, x: h.x, y: h.y };
      g.save(); g.globalAlpha = 0.35 + 0.25 * Math.sin(t * 6);
      g.strokeStyle = '#ff6fa0'; g.lineWidth = cs * 0.09; g.stroke(Blocks.outline(B.cells(q).map(([x, y]) => [x, y - HID]), cs));
      g.restore();
    }
    // the falling piece + its ghost
    const p = B.piece;
    if (p) {
      const gy = B.ghostY();
      if (gy !== p.y) {
        const q = { ...p, y: gy };
        if (p.type === 'B') { const [x, y] = B.cells(q)[0]; g.save(); g.globalAlpha = .7; g.strokeStyle = '#8f7fc4'; g.lineWidth = cs * .07; g.setLineDash([cs * .14, cs * .1]); g.beginPath(); g.arc((x + .5) * cs, (y - HID + .5) * cs, cs * .4, 0, Math.PI * 2); g.stroke(); g.restore(); }
        else if (p.pic) { const [x, y] = B.cells(q)[0]; drawGhostPic(g, x * cs, (y - HID) * cs, cs); }
        else drawGhost(g, B.cells(q).map(([x, y]) => [x, y - HID]), cs, Tetris.COLOR[p.type]);
      }
      if (p.type === 'B') { const [x, y] = B.cells(p)[0]; Blocks.bomb(g, x * cs, (y - HID) * cs, cs, t); }
      else if (p.pic) { const [x, y] = B.cells(p)[0]; Blocks.picture(g, x * cs, (y - HID) * cs, cs, img(p.pic), t); }
      else { g.save(); g.beginPath(); g.rect(0, 0, cv.width, cv.height); g.clip(); Blocks.group(g, B.cells(p).map(([x, y]) => [x, y - HID]), cs, Tetris.COLOR[p.type]); g.restore(); }
    }
  }
  /** where the piece will land: its joined outline, light fill + dashed edge */
  function drawGhost(g, cells, s, col) {
    const P = Blocks.PAL[col] || Blocks.PAL.pink, path = Blocks.outline(cells, s);
    g.save(); g.globalAlpha = 0.5; g.fillStyle = P.lt; g.fill(path);
    g.globalAlpha = 0.9; g.strokeStyle = P.base; g.lineWidth = s * .06; g.setLineDash([s * .14, s * .1]); g.stroke(path); g.restore();
  }
  function drawGhostPic(g, x, y, s) {
    const P = Blocks.PAL.pic;
    // the picture block's own outline (inset .06, corner = slot corner), the dashed line just inside its edge, so the block
    // lands exactly on it (user 2026-12-17 "점선도 맞추고"; was inset .12 with corner .4)
    const lw = s * .08, k = s * .06 + lw / 2, r = s * Blocks.SLOT_R - lw / 2;
    g.save(); g.globalAlpha = 0.55; g.fillStyle = P.lt; Blocks.rr(g, x + k, y + k, s * 2 - 2 * k, s * 2 - 2 * k, r); g.fill();
    g.globalAlpha = 1; g.strokeStyle = P.dk; g.lineWidth = lw; g.setLineDash([s * .18, s * .12]); g.stroke(); g.restore();
  }
  // effects
  function lineFx(rows) {
    const r = E.board.getBoundingClientRect(), cs = r.width / Tetris.COLS;
    rows.forEach((y, i) => {
      const yy = r.top + (y - Tetris.HID + 0.5) * cs;
      setTimeout(() => FX.lineBurst(r.left, r.right, yy, u()), i * 70);
    });
    if (rows.length >= 2 && !G.demo) popText(['', '', 'DOUBLE!', 'TRIPLE!', 'SUPER!'][Math.min(4, rows.length)], rows);
  }
  function popText(txt, rows) {
    if (!txt) return;
    const el = document.createElement('div'); el.className = 'pop-txt'; el.textContent = txt;
    const fr = E.frame.getBoundingClientRect(), br = E.board.getBoundingClientRect(), cs = br.width / Tetris.COLS;
    const y = (rows.reduce((a, b) => a + b, 0) / rows.length - Tetris.HID + 0.5) * cs + (br.top - fr.top);
    el.style.left = '50%'; el.style.top = y + 'px';
    E.pops.appendChild(el); setTimeout(() => el.remove(), 1100);
  }
  function popFx(p) {
    S.sfx('pop');
    FX.picPop(p.sx + p.ss / 2, p.sy + p.ss / 2, p.ss, u());
  }
  /** a hard drop lands: dust puffs at the piece's bottom corners */
  function landDust() {
    const r = E.board.getBoundingClientRect(), cs = r.width / Tetris.COLS, cells = B.cells();
    const yb = Math.max(...cells.map(c => c[1])), xs = cells.filter(c => c[1] === yb).map(c => c[0]);
    const y = r.top + (yb - Tetris.HID + 1) * cs;
    FX.dust(r.left + Math.min(...xs) * cs, y, u() * 0.7, 2); FX.dust(r.left + (Math.max(...xs) + 1) * cs, y, u() * 0.7, 2);
  }
  function banner(txt) { E.banner.textContent = txt; restartAnim(E.banner, 'show'); }

  // ── a popped picture: the word card, the chant, the child says it ──────────────────────────────────────────────────────
  const canSpeak = () => Q.has('fake') || (Mic.state === 'on' && (PhonicsAPI.usable() || (window.STT && STT.state !== 'error')));
  function marked(w) {
    const Ls = L(), i = Ls.kind === 'vowel' ? Math.max(0, w.indexOf(Ls.sound)) : 0;
    return `${w.slice(0, i)}<b>${w[i]}</b>${w.slice(i + 1)}`;
  }
  /** the picture flies from its block to the card, which opens */
  async function openCard(p) {
    const w = p.word;
    E.cardImg.src = w.img; E.cardImg.alt = w.w;
    E.cardWord.innerHTML = marked(w.w);
    E.mic.className = 'mic hide'; E.jump.className = 'jump hide';
    // flying copy of the picture
    const fly = document.createElement('img'); fly.src = w.img; fly.className = 'fly';
    const sr = stage.getBoundingClientRect();
    Object.assign(fly.style, { position: 'absolute', zIndex: 21, left: (p.sx - sr.left) + 'px', top: (p.sy - sr.top) + 'px', width: p.ss + 'px', height: p.ss + 'px', objectFit: 'contain', pointerEvents: 'none' });
    stage.appendChild(fly);
    E.card.classList.add('show', 'measure');                  // (the card's final place, before it pops in)
    const ir = E.cardImg.getBoundingClientRect();
    E.card.classList.remove('show', 'measure'); void E.card.offsetWidth; E.card.classList.add('show');
    const dx = ir.left - p.sx + (ir.width - p.ss) / 2, dy = ir.top - p.sy + (ir.height - p.ss) / 2, k = ir.width / p.ss;
    E.cardImg.style.opacity = 0;
    S.sfx('fly');
    await fly.animate([{ transform: 'none' }, { transform: `translate(${dx}px, ${dy - 40}px) scale(${k * 0.7})`, offset: 0.6 }, { transform: `translate(${dx}px, ${dy}px) scale(${k})` }],
      { duration: FAST ? 50 : 520, easing: 'cubic-bezier(.3,.8,.4,1)', fill: 'forwards' }).finished.catch(() => {});
    E.cardImg.style.opacity = 1; fly.remove();
  }
  /** the card flies off to the WORDS counter */
  async function closeCard() {
    const tr = $('#vWords').getBoundingClientRect(), cr = E.card.querySelector('.card-in').getBoundingClientRect();
    E.card.style.setProperty('--tx', (tr.left + tr.width / 2 - (cr.left + cr.width / 2)) + 'px');
    E.card.style.setProperty('--ty', (tr.top + tr.height / 2 - (cr.top + cr.height / 2)) + 'px');
    E.card.classList.add('away'); S.sfx('whoosh');
    await wait(480);
    E.card.className = '';
  }
  async function chant(w) {
    const word = E.cardWord, m = word.querySelector('b');
    const hop = el => el && restartAnim(el, 'say');
    S.stopVoice();
    hop(m); setTimeout(() => hop(m), 520); setTimeout(() => hop(word), 1050);
    await S.chant(w, L().sound);
  }
  async function wordTurn(tok, p) {
    const w = p.word.w;
    G.jumped = false;
    await openCard(p);
    if (!alive(tok)) return;
    await wait(150);
    await chant(w);
    if (!alive(tok)) return;
    let good = false;
    if (canSpeak()) good = await speak(tok, w);
    else await wait(700);
    if (!alive(tok)) return;
    G.popped.push({ w: p.word, ok: good });
    if (good) { G.ok++; addScore(300); }
    const gotItem = good ? grantItem() : null;
    await closeCard();
    E.wordsN.textContent = G.popped.length; bump(E.wordsN.parentNode);
    if (good) { const r = $('#vWords').getBoundingClientRect(); FX.starBurst(r.left + r.width / 2, r.top + r.height / 2, 8, u(), 0.7); S.sfx('sparkle'); }
    if (gotItem) await showItem(tok, gotItem);
  }
  // praise only at the moments that matter (phonics common rule, 2026-12-02): the game's first word said right, then every
  // third right word in a row
  const praise = { any: false, run: 0 };
  function praiseNow(ok) {
    if (!ok) { praise.run = 0; return false; }
    praise.run++;
    if (!praise.any) { praise.any = true; return true; }
    if (praise.run >= 3) { praise.run = 0; return true; }
    return false;
  }
  /** up to two tries; true = said right. JUMP / two misses / can't judge -> false (no star) */
  async function speak(tok, w) {
    const mic = E.mic, jb = E.jump;
    mic.className = 'mic idle'; jb.className = 'jump in';
    G.listening = true;
    try {
      if (G.popped.length === 0 || !G.sayTold) { G.sayTold = true; await S.say('t:sayit'); if (!alive(tok) || G.jumped) return false; }
      for (let t = 0; t < 2; t++) {
        const v = await listenOnce(tok, w, t);
        if (!alive(tok) || G.jumped) return false;
        if (v === 'ok') {
          mic.className = 'mic ok'; S.sfx('win');
          const r = mic.getBoundingClientRect(); FX.starBurst(r.left + r.width / 2, r.top + r.height / 2, 10, u(), 0.9);
          jb.className = 'jump hide';
          if (praiseNow(true)) await S.say('t:great' + (1 + ((Math.random() * 3) | 0)));
          else await wait(500);
          return true;
        }
        if (v === null) { mic.className = 'mic hide'; jb.className = 'jump hide'; return false; }   // can't judge: no star (kit rule 5)
        mic.className = 'mic idle';
        if (v === 'silence' && !G.jumpTold) { G.jumpTold = true; await jumpGuide(); if (!alive(tok) || G.jumped) return false; }
        if (t === 0) {
          await S.say(v === 'silence' ? 't:sayit' : 't:again');
          if (!alive(tok) || G.jumped) return false;
          await chant(w);
          if (!alive(tok) || G.jumped) return false;
        }
      }
      praiseNow(false);
      jb.className = 'jump hide';
      await S.say('t:goodtry');
      return false;
    } finally { G.listening = false; S.setListening(false); }
  }
  async function listenOnce(tok, w, t) {
    const mic = E.mic;
    mic.className = 'mic listen'; S.sfx('listen'); S.setListening(true);
    if (Q.has('fake')) { await wait(700); mic.className = 'mic think'; await wait(300); S.setListening(false); return fake.length ? fake.shift() : 'ok'; }
    await wait(250);
    const r = await Mic.listen({ waitMs: t ? 5000 : 4500, onLevel: v => mic.style.setProperty('--lv', v.toFixed(2)), aborted: () => !alive(tok) || G.jumped });
    S.setListening(false);
    if (!alive(tok) || r.kind === 'aborted') return 'unclear';
    if (r.kind === 'nomic') return null;
    if (r.kind === 'silence') return 'silence';
    mic.className = 'mic think';
    const pcm = await Mic.prepare(r.pcm, r.sr);
    const v = await judgeSpeech(pcm, w);
    if (Q.has('log')) console.log('heard', v, window.STT && STT.last);
    return v;
  }
  // lenient like Eye Catch: anything but a clearly different word is right (user 2026-12-17 "level4는 음성 발화했는데 통과가
  // 안되는데" → "판정 엄격하게 하지마"; at the kit's 0.5 the pack's own "mail" and "match" failed). The word's first sound and a
  // vowel are still needed, so a hum or silence never passes.
  if (window.PhonicsAPI) { PhonicsAPI.okMax = 1.0; PhonicsAPI.wrongGap = 1.3; }
  /** phonics-api first (key on this device) and its verdict is final; the on-device whisper only when the server can't */
  async function judgeSpeech(pcm16k, target) {
    const rv = L().words.map(x => x.w).filter(x => x !== target);
    if (window.PhonicsAPI && PhonicsAPI.usable()) {
      const r = await PhonicsAPI.analyze(PhonicsAPI.encodeWav(pcm16k, 16000), target);
      if (r.ok) {
        const j = PhonicsAPI.judge(r.data, target, rv, PH);
        if (window.STT) STT.last = { by: 'phonics-api', target, ms: r.ms, verdict: j.verdict, heard: j.heard };
        return j.verdict === 'ok' ? 'ok' : j.verdict === 'wrong' ? 'wrong' : 'unclear';
      }
      if (Q.has('log')) console.log('phonics-api failed -> on-device', r.reason, r.status || '');
    }
    return window.STT ? STT.judge(pcm16k, target, rv) : null;
  }
  E.mic.addEventListener('click', e => { e.stopPropagation(); });
  E.jump.addEventListener('click', e => {
    e.stopPropagation();
    if (G.jumped || !G.listening) return;
    G.jumped = true; praiseNow(false); S.stopVoice(); S.setListening(false); S.sfx('tap'); hideHand();
  });
  async function jumpGuide() {
    pointAt(E.jump);
    const hop = () => restartAnim(E.jump, 'poke');
    setTimeout(hop, 700); setTimeout(hop, 1250);
    await Promise.all([S.say('t:jump'), wait(2000)]);
    hideHand();
  }

  // ── items (user 2026-12-16: "발화 따라하면 아이템으로 블럭 순서 바꿀수 있는 아이템이나 폭탄 아이템등 … 보상"): every word said right
  // gives one, BOMB and SWAP in turn; kept for the visit; tap to use. BOMB = the falling piece turns into a bomb (the piece
  // waits at the front of NEXT) that blows a 3x3 hole where it lands (a picture in it pops: its word turn); SWAP = the falling
  // piece and the first NEXT piece change places.
  const ITEM_ORDER = ['bomb', 'swap', 'slow', 'broom', 'mono'];
  const ITEM_BTN = Object.fromEntries(ITEM_ORDER.map(k => [k, $(`.irow[data-item="${k}"]`)]));
  const SLOW_MS = 10000;
  function paintItems() {
    Object.entries(ITEM_BTN).forEach(([k, b]) => { const n = G.items[k]; b.querySelector('.cnt').textContent = n; b.classList.toggle('empty', !n); b.setAttribute('aria-label', `${k} x${n}`); });
  }
  function grantItem() { const k = ITEM_ORDER[G.itemNext++ % ITEM_ORDER.length]; G.items[k]++; return k; }   // (in turn)
  /** SLOW's time bar on its row */
  function paintSlow() {
    const b = ITEM_BTN.slow, on = G.slowLeft > 0;
    b.classList.toggle('active', on);
    if (on) b.style.setProperty('--left', Math.max(0, G.slowLeft / SLOW_MS).toFixed(3));
  }
  async function showItem(tok, k) {
    const btn = ITEM_BTN[k], br = btn.querySelector('.item').getBoundingClientRect(), sr = stage.getBoundingClientRect();
    const fly = btn.querySelector('svg').cloneNode(true); fly.classList.add('item-fly');
    { const cs = getComputedStyle(btn.querySelector('.item')); fly.style.setProperty('--c', cs.getPropertyValue('--c')); fly.style.setProperty('--d', cs.getPropertyValue('--d')); }
    const from = $('#vWords').getBoundingClientRect();
    Object.assign(fly.style, { left: (from.left - sr.left) + 'px', top: (from.top - sr.top) + 'px', width: br.width + 'px', height: br.height + 'px' });
    stage.appendChild(fly); S.sfx('fly');
    await fly.animate([{ transform: 'scale(.6)' }, { transform: `translate(${(br.left - from.left) / 2}px, ${(br.top - from.top) / 2 - 40}px) scale(1.4)`, offset: .5 }, { transform: `translate(${br.left - from.left}px, ${br.top - from.top}px) scale(1)` }],
      { duration: FAST ? 50 : 650, easing: 'cubic-bezier(.3,.8,.4,1)', fill: 'forwards' }).finished.catch(() => {});
    fly.remove(); paintItems(); restartAnim(btn, 'got'); S.sfx('hold');
    FX.starBurst(br.left + br.width / 2, br.top + br.height / 2, 8, u(), 0.7);
    if (!G.itemTold && alive(tok)) {           // the first time a visit: the hand on the button + the line
      G.itemTold = true; pointAt(btn);
      await Promise.all([S.say('t:item'), wait(1800)]);
      hideHand();
    }
  }
  function useItem(k) {
    if (!canAct() || !G.items[k]) { S.sfx('nope'); return; }
    const cur = { type: B.piece.type, pic: B.piece.pic };
    if (k === 'bomb' || k === 'mono') {               // the falling piece turns into a bomb / a one-cell block (it waits at the front of NEXT)
      if (cur.type === 'B' || cur.type === 'M') { S.sfx('nope'); return; }
      if (!B.spawn(k === 'bomb' ? 'B' : 'M')) { B.spawn(cur.type, cur.pic); S.sfx('nope'); return; }
      G.queue.unshift(cur);
    } else if (k === 'swap') {
      if (cur.type === 'B') { S.sfx('nope'); return; }
      fillQueue();
      const nx = G.queue[0];
      if (!B.spawn(nx.type, nx.pic)) { B.spawn(cur.type, cur.pic); S.sfx('nope'); return; }
      G.queue[0] = cur;
    } else if (k === 'slow') {                        // 10 s of slower falling (another one adds 10 s)
      G.slowLeft = Math.max(0, G.slowLeft) + SLOW_MS; paintSlow();
      const r = ITEM_BTN.slow.getBoundingClientRect(); FX.sparkles(r.left + r.width / 2, r.top + r.height / 2, 10, r.height * .8, u() * .1);
    } else if (k === 'broom') {                       // the bottom row is swept away like a cleared line; the falling piece starts again
      const r = B.sweep();
      if (!r) { S.sfx('nope'); return; }
      G.items[k]--; paintItems(); restartAnim(ITEM_BTN[k], 'used');
      hideHint(); B.piece = null; G.queue.unshift(cur); paintNext(true);
      G.mode = 'clear'; G.clearing = { rows: r.full, pics: r.pics, t0: performance.now() };
      S.sfx('whoosh'); S.sfx('line', 1); lineFx(r.full); addScore(50 * (G.step + 1));
      const tok = G.tok; setTimeout(() => finishClear(tok), FAST ? 60 : 360);
      return;
    }
    G.items[k]--; paintItems(); paintNext(true);
    G.acc = 0; G.lockT = 0; G.lockResets = 0;
    S.sfx(k === 'bomb' || k === 'mono' ? 'turn' : k === 'slow' ? 'sparkle' : 'hold'); restartAnim(ITEM_BTN[k], 'used'); poke();
  }
  ITEM_ORDER.forEach(k => ITEM_BTN[k].addEventListener('pointerdown', e => { e.preventDefault(); useItem(k); }));
  paintItems();   // (greyed 0s from the start — the first-game demo too)
  // keys: B bomb · S swap · T turtle (slow) · R broom (sweep) · M one-cell; or 1 … 5 down the list
  const ITEM_KEYS = { KeyB: 'bomb', KeyS: 'swap', KeyT: 'slow', KeyR: 'broom', KeyM: 'mono', Digit1: 'bomb', Digit2: 'swap', Digit3: 'slow', Digit4: 'broom', Digit5: 'mono' };
  addEventListener('keydown', e => { if (ITEM_KEYS[e.code]) useItem(ITEM_KEYS[e.code]); });
  /** the bomb landed: a 3x3 hole, a big burst; pictures it touched pop (their word turns) */
  function explodeAt(b) {
    const pics = B.explode(b.x, b.y, 1);
    const r = E.board.getBoundingClientRect(), cs = r.width / Tetris.COLS, k = u();
    const x = r.left + (b.x + 0.5) * cs, y = r.top + (b.y - Tetris.HID + 0.5) * cs;
    S.sfx('boom'); restartAnim(E.frame, 'shake');
    FX.picPop(x, y, cs * 3, k); FX.firework(x, y, k * 0.8); FX.dust(x, y + cs, k, 4);
    addScore(50);
    G.mode = 'clear';
    G.clearing = { rows: [], pics, t0: performance.now() };
    const tok = G.tok;
    setTimeout(() => finishClear(tok), FAST ? 60 : 380);
  }

  // ── the end of a game ──────────────────────────────────────────────────────────────────────────────────────────────────
  async function levelClear(tok) {
    G.mode = 'over'; B.piece = null;
    S.sfx('win'); FX.confetti(120); banner('LEVEL CLEAR!');
    const fr = E.frame.getBoundingClientRect(), k = u();
    [[-7, .25], [7, .2], [-9, .55], [9, .5]].forEach(([dx, fy], i) => FX.firework(dx < 0 ? fr.left + dx * k : fr.right + dx * k, fr.top + fr.height * fy, k, i * 0.28));
    await wait(1500);
    if (alive(tok)) gameEnd(true);
  }
  function judgeGame(cleared, stars) {
    const top = STEPS.length - 1, l = G.lesson;
    if (cleared && stars >= 2) {
      G.poor = 0;
      if (G.step < top) return { to: G.step + 1, lesson: l, kind: 'up' };
      return l < LAST ? { to: 0, lesson: l + 1, kind: 'lesson' } : { to: top, lesson: l, kind: 'top' };
    }
    if (cleared) { G.poor = 0; return { to: G.step, lesson: l, kind: 'same' }; }
    if (++G.poor < 2) return { to: G.step, lesson: l, kind: 'same' };
    G.poor = 0;
    return G.step > 0 ? { to: G.step - 1, lesson: l, kind: 'down' } : { to: 0, lesson: l, kind: 'same' };
  }
  function gameEnd(cleared) {
    G.tok++; G.mode = 'result'; hideHint();
    const goal = G.goal, ok = G.ok;
    const stars = !cleared ? (ok >= Math.ceil(goal / 2) ? 2 : 1) : ok >= goal ? 3 : ok >= Math.ceil(goal / 2) ? 2 : 1;
    const was = { lesson: G.lesson, step: G.step, level: levelNo() };
    const nx = judgeGame(cleared, stars);
    if (PP) PP.played(GAME_ID, { level: was.level, lesson: was.lesson, step: was.step + 1, score: G.score, stars, words: G.popped.length, said: ok, lines: G.lines, won: cleared, next: (nx.lesson - 1) * STEPS.length + nx.to + 1 }, { higher: ['said', 'lines', 'lesson'] });
    G.lesson = nx.lesson; G.step = nx.to; saveRun();
    if (PP) PP.setLevel(GAME_ID, levelNo());
    E.resTitle.textContent = { up: 'LEVEL UP!', lesson: 'NEXT LESSON!', top: 'ALL CLEAR!' }[nx.kind] || (cleared ? 'LEVEL CLEAR!' : 'GOOD TRY!');
    document.querySelectorAll('.res-stars i').forEach((st, i) => st.classList.toggle('off', i >= stars));
    E.resPics.innerHTML = G.popped.map(x => `<figure class="${x.ok ? 'ok' : ''}"><img src="${x.w.img}" alt="${x.w.w}"></figure>`).join('');
    E.resScore.textContent = G.score.toLocaleString('en-US');
    restartAnim(E.result, 'show');
    S.sfx('fanfare');
    if (stars >= 2) {
      FX.confetti(140);
      const rr = E.result.querySelector('.res-in').getBoundingClientRect(), k = u();
      FX.firework(rr.left - 6 * k, rr.top + rr.height * 0.3, k, 0.3); FX.firework(rr.right + 6 * k, rr.top + rr.height * 0.25, k, 0.6);
    }
    setTimeout(() => S.say({ up: 't:level', lesson: 't:level', top: 't:allclear' }[nx.kind] || (cleared ? 't:level' : 't:goodtry')), 700);
  }
  $('#btnNext').addEventListener('click', () => {
    if (!E.result.classList.contains('show')) return;
    S.sfx('tap'); S.stopVoice();
    E.result.classList.remove('show');
    const tok = ++G.tok;
    newRound(tok);
  });
  $('#btnHome').addEventListener('click', () => { S.sfx('tap'); showTitle(); });

  // ── pause ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
  function togglePause(force) {
    const on = force !== undefined ? force : !G.paused;
    if (on === G.paused) return;
    if (on && G.mode !== 'play') return;
    G.paused = on; G.soft = false;
    E.paused.classList.toggle('show', on);
    S.sfx('pause');
  }
  $('#btnPause').addEventListener('click', () => togglePause());
  $('#btnResume').addEventListener('click', () => { togglePause(false); poke(); });
  $('#btnQuit').addEventListener('click', () => { S.sfx('tap'); E.paused.classList.remove('show'); showTitle(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && G.mode === 'play' && !G.demo) togglePause(true); });

  // ── hint (hands off 5 s): where this piece fits + the hand on it, the line once a game ───────────────────────────────────────
  function showHint() {
    if (!B.piece) return;
    G.hintShown = true;
    const b = B.best(B.piece.type, B.piece.pic);
    if (!b) return;
    G.hintAt = b; G.hintOn = true;
    const r = E.board.getBoundingClientRect(), cs = r.width / Tetris.COLS;
    const cells = B.cells({ ...B.piece, rot: b.rot, x: b.x, y: b.y });
    const cx = cells.reduce((a, c) => a + c[0], 0) / 4, cy = cells.reduce((a, c) => a + c[1], 0) / 4;
    pointAtXY(r.left + (cx + 0.5) * cs, r.top + (cy - Tetris.HID + 0.5) * cs);
    if (!G.hintSaid) { G.hintSaid = true; S.say('t:hint'); }
  }
  function hideHint() { G.hintOn = false; G.hintAt = null; if (G.mode === 'play' && !G.demo) hideHand(); }

  // ── the hand ───────────────────────────────────────────────────────────────────────────────────────────────────────────
  // (the phonics games' shared white hand, fingertip at 37.5 % / 0 % of the picture)
  function pointAtXY(x, y, cls = 'press') {
    const sr = stage.getBoundingClientRect(), k = u(), hw = 9 * k, first = !E.hand.classList.contains('show');
    if (first) E.hand.style.transition = 'none';                 // (appears in place; only later moves glide)
    E.hand.style.left = (x - sr.left - hw * 0.375) + 'px'; E.hand.style.top = (y - sr.top) + 'px';
    if (first) { void E.hand.offsetWidth; E.hand.style.transition = ''; }
    E.hand.classList.remove('press', 'tap'); void E.hand.offsetWidth;
    E.hand.classList.add('show', cls);
  }
  function pointAt(el, cls) { const r = el.getBoundingClientRect(); pointAtXY(r.left + r.width * 0.5, r.top + r.height * 0.55, cls); }
  function hideHand() { E.hand.classList.remove('show', 'press', 'tap'); }

  // ── the first game's demo (SKIP) ───────────────────────────────────────────────────────────────────────────────────────
  async function demo(tok) {
    G.demo = true; G.mode = 'play'; app.classList.add('explain');
    G.score = 0; G.popped = []; G.ok = 0; G.goal = STEPS[G.step].goal; G.hold = null; G.queue = []; G.bag = []; G.sincePic = 0; G.clearing = null;
    deal(); L().words.forEach(img);
    if (S.preload) S.preload(['s:' + L().sound, ...L().words.map(w => 'w:' + w.w)]);
    B.reset(); B.garbage(STEPS[0].rows, [nextWord()]);
    const pic = nextWord();
    B.spawn('O', pic);
    fillQueue(); paintHud(); paintHold(); paintNext(true); E.wordsG.textContent = G.goal;
    const ok = () => alive(tok) && G.demo;
    try {
      await wait(500); if (!ok()) return;
      await S.say('t:hello'); if (!ok()) return;
      const voice = S.say('t:howto');
      await wait(400); if (!ok()) return;
      // slide over to the gap: the hand taps ◀ / ▶
      const b = B.best('O', pic);
      const dir = b.x > B.piece.x ? 'right' : 'left', key = document.querySelector(`.key[data-k="${dir}"]`);
      while (ok() && B.piece && B.piece.x !== b.x) {
        pointAt(key, 'tap'); key.classList.add('down');
        await wait(260); key.classList.remove('down');
        act(dir, true);
        await wait(380);
      }
      if (!ok()) return;
      const drop = document.querySelector('.key[data-k="drop"]');
      pointAt(drop, 'tap'); drop.classList.add('down');
      await wait(300); drop.classList.remove('down');
      act('drop', true);
      await voice; if (!ok()) return;
      await wait(450); if (!ok()) return;
      hideHand();
      // the first popped picture: its card + the chant + "say the word!" (no listening in the demo)
      const p = (G.demoPics || [])[0];
      if (p) {
        await openCard(p); if (!ok()) return;
        await chant(p.word.w); if (!ok()) return;
        E.mic.className = 'mic idle'; E.jump.className = 'jump hide';
        pointAt(E.mic);
        await S.say('t:howto2'); if (!ok()) return;
        hideHand();
        await closeCard(); if (!ok()) return;
      }
      await S.say('t:tryit');
    } finally {
      if (alive(tok)) { G.demo = false; G.demoPics = null; app.classList.remove('explain'); hideHand(); E.card.className = ''; G.clearing = null; }
    }
  }
  $('#btnSkip').addEventListener('click', () => {
    if (!G.demo) return;
    S.stopVoice(); S.sfx('tap');
    const tok = ++G.tok;
    G.demo = false; app.classList.remove('explain'); hideHand(); E.card.className = '';
    newRound(tok);
  });

  // ── system buttons ─────────────────────────────────────────────────────────────────────────────────────────────────────
  const btnSound = $('#btnSound'), btnLang = $('#btnLang'), btnKey = $('#btnKey');
  function paintSound() { app.classList.toggle('muted', S.muted); btnSound.setAttribute('aria-pressed', String(!S.muted)); }
  btnSound.addEventListener('click', () => { S.unlock(); S.setMuted(!S.muted); paintSound(); S.sfx('tap'); });
  function paintLang() { btnLang.dataset.l = S.lang; btnLang.querySelectorAll('.flag').forEach(f => f.classList.toggle('on', f.dataset.l === S.lang)); btnLang.setAttribute('aria-pressed', String(S.lang === 'ko')); }
  btnLang.addEventListener('click', () => { S.unlock(); S.setLang(S.lang === 'ko' ? 'en' : 'ko'); paintLang(); S.sfx('tap'); S.say('t:pressstart'); });
  btnKey.addEventListener('click', async () => { S.unlock(); S.sfx('tap'); await PhonicsAPI.keyDialog(); paintKey(); });
  // exit (phonics top bar: sound + exit): in a game -> the title; on the title -> back where the child came from (the launcher)
  $('#btnExit').addEventListener('click', () => {
    S.sfx('tap');
    if (G.mode !== 'title') return showTitle();
    if (history.length > 1) history.back(); else { window.close(); setTimeout(() => location.reload(), 150); }
  });
  function paintKey() {
    const s = PhonicsAPI.status();
    btnKey.classList.toggle('api-on', s === 'on'); btnKey.classList.toggle('api-dev', s !== 'on' && window.STT && STT.state === 'ready');
  }
  addEventListener('phonicsapi:status', paintKey);
  E.start.addEventListener('click', startGame);
  // parallax on the room (title)
  addEventListener('pointermove', e => {
    if (G.mode !== 'title') return;
    app.style.setProperty('--px', ((e.clientX / innerWidth) - 0.5) * 14); app.style.setProperty('--py', ((e.clientY / innerHeight) - 0.5) * 8);
  });

  PhonicsAPI.init().then(paintKey);
  paintSound(); paintLang();
  showTitle();

  // QA: ?fake=1 → verdicts instead of the mic (window.__bp.fake.push('ok' | 'unclear' | 'silence' | 'wrong'))
  const fake = [];
  window.__bp = { G, B, fake, act, startGame, gameEnd, STEPS, lessonOf, newRound: () => newRound(++G.tok), useItem, paintItems };
})();
