// Low-poly building kit: merged static batches, characters, sky, particles.
import { THREE, world, scene, clamp } from './engine.js';
import * as Look from './look.js';

/* a lumpy ball for treetops and bushes: a sphere pushed in and out, smooth shaded */
function leafy(a, b, seed) { const g = new THREE.SphereGeometry(1, a, b), p = g.attributes.position, v = new THREE.Vector3(), q = seed * 2.1;
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = Math.sin(v.x * 4.6 + q) * Math.sin(v.y * 4.2 + q * 2) * Math.sin(v.z * 4.8 + 1 + q) + .45 * Math.sin(v.x * 8 + v.z * 5 + q) * Math.sin(v.y * 7 + q); v.multiplyScalar(1 + n * .17); p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); const nr = g.attributes.normal, w = a + 1; for (let j = 0; j <= b; j++) { const l = j * w, r = l + a; v.set(nr.getX(l) + nr.getX(r), nr.getY(l) + nr.getY(r), nr.getZ(l) + nr.getZ(r)).normalize(); nr.setXYZ(l, v.x, v.y, v.z); nr.setXYZ(r, v.x, v.y, v.z); } return g.toNonIndexed(); }
const keep = (x) => { x.userData.keep = true; return x; };
const G = {
  box: keep(new THREE.BoxGeometry(1, 1, 1).toNonIndexed()),
  ball: keep(new THREE.SphereGeometry(1, 14, 10).toNonIndexed()),
  ballLo: keep(new THREE.SphereGeometry(1, 8, 6).toNonIndexed()), leaf: [0, 1, 2].map((k) => keep(leafy(14, 10, k))), leafLo: [0, 1, 2].map((k) => keep(leafy(9, 7, k))),      // small props and pickups
  cyl: new Map(),
  getCyl(top, segs) { if (segs > 4) segs = Math.max(12, segs * 2); const k = top.toFixed(2) + ':' + segs; let g = this.cyl.get(k); if (!g) { g = keep(new THREE.CylinderGeometry(top, 1, 1, segs).toNonIndexed()); g.userData.top = top; this.cyl.set(k, g); } return g; },
};
const _m = new THREE.Matrix4(), _n = new THREE.Matrix3(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _e = new THREE.Euler(), _c = new THREE.Color(), _v = new THREE.Vector3();

/* Batch: every static piece of a level is merged: one lit mesh, one glow mesh and one water mesh per area.
   While merging it also notes each piece's corners and each light, which look.js bakes into shadows and pools of light. */
const corners = new Map();                                             // geometry → its distinct corner positions
function cornersOf(geo) { let c = corners.get(geo); if (!c) { const p = geo.attributes.position, seen = new Set(); c = []; for (let i = 0; i < p.count; i++) { const k = p.getX(i).toFixed(2) + p.getY(i).toFixed(2) + p.getZ(i).toFixed(2); if (!seen.has(k)) { seen.add(k); c.push(p.getX(i), p.getY(i), p.getZ(i)); } } corners.set(geo, c); } return c; }
const ROUND = 1, FLAT = 0, SOFT = 2, green = (c) => c.g > c.r * 1.08 && c.g > c.b * 1.02;
class Bucket { constructor() { this.p = []; this.n = []; this.c = []; this.e = []; } }
export class Batch {
  constructor(areas = null) { this.areas = areas; this.b = new Map(); this.pc = []; this.li = []; this.i = 0; this.wet = false; }        // areas: [[x0, x1, z0, z1], …] for levels made of several separate sets
  _to(kind, x, z) { const a = this.areas ? this.areas.findIndex((r) => x >= r[0] && x <= r[1] && z >= r[2] && z <= r[3]) : 0, k = kind + a; let q = this.b.get(k); if (!q) { q = new Bucket(); q.kind = kind; q.area = a; this.b.set(k, q); } return q; }
  add(geo, color, glow = 0, shape = FLAT) {
    const pos = geo.attributes.position, nor = geo.attributes.normal; _n.getNormalMatrix(_m); _c.set(color);
    const j = glow ? Math.min(glow, 1.25) : 1 + (((this.i++ * 7919) % 13) / 13 - .5) * .1; // subtle per-piece tint variation
    const cx = _p.x, cy = _p.y, cz = _p.z, sx = _s.x, sy = _s.y, sz = _s.z, q = this._to(glow ? 'g' : this.wet ? 'w' : 't', cx, cz), P = q.p, N = q.n, C = q.c, E = q.e, leaf = shape === SOFT && green(_c) ? -1 : 999;
    for (let i = 0; i < pos.count; i++) {
      _v.fromBufferAttribute(pos, i); const px = _v.x, py = _v.y, pz = _v.z; _v.applyMatrix4(_m); P.push(_v.x, _v.y, _v.z); C.push(_c.r * j, _c.g * j, _c.b * j);
      if (glow) continue;
      _v.fromBufferAttribute(nor, i); const ax = Math.abs(_v.x), ay = Math.abs(_v.y), az = Math.abs(_v.z);
      if (shape === SOFT) E.push(0, 0, leaf, 999);                                                                       // where this corner sits on its face, and how big the face is: draws the lighter line along edges
      else if (shape === ROUND) ay > .9 ? E.push(0, Math.hypot(px, pz) * sx, 999, sx * (geo.userData.top && py > 0 ? geo.userData.top : 1)) : E.push(0, py * sy, 999, sy / 2);
      else if (ax > .5) E.push(pz * sz, py * sy, sz / 2, sy / 2); else if (ay > .5) E.push(px * sx, pz * sz, sx / 2, sz / 2); else E.push(px * sx, py * sy, sx / 2, sy / 2);
      _v.applyMatrix3(_n).normalize(); N.push(_v.x, _v.y, _v.z);
    }
    if (glow) { const big = Math.max(sx, sz), n = shape === SOFT || sy > big ? 1 : Math.min(40, Math.ceil(big / 1.1)), min = Math.min(sx, sy, sz) * (shape === SOFT ? 2 : 1), w = Math.min(.5, (shape === SOFT ? Math.min(.22, sx * 1.6) : Math.sqrt(Math.max(sx, sz, sy) / n * Math.max(min, .08)) * .8)) * Math.min(1.2, glow), al = sx >= sz ? 0 : 2;     // long strips light the ground along their whole length
      for (let k = 0; k < n; k++) { _v.set(0, 0, 0).setComponent(al, n > 1 ? (k + .5) / n - .5 : 0).applyMatrix4(_m); this.li.push([_v.x, _v.y, _v.z, w, _c.r, _c.g, _c.b, shape === SOFT ? (sx > .05 && sx < 1 ? (sx > .13 ? 1.3 : .55 + sx * 6) : 0) : (this._dot ? .3 + sx * 3 : 0)]); } }
    else if (!this.wet) { const k = cornersOf(geo), pts = new Float32Array(k.length); let y0 = 1e9, y1 = -1e9; for (let i = 0; i < k.length; i += 3) { _v.set(k[i], k[i + 1], k[i + 2]).applyMatrix4(_m); pts[i] = _v.x; pts[i + 1] = _v.y; pts[i + 2] = _v.z; if (_v.y < y0) y0 = _v.y; if (_v.y > y1) y1 = _v.y; } this.pc.push({ pts, y0, y1, x: cx, z: cz }); }
    return this;
  }
  _mat(x, y, z, sx, sy, sz, rx, ry, rz) { _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz)); }
  // y is always the BASE of the piece
  box(x, y, z, w, h, d, col, ry = 0, glow = 0, rx = 0, rz = 0) { this._mat(x, y + h / 2, z, w, h, d, rx, ry, rz); return this.add(G.box, col, glow); }
  cyl(x, y, z, r, h, col, top = 1, segs = 8, glow = 0) { this._mat(x, y + h / 2, z, r, h, r, 0, 0, 0); return this.add(G.getCyl(top, segs), col, glow, ROUND); }
  cone(x, y, z, r, h, col, segs = 6, glow = 0) { return this.cyl(x, y, z, r, h, col, 0.001, segs, glow); }
  ball(x, y, z, r, col, glow = 0, sy = 1) { const lo = this.lo || r < .2; _c.set(col); const lf = !glow && r > .28 && r < 5 && green(_c), k = Math.abs(Math.round(x * 7 + z * 13)) % 3; this._mat(x, y, z, r, r * sy, r, 0, lf ? (x * 3.1 + z * 1.7) % 6.28 : 0, 0); return this.add(lf ? (lo ? G.leafLo : G.leaf)[k] : lo ? G.ballLo : G.ball, col, glow, SOFT); }
  dot(x, y, z, r, col, glow = 1.2) { this._mat(x, y, z, r * 2, r * 2, r * 2, .6, .6, 0); this._dot = true; this.add(G.box, col, glow); this._dot = false; return this; }   // 12 triangles: for strings of fairy lights
  water(fn) { this.wet = true; fn(); this.wet = false; }                 // anything built inside is water: it ripples and foams at its edges
  _geo(q) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(q.p, 3)); if (q.n.length) { g.setAttribute('normal', new THREE.Float32BufferAttribute(q.n, 3)); g.setAttribute('edge', new THREE.Float32BufferAttribute(q.e, 4)); } g.setAttribute('color', new THREE.Float32BufferAttribute(q.c, 3)); return g; }
  geo() { const q = this.b.get('t0') || new Bucket(); return this._geo(q); }
  /* parent: a moving thing's group, or the world for a level. lit: [x0, x1, z0, z1] areas to bake shadows and light for */
  build(parent = world, lit = null) {
    const out = new THREE.Group(), still = parent === world && !!lit, areas = [];
    if (still) lit.forEach((box, i) => { const a = areas[i] = i ? { tex: { value: null }, rg: { value: new THREE.Vector4() } } : Look.mainArea(), m = 16, near = (x, z) => x > box[0] - m && x < box[1] + m && z > box[2] - m && z < box[3] + m, pc = this.pc.filter((p) => near(p.x, p.z) || (p.pts.length < 100 && (this.areas ? 0 : 1)));
      Look.bake(a, box, pc, this.li.filter((l) => near(l[0], l[2])), i ? 512 : 1024); if (!i) Look.grass(a, box, pc); });
    for (const q of this.b.values()) { const a = areas[q.area] || null, m = new THREE.Mesh(this._geo(q), q.kind === 'g' ? new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }) : Look.toy(q.kind === 'w' ? 'water' : 'toy', a)); m.matrixAutoUpdate = false; m.updateMatrix(); out.add(m); }
    if (still) Look.halos(this.li);
    this.b = null; this.pc = this.li = null; parent.add(out); return out;
  }
}

/* ---------- props ---------- */
let checker = null;
function checkerTex() { if (checker) return checker; const cv = document.createElement('canvas'); cv.width = cv.height = 2; const c = cv.getContext('2d');
  c.fillStyle = '#ffffff'; c.fillRect(0, 0, 2, 2); c.fillStyle = '#e4efdc'; c.fillRect(0, 0, 1, 1); c.fillRect(1, 1, 1, 1);
  checker = new THREE.CanvasTexture(cv); checker.wrapS = checker.wrapT = THREE.RepeatWrapping; checker.magFilter = THREE.NearestFilter; checker.colorSpace = THREE.SRGBColorSpace; checker.userData.keep = true; return checker; }
/* classic two-tone checkerboard turf */
export function turf(w, d, col, x = 0, z = 0, round = 0) {
  const t = checkerTex().clone(); t.userData = {}; t.needsUpdate = true; t.repeat.set(w / 2, d / 2);
  const m = new THREE.Mesh(round ? new THREE.CircleGeometry(round, 40) : new THREE.PlaneGeometry(w, d), Look.toy('ground', Look.mainArea(), { color: col, map: t }));
  m.rotation.x = -Math.PI / 2; m.position.set(x, .012, z); world.add(m); Look.lawn(m); return m;
}
export function island(b, R, top = 0x4f8a5b, o = {}) {
  const { edge = 'none', woods = 0x3f9a52, hills = 0x3f8a5a, big = 150 } = o;
  turf(big, big, top);
  const n = Math.round(R * 4.4);
  for (let i = 0; i < n; i++) { const a = i / n * 6.283, x = Math.cos(a) * (R + .35), z = Math.sin(a) * (R + .35);
    if (edge === 'hedge') b.ball(x, .32, z, .52, 0x2f8a4f, 0, .8);
    else if (edge === 'rope') { if (i % 2 === 0) { b.cyl(x, 0, z, .05, .75, 0x8a5a36, 1, 5); } b.box(x, .6, z, .05, .04, 6.283 * (R + .35) / n + .05, 0xf2e6c8, -a); }
    else if (edge === 'fence') { b.box(x, 0, z, .1, .62, .1, 0xfff6e6, -a); b.box(x, .4, z, .05, .08, 6.283 * (R + .35) / n + .05, 0xfff6e6, -a); b.box(x, .18, z, .05, .08, 6.283 * (R + .35) / n + .05, 0xfff6e6, -a); }
    else if (edge === 'lights') { b.cyl(x, 0, z, .04, .28, 0x3b3b4a, 1, 5); b.dot(x, .34, z, .07, 0xffe9b0, 1.25); } }
  if (woods) { let s = 9; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;         // trees beyond the edge, kept out from between the camera and the play area
    for (let i = 0; i < 46; i++) { const a = Math.PI * (1.02 + r() * .96) + (r() < .4 ? 0 : 0), d = R + 3 + r() * 20, x = Math.cos(a) * d * (1 + r() * .3), z = Math.sin(a) * d; (i % 3 ? tree : pine)(b, x, z, 1.4 + r() * 1.2, woods); }
    for (const sx of [-1, 1]) for (let i = 0; i < 7; i++) (i % 2 ? tree : pine)(b, sx * (R + 5 + r() * 9), -4 + i * 4.5 + r() * 2, 1.5 + r(), woods); }
  if (hills) for (const [x, z, r2] of [[-48, -70, 26], [-8, -82, 34], [40, -74, 28], [-80, -50, 22], [78, -52, 24]]) b.ball(x, -6, z, r2, hills, 0, .5);
}
export function tree(b, x, z, s = 1, col = 0x3fa052) { b.cyl(x, 0, z, .14 * s, .9 * s, 0x8a5a36, .7, 6); b.ball(x, 1.5 * s, z, .8 * s, col, 0, 1.1); b.ball(x + .3 * s, 1.95 * s, z + .1, .5 * s, col); }
export function pine(b, x, z, s = 1, col = 0x2f9a5c) { b.cyl(x, 0, z, .12 * s, .5 * s, 0x8a5a36, 1, 6); b.cone(x, .4 * s, z, .8 * s, 1.1 * s, col); b.cone(x, 1.05 * s, z, .6 * s, 1 * s, col); b.cone(x, 1.7 * s, z, .38 * s, .8 * s, col); }
export function lamp(b, x, z, col = 0xffd9a0, h = 2.2) { b.cyl(x, 0, z, .07, h, 0x2b2b3a, 1, 6); b.ball(x, h + .15, z, .2, col, 3); }
export function house(b, x, z, w, h, d, col, roof = 0xd8584a, ry = 0, lit = 0xffd27a) {
  b.box(x, 0, z, w, h, d, col, ry); b.box(x, h, z, w * 1.08, .18, d * 1.08, roof, ry);
  const c = Math.cos(ry), s = Math.sin(ry), f = d / 2 + .02;
  for (let i = -1; i <= 1; i += 2) for (let fl = .55; fl < h - .5; fl += 1.1)
    b.box(x + c * i * w * .25 + s * f, fl, z - s * i * w * .25 + c * f, .34, .46, .05, lit, ry, ((i + fl * 3) | 0) % 3 ? 2.2 : .25);
}
export function stringLights(b, x1, z1, x2, z2, y, cols = [0xffd27a, 0xff7ab6, 0x7ad7ff], n = 9, sag = .5) {
  for (let i = 0; i <= n; i++) { const t = i / n; b.ball(x1 + (x2 - x1) * t, y - Math.sin(t * Math.PI) * sag, z1 + (z2 - z1) * t, .09, cols[i % cols.length], 3.2); }
}
export function stall(b, x, z, ry, col, col2 = 0xf2efe6) {
  const c = Math.cos(ry), s = Math.sin(ry);
  b.box(x, 0, z, 1.9, .8, .8, 0x7a5a3a, ry);
  for (let i = -1; i <= 1; i += 2) b.cyl(x + c * i * .9, 0, z - s * i * .9, .05, 2, 0x3b3030, 1, 5);
  for (let i = -2; i <= 2; i++) b.box(x + c * i * .42, 2, z - s * i * .42, .42, .16, 1.3, i % 2 ? col : col2, ry);
}

/* ---------- characters: 16-bit pixel sprites standing in the 3D world ---------- */
const manGeo = keep(new THREE.PlaneGeometry(1.44, 1).translate(0, .5, 0));
const shadowGeo = keep(new THREE.CircleGeometry(.42, 14).rotateX(-Math.PI / 2));
const shadowMat = keep(new THREE.MeshBasicMaterial({ color: 0x1a2a1a, transparent: true, opacity: .3, depthWrite: false }));
const FW = 24, FH = 30, NF = 7;   // frames: front idle/step, back idle/step, side idle/step, cheer
const css = (n, k = 1) => { _c.setHex(n); return `rgb(${Math.round(Math.min(1, _c.r * k) * 255)},${Math.round(Math.min(1, _c.g * k) * 255)},${Math.round(Math.min(1, _c.b * k) * 255)})`; };
function hexCss(n, k = 1) { const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255; return `rgb(${Math.min(255, r * k) | 0},${Math.min(255, g * k) | 0},${Math.min(255, b * k) | 0})`; }
function drawFrame(G, o, dir, step, cheer) {
  const put = (x, y, c) => { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < FW && y < FH) G[y][x] = c; };
  const ell = (cx, cy, rx, ry, c) => { for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) if (((x + .5 - cx) / rx) ** 2 + ((y + .5 - cy) / ry) ** 2 <= 1) put(x, y, c); };
  const rect = (x, y, w, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) put(x + i, y + j, c); };
  const skin = hexCss(o.skin), hair = hexCss(o.hair), hair2 = hexCss(o.hair2 || o.hair, o.hair2 ? 1 : 1.5), top = hexCss(o.top), topD = hexCss(o.top, .76), legs = hexCss(o.legs), shoe = hexCss(o.legs, .55);
  const curly = o.style === 'curly', dress = curly || o.style === 'long' || o.style === 'bun', eye = '#2a1820', bob = step ? 1 : 0, side = dir === 'side';
  // antlers: drawn last so they sit on top of hair and hats, with their own dark edge
  const antlers = () => { if (!o.antlers) return; const c = hexCss(o.antlers), hi = hexCss(o.antlers, 1.3), L = [[4, 1], [8, 1], [4, 2], [6, 2], [8, 2], [4, 3], [5, 3], [6, 3], [8, 3], [6, 4], [7, 4], [8, 4], [6, 5], [7, 5], [6, 6], [7, 6], [6, 7], [7, 7]], pts = [];
    for (const [x, y] of L) { if (side) pts.push([x + 6, y]); else { pts.push([x, y]); pts.push([23 - x, y]); } }
    for (const [x, y] of pts) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) put(x + dx, y + dy + bob, '#2a1a2c');
    for (const [x, y] of pts) put(x, y + bob, y < 3 ? hi : c); };
  // legs + feet
  if (side) { if (step) { rect(8, 26, 3, 2, shoe); rect(14, 26, 3, 2, shoe); if (!dress) { rect(9, 23, 3, 3, legs); rect(13, 23, 3, 3, legs); } } else { rect(11, 26, 4, 2, shoe); if (!dress) rect(10, 23, 4, 3, legs); } }
  else { rect(8, 26 - (step ? 1 : 0), 3, 2, shoe); rect(13, 26, 3, 2, shoe); if (!dress) { rect(8, 23, 3, 3, legs); rect(13, 23, 3, 3, legs); } }
  // body
  const by = 17 + bob;
  if (dress) { for (let y = by; y < 26; y++) { const w = (side ? 3 : 4) + Math.floor((y - by) * .55); rect(12 - w, y, w * 2, 1, y > 23 ? topD : top); } if (o.dots && dir !== 'back') { const d = hexCss(o.dots); put(10, by + 3, d); put(13, by + 5, d); put(11, by + 6, d); put(14, by + 2, d); } else if (dir === 'front') { put(11, by + 3, '#ffd77e'); put(13, by + 5, '#ffd77e'); } }
  else { rect(side ? 9 : 7, by, side ? 6 : 10, 24 - by, top); rect(side ? 9 : 7, 22, side ? 6 : 10, 2, topD); if (o.tie && dir === 'front') { rect(11, by, 2, 2, '#f2efe6'); rect(11, by + 2, 2, 3, hexCss(o.tie)); }
    if (o.zip && dir === 'front') { const z = hexCss(o.zip); rect(12, by, 1, 24 - by, z); rect(9, by, 2, 1, z); rect(13, by, 2, 1, z); rect(8, by + 3, 2, 1, z); rect(14, by + 3, 2, 1, z); } }
  // arms
  if (cheer) { rect(4, 11, 2, 7, top); rect(18, 11, 2, 7, top); rect(4, 9, 2, 2, skin); rect(18, 9, 2, 2, skin); }
  else if (side) { rect(11, by + 1, 2, 5, topD); rect(11, by + 6, 2, 1, skin); }
  else { rect(5, by + 1, 2, 5, top); rect(17, by + 1, 2, 5, top); rect(5, by + 6, 2, 1, skin); rect(17, by + 6, 2, 1, skin); }
  // head
  const hy = bob, fx = side ? 13 : 12;
  if (curly) { ell(side ? 10.5 : 12, 9 + hy, 10.5, 9.5, hair); for (const [x, y] of [[3, 6], [5, 2.5], [9, 1], [14, 1], [18.5, 2.5], [21, 6], [2.5, 11], [21.5, 11], [4, 15], [20, 15]]) if (!side || x < 16) ell(x, y + hy, 2.6, 2.6, hair); }
  else if (dress) { ell(side ? 11 : 12, 9 + hy, 8.6, 8.4, hair); rect(side ? 3 : 4, 9 + hy, side ? 8 : 16, 9, hair); }
  else ell(side ? 11.4 : 12, 8 + hy, 7.5, 7, hair);
  if (o.style === 'bun') ell(12, 1.5 + hy, 2.6, 2.4, hair);
  if (dir === 'back') { ell(12, 10.5 + hy, 6.6, 6.2, hair); rect(9, 16 + hy, 6, 1, skin);
    if (curly) for (const [x, y, c] of [[8, 7, hair2], [13, 5, hair2], [16, 10, hair2], [10, 12, hair2], [14, 14, hair]]) ell(x, y + hy, 2.2, 2, c);
    if (o.cap) { const c = hexCss(o.cap); rect(5, 1 + hy, 14, 5, c); rect(5, 6 + hy, 14, 1, hexCss(o.cap, .8)); } antlers(); return; }
  ell(fx, 10.5 + hy, 6.6, 6.2, skin);
  if (curly) { for (const [x, y, c] of [[7, 5, hair2], [10.5, 4, hair], [14, 4, hair2], [17, 5, hair], [5.5, 8, hair], [18.5, 8, hair2]]) if (!side || x < 17) ell(x + (side ? .6 : 0), y + hy, 2.3, 2.1, c); for (const [x, y] of [[4, 4], [9, 1], [3, 10]]) { put(x, y + hy, hair2); put(x + 1, y + hy, hair2); } if (side) rect(5, 7 + hy, 4, 9, hair); }
  else if (dress) { rect(fx - 6, 4 + hy, 12, 3, hair); if (side) rect(4, 6 + hy, 4, 11, hair); }
  else { rect(fx - 6, 3 + hy, 12, 3, hair); rect(fx - 7, 5 + hy, 3, 3, hair); if (!side) rect(16, 5 + hy, 3, 3, hair); else rect(5, 5 + hy, 4, 7, hair); rect(fx - 4, 3 + hy, 5, 1, hair2); }
  if (o.cap) { const c = hexCss(o.cap); rect(fx - 7, 1 + hy, 14, 5, c); rect(side ? fx - 2 : fx - 8, 6 + hy, side ? 11 : 16, 1, hexCss(o.cap, .8)); }
  // face
  if (side) { rect(16, 10 + hy, 2, 3, eye); put(16, 10 + hy, '#fff'); rect(17, 13 + hy, 2, 1, '#f58f8a'); if (o.freckles) { put(15, 13 + hy, '#c98a62'); put(17, 12 + hy, '#c98a62'); } }
  else { rect(8, 10 + hy, 2, 3, eye); rect(14, 10 + hy, 2, 3, eye); put(8, 10 + hy, '#fff'); put(14, 10 + hy, '#fff'); rect(6, 13 + hy, 2, 1, '#f58f8a'); rect(16, 13 + hy, 2, 1, '#f58f8a');
    if (o.freckles) for (const [x, y] of [[7, 12], [9, 13], [6, 14], [16, 12], [14, 13], [17, 14], [11, 12], [12, 12]]) put(x, y + hy, '#c98a62'); }
  if (o.beard) { const b = hexCss(o.beard); for (let y = 13; y <= 16; y++) for (let x = fx - 6; x <= fx + 6; x++) if (((x + .5 - fx) / 6.4) ** 2 + ((y + .5 - 10.5) / 6.2) ** 2 <= 1 && (y > 13 || x < fx - 4 || x > fx + 3) && !(side && x < fx - 2 && y < 15)) put(x, y + hy, b);
    rect(side ? 15 : 10, 14 + hy, side ? 3 : 4, 1, cheer ? '#fff' : '#f6dccb'); }
  else if (cheer) rect(side ? 15 : 11, 14 + hy, 2, 2, '#b4483f'); else rect(side ? 16 : 11, 14 + hy, 2, 1, '#b4483f');
  if (o.collar && dress && dir === 'front') { const c = hexCss(o.collar); rect(9, by, 2, 1, c); rect(13, by, 2, 1, c); put(10, by + 1, c); put(13, by + 1, c); put(11, by, '#e5352f'); put(12, by, '#e5352f'); }
  antlers();
}
const atlasCache = new Map();
function atlas(o) {
  const key = JSON.stringify(o); let t = atlasCache.get(key); if (t) return t;
  const cv = document.createElement('canvas'); cv.width = FW * NF; cv.height = FH; const cx = cv.getContext('2d');
  [['front', 0, 0], ['front', 1, 0], ['back', 0, 0], ['back', 1, 0], ['side', 0, 0], ['side', 1, 0], ['front', 0, 1]].forEach(([dir, step, cheer], f) => {
    const G = Array.from({ length: FH }, () => Array(FW).fill(null)); drawFrame(G, o, dir, step, cheer);
    for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) { let c = G[y][x];
      if (!c && ((G[y][x + 1]) || (G[y][x - 1]) || (G[y + 1] && G[y + 1][x]) || (G[y - 1] && G[y - 1][x]))) c = '#2a1a2c';     // 1px dark outline
      if (c) { cx.fillStyle = c; cx.fillRect(f * FW + x, y, 1, 1); } } });
  t = new THREE.CanvasTexture(cv); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace; t.userData.keep = true; atlasCache.set(key, t); return t;
}
let TINT_NOW = 0xffffff;
/* sprites are unlit, so on dark levels they are tinted a little toward the night colour to sit in the scene */
export function setTint(hex) { TINT_NOW = hex; }
export function makeChar(o = {}) {
  o = { skin: 0xe6b596, hair: 0x241a16, top: 0xff6a6a, legs: 0x3b4a8a, style: 'short', ...o };
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const map = atlas(o).clone(); map.userData = {}; map.needsUpdate = true; map.repeat.set(1 / NF, 1);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map, alphaTest: .5, fog: false, color: TINT_NOW })); sp.center.set(.5, 0); sp.scale.set(1.44, 1.8, 1); body.add(sp);
  const sh = new THREE.Group(), cast = new THREE.Mesh(manGeo, new THREE.MeshBasicMaterial({ map, color: 0x10142a, transparent: true, opacity: TINT_NOW === 0xffffff ? .34 : .4, alphaTest: .2, depthWrite: false, side: THREE.DoubleSide }));
  let sunNow = null; const layShadow = () => { const [lx, , lz] = sunNow = Look.sunDir(), k = 1.35; cast.matrixAutoUpdate = false; cast.matrix.set(.5, -lx * k, 0, 0, 0, 0, 1, .012, .5 * Math.sign(lx), -(lz + .12) * k, 0, .04, 0, 0, 0, 1); cast.matrixWorldNeedsUpdate = true; }; layShadow();       // a sheared quad: the feet stay put, the head falls away from the light
  sh.position.y = .03; sh.add(cast); g.add(sh); const base = sp.material.color.clone();
  if (o.scale) g.scale.setScalar(o.scale);
  return { g, body, sp, sh, tint(hex) { base.set(hex); }, ph: Math.random() * 6, face: 0, y: 0, vy: 0, cheer: 0, hold: null,
    // speed 0..1 drives the two-frame walk; face picks front / back / side; y is jump height
    anim(dt, speed = 0) {
      this.ph += dt * (5 + speed * 7); const walking = speed > .05, step = walking && Math.sin(this.ph) > 0 ? 1 : 0;
      const f = Math.atan2(Math.sin(this.face), Math.cos(this.face)), af = Math.abs(f); let fr, flip = false;
      if (this.cheer > 0) { this.cheer -= dt; fr = 6; } else if (this.hold) fr = 0;
      else if (af < .9) fr = step; else if (af > 2.25) fr = 2 + step; else { fr = 4 + step; flip = f < 0; }
      map.repeat.x = (flip ? -1 : 1) / NF; map.offset.x = (flip ? fr + 1 : fr) / NF;
      body.position.y = this.y + (walking ? Math.abs(Math.sin(this.ph)) * .07 : Math.sin(this.ph * .4) * .012) + (this.cheer > 0 ? Math.abs(Math.sin(this.ph * 2)) * .12 : 0);
      sp.material.rotation = -body.rotation.z;
      sh.scale.setScalar(1 / (1 + this.y * .6)); if (sunNow !== Look.sunDir()) layShadow(); if (g.parent === world) Look.tintAt(sp.material.color, base, g.position.x, g.position.z);
    } };
}

/* what the two of them are holding in each level's polaroid */
export function prop(kind) {
  const g = new THREE.Group(), b = new Batch();
  const glass = (x) => { b.cyl(x, 0, 0, .05, .02, 0xffffff, 1, 6, 1.4); b.cyl(x, .02, 0, .012, .14, 0xffffff, 1, 5, 1.4); b.cyl(x, .16, 0, .012, .09, 0xffb3c4, 8, 8, 1.5); };
  if (kind === 'bouquet') { b.cyl(0, -.14, 0, .03, .27, 0xf6ecd8, 4, 8); b.box(0, 0, .07, .12, .04, .04, 0xff9ab8); [[-.1, .16], [.1, .16], [0, .2], [-.05, .27], [.07, .28]].forEach(([x, y], i) => b.ball(x, y, .02 * (i % 2), .075, [0xff5f8f, 0xffffff, 0xb08af4][i % 3], .95)); for (const x of [-.15, .15]) b.ball(x, .1, -.02, .05, 0x4fae6a); }
  else if (kind === 'toast') { glass(-.09); glass(.09); }
  else if (kind === 'lantern') { b.ball(0, .12, 0, .13, 0xffd77e, 3); b.cyl(0, .23, 0, .05, .04, 0x3b3030, 1, 6); b.cyl(0, 0, 0, .07, .03, 0x3b3030, 1, 6); }
  else if (kind === 'croissant') { b.ball(-.1, .1, 0, .08, 0xd99a4a); b.ball(0, .14, 0, .1, 0xe0a85a); b.ball(.1, .1, 0, .08, 0xd99a4a);
    b.box(-.75, -1.05, -.75, .9, 1.25, .16, 0x2f8a80); b.box(.75, -1.05, -.75, .9, 1.25, .16, 0x2f8a80); b.box(-.75, .2, -.75, .9, .14, .2, 0x3aa598); b.box(.75, .2, -.75, .9, .14, .2, 0x3aa598); }
  else if (kind === 'frybread') { b.cyl(0, .06, 0, .17, .05, 0xe0b060, 1, 9); b.cyl(0, .02, 0, .2, .03, 0xf2efe6, 1, 9); }
  else if (kind === 'beignet') { b.box(-.07, .04, 0, .13, .1, .13, 0xfff6e6, .3); b.box(.08, .04, .02, .13, .1, .13, 0xfff6e6, -.2); b.box(0, .13, 0, .12, .09, .12, 0xffffff, .6);
    for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; b.ball(Math.cos(a) * .22, -.06 + Math.abs(Math.sin(a)) * -.12, Math.sin(a) * .05, .03, [0xb04ad9, 0x4fae6a, 0xffd27a][i % 3], 1.6); } }
  else if (kind === 'playbill') { b.box(0, 0, 0, .24, .32, .02, 0xffd23a); b.box(0, .24, .012, .24, .07, .01, 0x1c1a24); b.box(0, .05, .012, .16, .14, .01, 0xf2efe6); }
  else if (kind === 'tote') { b.box(0, -.1, 0, .5, .05, .34, 0x3d6ad8); for (const z of [-.17, .17]) b.box(0, -.05, z, .5, .26, .04, 0x3d6ad8); for (const x of [-.25, .25]) b.box(x, -.05, 0, .04, .26, .36, 0x3d6ad8); b.box(0, .12, 0, .4, .05, .2, 0xd05aff, 0, 1.2); b.ball(.12, .22, 0, .08, 0xffd77e); b.box(-.12, .16, .02, .1, .16, .06, 0xffd23a); }
  else if (kind === 'cake') { b.cyl(0, 0, 0, .19, .14, 0xff9ab8, 1, 12); b.cyl(0, .14, 0, .2, .03, 0xfff6e6, 1, 12); for (const x of [-.08, 0, .08]) { b.cyl(x, .17, 0, .012, .09, 0x7ad7ff, 1, 5); b.ball(x, .29, 0, .028, 0xffd77e, 4); } }
  b.build(g); return g;
}

/* small roaming hazards for collect levels */
export function critter(kind) {
  const g = new THREE.Group(), b = new Batch();
  if (kind === 'gull') { b.ball(0, 1.3, 0, .26, 0xf4f4f0, 0, .8); b.ball(0, 1.42, .28, .16, 0xf4f4f0); b.cone(0, 1.36, .4, .06, .2, 0xffa53a, 4);
    b.box(-.5, 1.32, 0, .7, .05, .3, 0xd8dade, 0, 0, 0, .25); b.box(.5, 1.32, 0, .7, .05, .3, 0xd8dade, 0, 0, 0, -.25); b.box(0, 1.28, -.3, .2, .04, .3, 0x8a8f9a); }
  else if (kind === 'squirrel') { b.ball(0, .3, 0, .24, 0xb0703a, 0, .9); b.ball(0, .52, .22, .17, 0xb87a40); b.ball(-.08, .68, .2, .05, 0x8a5226); b.ball(.08, .68, .2, .05, 0x8a5226); b.ball(-.06, .55, .36, .03, 0x1a1420); b.ball(.06, .55, .36, .03, 0x1a1420);
    b.ball(0, .5, -.3, .2, 0xc88a4a, 0, 1.5); b.ball(0, .8, -.36, .16, 0xd69a58); b.ball(0, .22, .26, .09, 0xf0c070); }
  else { b.ball(0, 1, 0, .34, 0x7ad7ff, 3); b.ball(0, 1, -.4, .2, 0x7ad7ff, 2); b.ball(0, 1, -.7, .12, 0x7ad7ff, 1.4); }
  b.build(g); const sh = new THREE.Mesh(shadowGeo, shadowMat); sh.position.y = .03; g.add(sh); return g;
}

/* ---------- sky dome + stars ---------- */
export function sky(top, mid, bot, stars = 0) {
  Look.begin(top);
  const g = new THREE.Group(); g.name = 'sky';
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { a: { value: new THREE.Color(top) }, b: { value: new THREE.Color(mid) }, c: { value: new THREE.Color(bot) }, uT: Look.time, uC: { value: stars ? 0 : .8 } },
    vertexShader: 'varying float h; varying vec3 vD; void main(){ vD=position; h=normalize(position).y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `precision highp float; uniform vec3 a,b,c; uniform float uT,uC; varying float h; varying vec3 vD;
      float h2(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); } float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+vec2(1.,1.)),f.x),f.y); }
      void main(){ vec3 col=h>0.?mix(b,a,pow(h,.55)):mix(b,c,pow(-h,.5));
        if(uC>0.&&h>.01){ vec3 d=normalize(vD); vec2 p=vec2(atan(d.x,-d.z)*5.+uT*.006, h*13.); float n=vn(p)*.55+vn(p*2.3+4.)*.3+vn(p*5.1)*.15; float k=smoothstep(.55,.6,n)*smoothstep(.02,.08,h)*(1.-smoothstep(.42,.7,h)); float lit=smoothstep(.55,.75,n+(vn(p+vec2(0.,.35))-.5)*-.4); col=mix(col, mix(b*.96+.02, vec3(1.), .45+.5*lit), k*uC); }
        gl_FragColor=vec4(col,1.); }` });
  g.add(new THREE.Mesh(new THREE.SphereGeometry(300, 16, 10), m));
  if (stars) { const p = new Float32Array(stars * 3);
    for (let i = 0; i < stars; i++) { const u = Math.random() * 6.283, v = Math.acos(Math.random() * 1.7 - .7), r = 250; p[i * 3] = r * Math.sin(v) * Math.cos(u); p[i * 3 + 1] = r * Math.cos(v); p[i * 3 + 2] = r * Math.sin(v) * Math.sin(u); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, fog: false, transparent: true, opacity: .85 }))); }
  world.add(g); return g;
}
export function lights(skyCol, groundCol, hemi, sunCol, sun, x = 5, y = 10, z = 6) {
  const h = new THREE.HemisphereLight(skyCol, groundCol, hemi), d = new THREE.DirectionalLight(sunCol, sun); d.position.set(x, y, z).multiplyScalar(2);
  Look.sun(x, y, z); world.add(h, d);
}
export function orb(x, y, z, r, col, k = 2.5) { // sun / moon
  const m = new THREE.Mesh(G.ball, new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(Math.min(k, 1.2)), fog: false })); m.position.set(x, y, z); m.scale.setScalar(r); world.add(m); return m;
}

/* ---------- ambient particles (fireflies / rain / snow / petals) ---------- */
export function ambient({ n = 120, col = 0xffe9a0, size = .14, area = 14, h = 7, vy = 0, drift = .4, add = true, opacity = .9 }) {
  const p = new Float32Array(n * 3), seed = new Float32Array(n);
  for (let i = 0; i < n; i++) { p[i * 3] = (Math.random() - .5) * area * 2; p[i * 3 + 1] = Math.random() * h; p[i * 3 + 2] = (Math.random() - .5) * area * 2; seed[i] = Math.random() * 6.28; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: new THREE.Color(col).multiplyScalar(add ? 1.2 : 1), size, transparent: true, opacity, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending }));
  pts.frustumCulled = false; world.add(pts);
  return { pts, update(dt, t) { for (let i = 0; i < n; i++) { const j = i * 3; p[j + 1] += vy * dt + Math.sin(t * .9 + seed[i]) * drift * dt * .5; p[j] += Math.cos(t * .6 + seed[i]) * drift * dt;
    if (p[j + 1] < 0) p[j + 1] += h; else if (p[j + 1] > h) p[j + 1] -= h; } g.attributes.position.needsUpdate = true; } };
}

/* ---------- pooled burst particles (pickups, confetti, fireworks) ---------- */
const N = 260, bGeo = keep(new THREE.TetrahedronGeometry(.11)), bMat = keep(new THREE.MeshBasicMaterial({ fog: false }));
const inst = new THREE.InstancedMesh(bGeo, bMat, N); inst.frustumCulled = false; inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
const P = []; for (let i = 0; i < N; i++) { P.push({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, g: 9 }); inst.setColorAt(i, _c.set(0xffffff)); }
let head = 0; scene.add(inst);
export const FX = {
  burst(x, y, z, cols, n = 14, speed = 4, grav = 9, life = .9, k = 2.2) {
    for (let i = 0; i < n; i++) { const p = P[head], a = Math.random() * 6.283, u = Math.random() * 2 - 1, r = Math.sqrt(1 - u * u), s = speed * (.4 + Math.random() * .6);
      p.x = x; p.y = y; p.z = z; p.vx = Math.cos(a) * r * s; p.vy = Math.abs(u) * s + 1; p.vz = Math.sin(a) * r * s; p.life = life * (.6 + Math.random() * .6); p.g = grav;
      inst.setColorAt(head, _c.set(Array.isArray(cols) ? cols[i % cols.length] : cols).multiplyScalar(Math.min(k, 1.25))); head = (head + 1) % N; }
    inst.instanceColor.needsUpdate = true;
  },
  confetti(x, y, z, n = 60) { this.burst(x, y, z, [0xffd77e, 0xff7ab6, 0x7ad7ff, 0x9bff9b, 0xffffff], n, 6, 5, 2.2, 1.6); },
  update(dt) { for (let i = 0; i < N; i++) { const p = P[i];
      if (p.life > 0) { p.life -= dt; p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const s = Math.min(1, p.life * 3);
        _m.makeRotationY(p.life * 9).scale(_s.set(s, s, s)).setPosition(p.x, p.y, p.z); }
      else _m.makeScale(0, 0, 0);
      inst.setMatrixAt(i, _m); }
    inst.instanceMatrix.needsUpdate = true; },
};

/* ---------- instanced collectibles ---------- */
const MODELS = {
  car(b) { b.box(0, .26, 0, 1.56, .52, 3.1, 0xffffff); b.box(0, .78, -.1, 1.36, .5, 1.7, 0xffffff); b.box(0, .84, -.1, 1.4, .34, 1.4, 0x26304a); b.box(0, .84, -.1, 1.16, .34, 1.74, 0x26304a);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.ball(sx * .74, .3, sz * 1.02, .3, 0x18181e); b.box(-.5, .48, 1.56, .34, .14, .04, 0xff3a30); b.box(.5, .48, 1.56, .34, .14, .04, 0xff3a30); b.box(0, .3, 1.56, .5, .16, .04, 0xf2efe6); },
  barrier(b) { for (const sx of [-1, 1]) { b.box(sx * .62, 0, 0, .09, .72, .09, 0xd8d8de); b.box(sx * .62, 0, 0, .09, .06, .5, 0xd8d8de); } b.box(0, .4, 0, 1.5, .3, .07, 0xff8a2a); for (const x of [-.5, 0, .5]) b.box(x, .4, .04, .2, .3, .02, 0xffffff, 0, 0, 0, .5); },
  croissant(b) { for (let i = 0; i < 5; i++) { const a = (i - 2) * .5; b.ball(Math.sin(a) * .3, -.05 + Math.cos(a) * .2 - .1, 0, .14 - Math.abs(i - 2) * .025, i % 2 ? 0xd99a4a : 0xe8b060); } },
  frybread(b) { b.cyl(0, -.06, 0, .34, .1, 0xe0a850, .9, 9); for (const [x, z] of [[.1, .08], [-.14, -.04], [.02, -.16], [-.06, .14]]) b.ball(x, .06, z, .1, 0xf0c070, 0, .5); },
  lantern(b) { b.ball(0, 0, 0, .24, 0xffffff, 0, 1.15); b.cyl(0, .24, 0, .1, .06, 0x55402a, 1, 6); b.cyl(0, -.32, 0, .1, .06, 0x55402a, 1, 6); b.box(0, .3, 0, .02, .16, .02, 0x55402a); },
  beignet(b) { b.box(0, -.14, 0, .36, .22, .36, 0xf0c888, .3); b.box(0, .08, 0, .3, .06, .3, 0xffffff, .3); },
  beads(b) { for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; b.ball(Math.cos(a) * .26, Math.sin(a) * .26, 0, .07, [0xb04ad9, 0x4fae6a, 0xffd27a][i % 3]); } },
  stem(b) { b.ball(0, .1, 0, .17, 0xffffff); for (let k = 0; k < 5; k++) b.ball(Math.cos(k * 1.257) * .15, .08, Math.sin(k * 1.257) * .15, .1, 0xffffff); b.ball(0, .2, 0, .08, 0xfff2a8); b.cyl(0, -.4, 0, .035, .42, 0xbfffc8, 1, 5); },
  cup(b) { b.cyl(0, -.2, 0, .1, .36, 0xffffff, 1.5, 8); b.cyl(0, .16, 0, .16, .03, 0xffffff, 1, 8); },
  disc(b) { b.cyl(0, 0, 0, .66, .04, 0xffffff, 1, 16); },
  parasol(b) { b.cone(0, .1, 0, .66, .3, 0xffffff, 8); b.cyl(0, -.62, 0, .03, .74, 0xffffff, 1, 5); b.ball(0, .42, 0, .07, 0xffffff); },
  chairw(b) { b.box(0, 0, 0, .46, .46, .46, 0xffffff); b.box(0, .46, -.2, .46, .56, .07, 0xffffff); },
  petal(b) { b.ball(0, 0, 0, .2, 0xff9ab8, 0, .4); b.ball(.06, .03, 0, .1, 0xffc4d6, 0, .4); },
  bouquet(b) { for (const [x, y, z, c] of [[0, .12, 0, 0xffffff], [-.14, .04, .04, 0xff9ab8], [.14, .04, -.04, 0xffd27a], [0, .02, .14, 0xff7ab6], [0, .02, -.14, 0xffffff]]) b.ball(x, y, z, .13, c); b.cyl(0, -.34, 0, .05, .3, 0x4fae6a, 2.4, 6); },
  drop(b) { b.ball(0, -.08, 0, .15, 0x7ab8f0); b.cone(0, 0, 0, .12, .26, 0x7ab8f0, 8); },
  bee(b) { b.ball(0, 0, 0, .18, 0xffd23a, 0, .85); b.box(-.05, -.14, 0, .05, .28, .3, 0x2a2420); b.box(.07, -.13, 0, .05, .26, .28, 0x2a2420); b.ball(.19, .02, 0, .1, 0x2a2420); b.ball(0, .2, .1, .12, 0xffffff, 0, .25); b.ball(0, .2, -.1, .12, 0xffffff, 0, .25); },
  ticket(b) { b.box(0, -.16, 0, .56, .32, .05, 0xffd77e); b.box(0, -.16, .03, .4, .06, .01, 0xa8742a); b.box(0, -.04, .03, .4, .1, .01, 0xffffff); },
  puck(b) { b.cyl(0, 0, 0, .42, .16, 0xffffff, 1, 10); b.cyl(0, .16, 0, .26, .04, 0xfff6c8, 1, 10); },
  key(b) { for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; b.ball(Math.cos(a) * .15, .16 + Math.sin(a) * .15, 0, .06, 0xffd77e); } b.box(0, -.34, 0, .07, .36, .07, 0xffd77e); b.box(.08, -.3, 0, .1, .06, .06, 0xffd77e); b.box(.08, -.18, 0, .1, .06, .06, 0xffd77e); },
  koi(b) { b.ball(0, 0, .1, .11, 0xffffff, 0, .5); b.ball(0, 0, -.08, .09, 0xffffff, 0, .5); b.box(0, -.02, -.3, .14, .04, .14, 0xffffff, .78); },
  frame(b) { for (const sx of [-1, 1]) for (const sz of [-1, 1]) { b.box(sx * .86, 0, sz * 1.1, .56, .05, .12, 0xffe27a); b.box(sx * 1.1, 0, sz * .86, .12, .05, .56, 0xffe27a); } b.ball(0, .03, 0, .12, 0xffffff, 0, .3); },     // camera viewfinder corners on the ground
  glove(b) { b.box(0, -.2, 0, .3, .36, .14, 0x3a2a22); for (let k = 0; k < 4; k++) b.box(-.11 + k * .074, .16, 0, .06, .2, .12, 0x3a2a22); b.box(-.2, -.06, 0, .08, .2, .12, 0x3a2a22, 0, 0, 0, .5); b.box(0, -.26, 0, .34, .1, .16, 0x8a6a4a); },
  pine(b) { pine(b, 0, 0, 1); },
  lamp(b) { b.cyl(0, 0, 0, .07, 3, 0x3b3b4a, 1, 6); b.box(-.4, 2.9, 0, .9, .07, .07, 0x3b3b4a); b.box(-.8, 2.74, 0, .34, .14, .2, 0xffe9a0); },
};
const UNLIT = new Set(['lantern', 'beads', 'ticket', 'puck', 'key', 'frame', 'glove', 'stem', 'cup', 'disc', 'parasol']), TINT = new Set(['car', 'puck', 'koi', 'stem', 'cup', 'disc', 'parasol', 'ball']), modelGeo = new Map();
function modelGeometry(shape) { let g = modelGeo.get(shape); if (!g) { const b = new Batch(); b.lo = true; MODELS[shape](b); g = keep(b.geo()); modelGeo.set(shape, g); } return g; }

export function items(n, shape = 'coin', col = 0xffd77e, k = 2) {
  const model = !!MODELS[shape];
  const geo = model ? modelGeometry(shape) : shape === 'heart' ? new THREE.OctahedronGeometry(.3) : shape === 'ball' ? new THREE.IcosahedronGeometry(.26, 1) : shape === 'box' ? new THREE.BoxGeometry(.42, .42, .42)
    : shape === 'ring' ? new THREE.TorusGeometry(.26, .08, 6, 12) : new THREE.CylinderGeometry(.3, .3, .1, 10).rotateX(Math.PI / 2);
  const mat = model ? (UNLIT.has(shape) ? new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }) : Look.toy('toy')) : new THREE.MeshBasicMaterial({ fog: false });
  const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const cols = model && !TINT.has(shape) ? [0xffffff] : (Array.isArray(col) ? col : [col]);
  k = model ? 1 : Math.min(k, 1.25); _m.makeScale(0, 0, 0);
  for (let i = 0; i < n; i++) { m.setColorAt(i, _c.set(cols[i % cols.length]).multiplyScalar(k)); m.setMatrixAt(i, _m); }
  world.add(m);
  return { m, set(i, x, y, z, s = 1, ry = 0) { _m.makeRotationY(ry).scale(_s.set(s, s, s)).setPosition(x, y, z); m.setMatrixAt(i, _m); }, color(i, c, kk = k) { m.setColorAt(i, _c.set(c).multiplyScalar(Math.min(kk, 1.25))); m.instanceColor.needsUpdate = true; }, flush() { m.instanceMatrix.needsUpdate = true; } };
}

/* a flat sign with real lettering (canvas texture): highway signs, marquees, stall banners */
export function sign(text, x, y, z, w, h, o = {}) {
  const { bg = '#1f7a45', fg = '#ffffff', ry = 0, border = fg, font = 'bold', glow = false } = o;
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = Math.max(32, Math.round(256 * h / w)); const c = cv.getContext('2d');
  c.fillStyle = bg; c.fillRect(0, 0, cv.width, cv.height); c.strokeStyle = border; c.lineWidth = 6; c.strokeRect(5, 5, cv.width - 10, cv.height - 10);
  const lines = text.split('\n'); let fs = Math.floor((cv.height - 24) / lines.length * .82); c.font = `${font} ${fs}px Arial, Helvetica, sans-serif`;
  const widest = Math.max(...lines.map((l) => c.measureText(l).width)); if (widest > cv.width - 30) { fs = Math.floor(fs * (cv.width - 30) / widest); c.font = `${font} ${fs}px Arial, Helvetica, sans-serif`; }
  c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle'; lines.forEach((l, i) => c.fillText(l, cv.width / 2, cv.height / 2 + (i - (lines.length - 1) / 2) * fs * 1.12));
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glow ? new THREE.MeshBasicMaterial({ map: t, fog: false }) : new THREE.MeshLambertMaterial({ map: t })); m.position.set(x, y, z); m.rotation.y = ry; world.add(m); return m;
}
