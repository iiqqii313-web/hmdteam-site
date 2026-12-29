/* HmdTeam Drive 3D — offline WebGL driving game (Three.js r147)
   All cars, road, scenery and weather are generated procedurally at runtime. */
(() => {
'use strict';
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function rng(seed) { let s = (seed >>> 0) || 1; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }
function hashInt(a, b) { let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) >>> 0; h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0; return (h ^ (h >>> 16)) >>> 0; }
function hash01(a, b) { return hashInt(a, b) / 4294967296; }
function fatal(msg) { $('fatalMsg').textContent = msg; $('fatal').classList.remove('hidden'); }

// ===================================================================== DATA
const LANES = [-5.25, -1.75, 1.75, 5.25];
const ROAD_HALF = 7.0;
const WALL_X = 6.72;

const CARS = [
  { id: 'sedan',  name: 'سيدان المدينة',  color: 0x93a8bf, colorCss: '#93a8bf', top: 205, accel: 8.6,  brake: 24, handling: 1.00, style: 'sedan',  desc: 'متوازنة' },
  { id: 'sport',  name: 'كوبيه رياضية',  color: 0xe63746, colorCss: '#e63746', top: 258, accel: 12.6, brake: 27, handling: 1.06, style: 'sport',  desc: 'الأسرع' },
  { id: 'muscle', name: 'عضلات رياضية',  color: 0x1c49b8, colorCss: '#1c49b8', top: 240, accel: 11.2, brake: 24, handling: 0.98, style: 'sport',  desc: 'تسارع قوي' },
  { id: 'suv',    name: 'دفع رباعي SUV', color: 0x2e6b4b, colorCss: '#2e6b4b', top: 188, accel: 8.4,  brake: 25, handling: 0.94, style: 'suv',    desc: 'ثبات عالي' },
  { id: 'pickup', name: 'بيك أب',        color: 0xb06a2c, colorCss: '#b06a2c', top: 192, accel: 8.2,  brake: 23, handling: 0.90, style: 'pickup', desc: 'قوي وتحمل' },
  { id: 'taxi',   name: 'تكسي',          color: 0xf2c230, colorCss: '#f2c230', top: 202, accel: 9.2,  brake: 24, handling: 1.02, style: 'taxi',   desc: 'خفيف' },
];

const WEATHERS = {
  clear:  { name: 'صحو',   icon: '☀️', skyTop: 0x0c55c9, skyHor: 0x9ed3ff, sunCol: 0xfff3d6, sunI: 2.6, sunPos: [90, 150, -110],
            hemiSky: 0xbfdfff, hemiGnd: 0x54613f, hemiI: 0.78, fogCol: 0xbcd8f0, fogNear: 130, fogFar: 470, exposure: 1.05,
            night: false, rain: 0, wet: 0, road: 0x3d4047, ground: 0x4a8a44, lamps: 0.04, headlights: 0, stars: 0 },
  sunset: { name: 'غروب',  icon: '🌇', skyTop: 0x241a54, skyHor: 0xff8e50, sunCol: 0xffb36b, sunI: 2.0, sunPos: [130, 58, -60],
            hemiSky: 0xffc09a, hemiGnd: 0x3a2f2a, hemiI: 0.66, fogCol: 0xf59a66, fogNear: 70, fogFar: 380, exposure: 1.02,
            night: false, rain: 0, wet: 0, road: 0x3a3a42, ground: 0x4a6e3d, lamps: 0.35, headlights: 0.5, stars: 0.15 },
  cloudy: { name: 'غائم',  icon: '☁️', skyTop: 0x3c4a5c, skyHor: 0xa7b6c6, sunCol: 0xdfe6ee, sunI: 1.0, sunPos: [70, 140, -100],
            hemiSky: 0xaebdcc, hemiGnd: 0x4a5544, hemiI: 0.82, fogCol: 0xa7b2bd, fogNear: 80, fogFar: 360, exposure: 1.0,
            night: false, rain: 0, wet: 0.1, road: 0x3b3d44, ground: 0x447a40, lamps: 0.15, headlights: 0.15, stars: 0 },
  rain:   { name: 'مطر',   icon: '🌧️', skyTop: 0x0d1522, skyHor: 0x4a5868, sunCol: 0x9fb0c4, sunI: 0.55, sunPos: [60, 120, -80],
            hemiSky: 0x6f8298, hemiGnd: 0x27322c, hemiI: 0.62, fogCol: 0x56636f, fogNear: 35, fogFar: 220, exposure: 0.98,
            night: false, rain: 1, wet: 1, road: 0x2f3238, ground: 0x2f5634, lamps: 0.9, headlights: 1.5, stars: 0 },
  fog:    { name: 'ضباب',  icon: '🌫️', skyTop: 0x8b96a1, skyHor: 0xd4dae0, sunCol: 0xe8edf2, sunI: 0.7, sunPos: [70, 140, -100],
            hemiSky: 0xc0c8cf, hemiGnd: 0x5b6159, hemiI: 0.88, fogCol: 0xc4ccd3, fogNear: 6, fogFar: 95, exposure: 1.0,
            night: false, rain: 0, wet: 0.15, road: 0x41444a, ground: 0x55805a, lamps: 0.6, headlights: 1.9, stars: 0 },
  night:  { name: 'ليل',   icon: '🌙', skyTop: 0x01030b, skyHor: 0x0b1730, sunCol: 0xbcd0ff, sunI: 0.3, sunPos: [-80, 140, 80],
            hemiSky: 0x2b3f6a, hemiGnd: 0x0a1014, hemiI: 0.44, fogCol: 0x050a14, fogNear: 45, fogFar: 280, exposure: 1.22,
            night: true, rain: 0, wet: 0, road: 0x24262c, ground: 0x13251b, lamps: 1.7, headlights: 3.4, stars: 1 },
};

const DIFFS = {
  easy:   { name: 'سهل',  traffic: 0.7,  spdMin: 45, spdMax: 74,  hearts: 4 },
  normal: { name: 'عادي', traffic: 1.0,  spdMin: 52, spdMax: 88,  hearts: 3 },
  hard:   { name: 'صعب',  traffic: 1.5,  spdMin: 60, spdMax: 102, hearts: 2 },
};

const LEVELS = [
  { name: 'طريق المزرعة',    km: 3.0,  seed: 101, scenery: 'rural',    traffic: 0.8,  time: 165 },
  { name: 'الطريق السريع',   km: 4.0,  seed: 202, scenery: 'highway',  traffic: 0.9,  time: 205 },
  { name: 'ضواحي المدينة',   km: 5.0,  seed: 303, scenery: 'city',     traffic: 1.0,  time: 245 },
  { name: 'طريق الجبل',      km: 6.0,  seed: 404, scenery: 'mountain', traffic: 1.1,  time: 290 },
  { name: 'الصحراء',         km: 7.0,  seed: 505, scenery: 'desert',   traffic: 1.15, time: 330 },
  { name: 'وسط المدينة',     km: 8.0,  seed: 606, scenery: 'city',     traffic: 1.3,  time: 375 },
  { name: 'جسر النهر',       km: 9.0,  seed: 707, scenery: 'highway',  traffic: 1.4,  time: 415 },
  { name: 'طريق بغداد',      km: 10.0, seed: 808, scenery: 'baghdad',  traffic: 1.55, time: 455 },
];

// ===================================================================== SAVE
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
};
const save = Object.assign({ unlocked: 1, best: {}, car: 'sedan', weather: 'clear', diff: 'normal', coins: 0, muted: false, selLevel: 0 }, store.get('hmd_drive3d_v1', {}));
function saveAll() { store.set('hmd_drive3d_v1', save); }
let selectedLevel = clamp(save.selLevel || 0, 0, Math.max(0, (save.unlocked || 1) - 1));

// ===================================================================== RENDERER
let renderer;
try {
  if (!window.THREE) throw new Error('THREE not loaded');
  renderer = new THREE.WebGLRenderer({ canvas: $('cv'), antialias: true, powerPreference: 'high-performance' });
} catch (e) {
  fatal('جهازك أو متصفحك لا يدعم WebGL المطلوب للرسوم ثلاثية الأبعاد.');
  return;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

let envTex = null;
try {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const roomEnv = new THREE.RoomEnvironment();
  envTex = pmrem.fromScene(roomEnv, 0.04).texture;
  if (roomEnv.dispose) roomEnv.dispose();
  pmrem.dispose();
} catch (e) { envTex = null; }

// ===================================================================== HELPERS: geometry & textures
function mergeGeos(geos) {
  let vc = 0, ic = 0;
  for (const g of geos) { vc += g.attributes.position.count; ic += g.index.count; }
  const pos = new Float32Array(vc * 3), nor = new Float32Array(vc * 3), uv = new Float32Array(vc * 2), idx = new Uint32Array(ic);
  let vo = 0, io = 0;
  for (const g of geos) {
    pos.set(g.attributes.position.array, vo * 3);
    nor.set(g.attributes.normal.array, vo * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array, vo * 2);
    const gi = g.index.array;
    for (let i = 0; i < gi.length; i++) idx[io + i] = gi[i] + vo;
    vo += g.attributes.position.count; io += gi.length;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}
function mergeColored(parts) {
  let total = 0;
  for (const p of parts) total += p.g.attributes.position.count;
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), val = new Float32Array(total * 2), col = new Float32Array(total * 3), idx = new Uint32Array(total * 6);
  let vo = 0, io = 0; const c = new THREE.Color();
  for (const p of parts) {
    const g = p.g; const n = g.attributes.position.count;
    pos.set(g.attributes.position.array, vo * 3); nor.set(g.attributes.normal.array, vo * 3);
    if (g.attributes.uv) val.set(g.attributes.uv.array, vo * 2);
    c.setHex(p.color).convertSRGBToLinear();
    for (let i = 0; i < n; i++) { col[(vo + i) * 3] = c.r; col[(vo + i) * 3 + 1] = c.g; col[(vo + i) * 3 + 2] = c.b; }
    const gi = g.index.array; for (let i = 0; i < gi.length; i++) idx[io + i] = gi[i] + vo;
    vo += n; io += gi.length;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(val, 2));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}
function boxGeo(w, h, d, x, y, z, rx, ry, rz) { const g = new THREE.BoxGeometry(w, h, d); if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); if (rz) g.rotateZ(rz); g.translate(x || 0, y || 0, z || 0); return g; }
function cylGeo(rt, rb, h, seg, x, y, z, rx, ry, rz) { const g = new THREE.CylinderGeometry(rt, rb, h, seg || 12); if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); if (rz) g.rotateZ(rz); g.translate(x || 0, y || 0, z || 0); return g; }
const C = (hex) => new THREE.Color(hex).convertSRGBToLinear();
// tapered prism (cabin / greenhouse): bottom w x l at y0, top wt x lt at y0+h, centred at z=zc
function trapGeo(wb, lb, wt, lt, h, y0, zc) {
  const B = [[-wb / 2, y0, zc - lb / 2], [wb / 2, y0, zc - lb / 2], [wb / 2, y0, zc + lb / 2], [-wb / 2, y0, zc + lb / 2]];
  const T = [[-wt / 2, y0 + h, zc - lt / 2], [wt / 2, y0 + h, zc - lt / 2], [wt / 2, y0 + h, zc + lt / 2], [-wt / 2, y0 + h, zc + lt / 2]];
  const quads = [
    [B[0], B[1], T[1], T[0]], [B[2], B[3], T[3], T[2]], [B[3], B[0], T[0], T[3]], [B[1], B[2], T[2], T[1]], [T[3], T[2], T[1], T[0]],
  ];
  const pos = [], nor = [], uv = [], idx = [];
  const cy = y0 + h / 2;
  for (let q of quads) {
    let [a, b, c, d] = q;
    let ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    let vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const fx = (a[0] + b[0] + c[0] + d[0]) / 4, fy = (a[1] + b[1] + c[1] + d[1]) / 4, fz = (a[2] + b[2] + c[2] + d[2]) / 4;
    if (nx * fx + ny * (fy - cy) + nz * (fz - zc) < 0) { const t = b; b = d; d = t; nx = -nx; ny = -ny; nz = -nz; }
    const base = pos.length / 3;
    for (const p of [a, b, c, d]) { pos.push(p[0], p[1], p[2]); nor.push(nx, ny, nz); uv.push(0, 0); }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nor), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(idx);
  return g;
}

function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'); draw(x, w, h);
  const t = new THREE.CanvasTexture(c);
  t.encoding = THREE.sRGBEncoding;
  try { t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); } catch (e) {}
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}

// ===================================================================== GLOBAL MATERIALS
const glowTex = canvasTex(128, 128, (x, w, h) => {
  const g = x.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.fillStyle = g; x.fillRect(0, 0, w, h);
});
const asphaltTex = canvasTex(128, 128, (x, w, h) => {
  x.fillStyle = '#d8d8d8'; x.fillRect(0, 0, w, h);
  const r = rng(44);
  for (let i = 0; i < 2600; i++) {
    const v = 150 + Math.floor(r() * 100);
    x.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',0.35)';
    x.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2);
  }
}, [3, 20]);
const groundTex = canvasTex(128, 128, (x, w, h) => {
  x.fillStyle = '#cfcfcf'; x.fillRect(0, 0, w, h);
  const r = rng(77);
  for (let i = 0; i < 1800; i++) {
    const v = 165 + Math.floor(r() * 85);
    x.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',0.45)';
    const s = 1 + r() * 3;
    x.fillRect(r() * w, r() * h, s, s);
  }
}, [60, 60]);

const MAT = {
  road: new THREE.MeshStandardMaterial({ map: asphaltTex, color: C(0x3d4047), roughness: 0.82, metalness: 0.08, envMapIntensity: 0.5 }),
  ground: new THREE.MeshStandardMaterial({ map: groundTex, color: C(0x4a8a44), roughness: 1.0, metalness: 0 }),
  markings: new THREE.MeshStandardMaterial({ color: C(0xf2f4f6), roughness: 0.55, metalness: 0.05, emissive: C(0x222222), emissiveIntensity: 0.25 }),
  rail: new THREE.MeshStandardMaterial({ color: C(0xb9c2cc), roughness: 0.32, metalness: 0.88, envMapIntensity: 1.0 }),
  lampPole: new THREE.MeshStandardMaterial({ color: C(0x6c7580), roughness: 0.45, metalness: 0.75 }),
  lampHead: new THREE.MeshStandardMaterial({ color: C(0xfff1c9), emissive: C(0xffd27a), emissiveIntensity: 0.1, roughness: 0.4 }),
  glow: new THREE.SpriteMaterial({ map: glowTex, color: 0xffd27a, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false }),
  carBlack: new THREE.MeshStandardMaterial({ color: C(0x15181d), roughness: 0.55, metalness: 0.35 }),
  carGlass: new THREE.MeshStandardMaterial({ color: C(0x15293f), roughness: 0.07, metalness: 0.88, envMapIntensity: 1.0 }),
  carHead: new THREE.MeshStandardMaterial({ color: C(0xfff8e6), emissive: C(0xfff1c9), emissiveIntensity: 1.0, roughness: 0.3 }),
  carTail: new THREE.MeshStandardMaterial({ color: C(0xff3b30), emissive: C(0xff1a12), emissiveIntensity: 1.3, roughness: 0.35 }),
  wheel: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.55 }),
  coin: new THREE.MeshStandardMaterial({ color: C(0xffcf3a), emissive: C(0xffa600), emissiveIntensity: 0.5, metalness: 0.95, roughness: 0.18 }),
  roofDark: new THREE.MeshStandardMaterial({ color: C(0x2b3038), roughness: 0.8, metalness: 0.2 }),
  signYellow: new THREE.MeshStandardMaterial({ color: C(0xffe08a), emissive: C(0xffc233), emissiveIntensity: 0.6, roughness: 0.4 }),
};
const MATS = { building: [], billboard: [] };
if (envTex) {
  MAT.road.envMap = envTex; MAT.rail.envMap = envTex; MAT.wheel.envMap = envTex;
  MAT.coin.envMap = envTex; MAT.lampPole.envMap = envTex; MAT.carGlass.envMap = envTex;
  MAT.carBlack.envMap = envTex;
}
const CAR_MATS = [];

// ===================================================================== SKY
function makeSky() {
  const geo = new THREE.SphereGeometry(900, 32, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x0c55c9) }, horColor: { value: new THREE.Color(0x9ed3ff) },
      sunColor: { value: new THREE.Color(0xfff3d6) }, sunDir: { value: new THREE.Vector3(0.4, 0.5, -0.5).normalize() },
      sunDisc: { value: 1 },
    },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: [
      'uniform vec3 topColor; uniform vec3 horColor; uniform vec3 sunColor; uniform vec3 sunDir; uniform float sunDisc; varying vec3 vDir;',
      'void main(){',
      '  vec3 d = normalize(vDir);',
      '  float h = clamp(d.y, 0.0, 1.0);',
      '  vec3 col = mix(horColor, topColor, pow(h, 0.55));',
      '  if (d.y < 0.0) col = horColor * 0.92;',
      '  float s = max(dot(d, normalize(sunDir)), 0.0);',
      '  col += sunColor * (pow(s, 120.0) * 1.3 + pow(s, 10.0) * 0.30) * sunDisc;',
      '  gl_FragColor = vec4(col, 1.0);',
      '}'
    ].join('\n'),
  });
  const m = new THREE.Mesh(geo, mat); m.renderOrder = -10; m.frustumCulled = false;
  m.userData.mat = mat;
  return m;
}

// ===================================================================== CAR GEOMETRY
function buildCarGeos(style) {
  const b = [], k = [], g = [], h = [], t = [];
  const B = (arr) => b.push(boxGeo(...arr));
  const K = (arr) => k.push(boxGeo(...arr));
  const G = (arr) => g.push(boxGeo(...arr));
  const H = (arr) => h.push(boxGeo(...arr));
  const T = (arr) => t.push(boxGeo(...arr));
  const GL = (arr) => g.push(trapGeo(...arr));
  if (style === 'sedan' || style === 'taxi') {
    B([1.86, 0.5, 4.5, 0, 0.62, 0]);
    B([1.76, 0.12, 1.35, 0, 0.9, -1.55]);
    B([1.76, 0.12, 0.85, 0, 0.9, 1.8]);
    B([1.4, 0.07, 1.42, 0, 1.57, 0.15]);
    GL([1.78, 2.75, 1.36, 1.32, 0.56, 1.0, 0.15]);
    for (const sx of [-0.79, 0.79]) { B([0.05, 0.55, 0.11, sx, 1.28, 0.15]); B([0.05, 0.5, 0.1, sx, 1.26, -0.78]); }
    K([1.9, 0.26, 0.24, 0, 0.44, -2.26]); K([1.9, 0.26, 0.24, 0, 0.44, 2.26]);
    K([1.02, 0.2, 0.06, 0, 0.68, -2.27]);
    for (const sx of [-0.93, 0.93]) { K([0.05, 0.12, 2.3, sx, 0.37, 0]); K([0.2, 0.09, 0.13, sx > 0 ? 1.01 : -1.01, 1.06, -0.78]); }
    for (const sx of [-0.6, 0.6]) { H([0.46, 0.12, 0.07, sx, 0.76, -2.27]); T([0.52, 0.11, 0.07, sx, 0.78, 2.27]); }
    if (style === 'taxi') H([0.56, 0.15, 0.24, 0, 1.73, 0.2]);
  } else if (style === 'sport') {
    B([1.98, 0.42, 4.6, 0, 0.58, 0]);
    B([1.86, 0.1, 1.5, 0, 0.83, -1.58]);
    B([1.86, 0.1, 0.75, 0, 0.83, 1.95]);
    B([1.38, 0.07, 1.0, 0, 1.34, 0.32]);
    GL([1.8, 2.15, 1.34, 0.98, 0.46, 0.86, 0.32]);
    B([1.78, 0.06, 0.36, 0, 1.02, 2.2]);
    for (const sx of [-0.62, 0.62]) B([0.08, 0.26, 0.1, sx, 0.9, 2.14]);
    for (const sx of [-0.8, 0.8]) { B([0.05, 0.44, 0.11, sx, 1.08, -0.4]); B([0.05, 0.4, 0.1, sx, 1.06, 0.4]); }
    K([1.96, 0.14, 0.3, 0, 0.34, -2.32]); K([1.96, 0.18, 0.26, 0, 0.36, 2.32]);
    K([1.18, 0.14, 0.06, 0, 0.58, -2.27]);
    for (const sx of [-0.98, 0.98]) { K([0.06, 0.1, 2.6, sx, 0.32, 0]); K([0.2, 0.08, 0.13, sx > 0 ? 1.05 : -1.05, 0.97, -0.72]); }
    for (const sx of [-0.62, 0.62]) { H([0.52, 0.09, 0.07, sx, 0.7, -2.31]); T([0.58, 0.09, 0.07, sx, 0.74, 2.31]); }
  } else if (style === 'suv') {
    B([1.96, 0.64, 4.7, 0, 0.78, 0]);
    B([1.84, 0.12, 1.15, 0, 1.14, -1.75]);
    B([1.54, 0.09, 2.62, 0, 1.73, 0.3]);
    GL([1.84, 3.45, 1.5, 2.6, 0.6, 1.1, 0.3]);
    for (const sx of [-0.82, 0.82]) { B([0.05, 0.58, 0.12, sx, 1.4, -0.55]); B([0.05, 0.58, 0.12, sx, 1.4, 0.45]); B([0.05, 0.58, 0.12, sx, 1.4, 1.45]); K([0.05, 0.05, 2.3, sx * 0.72, 1.82, 0.3]); }
    K([1.98, 0.3, 0.26, 0, 0.46, -2.36]); K([1.98, 0.3, 0.26, 0, 0.46, 2.36]);
    K([1.08, 0.26, 0.06, 0, 0.9, -2.34]);
    for (const sx of [-0.95, 0.95]) { K([0.06, 0.18, 3.0, sx, 0.42, 0]); K([0.2, 0.1, 0.14, sx > 0 ? 1.05 : -1.05, 1.26, -0.8]); }
    for (const sx of [-0.64, 0.64]) H([0.48, 0.15, 0.07, sx, 0.98, -2.33]);
    for (const sx of [-0.74, 0.74]) T([0.36, 0.28, 0.07, sx, 1.06, 2.34]);
  } else if (style === 'pickup') {
    B([1.94, 0.6, 5.0, 0, 0.76, 0]);
    B([1.84, 0.12, 1.3, 0, 1.11, -1.8]);
    B([1.52, 0.08, 1.32, 0, 1.65, -0.5]);
    GL([1.82, 1.95, 1.48, 1.28, 0.56, 1.07, -0.5]);
    for (const sx of [-0.82, 0.82]) { B([0.05, 0.54, 0.12, sx, 1.34, -0.5]); B([0.05, 0.5, 0.1, sx, 1.32, -1.05]); }
    B([0.12, 0.36, 2.1, -0.88, 1.24, 1.35]); B([0.12, 0.36, 2.1, 0.88, 1.24, 1.35]); B([1.8, 0.36, 0.1, 0, 1.24, 2.42]);
    K([1.66, 0.05, 2.1, 0, 1.08, 1.35]);
    K([1.96, 0.3, 0.26, 0, 0.46, -2.48]); K([1.96, 0.3, 0.26, 0, 0.46, 2.5]);
    K([1.2, 0.3, 0.06, 0, 0.9, -2.46]);
    for (const sx of [-0.95, 0.95]) { K([0.06, 0.16, 2.8, sx, 0.4, 0]); K([0.22, 0.11, 0.14, sx > 0 ? 1.05 : -1.05, 1.26, -0.95]); }
    for (const sx of [-0.64, 0.64]) H([0.44, 0.15, 0.07, sx, 0.97, -2.47]);
    for (const sx of [-0.76, 0.76]) T([0.32, 0.22, 0.07, sx, 1.04, 2.49]);
  }
  return { body: mergeGeos(b), black: mergeGeos(k), glass: mergeGeos(g), head: mergeGeos(h), tail: mergeGeos(t) };
}

const WHEEL_DIMS = {
  sedan: { r: 0.34, t: 1.02, zf: -1.38, zr: 1.38 },
  taxi: { r: 0.34, t: 1.02, zf: -1.38, zr: 1.38 },
  sport: { r: 0.35, t: 1.08, zf: -1.42, zr: 1.42 },
  suv: { r: 0.41, t: 1.07, zf: -1.42, zr: 1.42 },
  pickup: { r: 0.41, t: 1.06, zf: -1.52, zr: 1.52 },
};
const CAR_GEO = {}, WHEEL_GEO = {};
(function buildCarCache() {
  const styles = ['sedan', 'taxi', 'sport', 'suv', 'pickup'];
  for (const st of styles) {
    CAR_GEO[st] = buildCarGeos(st);
    const w = WHEEL_DIMS[st];
    const parts = [];
    const tire = new THREE.CylinderGeometry(w.r, w.r, 0.26, 20); tire.rotateZ(Math.PI / 2);
    parts.push({ g: tire, color: 0x14161a });
    const rim = new THREE.CylinderGeometry(w.r * 0.62, w.r * 0.62, 0.275, 16); rim.rotateZ(Math.PI / 2);
    parts.push({ g: rim, color: 0xc8ccd2 });
    for (let i = 0; i < 5; i++) {
      const sp = new THREE.BoxGeometry(0.29, w.r * 1.18, 0.09); sp.rotateX(i * Math.PI / 5);
      parts.push({ g: sp, color: 0x2a2f36 });
    }
    WHEEL_GEO[st] = mergeColored(parts);
  }
})();

function createCar(spec, isPlayer) {
  const style = CAR_GEO[spec.style] ? spec.style : 'sedan';
  const geos = CAR_GEO[style];
  const root = new THREE.Group();
  const chassis = new THREE.Group(); root.add(chassis);
  const bodyMat = new THREE.MeshStandardMaterial({ color: C(spec.color !== undefined ? spec.color : 0xd3dae4), metalness: 0.72, roughness: 0.3, envMapIntensity: 1.15 });
  if (envTex) bodyMat.envMap = envTex;
  const body = new THREE.Mesh(geos.body, bodyMat); body.castShadow = true; chassis.add(body);
  chassis.add(new THREE.Mesh(geos.black, MAT.carBlack));
  chassis.add(new THREE.Mesh(geos.glass, MAT.carGlass));
  const headMat = MAT.carHead.clone(); chassis.add(new THREE.Mesh(geos.head, headMat));
  const tailMat = MAT.carTail.clone(); chassis.add(new THREE.Mesh(geos.tail, tailMat));
  CAR_MATS.push({ headMat, tailMat });

  const w = WHEEL_DIMS[style];
  const wheels = [];
  const mk = (x, z, front) => {
    const grp = new THREE.Group(); grp.position.set(x, w.r, z);
    const mesh = new THREE.Mesh(WHEEL_GEO[style], MAT.wheel); mesh.castShadow = true; grp.add(mesh);
    root.add(grp); wheels.push({ g: grp, m: mesh, front });
  };
  mk(-w.t, w.zf, true); mk(w.t, w.zf, true); mk(-w.t, w.zr, false); mk(w.t, w.zr, false);

  const ud = { wheels, headMat, tailMat, bodyMat, chassis, style, isPlayer, tailGlow: [] };
  if (isPlayer) {
    ud.hl = [];
    for (const sx of [-0.6, 0.6]) {
      const sp = new THREE.SpotLight(0xfff1d0, 0, 95, 0.5, 0.55, 1.1);
      sp.position.set(sx, 0.85, -2.2);
      sp.target.position.set(sx * 0.7, 0.0, -34);
      root.add(sp); root.add(sp.target); ud.hl.push(sp);
    }
    for (const sx of [-0.6, 0.6]) {
      const gm = new THREE.SpriteMaterial({ map: glowTex, color: 0xff2a1a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
      const s = new THREE.Sprite(gm); s.position.set(sx, 0.82, 2.36); s.scale.set(1.1, 0.8, 1); root.add(s); ud.tailGlow.push(gm);
    }
  }
  root.userData = ud;
  return root;
}

// ===================================================================== WORLD (game scene)
const gameScene = new THREE.Scene();
const gameCam = new THREE.PerspectiveCamera(60, 1, 0.1, 2200);
gameCam.position.set(-1.75, 3.1, 7.2);

const sky = makeSky(); gameScene.add(sky);
const skyMat = sky.userData.mat;

// stars
const starGeo = new THREE.BufferGeometry();
(function () {
  const n = 420, arr = new Float32Array(n * 3), r = rng(1234);
  for (let i = 0; i < n; i++) {
    const th = r() * Math.PI * 2, ph = Math.acos(r() * 0.95 + 0.05);
    arr[i * 3] = 820 * Math.sin(ph) * Math.cos(th); arr[i * 3 + 1] = 820 * Math.cos(ph); arr[i * 3 + 2] = 820 * Math.sin(ph) * Math.sin(th);
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
})();
const starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0.9, depthWrite: false, fog: false });
const stars = new THREE.Points(starGeo, starMat); stars.frustumCulled = false; stars.visible = false; gameScene.add(stars);

const hemi = new THREE.HemisphereLight(0xbfdfff, 0x54613f, 0.78); gameScene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff3d6, 2.6);
sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -42; sun.shadow.camera.right = 42; sun.shadow.camera.top = 42; sun.shadow.camera.bottom = -42;
sun.shadow.camera.near = 10; sun.shadow.camera.far = 420; sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.03;
sun.shadow.camera.updateProjectionMatrix();
const sunTarget = new THREE.Object3D(); gameScene.add(sunTarget); sun.target = sunTarget; gameScene.add(sun);

// ground
const GROUND_TILE = 1400 / 60;
const ground = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), MAT.ground);
ground.rotation.x = -Math.PI / 2; ground.position.y = -0.06; ground.receiveShadow = true; gameScene.add(ground);

// ---------------- chunk geometry (shared)
const CHUNK_LEN = 100, N_CHUNKS = 8;
const GEO = {};
GEO.chunkRoad = new THREE.BoxGeometry(15, 0.1, CHUNK_LEN); GEO.chunkRoad.translate(0, -0.05, 0);
(function () {
  const marks = [];
  for (const sx of [-6.5, 6.5]) marks.push(boxGeo(0.18, 0.02, CHUNK_LEN, sx, 0.021, 0));
  for (const lx of [-3.5, 0, 3.5]) for (let k = 0; k < 3; k++) marks.push(boxGeo(0.16, 0.02, 5.5, lx, 0.02, 50 - (12 + k * 33.3)));
  GEO.chunkMarkings = mergeGeos(marks);
  const rails = [];
  for (const sx of [-7.5, 7.5]) {
    rails.push(boxGeo(0.12, 0.3, CHUNK_LEN, sx, 0.72, 0));
    rails.push(boxGeo(0.08, 0.2, CHUNK_LEN, sx, 0.42, 0));
    for (let k = 0; k < 4; k++) rails.push(boxGeo(0.12, 0.86, 0.12, sx, 0.43, 50 - (12.5 + k * 25)));
  }
  GEO.chunkRails = mergeGeos(rails);
})();

// ---------------- scenery prototypes
const PROTOS = {};
function initProtos() {
  const treeTrunk = cylGeo(0.18, 0.27, 2.5, 8, 0, 1.25, 0);
  PROTOS.trees = [0, 1, 2].map((i) => {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(treeTrunk, MAT.roofDark); g.add(trunk);
    const col = [0x2f6b33, 0x276030, 0x3a7a3a][i];
    const mat = new THREE.MeshStandardMaterial({ color: C(col), roughness: 0.85, flatShading: true });
    const c1 = new THREE.Mesh(new THREE.IcosahedronGeometry(1.75 + i * 0.15, 1), mat); c1.position.y = 3.5; c1.castShadow = true; g.add(c1);
    const c2 = new THREE.Mesh(new THREE.IcosahedronGeometry(1.2, 1), mat); c2.position.set(0.75, 4.5, 0.35); c2.castShadow = true; g.add(c2);
    return g;
  });
  PROTOS.pines = [0, 1].map((i) => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(treeTrunk, MAT.roofDark));
    const mat = new THREE.MeshStandardMaterial({ color: C(0x1f5230), roughness: 0.9, flatShading: true });
    for (let k = 0; k < 3; k++) { const c = new THREE.Mesh(new THREE.ConeGeometry(1.9 - k * 0.45, 2.2, 8), mat); c.position.y = 3.0 + k * 1.15; c.castShadow = true; g.add(c); }
    return g;
  });
  PROTOS.bushes = [0, 1].map((i) => {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.85 - i * 0.15, 1), new THREE.MeshStandardMaterial({ color: C(0x33703a), roughness: 0.9, flatShading: true }));
    m.position.y = 0.55; m.castShadow = true; return m;
  });
  PROTOS.rocks = [0, 1].map((i) => {
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(1.0 + i * 0.4, 0), new THREE.MeshStandardMaterial({ color: C(0x77736c), roughness: 0.95, flatShading: true }));
    m.position.y = 0.55; m.scale.set(1, 0.7, 1.1); m.castShadow = true; return m;
  });
  // buildings
  PROTOS.buildings = [];
  const sizes = [[10, 18, 12], [14, 30, 14], [9, 12, 10], [16, 42, 16], [12, 24, 12], [18, 14, 12]];
  const bcol = ['#3b4a63', '#4a4f5c', '#5a4f48', '#3f5560', '#4b4458', '#56606e'];
  sizes.forEach((sz, i) => {
    const [w, h, d] = sz;
    const r = rng(900 + i * 37);
    const cols = Math.max(3, Math.floor(w / 2.4)), rows = Math.max(3, Math.floor(h / 3.2));
    const lit = [];
    for (let a = 0; a < cols; a++) for (let b = 0; b < rows; b++) lit.push(r() < 0.45);
    const drawWin = (x, cw, ch, emissiveOnly) => {
      if (!emissiveOnly) { x.fillStyle = bcol[i]; x.fillRect(0, 0, cw, ch); }
      else { x.fillStyle = '#000'; x.fillRect(0, 0, cw, ch); }
      const cwCell = cw / cols, chCell = ch / rows;
      for (let a = 0; a < cols; a++) for (let b = 0; b < rows; b++) {
        const on = lit[b * cols + a];
        x.fillStyle = emissiveOnly ? (on ? (r() < 0.5 ? '#ffd98a' : '#cfe4ff') : '#000') : (on ? '#ffe3a3' : '#17212e');
        x.fillRect(a * cwCell + cwCell * 0.22, b * chCell + chCell * 0.24, cwCell * 0.56, chCell * 0.5);
      }
    };
    const tex = canvasTex(128, 256, (x, cw, ch) => { drawWin(x, cw, ch, false); });
    const emi = canvasTex(128, 256, (x, cw, ch) => { const rr = rng(900 + i * 37); const lit2 = []; for (let a = 0; a < cols; a++) for (let b = 0; b < rows; b++) lit2.push(rr() < 0.45); const cwCell = cw / cols, chCell = ch / rows; x.fillStyle = '#000'; x.fillRect(0, 0, cw, ch); for (let a = 0; a < cols; a++) for (let b = 0; b < rows; b++) { if (lit2[b * cols + a]) { x.fillStyle = rr() < 0.5 ? '#ffd98a' : '#cfe4ff'; x.fillRect(a * cwCell + cwCell * 0.22, b * chCell + chCell * 0.24, cwCell * 0.56, chCell * 0.5); } } });
    const mat = new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: emi, emissiveIntensity: 0.06, roughness: 0.85, metalness: 0.05 });
    MATS.building.push(mat);
    const grp = new THREE.Group();
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); mesh.position.y = h / 2; mesh.castShadow = true; grp.add(mesh);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(w * 0.35, 1.8, d * 0.35), MAT.roofDark); roof.position.set(w * 0.15, h + 0.9, -d * 0.1); grp.add(roof);
    grp.userData = { w, h, d };
    PROTOS.buildings.push(grp);
  });
  // billboards
  const bbTexts = [
    ['HMDTEAM', 'DRIVE 3D', '#0b2a6b', '#22d3ee'],
    ['قيادة بدون إنترنت', 'HmdTeam Drive 3D', '#3b0b5c', '#57ffb0'],
    ['الطريق السريع', 'بغداد — 10 كم', '#5c1a0b', '#ffd24d'],
  ];
  PROTOS.billboards = bbTexts.map(([l1, l2, c1, c2]) => {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(boxGeo(0.22, 4.6, 0.22, 0, 2.3, 0), MAT.lampPole); g.add(pole);
    const tex = canvasTex(256, 96, (x, w, h) => {
      const gr = x.createLinearGradient(0, 0, w, h); gr.addColorStop(0, c1); gr.addColorStop(1, '#05070d');
      x.fillStyle = gr; x.fillRect(0, 0, w, h);
      x.strokeStyle = c2; x.lineWidth = 4; x.strokeRect(3, 3, w - 6, h - 6);
      x.fillStyle = '#ffffff'; x.textAlign = 'center'; x.font = 'bold 30px Tahoma, sans-serif'; x.fillText(l2, w / 2, 42);
      x.fillStyle = c2; x.font = 'bold 22px Tahoma, sans-serif'; x.fillText(l1, w / 2, 76);
    });
    const mat = new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.25, roughness: 0.7 });
    MATS.billboard.push(mat);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(6.4, 2.4, 0.18), mat); panel.position.y = 5.6; panel.castShadow = true; g.add(panel);
    return g;
  });
  // street lamp (arm points to -X for right side)
  (function () {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(mergeGeos([cylGeo(0.09, 0.13, 7, 8, 0, 3.5, 0), boxGeo(2.2, 0.1, 0.12, -1.0, 6.95, 0)]), MAT.lampPole);
    pole.castShadow = true; g.add(pole);
    const head = new THREE.Mesh(boxGeo(0.8, 0.12, 0.42, -1.9, 6.9, 0), MAT.lampHead); g.add(head);
    const glow = new THREE.Sprite(MAT.glow); glow.position.set(-1.9, 6.75, 0); glow.scale.set(6.5, 4.5, 1); g.add(glow);
    PROTOS.lamp = g;
  })();
}

// ---------------- chunks
const chunks = [];
for (let i = 0; i < N_CHUNKS; i++) { const g = new THREE.Group(); gameScene.add(g); chunks.push(g); }
let currentSeed = 101, currentScenery = 'rural', maxChunkIdx = N_CHUNKS - 1;

function addScenery(chunk, proto, x, z, s, ry) {
  const m = proto.clone(true);
  m.position.set(x, 0, z);
  if (ry) m.rotation.y = ry;
  const sc = s || 1;
  m.scale.set(sc, sc, sc);
  chunk.add(m);
  return m;
}
function rebuildChunk(chunk, idx) {
  chunk.userData.idx = idx;
  chunk.position.z = -(idx * CHUNK_LEN + CHUNK_LEN / 2);
  for (let i = chunk.children.length - 1; i >= 0; i--) chunk.remove(chunk.children[i]);
  const road = new THREE.Mesh(GEO.chunkRoad, MAT.road); road.receiveShadow = true; chunk.add(road);
  chunk.add(new THREE.Mesh(GEO.chunkMarkings, MAT.markings));
  chunk.add(new THREE.Mesh(GEO.chunkRails, MAT.rail));
  const r = rng(hashInt(idx + 17, currentSeed));
  const lz = (t) => 50 - t * 100;
  const sc = currentScenery;

  // lamps
  if (sc === 'highway' || sc === 'city' || sc === 'baghdad') {
    for (let k = 0; k < 2; k++) {
      const right = (idx + k) % 2 === 0;
      const lamp = PROTOS.lamp.clone(true);
      lamp.position.set(right ? 9.4 : -9.4, 0, lz(k === 0 ? 0.25 : 0.75));
      if (!right) lamp.rotation.y = Math.PI;
      chunk.add(lamp);
    }
  } else if (sc === 'rural' || sc === 'mountain' || sc === 'desert') {
    if (r() < 0.5) {
      const right = r() < 0.5;
      const lamp = PROTOS.lamp.clone(true);
      lamp.position.set(right ? 9.6 : -9.6, 0, lz(r()));
      if (!right) lamp.rotation.y = Math.PI;
      chunk.add(lamp);
    }
  }
  // scenery per theme
  if (sc === 'rural') {
    for (let k = 0; k < 5; k++) {
      const side = r() < 0.5 ? -1 : 1;
      addScenery(chunk, PROTOS.trees[Math.floor(r() * 3)], side * (11.5 + r() * 18), lz(r()), 0.85 + r() * 0.75, r() * 6.28);
    }
    for (let k = 0; k < 3; k++) { const side = r() < 0.5 ? -1 : 1; addScenery(chunk, PROTOS.bushes[Math.floor(r() * 2)], side * (9.6 + r() * 5), lz(r()), 0.8 + r() * 0.6, r() * 6.28); }
  } else if (sc === 'highway') {
    for (let k = 0; k < 2; k++) { const side = r() < 0.5 ? -1 : 1; addScenery(chunk, PROTOS.trees[Math.floor(r() * 3)], side * (15 + r() * 16), lz(r()), 0.9 + r() * 0.6, r() * 6.28); }
    if (r() < 0.5) { const side = r() < 0.5 ? -1 : 1; addScenery(chunk, PROTOS.billboards[Math.floor(r() * 3)], side * 11.6, lz(r()), 1, side > 0 ? -0.18 : 0.18); }
  } else if (sc === 'city' || sc === 'baghdad') {
    for (const side of [-1, 1]) {
      for (let k = 0; k < 2; k++) {
        const proto = PROTOS.buildings[Math.floor(r() * PROTOS.buildings.length)];
        const m = addScenery(chunk, proto, side * (14.5 + r() * 13), lz((k + r() * 0.7) / 2), 0.8 + r() * 0.55, (r() * 0.3 - 0.15) + (side > 0 ? 0 : Math.PI));
        m.position.y = 0;
      }
    }
    for (let k = 0; k < 2; k++) { const side = r() < 0.5 ? -1 : 1; addScenery(chunk, PROTOS.trees[Math.floor(r() * 3)], side * (10.5 + r() * 2.5), lz(r()), 0.65 + r() * 0.35, r() * 6.28); }
    if (r() < 0.35) { const side = r() < 0.5 ? -1 : 1; addScenery(chunk, PROTOS.billboards[Math.floor(r() * 3)], side * 11.4, lz(r()), 1, side > 0 ? -0.18 : 0.18); }
  } else if (sc === 'mountain') {
    for (let k = 0; k < 6; k++) { const side = r() < 0.5 ? -1 : 1; addScenery(chunk, PROTOS.pines[Math.floor(r() * 2)], side * (11.5 + r() * 18), lz(r()), 0.85 + r() * 0.7, r() * 6.28); }
    for (let k = 0; k < 3; k++) { const side = r() < 0.5 ? -1 : 1; addScenery(chunk, PROTOS.rocks[Math.floor(r() * 2)], side * (10 + r() * 10), lz(r()), 0.7 + r() * 0.9, r() * 6.28); }
  } else if (sc === 'desert') {
    for (let k = 0; k < 4; k++) { const side = r() < 0.5 ? -1 : 1; addScenery(chunk, PROTOS.rocks[Math.floor(r() * 2)], side * (10.5 + r() * 16), lz(r()), 0.8 + r() * 1.0, r() * 6.28); }
    for (let k = 0; k < 3; k++) { const side = r() < 0.5 ? -1 : 1; addScenery(chunk, PROTOS.bushes[Math.floor(r() * 2)], side * (10 + r() * 8), lz(r()), 0.7 + r() * 0.5, r() * 6.28); }
    if (r() < 0.4) { const side = r() < 0.5 ? -1 : 1; addScenery(chunk, PROTOS.billboards[Math.floor(r() * 3)], side * 11.4, lz(r()), 1, side > 0 ? -0.18 : 0.18); }
  }
}

// ---------------- finish gate
let gate = null;
function makeGate() {
  const g = new THREE.Group();
  const pillarMat = MAT.rail;
  for (const sx of [-6.9, 6.9]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.5, 7.4, 0.5), pillarMat); p.position.set(sx, 3.7, 0); p.castShadow = true; g.add(p);
    const neon = new THREE.Mesh(new THREE.BoxGeometry(0.1, 7.0, 0.56), new THREE.MeshStandardMaterial({ color: C(0x3ee6ff), emissive: C(0x3ee6ff), emissiveIntensity: 1.6 }));
    neon.position.set(sx - Math.sign(sx) * 0.28, 3.7, 0); g.add(neon);
  }
  const tex = canvasTex(512, 96, (x, w, h) => {
    const c = 16, rh = 2, cw = w / c, chh = h / rh;
    for (let a = 0; a < c; a++) for (let b = 0; b < rh; b++) { x.fillStyle = (a + b) % 2 ? '#111' : '#f4f4f4'; x.fillRect(a * cw, b * chh, cw, chh); }
    x.fillStyle = 'rgba(5,10,25,0.78)'; x.fillRect(w * 0.22, 10, w * 0.56, h - 20);
    x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '900 46px Tahoma, sans-serif';
    x.fillText('FINISH', w / 2, h / 2 + 2);
  });
  const bannerMat = new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.55, roughness: 0.6 });
  const banner = new THREE.Mesh(new THREE.BoxGeometry(14.4, 1.9, 0.32), bannerMat); banner.position.set(0, 6.5, 0); g.add(banner);
  // checkered strip on the road
  const stripTex = canvasTex(256, 32, (x, w, h) => {
    const c = 16, cw = w / c, chh = h / 2;
    for (let a = 0; a < c; a++) for (let b = 0; b < 2; b++) { x.fillStyle = (a + b) % 2 ? '#101010' : '#f0f0f0'; x.fillRect(a * cw, b * chh, cw, chh); }
  });
  const strip = new THREE.Mesh(new THREE.PlaneGeometry(14.4, 1.8), new THREE.MeshStandardMaterial({ map: stripTex, roughness: 0.7 }));
  strip.rotation.x = -Math.PI / 2; strip.position.set(0, 0.045, 0); g.add(strip);
  return g;
}

// ---------------- traffic pool
const TRAFFIC_COLORS = [0x9aa3ad, 0x2c3e50, 0xb03a2e, 0x2e7d32, 0xdfe6ee, 0x1f4e79, 0x6d4c41, 0xf2c230, 0x8e9aa8, 0x7a1f2b];
const TRAFFIC_STYLES = ['sedan', 'suv', 'pickup', 'taxi', 'sedan', 'sport', 'suv', 'sedan', 'pickup', 'sport', 'taxi', 'sedan'];
const TRAFFIC_POOL = [];
function initTraffic() {
  for (let i = 0; i < 12; i++) {
    const car = createCar({ style: TRAFFIC_STYLES[i % TRAFFIC_STYLES.length], color: TRAFFIC_COLORS[i % TRAFFIC_COLORS.length] }, false);
    car.visible = false;
    car.userData.active = false; car.userData.x = 0; car.userData.z = 0; car.userData.speed = 0; car.userData.passed = false;
    gameScene.add(car); TRAFFIC_POOL.push(car);
  }
}

// ---------------- coins pool
const COIN_GEO = new THREE.TorusGeometry(0.42, 0.14, 10, 24);
const COIN_POOL = [];
function initCoins() {
  for (let i = 0; i < 22; i++) {
    const m = new THREE.Mesh(COIN_GEO, MAT.coin);
    m.visible = false; gameScene.add(m);
    COIN_POOL.push({ m, active: false });
  }
}

// ---------------- rain
const RAIN_N = 700;
const rainPos = new Float32Array(RAIN_N * 6);
const rainGroup = new THREE.Group();
const rainGeoRef = new THREE.BufferGeometry();
const rainMatRef = new THREE.LineBasicMaterial({ color: 0xbdd7ff, transparent: true, opacity: 0, depthWrite: false });
(function () {
  const r = rng(555);
  for (let i = 0; i < RAIN_N; i++) {
    const x = (r() - 0.5) * 70, y = r() * 26, z = (r() - 0.5) * 90;
    rainPos[i * 6] = x; rainPos[i * 6 + 1] = y; rainPos[i * 6 + 2] = z;
    rainPos[i * 6 + 3] = x - 0.12; rainPos[i * 6 + 4] = y + 0.95; rainPos[i * 6 + 5] = z;
  }
  rainGeoRef.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainLines = new THREE.LineSegments(rainGeoRef, rainMatRef);
  rainLines.frustumCulled = false;
  rainGroup.add(rainLines);
  rainGroup.visible = false;
  gameScene.add(rainGroup);
})();

// ---------------- sparks (crash)
const SPARK_N = 36;
const sparkPos = new Float32Array(SPARK_N * 3);
const sparkVel = new Float32Array(SPARK_N * 3);
const sparkLife = new Float32Array(SPARK_N);
const sparkGeo = new THREE.BufferGeometry();
sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
const sparkMat = new THREE.PointsMaterial({ color: 0xffc066, size: 0.35, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
const sparks = new THREE.Points(sparkGeo, sparkMat); sparks.frustumCulled = false; gameScene.add(sparks);
function spawnSparks(x, y, z, n) {
  for (let i = 0; i < SPARK_N && i < (n || SPARK_N); i++) {
    sparkPos[i * 3] = x + (Math.random() - 0.5) * 1.2; sparkPos[i * 3 + 1] = y + Math.random() * 0.8; sparkPos[i * 3 + 2] = z + (Math.random() - 0.5) * 1.2;
    sparkVel[i * 3] = (Math.random() - 0.5) * 9; sparkVel[i * 3 + 1] = 2 + Math.random() * 7; sparkVel[i * 3 + 2] = (Math.random() - 0.3) * 10;
    sparkLife[i] = 0.4 + Math.random() * 0.5;
  }
}
function updateSparks(dt) {
  let any = false;
  for (let i = 0; i < SPARK_N; i++) {
    if (sparkLife[i] > 0) {
      any = true; sparkLife[i] -= dt;
      sparkVel[i * 3 + 1] -= 16 * dt;
      sparkPos[i * 3] += sparkVel[i * 3] * dt; sparkPos[i * 3 + 1] += sparkVel[i * 3 + 1] * dt; sparkPos[i * 3 + 2] += sparkVel[i * 3 + 2] * dt;
      if (sparkLife[i] <= 0) { sparkPos[i * 3 + 1] = -100; }
    }
  }
  sparkGeo.attributes.position.needsUpdate = true;
  sparks.visible = any;
}

// ===================================================================== SHOWROOM
const showScene = new THREE.Scene();
showScene.background = new THREE.Color(0x05070d);
if (envTex) showScene.environment = envTex;
const showCam = new THREE.PerspectiveCamera(42, 1, 0.1, 120);
showCam.position.set(4.5, 2.5, 6.6); showCam.lookAt(0, 0.85, 0);
(function buildShowroom() {
  showScene.add(new THREE.HemisphereLight(0x8fb4ff, 0x0a0f18, 0.5));
  const key = new THREE.SpotLight(0xfff6e8, 3.1, 40, 0.6, 0.65, 1.2); key.position.set(4.5, 8.5, 5.5); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0005; showScene.add(key); showScene.add(key.target); key.target.position.set(0, 0.7, 0);
  const rim1 = new THREE.PointLight(0x3ee6ff, 1.1, 22); rim1.position.set(-5, 2.6, -4); showScene.add(rim1);
  const rim2 = new THREE.PointLight(0xff7a4a, 0.75, 22); rim2.position.set(5.2, 2.0, -4.6); showScene.add(rim2);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(34, 48), new THREE.MeshStandardMaterial({ color: C(0x0b111d), roughness: 0.32, metalness: 0.7, envMapIntensity: 0.7 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; showScene.add(floor);
  const plat = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.6, 0.16, 56), new THREE.MeshStandardMaterial({ color: C(0x16203a), roughness: 0.25, metalness: 0.85, envMapIntensity: 1.0 }));
  plat.position.y = 0.08; plat.receiveShadow = true; showScene.add(plat);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(3.58, 0.045, 10, 80), new THREE.MeshStandardMaterial({ color: C(0x3ee6ff), emissive: C(0x3ee6ff), emissiveIntensity: 1.8 }));
  ring.rotation.x = Math.PI / 2; ring.position.y = 0.17; showScene.add(ring);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(3.1, 0.02, 8, 80), new THREE.MeshStandardMaterial({ color: C(0x57ffb0), emissive: C(0x57ffb0), emissiveIntensity: 1.2 }));
  ring2.rotation.x = Math.PI / 2; ring2.position.y = 0.17; showScene.add(ring2);
})();
let showCar = null;
function refreshShowCar() {
  if (showCar) { showScene.remove(showCar); showCar = null; }
  const spec = CARS.find((c) => c.id === save.car) || CARS[0];
  showCar = createCar(spec, false);
  showCar.position.set(0, 0.16, 0);
  showCar.rotation.y = -2.25;
  showScene.add(showCar);
}

// ===================================================================== AUDIO
const AudioSys = {
  ctx: null, master: null, eng: null, wind: null, rain: null, buf: null,
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') { try { this.ctx.resume(); } catch (e) {} } return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      const c = this.ctx = new AC();
      const master = this.master = c.createGain(); master.gain.value = save.muted ? 0 : 0.85; master.connect(c.destination);
      const g = c.createGain(); g.gain.value = 0;
      const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500; f.Q.value = 1.6;
      const o1 = c.createOscillator(); o1.type = 'sawtooth'; o1.frequency.value = 55;
      const o2 = c.createOscillator(); o2.type = 'square'; o2.frequency.value = 27.5; o2.detune.value = 6;
      const g2 = c.createGain(); g2.gain.value = 0.35;
      o1.connect(f); o2.connect(g2); g2.connect(f); f.connect(g); g.connect(master); o1.start(); o2.start();
      this.eng = { o1, o2, f, g };
      const len = Math.floor(c.sampleRate * 2);
      const buf = this.buf = c.createBuffer(1, len, c.sampleRate);
      const d = buf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      const mkNoise = (type, freq, q) => {
        const src = c.createBufferSource(); src.buffer = buf; src.loop = true;
        const flt = c.createBiquadFilter(); flt.type = type; flt.frequency.value = freq; flt.Q.value = q;
        const gain = c.createGain(); gain.gain.value = 0;
        src.connect(flt); flt.connect(gain); gain.connect(master); src.start();
        return gain;
      };
      this.wind = mkNoise('bandpass', 520, 0.6);
      this.rain = mkNoise('lowpass', 2600, 0.4);
    } catch (e) { this.ctx = null; }
  },
  tick() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    try {
      this.master.gain.setTargetAtTime(save.muted ? 0 : 0.85, t, 0.05);
      const playing = state.mode === 'playing' && !!state.spec && !!this.eng;
      if (playing) {
        const maxV = state.spec.top / 3.6, f = clamp(state.speed / maxV, 0, 1);
        const freq = 48 + 165 * f + (input.gas ? 14 : 0);
        this.eng.o1.frequency.setTargetAtTime(freq, t, 0.04);
        this.eng.o2.frequency.setTargetAtTime(freq * 0.5, t, 0.04);
        this.eng.f.frequency.setTargetAtTime(320 + 1500 * f, t, 0.05);
        const thr = input.gas ? 1 : 0.35;
        this.eng.g.gain.setTargetAtTime(0.05 + 0.09 * thr * (0.5 + 0.5 * f), t, 0.07);
        this.wind.gain.setTargetAtTime(0.015 + 0.16 * f * f, t, 0.08);
        this.rain.gain.setTargetAtTime((state.wx ? state.wx.rain : 0) * 0.16, t, 0.25);
      } else {
        this.eng.g.gain.setTargetAtTime(0.0, t, 0.08);
        this.wind.gain.setTargetAtTime(0.0, t, 0.1);
        this.rain.gain.setTargetAtTime(0.0, t, 0.1);
      }
    } catch (e) {}
  },
  crash() {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime;
    try {
      const src = c.createBufferSource(); src.buffer = this.buf;
      const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(110, t + 0.4);
      const g = c.createGain(); g.gain.setValueAtTime(0.9, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      src.connect(f); f.connect(g); g.connect(this.master); src.start(t); src.stop(t + 0.5);
    } catch (e) {}
  },
  coin() {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime;
    try {
      const o = c.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(880, t); o.frequency.setValueAtTime(1320, t + 0.06);
      const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.2, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      o.connect(g); g.connect(this.master); o.start(t); o.stop(t + 0.2);
    } catch (e) {}
  },
  whoosh() {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime;
    try {
      const src = c.createBufferSource(); src.buffer = this.buf;
      const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.8; f.frequency.setValueAtTime(500, t); f.frequency.exponentialRampToValueAtTime(1900, t + 0.25);
      const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.22, t + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
      src.connect(f); f.connect(g); g.connect(this.master); src.start(t); src.stop(t + 0.32);
    } catch (e) {}
  },
};

// ===================================================================== STATE
const input = { left: false, right: false, gas: false, brake: false };
const state = {
  mode: 'menu', levelIdx: 0, level: null, spec: null, diff: null, wx: null,
  x: -1.75, z: 0, speed: 0, yaw: 0, steer: 0, health: 3, maxHealth: 3,
  score: 0, coins: 0, dist: 0, goal: 3000, time: 0, invuln: 0, shake: 0, topSpeed: 0,
};
let playerCar = null;
let coinCursor = 110, coinN = 0, spawnTimer = 0;
let lastTs = 0;
const lookSmoothed = new THREE.Vector3(-1.75, 1.15, -10);
const tmpV1 = new THREE.Vector3(), tmpV2 = new THREE.Vector3();

// ===================================================================== WEATHER
function applyWeather(wx) {
  gameScene.fog = new THREE.Fog(wx.fogCol, wx.fogNear, wx.fogFar);
  skyMat.uniforms.topColor.value.setHex(wx.skyTop);
  skyMat.uniforms.horColor.value.setHex(wx.skyHor);
  skyMat.uniforms.sunColor.value.setHex(wx.sunCol);
  skyMat.uniforms.sunDir.value.set(wx.sunPos[0], wx.sunPos[1], wx.sunPos[2]).normalize();
  skyMat.uniforms.sunDisc.value = wx.stars > 0.5 ? 0.3 : 1;
  sun.color.setHex(wx.sunCol); sun.intensity = wx.sunI * 0.82;
  hemi.color.setHex(wx.hemiSky); hemi.groundColor.setHex(wx.hemiGnd); hemi.intensity = wx.hemiI * 0.9;
  renderer.toneMappingExposure = wx.exposure;
  const wet = wx.wet > 0.5;
  MAT.road.roughness = wet ? 0.22 : 0.82;
  MAT.road.metalness = wet ? 0.5 : 0.08;
  MAT.road.envMapIntensity = wet ? 1.5 : 0.5;
  MAT.road.color.setHex(wx.road).convertSRGBToLinear();
  MAT.ground.color.setHex(wx.ground).convertSRGBToLinear();
  MAT.lampHead.emissiveIntensity = wx.lamps * 2.4;
  MAT.glow.opacity = Math.min(0.9, wx.lamps * 0.55);
  for (const m of MATS.building) m.emissiveIntensity = wx.night ? 1.15 : (wx.lamps > 0.4 ? 0.4 : 0.06);
  for (const m of MATS.billboard) m.emissiveIntensity = wx.night ? 0.95 : 0.28;
  stars.visible = wx.stars > 0; starMat.opacity = wx.stars * 0.9;
  rainMatRef.opacity = wx.rain > 0 ? 0.42 : 0;
  rainGroup.visible = wx.rain > 0;
  for (const cm of CAR_MATS) {
    cm.headMat.emissiveIntensity = wx.night ? 2.4 : 0.9;
    cm.tailMat.emissiveIntensity = wx.night ? 1.6 : 0.95;
  }
}

// ===================================================================== UI helpers
let toastTimer = 0;
function showToast(text, cls, dur) {
  const el = $('toast'); if (!el) return;
  el.textContent = text; el.className = (cls || '') + ' show';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.className = ''; }, (dur || 1.3) * 1000);
}
function updateHearts() {
  $('hHearts').textContent = '❤️'.repeat(Math.max(0, state.health)) + '🖤'.repeat(Math.max(0, state.maxHealth - state.health));
}
function updateHud() {
  $('hSpeed').textContent = Math.round(state.speed * 3.6);
  $('hScore').textContent = state.score;
  $('hCoins').textContent = state.coins;
  const remain = Math.max(0, state.goal - state.dist);
  $('hRemain').textContent = (remain / 1000).toFixed(1);
  $('hProg').style.width = clamp(state.dist / state.goal * 100, 0, 100) + '%';
  const t = Math.max(0, state.time);
  $('hTime').textContent = Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
}

// ===================================================================== MENU
function renderMenu() {
  const p = $('menuPanel');
  const carsHtml = CARS.map((c) => `<button class="chip ${save.car === c.id ? 'sel' : ''}" data-car="${c.id}"><span class="dot" style="background:${c.colorCss}"></span>${esc(c.name)}<small>${c.top} كم/س • ${esc(c.desc)}</small></button>`).join('');
  const wxHtml = Object.entries(WEATHERS).map(([id, w]) => `<button class="chip ${save.weather === id ? 'sel' : ''}" data-wx="${id}">${w.icon} ${esc(w.name)}</button>`).join('');
  const diffHtml = Object.entries(DIFFS).map(([id, d]) => `<button class="chip ${save.diff === id ? 'sel' : ''}" data-diff="${id}">${esc(d.name)}</button>`).join('');
  const lvlHtml = LEVELS.map((l, i) => {
    const locked = i >= save.unlocked;
    const rec = save.best[i];
    return `<button class="lvl ${i === selectedLevel ? 'sel' : ''}" data-lvl="${i}" ${locked ? 'disabled' : ''}><b>${i + 1}</b>${locked ? '🔒' : esc(l.name)}<br>${l.km} كم${rec && rec.score ? '<br>★ ' + rec.score : ''}</button>`;
  }).join('');
  const bestTotal = Object.values(save.best).reduce((a, b) => Math.max(a, b.score || 0), 0);
  p.innerHTML = `
    <h1>Hmd<span>Team</span> Drive <em>3D</em></h1>
    <p class="sub">قيادة ثلاثية الأبعاد • بدون إنترنت • سيارات وطرق وطقس حقيقي</p>
    <div class="menu-stats"><span>🪙 <b>${save.coins || 0}</b></span><span>أفضل نتيجة <b>${bestTotal}</b></span></div>
    <h2>السيارة</h2>
    <div class="chips">${carsHtml}</div>
    <h2>الطقس</h2>
    <div class="chips">${wxHtml}</div>
    <h2>الصعوبة</h2>
    <div class="chips">${diffHtml}</div>
    <h2>المستوى</h2>
    <div class="lvls">${lvlHtml}</div>
    <button class="bigbtn" id="btnStart">ابدأ الرحلة</button>
    <div class="tips">الجوال: ◀ ▶ للتوجيه — بنزين وفرامل بالأسفل<br>الكمبيوتر: الأسهم أو WASD • مسافة للفرامل • P للإيقاف المؤقت</div>`;
  p.querySelectorAll('[data-car]').forEach((b) => b.addEventListener('click', () => { save.car = b.dataset.car; saveAll(); renderMenu(); refreshShowCar(); }));
  p.querySelectorAll('[data-wx]').forEach((b) => b.addEventListener('click', () => { save.weather = b.dataset.wx; saveAll(); renderMenu(); }));
  p.querySelectorAll('[data-diff]').forEach((b) => b.addEventListener('click', () => { save.diff = b.dataset.diff; saveAll(); renderMenu(); }));
  p.querySelectorAll('[data-lvl]').forEach((b) => b.addEventListener('click', () => {
    selectedLevel = Number(b.dataset.lvl); save.selLevel = selectedLevel; saveAll();
    p.querySelectorAll('[data-lvl]').forEach((x) => x.classList.toggle('sel', x === b));
  }));
  $('btnStart').addEventListener('click', () => { AudioSys.init(); startLevel(selectedLevel); });
}

function renderOver(win, reason) {
  const p = $('overPanel');
  const s = state;
  const timeUsed = Math.max(0, s.level.time - Math.max(0, s.time));
  const mm = Math.floor(timeUsed / 60), ss = Math.floor(timeUsed % 60);
  const hasNext = win && s.levelIdx + 1 < LEVELS.length;
  const best = save.best[s.levelIdx];
  const subtitle = win ? (hasNext ? 'وصلت إلى الوجهة "' + s.level.name + '"' : '"' + s.level.name + '" — أكملت كل المستويات!') : (reason || 'انتهت الرحلة');
  p.innerHTML = `
    <div class="result-emoji">${win ? '🏆' : '💥'}</div>
    <h1 style="font-size:24px">${win ? 'وصلت إلى الوجهة!' : 'انتهت الرحلة'}</h1>
    <p class="sub">${esc(subtitle)}</p>
    <div class="stats">
      <div class="stat"><small>النقاط</small><b>${s.score}</b></div>
      <div class="stat"><small>العملات</small><b>${s.coins}</b></div>
      <div class="stat"><small>المسافة</small><b>${(s.dist / 1000).toFixed(1)} كم</b></div>
      <div class="stat"><small>أعلى سرعة</small><b>${Math.round(s.topSpeed)} كم/س</b></div>
      <div class="stat"><small>الوقت</small><b>${mm}:${String(ss).padStart(2, '0')}</b></div>
      <div class="stat"><small>أفضل نتيجة</small><b>${best ? best.score : 0}</b></div>
    </div>
    ${hasNext ? '<button class="bigbtn" id="btnNext">المستوى التالي: ' + esc(LEVELS[s.levelIdx + 1].name) + '</button>' : ''}
    <button class="bigbtn ${hasNext ? 'alt small' : ''}" id="btnAgain">إعادة المحاولة</button>
    <button class="bigbtn alt small" id="btnMenu">القائمة الرئيسية</button>`;
  if ($('btnNext')) $('btnNext').addEventListener('click', () => startLevel(s.levelIdx + 1));
  $('btnAgain').addEventListener('click', () => startLevel(s.levelIdx));
  $('btnMenu').addEventListener('click', toMenu);
}

// ===================================================================== GAME FLOW
function startLevel(idx) {
  idx = clamp(idx, 0, Math.max(0, (save.unlocked || 1) - 1));
  AudioSys.init();
  const lv = LEVELS[idx];
  state.levelIdx = idx; state.level = lv;
  state.spec = CARS.find((c) => c.id === save.car) || CARS[0];
  state.diff = DIFFS[save.diff] || DIFFS.normal;
  state.wx = WEATHERS[save.weather] || WEATHERS.clear;
  state.time = lv.time; state.goal = lv.km * 1000;
  state.x = -1.75; state.z = 0; state.speed = 0; state.yaw = 0; state.steer = 0;
  state.health = state.diff.hearts; state.maxHealth = state.health;
  state.score = 0; state.coins = 0; state.dist = 0; state.invuln = 0; state.shake = 0; state.topSpeed = 0;
  input.left = input.right = input.gas = input.brake = false;
  document.querySelectorAll('.tb.on').forEach((b) => b.classList.remove('on'));

  if (playerCar) gameScene.remove(playerCar);
  playerCar = createCar(state.spec, true);
  gameScene.add(playerCar);
  playerCar.position.set(state.x, 0, state.z);

  currentSeed = lv.seed; currentScenery = lv.scenery;
  maxChunkIdx = N_CHUNKS - 1;
  for (let i = 0; i < N_CHUNKS; i++) rebuildChunk(chunks[i], i);
  if (gate) gameScene.remove(gate);
  gate = makeGate(); gate.position.z = -state.goal; gameScene.add(gate);

  for (const c of TRAFFIC_POOL) { c.userData.active = false; c.visible = false; }
  for (const c of COIN_POOL) { c.active = false; c.m.visible = false; }
  coinCursor = 110; coinN = 0; spawnTimer = 0;
  for (let i = 0; i < SPARK_N; i++) { sparkLife[i] = 0; sparkPos[i * 3 + 1] = -100; }
  sparkGeo.attributes.position.needsUpdate = true; sparks.visible = false;

  applyWeather(state.wx);
  if (playerCar.userData.hl) {
    const hlOn = state.wx.headlights > 0;
    for (const sp of playerCar.userData.hl) { sp.visible = hlOn; sp.intensity = state.wx.headlights * 1.7; }
  }

  gameCam.position.set(state.x, 3.1, state.z + 7.2);
  lookSmoothed.set(state.x, 1.15, state.z - 10);
  gameCam.fov = 60; gameCam.updateProjectionMatrix();

  $('menu').classList.add('hidden'); $('pause').classList.add('hidden'); $('over').classList.add('hidden');
  $('hud').classList.remove('hidden'); $('controls').classList.remove('hidden');
  $('hLevelName').textContent = lv.name;
  $('hWx').textContent = state.wx.icon + ' ' + state.wx.name;
  updateHearts(); updateHud();
  state.mode = 'playing'; lastTs = 0;
  showToast('انطلق! 🏁', 'good', 1.2);
}

function pauseGame() {
  if (state.mode !== 'playing') return;
  state.mode = 'paused';
  input.left = input.right = input.gas = input.brake = false;
  document.querySelectorAll('.tb.on').forEach((b) => b.classList.remove('on'));
  $('pause').classList.remove('hidden');
}
function resumeGame() {
  if (state.mode !== 'paused') return;
  $('pause').classList.add('hidden');
  state.mode = 'playing'; lastTs = 0;
}
function toMenu() {
  state.mode = 'menu'; lastTs = 0;
  input.left = input.right = input.gas = input.brake = false;
  $('hud').classList.add('hidden'); $('controls').classList.add('hidden'); $('pause').classList.add('hidden'); $('over').classList.add('hidden');
  $('menu').classList.remove('hidden');
  renderMenu(); refreshShowCar();
}
function endGame(win, reason) {
  if (state.mode !== 'playing') return;
  state.mode = 'over';
  input.left = input.right = input.gas = input.brake = false;
  document.querySelectorAll('.tb.on').forEach((b) => b.classList.remove('on'));
  if (win) save.unlocked = Math.max(save.unlocked || 1, Math.min(LEVELS.length, state.levelIdx + 2));
  save.coins = (save.coins || 0) + state.coins;
  const prev = save.best[state.levelIdx];
  if (!prev || state.score > prev.score) save.best[state.levelIdx] = { score: state.score, dist: Math.round(state.dist), top: Math.round(state.topSpeed) };
  save.selLevel = state.levelIdx; saveAll();
  $('hud').classList.add('hidden'); $('controls').classList.add('hidden');
  $('over').classList.remove('hidden');
  renderOver(win, reason);
}

// ===================================================================== UPDATE: player
function addScore(pts, toastText, cls) {
  state.score += pts;
  if (toastText) showToast(toastText, cls || 'gold', 1.1);
}
function crash(other) {
  if (state.invuln > 0 || state.mode !== 'playing') return;
  state.health--;
  state.invuln = 2.0; state.speed *= 0.32; state.shake = 0.7;
  AudioSys.crash();
  spawnSparks(state.x, 0.5, state.z - 1.5, 30);
  updateHearts();
  showToast('اصطدام! -♥', 'bad', 1.1);
  if (other) other.userData.passed = true;
  if (state.health <= 0) endGame(false, 'تحطمت السيارة بالكامل');
}

function updatePlayer(dt) {
  const spec = state.spec, wx = state.wx;
  const maxV = spec.top / 3.6;
  const throttle = input.gas ? 1 : 0, brakin = input.brake ? 1 : 0;
  const gripMul = 1 - wx.wet * 0.16;

  if (throttle && state.speed < maxV) state.speed += spec.accel * (1 - state.speed / maxV) * 1.35 * dt;
  if (brakin) state.speed = Math.max(0, state.speed - spec.brake * dt);
  // drag
  const drag = (state.speed * 0.12 + 0.6) * (throttle ? 0.35 : 1);
  state.speed = Math.max(0, state.speed - drag * dt);

  const steerIn = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  state.steer = lerp(state.steer, steerIn, 1 - Math.exp(-9 * dt));
  const speedF = clamp(state.speed / 14, 0, 1);
  const maxYaw = 0.088 * spec.handling * gripMul * (1 - 0.32 * clamp(state.speed / maxV, 0, 1));
  state.yaw = lerp(state.yaw, state.steer * maxYaw, 1 - Math.exp(-7.5 * dt));
  state.x += Math.sin(state.yaw) * state.speed * dt * speedF;
  state.z -= Math.cos(state.yaw) * state.speed * dt;
  state.dist = -state.z;
  state.topSpeed = Math.max(state.topSpeed, state.speed * 3.6);

  // guard rails
  if (Math.abs(state.x) > WALL_X) {
    state.x = Math.sign(state.x) * WALL_X;
    if (state.speed > 6) { state.speed = Math.max(0, state.speed - 24 * dt); state.shake = Math.max(state.shake, 0.14); }
    state.yaw *= 0.55;
  }

  // vehicle pose
  const car = playerCar; if (!car) return;
  car.position.set(state.x, 0, state.z);
  car.rotation.y = -state.yaw;
  const ch = car.userData.chassis;
  const rollT = state.steer * 0.07 * clamp(state.speed / 35, 0, 1);
  const pitchT = throttle ? 0.016 : (brakin ? -0.024 : 0);
  ch.rotation.z = lerp(ch.rotation.z, rollT, 1 - Math.exp(-6 * dt));
  ch.rotation.x = lerp(ch.rotation.x, pitchT, 1 - Math.exp(-6 * dt));
  const wd = WHEEL_DIMS[car.userData.style] || WHEEL_DIMS.sedan;
  car.userData.wheels.forEach((w) => {
    w.m.rotation.x -= state.speed * dt / wd.r;
    if (w.front) w.g.rotation.y = -state.steer * 0.42;
  });
  // brake lights
  const tailOn = brakin || state.speed < 1;
  car.userData.tailMat.emissiveIntensity = tailOn ? 2.6 : (wx.night ? 1.6 : 0.85);
  for (const gm of car.userData.tailGlow) gm.opacity = tailOn ? 0.85 : (wx.night ? 0.45 : 0);
  // invulnerability blink
  if (state.invuln > 0) { state.invuln -= dt; car.visible = Math.floor(state.invuln * 10) % 2 === 0; if (state.invuln <= 0) car.visible = true; }
  else if (!car.visible) car.visible = true;

  // traffic collisions
  for (const c of TRAFFIC_POOL) {
    const u = c.userData; if (!u.active) continue;
    if (Math.abs(u.x - state.x) < 1.72 && Math.abs(u.z - state.z) < 4.1) { crash(c); if (state.mode !== 'playing') return; }
  }
  // coins
  for (const c of COIN_POOL) {
    if (!c.active) continue;
    const m = c.m;
    if (Math.abs(m.position.x - state.x) < 1.4 && Math.abs(m.position.z - state.z) < 2.4) {
      c.active = false; m.visible = false;
      state.coins++; state.score += 75; AudioSys.coin();
    }
  }
  // finish / time
  if (state.dist >= state.goal) { state.score += 500; endGame(true); return; }
  state.time -= dt;
  if (state.time <= 0) { state.time = 0; endGame(false, 'انتهى الوقت قبل الوصول'); return; }
}

// ===================================================================== UPDATE: traffic / coins / chunks
function updateTraffic(dt) {
  const diff = state.diff, lv = state.level;
  let activeCount = 0;
  for (const c of TRAFFIC_POOL) {
    const u = c.userData; if (!u.active) continue;
    activeCount++;
    u.z -= u.speed * dt;
    c.position.z = u.z;
    const wd = WHEEL_DIMS[c.userData.style] || WHEEL_DIMS.sedan;
    c.userData.wheels.forEach((w) => { w.m.rotation.x -= u.speed * dt / wd.r; });
    if (u.z > state.z + 30) { u.active = false; c.visible = false; continue; }
    if (!u.passed && u.z > state.z) {
      u.passed = true;
      const dx = Math.abs(u.x - state.x);
      if (dx >= 1.72 && dx < 4.1 && state.speed > 16) { addScore(150, 'تجاوز قريب! +150', 'gold'); AudioSys.whoosh(); }
    }
  }
  const want = Math.min(12, Math.round(7 * diff.traffic * lv.traffic));
  if (activeCount >= want) return;
  spawnTimer -= dt; if (spawnTimer > 0) return;
  spawnTimer = 0.35;
  const c = TRAFFIC_POOL.find((c) => !c.userData.active); if (!c) return;
  const laneIdx = Math.floor(Math.random() * 4), laneX = LANES[laneIdx];
  const sz = state.z - (215 + Math.random() * 110);
  for (const o of TRAFFIC_POOL) {
    if (o.userData.active && Math.abs(o.userData.x - laneX) < 2.2 && Math.abs(o.userData.z - sz) < 28) return;
  }
  const u = c.userData;
  u.active = true; u.x = laneX; u.z = sz;
  u.speed = (diff.spdMin + Math.random() * (diff.spdMax - diff.spdMin)) / 3.6;
  u.passed = false;
  c.position.set(laneX, 0, sz); c.rotation.y = 0; c.visible = true;
}

function updateCoins(dt) {
  // spawn ahead
  while (coinCursor < state.dist + 330) {
    const slot = COIN_POOL.find((c) => !c.active);
    if (!slot) break;
    const n = coinN++;
    const laneIdx = Math.floor(hash01(n + 5, state.level.seed) * 4);
    const z = -(coinCursor + hash01(n + 9, state.level.seed) * 25);
    slot.active = true;
    slot.m.position.set(LANES[laneIdx], 1.15, z);
    slot.m.visible = true;
    coinCursor += 85 + hash01(n + 3, state.level.seed) * 35;
  }
  const t = performance.now() * 0.004;
  for (const c of COIN_POOL) {
    if (!c.active) continue;
    c.m.rotation.y = t;
    if (c.m.position.z > state.z + 14) { c.active = false; c.m.visible = false; }
  }
}

function updateChunks() {
  const d = state.dist;
  for (const ch of chunks) {
    const idx = ch.userData.idx;
    if ((idx + 1) * CHUNK_LEN < d - 60) { maxChunkIdx++; rebuildChunk(ch, maxChunkIdx); }
  }
}

function updateRain(dt) {
  if (!rainGroup.visible) return;
  for (let i = 0; i < RAIN_N; i++) {
    const o = i * 6;
    let y = rainPos[o + 1] - 26 * dt;
    let x = rainPos[o] - 5 * dt;
    if (y < 0) { y += 26; x = (Math.random() - 0.5) * 70; }
    rainPos[o] = x; rainPos[o + 1] = y;
    rainPos[o + 3] = x - 0.12; rainPos[o + 4] = y + 0.95;
  }
  rainGeoRef.attributes.position.needsUpdate = true;
  rainGroup.position.set(state.x, 0, state.z - 10);
}

function updateCamera(dt) {
  const maxV = state.spec.top / 3.6;
  const f = clamp(state.speed / maxV, 0, 1);
  const yaw = state.yaw;
  const back = 7.3 - f * 0.7, high = 3.1;
  tmpV1.set(state.x - Math.sin(yaw) * back, high, state.z + Math.cos(yaw) * back);
  gameCam.position.lerp(tmpV1, 1 - Math.exp(-7 * dt));
  if (state.shake > 0) {
    state.shake = Math.max(0, state.shake - dt * 1.6);
    const s = state.shake * state.shake * 0.55;
    gameCam.position.x += (Math.random() - 0.5) * s;
    gameCam.position.y += (Math.random() - 0.5) * s * 0.7;
  }
  tmpV2.set(state.x + Math.sin(yaw) * 7, 1.12, state.z - Math.cos(yaw) * 10);
  lookSmoothed.lerp(tmpV2, 1 - Math.exp(-8 * dt));
  gameCam.lookAt(lookSmoothed);
  const fovT = 58 + 22 * f + (input.gas ? 2 : 0);
  gameCam.fov = lerp(gameCam.fov, fovT, 1 - Math.exp(-3 * dt));
  gameCam.updateProjectionMatrix();
}

function updateEnvironment(dt) {
  const wx = state.wx;
  sky.position.set(gameCam.position.x, 0, gameCam.position.z);
  stars.position.set(gameCam.position.x, 0, gameCam.position.z);
  sun.position.set(state.x + wx.sunPos[0], wx.sunPos[1], state.z + wx.sunPos[2]);
  sunTarget.position.set(state.x, 0, state.z - 18);
  ground.position.set(0, -0.06, Math.round((state.z - 340) / GROUND_TILE) * GROUND_TILE);
}

function updateGame(dt) {
  updatePlayer(dt);
  if (state.mode !== 'playing') return;
  updateTraffic(dt);
  updateCoins(dt);
  updateChunks();
  updateEnvironment(dt);
  updateSparks(dt);
  updateRain(dt);
  updateCamera(dt);
  updateHud();
}

// ===================================================================== LOOP
function onResize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  gameCam.aspect = w / h; gameCam.updateProjectionMatrix();
  showCam.aspect = w / h; showCam.updateProjectionMatrix();
  // menu showroom framing: keep the car in the upper visible strip on portrait
  if (h > w) { showCam.fov = 50; showCam.position.set(7.0, 3.4, 10.2); showCam.lookAt(0, -2.3, 0); }
  else { showCam.fov = 42; showCam.position.set(4.5, 2.4, 6.4); showCam.lookAt(0, 0.4, 0); }
  showCam.updateProjectionMatrix();
}
window.addEventListener('resize', onResize);

function frame(ts) {
  requestAnimationFrame(frame);
  const now = ts / 1000;
  let dt = lastTs ? Math.min(0.05, now - lastTs) : 0.016;
  lastTs = now;
  if (state.mode === 'playing') updateGame(dt);
  else if (state.mode === 'menu') {
    if (showCar) showCar.rotation.y += dt * 0.5;
  }
  const menuMode = state.mode === 'menu' || state.mode === 'over' && false;
  if (state.mode === 'menu') { renderer.toneMappingExposure = 1.0; renderer.render(showScene, showCam); }
  else renderer.render(gameScene, gameCam);
  AudioSys.tick(dt);
}

// ===================================================================== INPUT BINDING
function bindHold(id, prop, isGas) {
  const el = $(id); if (!el) return;
  const down = (e) => { e.preventDefault(); input[prop] = true; el.classList.add('on'); AudioSys.init(); try { el.setPointerCapture && el.setPointerCapture(e.pointerId); } catch (_) {} };
  const up = (e) => { if (e) e.preventDefault(); input[prop] = false; el.classList.remove('on'); };
  el.addEventListener('pointerdown', down);
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  el.addEventListener('lostpointercapture', up);
  el.addEventListener('contextmenu', (e) => e.preventDefault());
}
bindHold('bLeft', 'left'); bindHold('bRight', 'right'); bindHold('bGas', 'gas'); bindHold('bBrake', 'brake');

window.addEventListener('keydown', (e) => {
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
  const k = e.key.toLowerCase();
  if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' ', 'w', 'a', 's', 'd'].includes(k)) e.preventDefault();
  if (k === 'arrowleft' || k === 'a') input.left = true;
  if (k === 'arrowright' || k === 'd') input.right = true;
  if (k === 'arrowup' || k === 'w') input.gas = true;
  if (k === 'arrowdown' || k === 's' || k === ' ') input.brake = true;
  if (k === 'p' || k === 'escape') { if (state.mode === 'playing') pauseGame(); else if (state.mode === 'paused') resumeGame(); }
  if (k === 'enter' && state.mode === 'menu') { AudioSys.init(); startLevel(selectedLevel); }
});
window.addEventListener('keyup', (e) => {
  const k = e.key.toLowerCase();
  if (k === 'arrowleft' || k === 'a') input.left = false;
  if (k === 'arrowright' || k === 'd') input.right = false;
  if (k === 'arrowup' || k === 'w') input.gas = false;
  if (k === 'arrowdown' || k === 's' || k === ' ') input.brake = false;
});
window.addEventListener('blur', () => {
  input.left = input.right = input.gas = input.brake = false;
  if (state.mode === 'playing') pauseGame();
});
document.addEventListener('visibilitychange', () => { if (document.hidden && state.mode === 'playing') pauseGame(); });

$('btnPause').addEventListener('click', pauseGame);
$('btnResume').addEventListener('click', resumeGame);
$('btnRestartP').addEventListener('click', () => startLevel(state.levelIdx));
$('btnMenuP').addEventListener('click', toMenu);
function syncMute() { $('muteBtn').textContent = save.muted ? '🔇' : '🔊'; }
$('muteBtn').addEventListener('click', () => { save.muted = !save.muted; saveAll(); syncMute(); AudioSys.init(); });

// ===================================================================== BOOT
try {
  initProtos();
  initTraffic();
  initCoins();
  onResize();
  renderMenu();
  refreshShowCar();
  syncMute();
  requestAnimationFrame(frame);
} catch (e) {
  fatal('خطأ أثناء تشغيل اللعبة: ' + (e && e.message ? e.message : e));
}
})();
