// The title logo's burst = Word Mashup's card-collision particles, copied as they are
// (phonics-wordmashup-3D/src/gl/mashup.ts, three.js 0.180): user 2026-12-16 "그냥 컴파운드 게임 거기터지는 파티클 가져와서 써봐".
//   fight(): toon cloud puffs (lobe clusters, white top, lavender underside, backlit rim) shoot out to a ring with smoke
//            trails, candy streaks, spinning 3D stars, candy-dot confetti;
//   pop():   a heap of bigger puffs blown outward.
// Its own WebGL canvas sits in #title UNDER the logo (user: "로고 뒤에서 터지게"), sized to the window.
// Only the shapes, shading and motion are Word Mashup's; the stage here is a plain camera (world units = CSS px at z = 0).
// window.BPMashup.logo(cx, cy, w)  — burst around a logo centred at (cx, cy) viewport px, w px wide.
import * as THREE from './vendor/three.module.min.js';

const PALETTE = [0xffd23f, 0xff4fa3, 0xff5a5a, 0x3fa7ff, 0xff9a2e, 0x6bd66b, 0x9b6bff, 0x37d6ff];
const STAR_COLS = [0xffd23f, 0xffd23f, 0xffd23f, 0xffc21f, 0x4db8ff, 0xff7ac0];
const CAP = { lobe: 260, trail: 44, streak: 64, star: 32, conf: 320 };
const FOV = 30;
// a puff is a little cauliflower of lobes (unit radius 1): x, y, z, r - flatter underneath
const LOBES = [
  [0, 0.06, 0, 0.62], [-0.5, -0.1, 0.08, 0.46], [0.52, -0.08, 0.06, 0.48],
  [-0.2, 0.44, 0.02, 0.42], [0.26, 0.38, 0.1, 0.4], [0.02, -0.32, 0.2, 0.44],
];
const CLOUD_VS = `
varying vec3 vN;
varying vec3 vV;
void main() {
  vec4 p = vec4(position, 1.0);
  vec3 n = normal;
#ifdef USE_INSTANCING
  p = instanceMatrix * p;
  n = mat3(instanceMatrix) * n;
#endif
  vec4 mv = modelViewMatrix * p;
  vN = normalize(normalMatrix * n);
  vV = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}`;
// soft toon cumulus: white top, lavender-blue underside, a bright backlit rim
const CLOUD_FS = `
varying vec3 vN;
varying vec3 vV;
void main() {
  vec3 n = normalize(vN);
  float ndl = dot(n, normalize(vec3(-0.35, 0.8, 0.5)));
  vec3 c = mix(vec3(0.70, 0.70, 0.90), vec3(0.89, 0.89, 0.97), smoothstep(-0.6, -0.05, ndl));
  c = mix(c, vec3(1.0, 0.996, 0.985), smoothstep(0.0, 0.5, ndl));
  float rim = pow(1.0 - max(dot(n, normalize(vV)), 0.0), 3.0);
  c = mix(c, vec3(1.0), rim * 0.3);
  gl_FragColor = vec4(c, 1.0);
}`;

const easeOutBack = x => { const c1 = 1.9, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
const easeOutCubic = x => 1 - Math.pow(1 - x, 3);
const clamp01 = x => Math.min(1, Math.max(0, x));
const lin = (a, b, x) => clamp01((x - a) / (b - a));
const smooth = (a, b, x) => { const t = lin(a, b, x); return t * t * (3 - 2 * t); };
const rnd = (a, b) => a + Math.random() * (b - a);

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
/** a candy stroke: thin tail on the left, a fat round head on the right, glossy stripe (tinted per instance) */
const streakTex = () => canvasTex(256, 64, g => {
  const body = inset => {
    g.beginPath();
    g.moveTo(4, 32);
    g.quadraticCurveTo(120, 32 - 10 + inset, 222, 32 - 24 + inset);
    g.arc(222, 32, 24 - inset, -Math.PI / 2, Math.PI / 2);
    g.quadraticCurveTo(120, 32 + 10 - inset, 4, 32);
    g.closePath();
  };
  body(0); g.fillStyle = '#d9d9d9'; g.fill();
  g.save(); body(0); g.clip();
  g.fillStyle = '#ffffff';
  g.beginPath(); g.ellipse(170, 20, 70, 6, -0.08, 0, Math.PI * 2); g.fill();
  g.restore();
});
/** the smoke a flying puff leaves behind: faint tail on the left, thick soft head on the right */
const trailTex = () => canvasTex(256, 64, g => {
  const gr = g.createLinearGradient(0, 0, 256, 0);
  gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(250,250,255,0.7)'); gr.addColorStop(1, 'rgba(255,255,255,1)');
  g.fillStyle = gr;
  g.beginPath();
  g.moveTo(0, 32);
  g.quadraticCurveTo(140, 32 - 12, 226, 32 - 28);
  g.arc(226, 32, 28, -Math.PI / 2, Math.PI / 2);
  g.quadraticCurveTo(140, 32 + 12, 0, 32);
  g.closePath();
  g.filter = 'blur(3px)';
  g.fill();
});
function starGeometry() {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.46 : 1, a = Math.PI / 2 + (i * Math.PI) / 5;
    if (i === 0) s.moveTo(Math.cos(a) * r, Math.sin(a) * r); else s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.28, bevelEnabled: true, bevelThickness: 0.14, bevelSize: 0.1, bevelSegments: 3 });
  g.center();
  g.computeVertexNormals();
  return g;
}

class Mashup {
  constructor(canvas) {
    this.canvas = canvas;
    this.t = 0; this.base = 600;
    this.puffs = []; this.streaks = []; this.stars = []; this.confs = [];
    this.centre = new THREE.Vector3();
    this.m4 = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.v = new THREE.Vector3(); this.s = new THREE.Vector3();
    this.c = new THREE.Color(); this.zAxis = new THREE.Vector3(0, 0, 1); this.pa = new THREE.Vector3(); this.pb = new THREE.Vector3();
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, premultipliedAlpha: true });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(FOV, 16 / 9, 10, 8000);
    // Word Mashup's stage lights (the stars and the confetti are lit; the clouds shade themselves)
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0xe6e3ee, Math.PI * 0.48));
    this.key = new THREE.DirectionalLight(0xfffcf8, Math.PI * 0.46 * 1.25);
    this.scene.add(this.key, this.key.target);
    this.puffMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 24, 16),
      new THREE.ShaderMaterial({ vertexShader: CLOUD_VS, fragmentShader: CLOUD_FS }), CAP.lobe);
    this.trailMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
      map: trailTex(), transparent: true, depthWrite: false, toneMapped: false }), CAP.trail);
    this.streakMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
      map: streakTex(), transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }), CAP.streak);
    this.starMesh = new THREE.InstancedMesh(starGeometry(), new THREE.MeshStandardMaterial({
      color: 0xffffff, roughness: 0.35, metalness: 0, emissive: 0x2a1a00 }), CAP.star);
    this.confMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshStandardMaterial({
      color: 0xffffff, roughness: 0.32, metalness: 0, emissive: 0x111111 }), CAP.conf);
    for (const m of [this.puffMesh, this.trailMesh, this.streakMesh, this.starMesh, this.confMesh]) {
      m.count = 0; m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    }
    for (const [m, n] of [[this.streakMesh, CAP.streak], [this.starMesh, CAP.star], [this.confMesh, CAP.conf]]) {
      for (let i = 0; i < n; i++) m.setColorAt(i, this.c.set(0xffffff));
      m.instanceColor.setUsage(THREE.DynamicDrawUsage);
    }
    this.streakMesh.renderOrder = 6; this.trailMesh.renderOrder = 3;
    this.scene.add(this.puffMesh, this.trailMesh, this.streakMesh, this.starMesh, this.confMesh);
    this.resize();
    this.renderer.compile(this.scene, this.camera);        // (no shader hitch on the first burst)
    this.running = false; this.last = 0;
    this.loop = this.loop.bind(this);
  }

  resize() {
    const W = innerWidth, H = innerHeight;
    this.W = W; this.H = H;
    this.renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
    this.renderer.setSize(W, H, false);
    this.canvas.style.width = W + 'px'; this.canvas.style.height = H + 'px';
    const dist = (H / 2) / Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    this.camera.aspect = W / H; this.camera.position.set(0, 0, dist); this.camera.far = dist * 8;
    this.camera.updateProjectionMatrix();
    this.key.position.set(0, H * 0.9, 1500); this.key.target.position.set(0, 0, -150);
    this.place();
  }
  /** #title lives in the translated #stage: move the canvas back onto the window */
  place() {
    const st = document.getElementById('stage').getBoundingClientRect();
    this.canvas.style.left = -st.left + 'px'; this.canvas.style.top = -st.top + 'px';
  }

  newPuff(kind, t0, ang, r0, r1, ey, z0, z1, size, drop) {
    return {
      t0, kind, ang, r0, r1, ey, z0, z1, size, drop,
      spin: rnd(0.25, 0.55) * (Math.random() < 0.5 ? -1 : 1), rot: rnd(-0.6, 0.6), flip: Math.random() < 0.5 ? -1 : 1,
      lobe: LOBES.map(() => rnd(0.86, 1.14)), ph: LOBES.map(() => rnd(0, 6.28)),
    };
  }
  /** 1) the crash: puffs burst out of the contact point to a ring (leaving trails), streaks, stars, confetti */
  fight(x, y, base, k = { streaks: 40, stars: 16, conf: 80 }) {
    this.base = base;
    this.centre.set(x - this.W / 2, this.H / 2 - y, 0);
    const t = this.t, N = 13;
    for (let i = 0; i < N && this.puffs.length * LOBES.length < CAP.lobe; i++) {
      const ang = (i / N) * Math.PI * 2 + rnd(-0.18, 0.18) + 0.2;
      if (Math.sin(ang) > 0.6 && i % 2) continue;
      const low = Math.sin(ang) < -0.25;
      this.puffs.push(this.newPuff('fight', t + rnd(0, 0.06), ang, base * rnd(0.02, 0.07), base * rnd(0.28, 0.4), rnd(0.7, 0.8),
        rnd(130, 210), rnd(-20, 110), base * rnd(0.07, 0.095), low ? rnd(0.04, 0.08) : rnd(-0.03, 0.02)));
    }
    this.burstStreaks(k.streaks, 0.03, [1.8, 2.8], [0.55, 0.85]);
    this.burstStars(k.stars, [0.6, 1.3]);
    this.burstConfetti(k.conf, [0.5, 1.6]);
    this.start();
  }
  /** 3) the merge: a second pop - a heap of puffs, then blown outward */
  pop(k = { puffs: 11, streaks: 36, stars: 10, conf: 60 }) {
    const t = this.t, base = this.base, N = k.puffs;
    for (let i = 0; i < N; i++) {
      const ang = (i / N) * Math.PI * 2 + rnd(-0.2, 0.2);
      this.puffs.push(this.newPuff('pop', t + rnd(0, 0.04), ang, base * rnd(0.07, 0.16), base * rnd(0.5, 0.66), 0.8,
        rnd(170, 260), rnd(40, 160), base * rnd(0.1, 0.13), 0));
    }
    this.burstStreaks(k.streaks, 0.08, [1.9, 2.9], [0.5, 0.8], PALETTE, [60, 320]);
    this.burstStars(k.stars, [0.7, 1.35]);
    this.burstConfetti(k.conf, [0.6, 1.7]);
    this.start();
  }
  puffAt(p, a, out) {
    if (a < 0) return 0;
    let r, size, z, sink = 0;
    if (p.kind === 'fight') {
      const grow = easeOutBack(lin(0, 0.14, a));
      const go = easeOutCubic(lin(0.03, 0.42, a));
      const drift = lin(0.42, 1.0, a);
      r = (p.r0 + (p.r1 - p.r0) * go) * (1 + 0.16 * drift);
      z = p.z0 + (p.z1 - p.z0) * go;
      sink = p.drop * this.base * drift;
      size = p.size * grow * (1 - smooth(0.6, 0.98, a));
    } else {
      const grow = easeOutBack(lin(0, 0.12, a));
      const go = easeOutCubic(lin(0.15, 0.6, a));
      r = p.r0 + (p.r1 - p.r0) * go;
      z = p.z0 + (p.z1 - p.z0) * go;
      size = p.size * grow * (1 - smooth(0.28, 0.62, a));
    }
    const ang = p.ang + p.spin * a * 0.35;
    out.set(Math.cos(ang) * r, Math.sin(ang) * r * p.ey - sink, z);
    return size;
  }
  burstStreaks(n, r0, v, life, cols = PALETTE, zr = [20, 170]) {
    const t = this.t, base = this.base;
    for (let i = 0; i < n && this.streaks.length < CAP.streak; i++) {
      this.streaks.push({
        t0: t + rnd(0, 0.06), life: rnd(life[0], life[1]), ang: (i / n) * Math.PI * 2 + rnd(-0.25, 0.25),
        r0: base * r0, v: base * rnd(v[0], v[1]), len: base * rnd(0.18, 0.32), w: base * rnd(0.02, 0.034),
        z: rnd(zr[0], zr[1]), col: new THREE.Color(cols[i % cols.length]),
      });
    }
  }
  burstStars(n, v) {
    const t = this.t, base = this.base;
    for (let i = 0; i < n && this.stars.length < CAP.star; i++) {
      const a = rnd(0, Math.PI * 2), sp = base * rnd(v[0], v[1]);
      this.stars.push({
        t0: t + rnd(0, 0.08), life: rnd(0.9, 1.3),
        p: this.centre.clone().add(this.v.set(rnd(-0.04, 0.04) * base, rnd(-0.04, 0.04) * base, rnd(60, 190))),
        v: new THREE.Vector3(Math.cos(a) * sp, Math.sin(a) * sp * 0.85 + base * 0.35, rnd(-40, 120)),
        size: base * rnd(0.03, 0.055), axis: new THREE.Vector3(rnd(-0.4, 0.4), rnd(-0.4, 0.4), 1).normalize(),
        spin: rnd(4, 9) * (Math.random() < 0.5 ? -1 : 1), col: new THREE.Color(STAR_COLS[i % STAR_COLS.length]),
      });
    }
  }
  burstConfetti(n, v) {
    const t = this.t, base = this.base;
    for (let i = 0; i < n && this.confs.length < CAP.conf; i++) {
      const a = rnd(0, Math.PI * 2), sp = base * rnd(v[0], v[1]);
      this.confs.push({
        t0: t, life: rnd(1.3, 2.1),
        p: this.centre.clone().add(this.v.set(0, 0, rnd(40, 200))),
        v: new THREE.Vector3(Math.cos(a) * sp, Math.sin(a) * sp + base * 0.45, rnd(-100, 140)),
        size: base * rnd(0.006, 0.011), col: new THREE.Color(PALETTE[Math.floor(Math.random() * PALETTE.length)]),
      });
    }
  }
  get busy() { return this.puffs.length + this.streaks.length + this.stars.length + this.confs.length > 0; }

  update(dt) {
    this.t += dt;
    const t = this.t, base = this.base, C = this.centre;
    let n = 0, nt = 0;
    this.puffs = this.puffs.filter(p => {
      const a = t - p.t0;
      if (a > (p.kind === 'fight' ? 1.0 : 0.64)) return false;
      const size = this.puffAt(p, a, this.pa);
      if (size < 0.5) return true;
      const cr = Math.cos(p.rot), sr = Math.sin(p.rot);
      for (let i = 0; i < LOBES.length && n < CAP.lobe; i++) {
        const [lx, ly, lz, lr] = LOBES[i];
        const x = lx * p.flip, rr = lr * p.lobe[i] * (1 + 0.06 * Math.sin(a * 9 + p.ph[i]));
        this.v.set(C.x + this.pa.x + (x * cr - ly * sr) * size, C.y + this.pa.y + (x * sr + ly * cr) * size, this.pa.z + lz * size);
        this.m4.compose(this.v, this.q.identity(), this.s.setScalar(rr * size));
        this.puffMesh.setMatrixAt(n++, this.m4);
      }
      const k = p.kind === 'fight' ? 1 - smooth(0.3, 0.85, a) : smooth(0.12, 0.2, a) * (1 - smooth(0.4, 0.6, a));
      const r = Math.hypot(this.pa.x, this.pa.y);
      if (k > 0.02 && r > size * 0.8 && nt < CAP.trail) {
        this.puffAt(p, Math.max(0, a - 0.22), this.pb);
        const lag = Math.hypot(this.pa.x - this.pb.x, this.pa.y - this.pb.y);
        const len = THREE.MathUtils.clamp(lag * 1.3, size * 1.3, size * 3.6) * (0.5 + 0.5 * k);
        const ux = this.pa.x / r, uy = this.pa.y / r;
        this.q.setFromAxisAngle(this.zAxis, Math.atan2(uy, ux));
        this.m4.compose(this.v.set(C.x + this.pa.x - ux * (len / 2 - size * 0.35), C.y + this.pa.y - uy * (len / 2 - size * 0.35), this.pa.z - size * 0.4),
          this.q, this.s.set(len, size * 1.3 * Math.sqrt(k), 1));
        this.trailMesh.setMatrixAt(nt++, this.m4);
      }
      return true;
    });
    this.puffMesh.count = n; this.puffMesh.instanceMatrix.needsUpdate = true;
    this.trailMesh.count = nt; this.trailMesh.instanceMatrix.needsUpdate = true;
    n = 0;
    this.streaks = this.streaks.filter(s => {
      const a = t - s.t0;
      if (a > s.life) return false;
      if (a < 0) return true;
      const u = a / s.life;
      const head = s.r0 + s.v * a * (1 - 0.45 * u);
      const len = s.len * Math.min(1, a / 0.07) * (1 - 0.35 * u);
      const w = s.w * (1 - smooth(0.6, 1, u));
      const mid = head - len / 2;
      this.q.setFromAxisAngle(this.zAxis, s.ang);
      this.m4.compose(this.v.set(C.x + Math.cos(s.ang) * mid, C.y + Math.sin(s.ang) * mid, s.z), this.q, this.s.set(len, w, 1));
      this.streakMesh.setMatrixAt(n, this.m4); this.streakMesh.setColorAt(n, s.col);
      n++;
      return true;
    });
    this.streakMesh.count = n; this.streakMesh.instanceMatrix.needsUpdate = true; this.streakMesh.instanceColor.needsUpdate = true;
    n = 0;
    const g = base * 0.95;
    this.stars = this.stars.filter(s => {
      const a = t - s.t0;
      if (a > s.life) return false;
      if (a < 0) return true;
      const sc = s.size * easeOutBack(lin(0, 0.12, a)) * (1 - smooth(0.72, 1, a / s.life));
      this.v.copy(s.p).addScaledVector(s.v, a);
      this.v.y -= 0.5 * g * a * a;
      this.q.setFromAxisAngle(s.axis, s.spin * a);
      this.m4.compose(this.v, this.q, this.s.setScalar(Math.max(sc, 1e-3)));
      this.starMesh.setMatrixAt(n, this.m4); this.starMesh.setColorAt(n, s.col);
      n++;
      return true;
    });
    this.starMesh.count = n; this.starMesh.instanceMatrix.needsUpdate = true; this.starMesh.instanceColor.needsUpdate = true;
    n = 0;
    const gc = base * 1.1, drag = 1.6, bottom = -this.H / 2 - 40;
    this.confs = this.confs.filter(f => {
      const a = t - f.t0;
      if (a > f.life) return false;
      const e = (1 - Math.exp(-drag * a)) / drag;
      this.v.set(f.p.x + f.v.x * e, f.p.y + (f.v.y + gc / drag) * e - (gc / drag) * a, f.p.z + f.v.z * e);
      if (this.v.y < bottom) return false;
      const sc = f.size * easeOutBack(lin(0, 0.12, a)) * (1 - smooth(0.8, 1, a / f.life));
      this.m4.compose(this.v, this.q.identity(), this.s.setScalar(Math.max(sc, 1e-3)));
      this.confMesh.setMatrixAt(n, this.m4); this.confMesh.setColorAt(n, f.col);
      n++;
      return true;
    });
    this.confMesh.count = n; this.confMesh.instanceMatrix.needsUpdate = true; this.confMesh.instanceColor.needsUpdate = true;
  }

  start() {
    if (this.running) return;
    this.running = true; this.last = performance.now();
    requestAnimationFrame(this.loop);
  }
  loop(now) {
    const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000)); this.last = now;
    this.update(dt);
    this.renderer.render(this.scene, this.camera);
    if (this.busy) requestAnimationFrame(this.loop);
    else { this.running = false; this.renderer.clear(); }
  }
  clear() {
    this.puffs = []; this.streaks = []; this.stars = []; this.confs = [];
    for (const m of [this.puffMesh, this.trailMesh, this.streakMesh, this.starMesh, this.confMesh]) m.count = 0;
    this.renderer.clear();
  }
}

try {
  const cv = document.getElementById('fx3d');
  const M = new Mashup(cv);
  addEventListener('resize', () => M.resize());
  window.BPMashup = {
    /** the logo's burst: the crash, then the heap a beat later (the ring is sized to the logo, so it ends around its edge).
     *  Toned down from Word Mashup (user 2026-12-16 "너무 과한데 / 컬러풀한 원까지 쏟아져 나오는건 빼자"): no candy-dot confetti,
     *  a third of the streaks, half the stars, the heap's own streaks and stars dropped */
    logo(cx, cy, w) {
      M.place();
      const base = w * 1.45;
      M.fight(cx, cy, base, { streaks: 14, stars: 8, conf: 0 });
      setTimeout(() => M.pop({ puffs: 9, streaks: 0, stars: 0, conf: 0 }), 220);
    },
    clear: () => M.clear(),
    _m: M,                                   // (QA)
    get busy() { return M.busy; },
  };
} catch (e) { console.warn('mashup3d off', e); }   // (no WebGL: js/fx.js draws its 2D logo pop instead)
