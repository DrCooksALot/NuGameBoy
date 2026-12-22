// Three Years — the look: light worked out once per level on the CPU, and the materials that use it.
//   No shadow maps, no render targets, no post-processing: all three have blanked the screen on a real phone.
//   Instead, when a level's scenery is merged, every piece's outline is projected onto the ground along the sun and drawn
//   into a small canvas. That becomes one ordinary RGBA texture per area: alpha = sun shadow + contact shade, rgb = coloured
//   light falling on the ground from lamps, windows and neon. Materials read it by world position.
import { THREE, world, scene, renderer, Diag, _gfx } from './engine.js';

const PSIZE = 256;                                       // shadow and light-pool resolution per area
const _c = new THREE.Color(), blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); blank.needsUpdate = true;
export const time = { value: 0 };
let L = null;
/* people who never move are drawn into the baked shadow, which saves a draw call each */
export const stand = (x, z) => { if (L) L.people.push([x, z]); };
/* a fresh level: sky() calls this first. area 0 is the main play area; the lawn uses it too */
export function begin(top) {
  renderer.debug.onShaderError = onBad; if (L) for (const a of L.areas) a.tex && a.tex.dispose();
  _c.set(top); const night = _c.r * .3 + _c.g * .6 + _c.b * .1 < .02;
  L = { night, sun: [.5, 1, .6], areas: [], turf: [], people: [], main: slot(), shade: { value: new THREE.Color(night ? 0x8088b0 : 0x929cc4) }, pool: { value: night ? 1.5 : .25 }, rim: { value: new THREE.Color(night ? 0x5a6ad0 : 0xfff0d8).multiplyScalar(night ? .3 : .16) } };
}
const slot = () => ({ tex: { value: blank }, rg: { value: new THREE.Vector4(0, 0, 0, 0) } });
export function sun(x, y, z) { if (!L) begin(0x88aaff); const sx = x / y; L.sun = [Math.sign(sx || 1) * Math.max(.72, Math.abs(sx)), 1, .2]; }        // shadows fall mostly sideways: straight back, the camera would never see them
export const sunDir = () => (L ? L.sun : [.5, 1, .6]);

/* ───────── materials: one Lambert shader with small additions ───────── */
let plain = false; const live = new Set();                             // if a phone's driver rejects the shader, everything falls back to the stock material
const onBad = (gl, prog, vs, fs) => { if (plain) return; plain = true; Diag.add('shader', (gl.getShaderInfoLog(fs) || gl.getShaderInfoLog(vs) || gl.getProgramInfoLog(prog) || '?').slice(0, 120)); for (const m of live) { m.onBeforeCompile = () => {}; m.customProgramCacheKey = () => 'plain'; m.needsUpdate = true; } };
const VERT = `attribute vec4 edge; varying vec3 vW; varying vec3 vN; varying vec4 vE;`;
const VMAIN = `vec4 wq = vec4(transformed, 1.); vec3 wn = objectNormal;
  #ifdef USE_INSTANCING
    wq = instanceMatrix * wq; wn = mat3(instanceMatrix) * wn;
  #endif
  vW = (modelMatrix * wq).xyz; vN = normalize(mat3(modelMatrix) * wn); vE = edge;`;
const FRAG = `varying vec3 vW; varying vec3 vN; varying vec4 vE; uniform float uT; uniform sampler2D uBk; uniform vec4 uRg; uniform vec3 uShade, uRim; uniform float uPool;
  float h21(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
  float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1., 0.)), f.x), mix(h21(i + vec2(0., 1.)), h21(i + vec2(1., 1.)), f.x), f.y); }`;
const SURF = {
  // toy pieces: a worn, lighter line along every edge, a darker foot where things meet the ground, dabbed leaves on anything green and round
  toy: `{ float px = fwidth(vE.x) + fwidth(vE.y); vec2 d = vE.zw - abs(vE.xy); float e = min(d.x, d.y), wd = min(.045, min(vE.z, vE.w) * .3);
      float on = (1. - smoothstep(wd * .4, wd + px, e)) * clamp(1.6 - px * 14., 0., 1.) * step(.02, wd); diffuseColor.rgb *= 1. + on * (vN.y > -.2 ? .34 : .1);
      float up = clamp(vN.y, 0., 1.); if (vW.y > -.3) diffuseColor.rgb *= mix(.7 + .3 * smoothstep(-.05, .85, vW.y), 1., up * up);
      // big flat floors near the ground get faint paving joints and some wear, so streets and decks are not one flat colour
      if (up > .95 && vW.y < .4 && min(vE.z, vE.w) > 2.6 && vE.z < 900.) { vec2 g = vec2(vW.x * 1.1, vW.z * 2.2); g.x += step(1., mod(g.y, 2.)) * .5; vec2 f = abs(fract(g) - .5), w = fwidth(g); float j = max(smoothstep(.5 - .05 - w.x, .5 - .02, f.x), smoothstep(.5 - .07 - w.y, .5 - .03, f.y)) * clamp(1.4 - max(w.x, w.y) * 5., 0., 1.);
        diffuseColor.rgb *= (.9 + .16 * vn(vW.xz * .4)) * (.95 + .1 * h21(floor(g))) * (1. - j * .13); }
      if (vE.z < 0.) { float n = vn(vec2(vW.x + vW.y * .7, vW.z - vW.y * .8) * 7.) * .6 + vn(vec2(vW.x - vW.y, vW.z + vW.y) * 15.) * .4; diffuseColor.rgb *= .86 + .13 * floor(n * 3.2 + up * .9); } }`,
  ground: `{ float n = vn(vW.xz * .23), m = vn(vW.xz * 1.7 + 9.), b = vn(vec2(vW.x * 15., vW.z * 5.)); float near = 1. - smoothstep(18., 46., length(vViewPosition));
      diffuseColor.rgb *= mix(vec3(.84, .93, .95), vec3(1.13, 1.06, .9), n) * (.95 + .1 * m) * (1. + (b - .5) * .16 * near); }`,
  water: `{ vec2 p = vW.xz * .95; float t = uT; float far = 1. - smoothstep(16., 70., length(vViewPosition)), tp = step(.5, vN.y);
      float a = sin(p.x * 1.1 + sin(p.y * 1.7 + t * .7) * 1.2 + t * .35) * sin(p.y * 1.5 + sin(p.x * 1.2 - t * .5) * 1.3 - t * .2);
      float net = (1. - smoothstep(.0, .13, abs(a))) * far; float deep = vn(p * .35 + t * .05);
      vec2 d = vE.zw - abs(vE.xy); float e = min(d.x, d.y) + sin(p.x * 3. + p.y * 3. + t * 1.4) * .05; float foam = (1. - smoothstep(.1, .17, e)) * .55 + (1. - smoothstep(.02, .05, abs(e - .36 - .06 * sin(t * .9)))) * .25;
      diffuseColor.rgb *= .84 + .3 * deep; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.5 + .045, net * tp * .55); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.6 + .16, foam * tp); }` };
const LIT = `{ vec3 V = normalize(vViewPosition); float fr = 1. - clamp(dot(normal, V), 0., 1.); outgoingLight += uRim * fr * fr * fr * (.35 + .65 * clamp(vN.y + .4, 0., 1.)) * RIMK;
  #ifdef BAKED
    vec2 q = (vW.xz - uRg.xy) * uRg.zw, e2 = min(q, 1. - q); float k = smoothstep(0., .05, min(e2.x, e2.y));
    if (k > 0.) { vec4 bk = texture2D(uBk, q); float up = smoothstep(.4, .9, vN.y), low = (1. - smoothstep(.3, .62, vW.y)) * up;
      outgoingLight *= mix(vec3(1.), uShade, (1. - bk.a) * low * k);
      outgoingLight += (diffuseColor.rgb * .85 + .012) * bk.rgb * uPool * k * max(low, (1. - smoothstep(.2, 2.8, vW.y)) * .7); }
  #endif
}`;
/* kind: toy | ground | water. area: which baked area it reads, or null for things that move */
export function toy(kind = 'toy', area = null, o = {}) {
  const m = new THREE.MeshLambertMaterial(kind === 'ground' ? o : { vertexColors: true, ...o }); if (plain) return m;
  if (!L) begin(0x88aaff); const s = area || slot(), l = L;
  m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, { uT: time, uBk: s.tex, uRg: s.rg, uShade: l.shade, uRim: l.rim, uPool: l.pool });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + VERT).replace('#include <project_vertex>', '#include <project_vertex>\n' + VMAIN);
    sh.fragmentShader = (area ? '#define BAKED\n' : '') + `#define RIMK ${kind === 'toy' ? '1.' : '.25'}\n` + sh.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + SURF[kind]).replace('#include <opaque_fragment>', LIT + '\n#include <opaque_fragment>'); };
  m.customProgramCacheKey = () => kind + (area ? 'B' : ''); live.add(m); m.addEventListener('dispose', () => live.delete(m)); return m;
}
export const mainArea = () => { if (!L) begin(0x88aaff); return L.main; };
export const lawn = (mesh) => { L.turf.push(mesh); };

/* ───────── the bake ───────── */
const cv = document.createElement('canvas'); cv.width = cv.height = 1024; const g2 = cv.getContext('2d', { willReadFrequently: true });
function hull(p) {                                                     // p: flat [x, z, …]. every piece is convex, so its shadow is the hull of its projected corners
  const n = p.length / 2, idx = Array.from({ length: n }, (_, i) => i).sort((a, b) => p[a * 2] - p[b * 2] || p[a * 2 + 1] - p[b * 2 + 1]), out = [];
  const cr = (o, a, b) => (p[a * 2] - p[o * 2]) * (p[b * 2 + 1] - p[o * 2 + 1]) - (p[a * 2 + 1] - p[o * 2 + 1]) * (p[b * 2] - p[o * 2]);
  for (const dir of [0, 1]) { const s = out.length; for (let k = 0; k < n; k++) { const i = idx[dir ? n - 1 - k : k]; while (out.length >= s + 2 && cr(out[out.length - 2], out[out.length - 1], i) <= 0) out.pop(); out.push(i); } out.pop(); }
  return out;
}
function blur(a, n, r) { r = Math.max(1, Math.round(r)); const t = new Float32Array(a.length), w = 2 * r + 1;      // two box passes each way
  for (let pass = 0; pass < 2; pass++) for (const [src, dst, st, ln] of [[a, t, 1, n], [t, a, n, 1]]) for (let j = 0; j < n; j++) { const o = j * ln; let s = 0;
    for (let i = -r; i <= r; i++) s += src[o + Math.min(n - 1, Math.max(0, i)) * st];
    for (let i = 0; i < n; i++) { dst[o + i * st] = s / w; s += src[o + Math.min(n - 1, i + r + 1) * st] - src[o + Math.max(0, i - r) * st]; } }
  return a; }

/* pieces: [{ pts: flat xyz corners, y0, y1 }]   lights: [x, y, z, size, r, g, b]   box: [x0, x1, z0, z1] */
export function bake(area, box, pieces, lights, SIZE = 1024) {
  const [x0, x1, z0, z1] = box, sx = SIZE / (x1 - x0), sz = SIZE / (z1 - z0), [lx, , lz] = L.sun;
  g2.globalCompositeOperation = 'source-over'; g2.fillStyle = '#000'; g2.fillRect(0, 0, SIZE, SIZE); g2.globalCompositeOperation = 'lighter';
  const draw = (pc, k, col) => { const n = pc.pts.length / 3, q = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const y = Math.max(0, pc.pts[i * 3 + 1]) * k; q[i * 2] = (pc.pts[i * 3] - lx * y - x0) * sx; q[i * 2 + 1] = (pc.pts[i * 3 + 2] - lz * y - z0) * sz; }
    const h = hull(q); if (h.length < 3) return; g2.fillStyle = col; g2.beginPath(); h.forEach((i, j) => (j ? g2.lineTo(q[i * 2], q[i * 2 + 1]) : g2.moveTo(q[i * 2], q[i * 2 + 1]))); g2.fill(); };
  for (const pc of pieces) if (pc.y1 > .22) { draw(pc, 1, pc.y0 > 1.2 ? '#00ff00' : '#ff0000'); if (pc.y0 < .3) draw(pc, 0, '#0000ff'); }
  for (const [x, z] of L.people) { const pts = []; for (let k = 0; k < 10; k++) { const c = Math.cos(k * .6283), s = Math.sin(k * .6283); pts.push(x + c * .3, .02, z + s * .14, x + c * .34, 1.25, z + s * .14, x + c * .2, 1.6, z); } draw({ pts }, 1, '#ff0000'); }
  const px = g2.getImageData(0, 0, SIZE, SIZE).data, N = SIZE * SIZE, a = new Float32Array(N), b = new Float32Array(N), c = new Float32Array(N);
  for (let i = 0; i < N; i++) { a[i] = px[i * 4] / 255; b[i] = px[i * 4 + 1] / 255; c[i] = px[i * 4 + 2] / 255; }
  blur(a, SIZE, sx * .045); blur(b, SIZE, sx * .16); blur(c, SIZE, sx * .28);
  /* light pools, at a quarter of the size: they are soft anyway */
  const pool = new Float32Array(PSIZE * PSIZE * 3), qx = PSIZE / (x1 - x0), qz = PSIZE / (z1 - z0);
  for (const [x, y, z, w, r, g, bl] of lights) { if (y > 6.5 || y < -.2) continue; const R = 1 + y * .5, k = w / (1 + y * y * .1), i0 = Math.max(0, Math.floor((x - R * 2 - x0) * qx)), i1 = Math.min(PSIZE - 1, Math.ceil((x + R * 2 - x0) * qx)), j0 = Math.max(0, Math.floor((z - R * 2 - z0) * qz)), j1 = Math.min(PSIZE - 1, Math.ceil((z + R * 2 - z0) * qz));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const dx = (i + .5) / qx + x0 - x, dz = (j + .5) / qz + z0 - z, f = 1 - (dx * dx + dz * dz) / (R * R * 4); if (f > 0) { const v = f * f * f * k, o = (j * PSIZE + i) * 3; pool[o] += r * v; pool[o + 1] += g * v; pool[o + 2] += bl * v; } } }
  for (let i = 0; i < pool.length; i++) pool[i] = 1 - Math.exp(-pool[i]);
  const out = new Uint8Array(N * 4), rt = PSIZE / SIZE;
  for (let j = 0; j < SIZE; j++) { const v = Math.max(0, Math.min(PSIZE - 1.001, (j + .5) * rt - .5)), j0 = v | 0, fv = v - j0; for (let i = 0; i < SIZE; i++) { const u = Math.max(0, Math.min(PSIZE - 1.001, (i + .5) * rt - .5)), i0 = u | 0, fu = u - i0, o = (j0 * PSIZE + i0) * 3, p = j * SIZE + i;
    for (let k = 0; k < 3; k++) out[p * 4 + k] = 255 * ((pool[o + k] * (1 - fu) + pool[o + 3 + k] * fu) * (1 - fv) + (pool[o + PSIZE * 3 + k] * (1 - fu) + pool[o + PSIZE * 3 + 3 + k] * fu) * fv);
    out[p * 4 + 3] = 255 * (1 - Math.max(a[p], b[p] * .85)) * (1 - c[p] * .45); } }
  const tex = new THREE.DataTexture(out, SIZE, SIZE); tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true;
  area.tex.value = tex; area.rg.value.set(x0, z0, 1 / (x1 - x0), 1 / (z1 - z0)); L.areas.push({ tex, box, out, size: SIZE });
}
/* how lit a spot on the ground is, for tinting the pixel people: writes into a THREE.Color */
export function tintAt(col, base, x, z) {
  col.copy(base); if (!L) return col;
  for (const { box: b, out, size: SIZE } of L.areas) if (x > b[0] && x < b[1] && z > b[2] && z < b[3]) { const o = ((((z - b[2]) / (b[3] - b[2]) * SIZE) | 0) * SIZE + (((x - b[0]) / (b[1] - b[0]) * SIZE) | 0)) * 4, s = 1 - (255 - out[o + 3]) / 255 * (L.night ? .14 : .2), k = (L.night ? .3 : .06) / 255;
    col.setRGB(col.r * s + out[o] * k, col.g * s + out[o + 1] * k, col.b * s + out[o + 2] * k); return col; }
  return col;
}

/* ───────── grass: tufts on the lawn wherever nothing else stands, swaying a little. one draw call ───────── */
let blades = null;
function bladeGeo() { if (blades) return blades; const p = [], n = [], c = []; for (let i = 0; i < 4; i++) { const a = i * 1.7, r = .07, x = Math.cos(a) * r, z = Math.sin(a) * r, h = .2 + (i % 3) * .05, lx = Math.cos(a) * .08, lz = Math.sin(a) * .05; p.push(x - .035, 0, z, x + .035, 0, z, x + lx, h, z + lz); for (const s of [.72, .72, 1.5]) { n.push(0, 1, 0); c.push(s, s, s); } }
  blades = new THREE.BufferGeometry(); blades.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); blades.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); blades.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); blades.userData.keep = true; return blades; }
export function grass(area, box, pieces) {
  if (!L.turf.length || _gfx.safe || plain) return;
  const [x0, x1, z0, z1] = box, S = 512, sx = S / (x1 - x0), sz = S / (z1 - z0), k = document.createElement('canvas'); k.width = k.height = S; const g = k.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.lineWidth = .32 * sx; g.lineJoin = 'round';
  for (const pc of pieces) if (pc.y0 < .4) { const n = pc.pts.length / 3, q = new Float32Array(n * 2); for (let i = 0; i < n; i++) { q[i * 2] = (pc.pts[i * 3] - x0) * sx; q[i * 2 + 1] = (pc.pts[i * 3 + 2] - z0) * sz; } const h = hull(q); if (h.length < 3) continue; g.beginPath(); h.forEach((i, j) => (j ? g.lineTo(q[i * 2], q[i * 2 + 1]) : g.moveTo(q[i * 2], q[i * 2 + 1]))); g.closePath(); g.fill(); g.stroke(); }
  const px = g.getImageData(0, 0, S, S).data, want = Math.min(1700, Math.round((x1 - x0) * (z1 - z0) * .55)), col = L.turf[0].material.color, pts = []; let s = 77; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < want; i++) { const cx = x0 + r() * (x1 - x0), cz = z0 + r() * (z1 - z0); for (let j = 0; j < 2; j++) { const x = cx + (r() - .5) * .7, z = cz + (r() - .5) * .5, u = ((x - x0) * sx) | 0, v = ((z - z0) * sz) | 0; if (u < 0 || v < 0 || u >= S || v >= S || px[(v * S + u) * 4]) continue; pts.push(x, z, .7 + r() * .7, r()); } }
  const n = pts.length / 4; if (!n) return; const mat = toy('ground', area, { vertexColors: true, side: THREE.DoubleSide }), inner = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh) => { inner(sh); sh.vertexShader = 'uniform float uT;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\n transformed.x += sin(uT * 1.6 + instanceMatrix[3].x * .7 + instanceMatrix[3].z * .5) * .22 * position.y;\n#endif'); sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', 'normal = normalize(vNormal);\n#include <normal_fragment_maps>'); }; mat.customProgramCacheKey = () => 'grass';
  const m = new THREE.InstancedMesh(bladeGeo(), mat, n), M = new THREE.Matrix4(); m.name = 'grass';
  for (let i = 0; i < n; i++) { const k2 = pts[i * 4 + 2]; M.makeRotationY(pts[i * 4 + 3] * 6.28).scale(new THREE.Vector3(k2, k2, k2)).setPosition(pts[i * 4], .012, pts[i * 4 + 1]); m.setMatrixAt(i, M); m.setColorAt(i, _c.copy(col).multiplyScalar(.95 + pts[i * 4 + 3] * .3)); }
  world.add(m);
}

/* ───────── soft halos round lights after dark: one Points draw call, no bloom pass ───────── */
export function halos(lights) {
  if (!L.night || _gfx.safe) return; const hs = lights.filter((l) => l[7]); if (!hs.length) return;
  const p = new Float32Array(hs.length * 3), c = new Float32Array(hs.length * 3), s = new Float32Array(hs.length); hs.forEach((l, i) => { p.set([l[0], l[1], l[2]], i * 3); c.set([l[4], l[5], l[6]], i * 3); s[i] = l[7]; });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('size', new THREE.BufferAttribute(s, 1));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uH: { get value() { return renderer.domElement.height; } } },
    vertexShader: 'attribute vec3 color; attribute float size; uniform float uH; varying vec3 vC; varying float vK; void main(){ vec4 v=modelViewMatrix*vec4(position,1.); vC=color; vK=1.-smoothstep(30.,80.,-v.z); gl_Position=projectionMatrix*v; gl_PointSize=min(96., size*uH*projectionMatrix[1][1]*.5/max(1.,-v.z)); }',
    fragmentShader: 'precision mediump float; varying vec3 vC; varying float vK; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=max(0.,1.-d); gl_FragColor=vec4(vC*a*a*.42*vK,1.); }' }));
  m.name = 'halos'; world.add(m);
}
