/* Block Pop — sound (Phonics Puzzle's audio.js, adapted): word / letter-sound clips from the lesson packs and the tutor
 * lines (js/voice.js -> assets/voice/*.mp3, fetched on first use; A.preload warms a lesson's clips), synthesized effects
 * (move, turn, lock, line pop, picture pop …), the background music loop (js/bgm-data.js).
 * Keys: 'w:word', 's:m' (letter sound: s:a, s:t … for Lessons 2-10), 't:x' English line ('k:x' its Korean take when
 * lang = 'ko'). A.say() on a key that is not there just resolves.
 */
(function () {
  'use strict';
  const V = window.BP_VOICE || { clips: {} };
  const DATA = {};
  const A = { ctx: null, muted: false, lang: 'ko', talking: 0, bgmOn: false, bgmLevel: 1 };
  try { const l = localStorage.getItem('bpLang'); if (l === 'en' || l === 'ko') A.lang = l; } catch (e) { /* storage off */ }
  try { A.muted = localStorage.getItem('bpMuted') === '1'; } catch (e) { /* storage off */ }
  let master, voiceBus, sfxBus, musicBus, analyser, levelBuf;
  const buffers = new Map();
  let cur = null, voiceTok = 0, seqTok = 0;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  A.wait = wait;

  A.unlock = function () {
    if (A.ctx) { if (A.ctx.state === 'suspended') A.ctx.resume(); return A.ctx; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    const ctx = A.ctx = new AC();
    master = ctx.createGain(); master.connect(ctx.destination); master.gain.value = A.muted ? 0 : 1;
    voiceBus = ctx.createGain(); voiceBus.connect(master);
    analyser = ctx.createAnalyser(); analyser.fftSize = 512; levelBuf = new Float32Array(analyser.fftSize); voiceBus.connect(analyser);
    sfxBus = ctx.createGain(); sfxBus.gain.value = 0.5; sfxBus.connect(master);
    musicBus = ctx.createGain(); musicBus.gain.value = 0; musicBus.connect(master);
    setTimeout(() => Object.keys(V.clips).forEach(k => { if (k[1] === ':' && 'tk'.includes(k[0])) decode(k); }), 50);   // the tutor lines ready
    return ctx;
  };
  function b64(s) { const bin = atob(s); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u.buffer; }
  function decode(key) {
    if (buffers.has(key)) return buffers.get(key);
    const c = V.clips[key];
    if (!c || !A.ctx) return Promise.resolve(null);
    const src = DATA[key] ? Promise.resolve(b64(DATA[key])) : fetch('assets/voice/' + c[0]).then(r => r.arrayBuffer());
    const p = src.then(ab => A.ctx.decodeAudioData(ab)).catch(() => null);
    buffers.set(key, p);
    p.then(b => { if (!b && buffers.get(key) === p) buffers.delete(key); });   // a failed fetch is tried again next time
    return p;
  }
  A.resolve = key => (A.lang === 'ko' && key.startsWith('t:') && V.clips['k:' + key.slice(2)]) ? 'k:' + key.slice(2) : key;
  A.has = key => !!V.clips[A.resolve(key)];
  /** play one clip; resolves when it ends (or is stopped) */
  A.say = async function (key, opts = {}) {
    const k = A.resolve(key), c = V.clips[k];
    if (!c || !A.ctx) return;
    const tok = ++voiceTok;
    const buf = await decode(k);
    if (!buf || tok !== voiceTok) return;
    stopCur();
    const s = A.ctx.createBufferSource(); s.buffer = buf;
    const g = A.ctx.createGain(); g.gain.value = c[2] * (opts.gain || 1);
    s.connect(g); g.connect(voiceBus);
    const start = c[1], dur = Math.min(c[3], buf.duration - start);
    cur = s; talk(1);
    return new Promise(res => {
      let done = false;
      const end = () => { if (done) return; done = true; if (cur === s) cur = null; talk(-1); res(); };
      s.onended = end;
      s.start(0, start, dur);
      setTimeout(end, (dur + 0.4) * 1000);
    });
  };
  /** clips back to back (numbers = pauses in s); stops if another seq / stopVoice happens */
  A.seq = async function (keys, gap = 0.08) {
    const my = ++seqTok;
    for (const k of keys) {
      if (my !== seqTok) return false;
      if (typeof k === 'number') { await wait(k * 1000); continue; }
      await A.say(k);
      if (gap && my === seqTok) await wait(gap * 1000);
    }
    return my === seqTok;
  };
  /** clips ready before they are needed (a lesson's words + its sound); no-op before the first tap (no audio context) */
  A.preload = keys => { if (A.ctx) keys.forEach(k => decode(k)); };
  /** "/m/ /m/ monkey" — the lesson's sound (snd: 'm', 'a', 's' …) twice, then the word */
  A.chant = (word, snd = 'm') => A.seq(['s:' + snd, 0.12, 's:' + snd, 0.2, 'w:' + word], 0.05);
  function stopCur() { if (cur) { try { cur.onended = null; cur.stop(); } catch (e) { /* done */ } cur = null; talk(-1); } }
  A.stopVoice = function () { voiceTok++; seqTok++; stopCur(); };
  /** 0..1 loudness of the voice playing right now (the tutor's mouth follows it) */
  A.voiceLevel = function () {
    if (!analyser || !A.talking) return 0;
    analyser.getFloatTimeDomainData(levelBuf);
    let q = 0; for (let i = 0; i < levelBuf.length; i++) q += levelBuf[i] * levelBuf[i];
    return Math.min(1, Math.sqrt(q / levelBuf.length) * 5.5);
  };
  function talk(d) { A.talking = Math.max(0, A.talking + d); duck(); }
  // while the child's word is being recorded the music goes almost silent (through the speakers it got into the mic)
  A.listening = false;
  A.setListening = function (on) { A.listening = !!on; duck(); };
  function duck() {
    if (!musicBus) return;
    const t = A.ctx.currentTime, v = A.bgmOn ? (A.listening ? 0.006 : A.talking ? 0.045 : 0.12) * A.bgmLevel : 0;
    musicBus.gain.cancelScheduledValues(t); musicBus.gain.setTargetAtTime(v, t, 0.12);
  }
  A.setMuted = function (m) {
    A.muted = m;
    try { localStorage.setItem('bpMuted', m ? '1' : '0'); } catch (e) { /* storage off */ }
    if (master) master.gain.setTargetAtTime(m ? 0 : 1, A.ctx.currentTime, 0.03);
  };
  A.setLang = function (l) { A.lang = l; try { localStorage.setItem('bpLang', l); } catch (e) { /* storage off */ } };

  // ── synthesized effects ─────────────────────────────────────────────────────────────────────────────
  function env(g, t, a, d, peak) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  function tone(type, f0, f1, t, dur, peak, a = 0.005) {
    const o = A.ctx.createOscillator(), g = A.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    env(g, t, a, dur, peak); o.connect(g); g.connect(sfxBus); o.start(t); o.stop(t + a + dur + 0.05);
  }
  function noise(t, dur, peak, freq, q, type = 'bandpass') {
    const n = A.ctx.createBuffer(1, Math.ceil(A.ctx.sampleRate * dur), A.ctx.sampleRate), d = n.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = A.ctx.createBufferSource(); s.buffer = n;
    const f = A.ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = A.ctx.createGain(); env(g, t, 0.004, dur, peak);
    s.connect(f); f.connect(g); g.connect(sfxBus); s.start(t);
  }
  const NOTE = n => 440 * Math.pow(2, (n - 69) / 12);
  let popStep = 0;
  A.sfx = function (name, arg) {
    if (!A.ctx) return;
    const t = A.ctx.currentTime + 0.01;
    switch (name) {
      case 'tap': tone('sine', 880, 660, t, 0.08, 0.25); break;
      case 'move': tone('triangle', 620, 560, t, 0.045, 0.1); break;
      case 'turn': tone('sine', 520, 900, t, 0.07, 0.16); noise(t, 0.04, 0.04, 4000, 1.5); break;
      case 'soft': tone('sine', 300, 260, t, 0.03, 0.05); break;
      case 'lock': tone('sine', 190, 120, t, 0.12, 0.3); noise(t, 0.06, 0.08, 900, 0.8); break;
      case 'hard': noise(t, 0.12, 0.2, 700, 0.6); tone('sine', 150, 70, t, 0.18, 0.4); break;
      case 'hold': tone('triangle', 660, 990, t, 0.1, 0.18); tone('triangle', 990, 660, t + 0.08, 0.1, 0.12); break;
      case 'nope': tone('square', 160, 150, t, 0.07, 0.05); break;
      // a line pops: a rising squeaky sweep + a bubble burst; arg = lines at once (more lines = higher, brighter)
      case 'line': {
        const n = Math.max(1, arg || 1), base = 72 + (n - 1) * 3;
        [0, 4, 7, 12].slice(0, 2 + n).forEach((d, i) => tone('triangle', NOTE(base + d), NOTE(base + d), t + i * 0.05, 0.18, 0.22));
        noise(t, 0.25, 0.14, 2600, 0.9); tone('sine', 400, 1600, t, 0.2, 0.12); break;
      }
      // a picture block pops: a big bubble "pop" (pitch steps up within a game)
      case 'pop': {
        const n = [76, 79, 81, 84, 86, 88][popStep++ % 6];
        tone('sine', NOTE(n - 24), NOTE(n + 5), t, 0.09, 0.45, 0.002); noise(t, 0.05, 0.3, 3200, 2);
        tone('triangle', NOTE(n), NOTE(n), t + 0.08, 0.3, 0.2); tone('sine', NOTE(n + 12), NOTE(n + 12), t + 0.12, 0.35, 0.1); break;
      }
      case 'whoosh': noise(t, 0.45, 0.25, 900, 0.6); break;
      case 'start': [72, 76, 79, 84].forEach((n, i) => tone('triangle', NOTE(n), NOTE(n), t + i * 0.06, 0.2, 0.25)); break;
      case 'fly': tone('sine', 600, 1300, t, 0.14, 0.08); break;
      case 'win': [72, 76, 79, 84, 79, 84, 88].forEach((n, i) => tone('triangle', NOTE(n), NOTE(n), t + i * 0.11, i === 6 ? 0.8 : 0.2, 0.28)); noise(t + 0.6, 0.6, 0.05, 7000, 0.7, 'highpass'); break;
      case 'listen': tone('sine', NOTE(84), NOTE(84), t, 0.09, 0.2); tone('sine', NOTE(91), NOTE(91), t + 0.1, 0.12, 0.2); break;
      case 'sparkle': [96, 100, 103, 108].forEach((n, i) => tone('sine', NOTE(n), NOTE(n), t + i * 0.045, 0.16, 0.08)); break;
      case 'fanfare': [67, 72, 76, 79, 76, 79, 84].forEach((n, i) => tone('triangle', NOTE(n), NOTE(n), t + i * 0.13, i === 6 ? 1 : 0.22, 0.3)); break;
      case 'full': [67, 64, 60, 55].forEach((n, i) => tone('triangle', NOTE(n), NOTE(n * 0.995), t + i * 0.16, 0.26, 0.24)); noise(t + 0.5, 0.5, 0.1, 500, 0.5); break;
      case 'pause': tone('sine', 700, 500, t, 0.1, 0.15); break;
      case 'boom': noise(t, 0.5, 0.5, 400, 0.5, 'lowpass'); tone('sine', 140, 40, t, 0.45, 0.6); noise(t + 0.02, 0.25, 0.25, 2200, 0.8); break;
      default: break;
    }
  };
  A.resetPop = () => { popStep = 0; };

  // ── music (loop from js/bgm-data.js) ─────────────────────────────────────────────────────────────────
  let bgmSrc = null, bgmBuf = null;
  A.startBgm = async function () {
    A.bgmOn = true;
    if (!A.ctx || !window.BP_BGM_DATA) return;
    if (!bgmBuf) { try { bgmBuf = await A.ctx.decodeAudioData(b64(window.BP_BGM_DATA.data)); } catch (e) { return; } }
    if (!bgmSrc) {
      bgmSrc = A.ctx.createBufferSource(); bgmSrc.buffer = bgmBuf; bgmSrc.loop = true;
      if (window.BP_BGM_DATA.loop) { bgmSrc.loopStart = 0; bgmSrc.loopEnd = window.BP_BGM_DATA.loop; }
      bgmSrc.connect(musicBus); bgmSrc.start();
    }
    duck();
  };
  A.stopBgm = function () { A.bgmOn = false; duck(); };

  window.Sound = A;
})();
