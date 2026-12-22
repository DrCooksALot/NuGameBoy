// NuGameBoy · Three Years — engine: renderer, post, loop, input, audio, net, UI.
import * as THREE from 'three';
export const $ = (s) => document.querySelector(s);
export const isMobile = matchMedia('(pointer:coarse)').matches || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
export const params = new URLSearchParams(location.search);
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = (t) => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
export const easeOut = (t) => 1 - Math.pow(1 - t, 3);
export function rng(seed) { let s = (seed | 0) || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 1e6) / 1e6; }; }

/* ---------- storage ---------- */
export const Store = {
  K: 'nugameboy.threeyears.v1',
  load() { try { return JSON.parse(localStorage.getItem(this.K)) || {}; } catch (e) { return {}; } },
  get(k, d) { const o = this.load(); return k in o ? o[k] : d; },
  set(k, v) { const o = this.load(); o[k] = v; try { localStorage.setItem(this.K, JSON.stringify(o)); } catch (e) {} },
};

/* ---------- renderer + post ---------- */
const screenEl = $('#screen');
let canvas = $('#gl');
// Deliberately plain: no shadow maps, no post-processing, default power preference. Phone GPU drivers are the thing that
// kills WebGL contexts, so the fewer exotic features the better. `safe` drops resolution and MSAA after a crash.
// What went wrong last time is kept in localStorage so it can be read off the DIAGNOSTICS screen after a reload.
export const Diag = { gpu: '?',
  list() { return Store.get('diag', []); },
  add(kind, msg) { const l = this.list(); l.push({ k: kind, m: String(msg).slice(0, 140), t: new Date().toISOString().slice(5, 16).replace('T', ' ') }); Store.set('diag', l.slice(-8)); console.warn('[three-years]', kind, msg); },
  clear() { Store.set('diag', []); } };
// start in safe mode (low resolution, no MSAA) if asked with ?safe, or if graphics died twice or more in earlier sessions
let safe = (params.has('safe') || Diag.list().filter((x) => x.k === 'graphics lost').length >= 2) ? 1 : 0;
function makeRenderer(cv) {
  const r = new THREE.WebGLRenderer({ canvas: cv, antialias: safe < 1, stencil: false, alpha: false });
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.15; r.shadowMap.enabled = false;
  try { const gl = r.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'); Diag.gpu = String(x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)).slice(0, 90); } catch (e) {}
  return r;
}
export let renderer = makeRenderer(canvas);
export const bakeShadows = () => {};
export const scene = new THREE.Scene();
export const camera = new THREE.PerspectiveCamera(45, 4 / 3, 0.5, 400);
export const world = new THREE.Group(); world.name = 'world';
scene.add(world);

/* if a phone cannot keep up, trade looks for speed: lower resolution first, then no grass or halos. it only ever steps down */
const STEPS = [1, .85, .7, .6];
export const Quality = { step: 0, sum: 0, n: 0,
  tick(ms) { if (ms > 200 || document.hidden) return; this.sum += ms; if (++this.n < 90) return; const avg = this.sum / this.n; this.sum = this.n = 0;      // long gaps are loading or a hidden tab, not slowness
    if (avg > 27 && this.step < STEPS.length - 1) { this.step++; resize(true); } },
  apply() { if (this.step >= 2) for (const o of world.children) if (o.name === 'grass' || o.name === 'halos') o.visible = false; } };
const fadeEl = $('#fade'); let fadeV = 0;
let lastW = 0, lastH = 0;
function resize(force) {
  const w = screenEl.clientWidth, h = screenEl.clientHeight;
  if (!w || !h || (!force && w === lastW && h === lastH)) return;                 // never reallocate the canvas for a no-op resize
  lastW = w; lastH = h;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, safe ? 1 : isMobile ? 1.5 : 2) * STEPS[Quality.step]); renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.fov = camera.aspect < 1.2 ? 54 : 44; camera.updateProjectionMatrix();
}
new ResizeObserver(() => resize()).observe(screenEl);
resize(true);

/* If the browser takes the graphics context away, get it back. First wait for the browser to restore it;
   if it does not, throw the canvas away and build a fresh renderer on a new one (the scene itself is untouched). */
let lost = false, rebuilds = 0, loop = null;
function watch(cv) {
  cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (lost) return; lost = true; Diag.add('graphics lost', Diag.gpu); UI.toast('graphics hiccup, recovering…'); setTimeout(() => { if (lost) rebuild(); }, 1200); });
  cv.addEventListener('webglcontextrestored', () => { if (!lost) return; lost = false; resize(true); UI.toast('and we are back'); });
}
function rebuild() {
  if (++rebuilds > 6) { UI.toast('graphics keep failing: reload the page'); return; }
  safe = safe || rebuilds >= 2 ? 1 : 0;                                                    // second crash: lower resolution, no MSAA
  try { renderer.setAnimationLoop(null); renderer.dispose(); } catch (e) {}
  const fresh = document.createElement('canvas'); fresh.id = 'gl'; fresh.setAttribute('aria-label', 'Game screen'); canvas.replaceWith(fresh); canvas = fresh;
  try { renderer = makeRenderer(canvas); } catch (e) { UI.toast('this browser will not start WebGL'); return; }
  watch(canvas); lost = false; resize(true); if (loop) renderer.setAnimationLoop(loop); UI.toast('graphics restarted');
}
watch(canvas);
export const _gfx = { get lost() { return lost; }, get rebuilds() { return rebuilds; }, get safe() { return safe; } };

/* recursive disposal; geometries/materials flagged keep are shared caches */
export function disposeTree(obj) {
  obj.traverse((o) => {
    if (o.isInstancedMesh) o.dispose();
    if (o.geometry && !o.geometry.userData.keep) o.geometry.dispose();
    const m = o.material;
    if (m) for (const x of (Array.isArray(m) ? m : [m])) if (!x.userData.keep) { x.map && !x.map.userData.keep && x.map.dispose(); x.dispose(); }
  });
}
export function clearWorld() {
  for (let i = world.children.length - 1; i >= 0; i--) { const c = world.children[i]; world.remove(c); disposeTree(c); }
  scene.fog = null;
}

/* ---------- tweens ---------- */
let tweens = [];
export function tween(dur, fn, e = ease) { return new Promise((res) => tweens.push({ t: 0, dur, fn, e, res })); }
export const wait = (s) => tween(s, () => {}, (x) => x);
export function killTweens() { tweens = []; }
export function fade(to, dur = .6) { const from = fadeV; return tween(dur, (k) => { fadeV = lerp(from, to, k); fadeEl.style.opacity = String(1 - fadeV); }); }

/* ---------- camera rig ---------- */
const _v = new THREE.Vector3();
export const Cam = {
  pos: new THREE.Vector3(0, 8, 14), look: new THREE.Vector3(), tp: new THREE.Vector3(0, 8, 14), tl: new THREE.Vector3(), k: 4, shake: 0,
  set(px, py, pz, lx, ly, lz) { this.tp.set(px, py, pz); this.tl.set(lx, ly, lz); },
  snap() { this.pos.copy(this.tp); this.look.copy(this.tl); },
  // orbit sweep around a point, ending exactly on the current target pose
  orbit(dur, center, r0, h0, a0, a1) {
    const ep = this.tp.clone(), el = this.tl.clone();
    return tween(dur, (k) => {
      const a = lerp(a0, a1, k), blend = ease(clamp((k - .55) / .45, 0, 1));
      _v.set(center.x + Math.sin(a) * r0, h0, center.z + Math.cos(a) * r0);
      this.pos.lerpVectors(_v, ep, blend); this.look.lerpVectors(center, el, blend);
      this.tp.copy(this.pos); this.tl.copy(this.look);
      if (k === 1) { this.tp.copy(ep); this.tl.copy(el); }
    }, (x) => x);
  },
  update(dt) {
    const a = 1 - Math.exp(-this.k * dt);
    this.pos.lerp(this.tp, a); this.look.lerp(this.tl, a);
    camera.position.copy(this.pos);
    if (this.shake > 0) { camera.position.x += (Math.random() - .5) * this.shake; camera.position.y += (Math.random() - .5) * this.shake; this.shake = Math.max(0, this.shake - dt * 1.5); }
    camera.lookAt(this.look);
  },
};

/* ---------- input ---------- */
export const Input = {
  held: new Set(), just: new Set(), axis: { x: 0, y: 0 }, stick: { x: 0, y: 0, on: false }, onDown: null,
  press(a) { if (this.held.has(a)) return; this.held.add(a); this.just.add(a); Sfx.ensure(); this.onDown && this.onDown(a); },
  release(a) { this.held.delete(a); },
  refreshAxis() {
    if (this.stick.on) { this.axis.x = this.stick.x; this.axis.y = this.stick.y; return; }
    const h = this.held; let x = (h.has('RIGHT') ? 1 : 0) - (h.has('LEFT') ? 1 : 0), y = (h.has('DOWN') ? 1 : 0) - (h.has('UP') ? 1 : 0);
    const l = Math.hypot(x, y) || 1; this.axis.x = x / l; this.axis.y = y / l;
  },
};
const haptic = (ms = 8) => { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} };
export const rumble = (ms = 40, mag = .25) => { haptic(ms); Cam.shake = Math.max(Cam.shake, mag); };
(function wireInput() {
  const KEY = { ArrowUp: 'UP', KeyW: 'UP', ArrowDown: 'DOWN', KeyS: 'DOWN', ArrowLeft: 'LEFT', KeyA: 'LEFT', ArrowRight: 'RIGHT', KeyD: 'RIGHT',
    Space: 'A', Enter: 'A', KeyJ: 'A', KeyZ: 'A', KeyK: 'B', KeyX: 'B', Escape: 'B', Backspace: 'B', Tab: 'SELECT', KeyN: 'SELECT', KeyM: 'START', KeyP: 'START' };
  addEventListener('keydown', (e) => { if (e.target.tagName === 'INPUT') return; const a = KEY[e.code]; if (a) { e.preventDefault(); Input.press(a); } }, { passive: false });
  addEventListener('keyup', (e) => { const a = KEY[e.code]; if (a) Input.release(a); });
  addEventListener('blur', () => Input.held.clear());

  document.querySelectorAll('[data-key]').forEach((el) => {
    const k = el.dataset.key;
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (x) {} el.classList.add('active'); haptic(); Input.press(k); }, { passive: false });
    const up = (e) => { e.preventDefault(); el.classList.remove('active'); Input.release(k); };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('lostpointercapture', up);
  });

  // analog thumb-stick that also emits digital d-pad presses (menus, lanes, rhythm)
  const st = $('#stick'), knob = $('#knob'); let pid = null; const dirs = { LEFT: 0, RIGHT: 0, UP: 0, DOWN: 0 };
  const setDir = (d, on) => { if (on && !dirs[d]) { dirs[d] = 1; haptic(5); Input.press(d); } else if (!on && dirs[d]) { dirs[d] = 0; Input.release(d); } };
  const move = (e) => {
    const r = st.getBoundingClientRect(), R = r.width / 2; let x = (e.clientX - r.left - R) / (R * .62), y = (e.clientY - r.top - R) / (R * .62);
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    knob.style.transform = `translate(${x * R * .5}px,${y * R * .5}px)`;
    const dead = l < .22; Input.stick.x = dead ? 0 : x; Input.stick.y = dead ? 0 : y; Input.stick.on = true;
    setDir('LEFT', x < -.5); setDir('RIGHT', x > .5); setDir('UP', y < -.5); setDir('DOWN', y > .5);
  };
  const end = (e) => { if (e.pointerId !== pid) return; pid = null; st.classList.remove('live'); knob.style.transform = '';
    Input.stick.x = Input.stick.y = 0; Input.stick.on = false; for (const d in dirs) setDir(d, false); };
  st.addEventListener('pointerdown', (e) => { e.preventDefault(); pid = e.pointerId; try { st.setPointerCapture(pid); } catch (x) {} st.classList.add('live'); Sfx.ensure(); move(e); }, { passive: false });
  st.addEventListener('pointermove', (e) => { if (e.pointerId === pid) move(e); });
  st.addEventListener('pointerup', end); st.addEventListener('pointercancel', end);

  // tapping the screen itself is "A" whenever the game is waiting on a card
  screenEl.addEventListener('pointerdown', (e) => { if (UI.tapA && !e.target.closest('[data-i],input,button')) { Input.press('A'); Input.release('A'); } });
  for (const ev of ['contextmenu', 'gesturestart', 'dblclick']) document.addEventListener(ev, (e) => e.preventDefault());
  document.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
})();

/* ---------- audio ---------- */
export const Sfx = {
  ctx: null, out: null, muted: !!Store.get('muted', false),
  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); if (Music.wantTrack && Music.bgm && Music.bgm.paused) Music.bgm.play().catch(() => {}); return; }
    try { const AC = window.AudioContext || window.webkitAudioContext; this.ctx = new AC(); this.out = this.ctx.createGain(); this.out.gain.value = this.muted ? 0 : .5; this.out.connect(this.ctx.destination); } catch (e) {}
    if (this.ctx) Music.kick();
  },
  now() { return this.ctx ? this.ctx.currentTime : performance.now() / 1000; },
  beep(f = 440, d = .1, type = 'square', vol = .15, when = 0, slide = 0) {
    if (!this.ctx) return; const t = this.ctx.currentTime + when, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + d);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + d);
    o.connect(g); g.connect(this.out); o.start(t); o.stop(t + d + .03);
  },
  noise(d = .05, vol = .1, when = 0) {
    if (!this.ctx) return; const n = Math.floor(this.ctx.sampleRate * d), b = this.ctx.createBuffer(1, n, this.ctx.sampleRate), a = b.getChannelData(0);
    for (let i = 0; i < n; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = b; g.gain.value = vol; s.connect(g); g.connect(this.out); s.start(this.ctx.currentTime + when);
  },
  pick() { this.beep(660, .07, 'square', .14); this.beep(990, .1, 'square', .14, .06); },
  big() { [523, 659, 784, 1046].forEach((f, i) => this.beep(f, .16, 'triangle', .18, i * .09)); },
  bad() { this.beep(180, .18, 'sawtooth', .12, 0, -90); },
  move() { this.beep(520, .04, 'square', .07); },
  ok() { this.beep(720, .07, 'square', .12); this.beep(960, .1, 'triangle', .12, .07); },
  back() { this.beep(240, .09, 'square', .1); },
  jump() { this.beep(300, .16, 'square', .1, 0, 400); },
  dash() { this.noise(.09, .08); },
  toggleMute() { this.muted = !this.muted; Store.set('muted', this.muted); if (this.out) this.out.gain.value = this.muted ? 0 : .5; if (Music.bgm) Music.bgm.muted = this.muted; return this.muted; },
};
document.addEventListener('visibilitychange', () => { if (!Sfx.ctx) return; if (document.hidden) { Sfx.ctx.suspend(); Music.bgm && Music.bgm.pause(); } else { Sfx.ctx.resume(); if (Music.wantTrack && Music.bgm) Music.bgm.play().catch(() => {}); } });

/* ---------- music: a tiny 4-voice chiptune sequencer (lead, arpeggio, bass, drums). every song is in a major key ---------- */
const MAJ = [0, 2, 4, 5, 7, 9, 11];
const deg = (root, d) => root + 12 * Math.floor(d / 7) + MAJ[((d % 7) + 7) % 7];
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
export const Music = {
  song: null, t0: 0, step: 0, next: 0, timer: 0, bgm: $('#bgm'), wantTrack: false,
  // Boatfriend, the recorded track: plays on the title screen and menus. levels use the chiptunes below.
  track() { this.stop(); this.song = null; this.wantTrack = true; if (this.bgm) { this.bgm.volume = .4; this.bgm.muted = Sfx.muted; if (Sfx.ctx) this.bgm.play().catch(() => {}); } },
  // song: { bpm, root (midi), beats (per bar), chords [scale degree per bar], lead [degree | null | '-' per 8th note], wave, drums, swing }
  play(song, delay = .1) { this.stop(); this.wantTrack = false; if (this.bgm) this.bgm.pause(); this.song = song; if (!song || !Sfx.ctx) return; this.step = 0; this.t0 = this.next = Sfx.ctx.currentTime + delay; this.timer = setInterval(() => this.tick(), 50); this.tick(); },
  kick() { if (this.wantTrack) { if (this.bgm && this.bgm.paused) this.bgm.play().catch(() => {}); } else if (this.song && !this.timer) this.play(this.song); },          // audio unlocked after the song was requested
  stop() { clearInterval(this.timer); this.timer = 0; },
  tick() {
    const s = this.song, c = Sfx.ctx; if (!s || !c || c.state !== 'running') return; const e8 = 30 / s.bpm, per = s.beats * 2, len = s.chords.length * per;
    if (this.next < c.currentTime - .3) this.next = c.currentTime + .05;     // fell behind (tab was asleep): jump ahead instead of machine-gunning
    while (this.next < c.currentTime + .2) {
      const i = this.step % len, bar = Math.floor(i / per), k = i % per, at = this.next - c.currentTime + (s.swing && k % 2 ? e8 * s.swing : 0), ch = s.chords[bar];
      const n = s.lead[i];
      if (typeof n === 'number') { let hold = 1; while (s.lead[(i + hold) % s.lead.length] === '-' && hold < 8) hold++; Sfx.beep(hz(deg(s.root + 12, n)), e8 * hold * .92, s.wave || 'square', .055, at); }
      if (k % 2 === 0) Sfx.beep(hz(deg(s.root - 24, ch + (k % 4 === 2 && s.beats === 4 ? 4 : 0))), e8 * 1.7, 'triangle', .13, at);       // bass: root, fifth
      Sfx.beep(hz(deg(s.root, ch + [0, 2, 4, 2, 7, 4, 2, 4][k % 8])), e8 * .8, 'triangle', .035, at);                                   // arpeggio
      const d = s.drums || 'pop';
      if (d !== 'none') { if (k === 0 || (d === 'pop' && k === 4) || (d === 'drive' && k % 2 === 0)) Sfx.beep(130, .11, 'sine', .22, at, -80);
        if ((s.beats === 4 && (k === 2 || k === 6)) || (s.beats === 3 && (k === 2 || k === 4))) Sfx.noise(.07, .07, at); else if (k % 2) Sfx.noise(.025, .03, at); }
      this.next += e8; this.step++;
    }
  },
};

/* ---------- networking: 2 phones, one room code ---------- */
export const Net = {
  role: 'solo', open: false, code: null, h: new Map(), onOpen: null, onClose: null, onStatus: null, _t: null,
  status(t) { this.onStatus && this.onStatus(t); },
  get two() { return this.open; }, get isHost() { return this.role !== 'client'; },
  on(t, fn) { this.h.set(t, fn); }, off(t) { this.h.delete(t); },
  send(t, d) { if (this.open && this._t) try { this._t.send({ t, d }); } catch (e) {} },
  _recv(m) { if (!m || !m.t) return; const f = this.h.get(m.t); f && f(m.d); },
  _up() { this.open = true; $('#netBadge').textContent = (this.role === 'host' ? 'P1 · ' : 'P2 · ') + this.code; this.onOpen && this.onOpen(); },
  _down() { if (!this.open) return; this.open = false; $('#netBadge').textContent = 'SOLO'; this.onClose && this.onClose(); },
  close() { try { this._t && this._t.close(); } catch (e) {} this._t = null; this.open = false; this.role = 'solo'; this.code = null; $('#netBadge').textContent = 'SOLO'; },
  newCode() { const C = 'BCDFGHJKMNPQRTVWXYZ2346789'; let s = ''; for (let i = 0; i < 4; i++) s += C[Math.floor(Math.random() * C.length)]; return s; },
  async host() { this.close(); this.role = 'host'; this.code = this.newCode(); this._t = await makeTransport(this, true, this.code); return this.code; },
  async join(code) { this.close(); this.role = 'client'; this.code = code.toUpperCase().trim(); this._t = await makeTransport(this, false, this.code); },
};
let peerLib = null;
function loadPeer() { return peerLib || (peerLib = new Promise((res, rej) => { const s = document.createElement('script'); s.src = './vendor/peerjs.min.js'; s.onload = res; s.onerror = () => { peerLib = null; rej(new Error('offline')); }; document.head.appendChild(s); })); }
let relayOK = null;
/* server.js relays messages between the two players over one WebSocket each: no WebRTC, no third-party matchmaking, works on any network the page loads on */
function relay(net, hosting, code) {
  return new Promise((res, rej) => {
    let ws, opened = false; try { ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ty-ws?room=' + code + '&role=' + (hosting ? 'host' : 'join')); } catch (e) { return rej(e); }
    const to = setTimeout(() => { if (!opened) { try { ws.close(); } catch (e) {} rej(new Error('no relay')); } }, 2500);
    ws.onopen = () => { opened = true; clearTimeout(to); net.status(hosting ? 'room is open · waiting for player 2' : 'knocking on room ' + code + '…');
      res({ send: (m) => ws.readyState === 1 && ws.send(JSON.stringify(m)), close: () => { try { ws.close(); } catch (e) {} } }); };
    ws.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch (x) { return; }
      if (m.t === '_ok') { net.status('connected'); net._up(); } else if (m.t === '_bye') net._down(); else if (m.t === '_noroom') { net.status('no room with that code'); UI.toast('no room with that code'); } else net._recv(m); };
    ws.onerror = () => { if (!opened) { clearTimeout(to); rej(new Error('no relay')); } };
    ws.onclose = () => { if (opened) net._down(); };
  });
}
/* Works from any static host (GitHub Pages included): both players talk through public MQTT brokers over secure WebSockets.
   Outbound connections only, so home routers and mobile carriers cannot block it the way they block phone-to-phone WebRTC.
   A tiny MQTT 3.1.1 client: CONNECT, SUBSCRIBE, PUBLISH (QoS 0), PINGREQ. Every reachable broker is used at once and duplicates are dropped. */
const BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
const _enc = new TextEncoder(), _dec = new TextDecoder();
const mStr = (t) => { const b = _enc.encode(t); return [b.length >> 8, b.length & 255, ...b]; };
const mPkt = (type, body) => { const len = []; let n = body.length; do { let d = n % 128; n = Math.floor(n / 128); if (n > 0) d |= 128; len.push(d); } while (n > 0); return new Uint8Array([type, ...len, ...body]); };
function brokerRelay(net, hosting, code) {
  return new Promise((res, rej) => {
    const base = 'nugb/ty/' + code + '/', pubT = base + (hosting ? 'h' : 'g'), subT = base + (hosting ? 'g' : 'h'), sid = Math.random().toString(36).slice(2, 10);
    const socks = [], timers = []; let settled = false, closed = false, linked = false, seq = 0, lastIn = 0, peerSid = null, heard = 0;
    const publish = (m) => { const p = mPkt(0x30, [...mStr(pubT), ..._enc.encode(JSON.stringify({ s: sid, n: ++seq, m }))]); for (const k of socks) if (k.ok && k.ws.readyState === 1) try { k.ws.send(p); } catch (e) {} };
    const down = (why) => { if (!linked) return; linked = false; net.status(why); net._down(); };
    const onMsg = (o) => { if (!o || typeof o.n !== 'number' || !o.m) return;
      if (o.s !== peerSid) { peerSid = o.s; lastIn = 0; }                              // the other player reloaded: start counting again
      if (o.n <= lastIn) return; lastIn = o.n; heard = Date.now(); const m = o.m;       // same message arriving through a second broker
      if (m.t === '_hi') { if (hosting) { publish({ t: '_ok' }); if (!linked) { linked = true; net.status('connected'); net._up(); } } }
      else if (m.t === '_ok') { if (!hosting && !linked) { linked = true; net.status('connected'); net._up(); } }
      else if (m.t === '_bye') down('the other player left');
      else if (m.t !== '_hb' && linked) net._recv(m); };
    const begin = () => { net.status(hosting ? 'room is open · waiting for player 2' : 'knocking on room ' + code + '…'); heard = Date.now();
      if (!hosting) { publish({ t: '_hi' }); timers.push(setTimeout(() => { if (!linked && !closed) net.status('no answer yet. is the code right, and is the host still on the room screen?'); }, 9000)); }
      timers.push(setInterval(() => { for (const k of socks) if (k.ok && k.ws.readyState === 1) try { k.ws.send(new Uint8Array([0xc0, 0])); } catch (e) {}
        if (linked) { publish({ t: '_hb' }); if (Date.now() - heard > 12000) down('lost the other player'); } else if (!hosting) publish({ t: '_hi' }); }, 2000)); };
    const api = { send: (m) => { if (linked) publish(m); }, close: () => { if (closed) return; closed = true; if (linked) publish({ t: '_bye' }); timers.forEach((t) => { clearInterval(t); clearTimeout(t); }); setTimeout(() => socks.forEach((k) => { try { k.ws.close(); } catch (e) {} }), 200); } };
    net.status('reaching the relay…');
    for (const url of BROKERS) { let ws; try { ws = new WebSocket(url, 'mqtt'); } catch (e) { continue; } ws.binaryType = 'arraybuffer'; const k = { ws, ok: false, buf: new Uint8Array(0) }; socks.push(k);
      ws.onopen = () => ws.send(mPkt(0x10, [...mStr('MQTT'), 4, 2, 0, 30, ...mStr('ty' + sid + socks.indexOf(k))]));          // CONNECT, clean session, 30 s keep-alive
      ws.onmessage = (e) => { const inb = new Uint8Array(e.data), buf = new Uint8Array(k.buf.length + inb.length); buf.set(k.buf); buf.set(inb, k.buf.length); k.buf = buf;
        for (;;) { const b = k.buf; if (b.length < 2) return; let len = 0, mul = 1, i = 1, done = false; for (; i < b.length && i < 5; i++) { len += (b[i] & 127) * mul; mul *= 128; if (!(b[i] & 128)) { done = true; i++; break; } }
          if (!done || b.length < i + len) return; const type = b[0] >> 4, body = b.subarray(i, i + len); k.buf = b.slice(i + len);
          if (type === 2) { if (body[1] === 0) ws.send(mPkt(0x82, [0, 1, ...mStr(subT), 0])); else try { ws.close(); } catch (x) {} }                // CONNACK -> SUBSCRIBE
          else if (type === 9) { k.ok = true; if (!settled) { settled = true; begin(); res(api); } }                                              // SUBACK: this broker is live
          else if (type === 3) { const tl = (body[0] << 8) | body[1]; try { onMsg(JSON.parse(_dec.decode(body.subarray(2 + tl)))); } catch (x) {} } } };       // PUBLISH
      ws.onerror = () => {}; ws.onclose = () => { k.ok = false; if (settled && !closed && socks.every((x) => !x.ok)) down('lost the relay'); }; }
    setTimeout(() => { if (!settled) { settled = true; closed = true; socks.forEach((k) => { try { k.ws.close(); } catch (e) {} }); rej(new Error('no relay')); } }, 7000);
  });
}
async function makeTransport(net, hosting, code) {
  if (params.get('net') === 'local') { // same-browser tabs; used for testing without a signalling server
    const ch = new BroadcastChannel('ty-' + code);
    ch.onmessage = (e) => { const m = e.data; if (m.t === '_hi') { if (hosting) ch.postMessage({ t: '_ok' }); net._up(); } else if (m.t === '_ok') net._up(); else if (m.t === '_bye') net._down(); else net._recv(m); };
    if (!hosting) ch.postMessage({ t: '_hi' });
    return { send: (m) => ch.postMessage(m), close: () => { ch.postMessage({ t: '_bye' }); ch.close(); } };
  }
  if (relayOK !== false) { try { const t = await relay(net, hosting, code); relayOK = true; return t; } catch (e) { relayOK = false; } }   // same-origin relay first; public PeerJS otherwise
  if (params.get('net') !== 'p2p') { try { return await brokerRelay(net, hosting, code); } catch (e) {} }                    // public relay next; direct WebRTC only as a last resort
  net.status('loading…');
  await loadPeer();
  net.status('reaching the matchmaking server…');
  const WHY = { 'peer-unavailable': 'no room with that code', 'unavailable-id': 'that code is taken, try again', network: 'lost the matchmaking server', 'server-error': 'matchmaking server is down', 'socket-error': 'matchmaking server is down', 'socket-closed': 'matchmaking server closed', 'browser-incompatible': 'this browser cannot do peer-to-peer', webrtc: 'the two phones could not reach each other' };
  return new Promise((res, rej) => {
    const peer = hosting ? new window.Peer('nugb-ty-' + code) : new window.Peer(); let conn = null, done = false;
    const wire = (c) => { conn = c;
      c.on('open', () => { net.status('connected'); net._up(); }); c.on('data', (m) => net._recv(typeof m === 'string' ? JSON.parse(m) : m));
      c.on('close', () => net._down()); c.on('error', (e) => { net.status(WHY[e && e.type] || 'connection error'); net._down(); });
      c.on('iceStateChanged', (st) => { if (st === 'checking') net.status('linking the two phones…'); else if (st === 'failed') net.status(WHY.webrtc); else if (st === 'disconnected') net.status('link dropped, retrying…'); }); };
    const api = { send: (m) => conn && conn.open && conn.send(m), close: () => { try { peer.destroy(); } catch (e) {} } };
    peer.on('open', () => { done = true;
      if (hosting) net.status('room is open · waiting for player 2');
      else { net.status('found the server · knocking on room ' + code + '…'); wire(peer.connect('nugb-ty-' + code, { reliable: true, serialization: 'json' })); }
      res(api); });
    peer.on('connection', (c) => { if (hosting && !conn) { net.status('player 2 found · linking…'); wire(c); } });
    peer.on('error', (e) => { const why = WHY[e && e.type] || ('error: ' + (e && e.type || e)); net.status(why); if (!done) rej(new Error(why)); else if (!net.open) UI.toast(why); });
    peer.on('disconnected', () => { if (!net.open) net.status('reconnecting to the server…'); try { peer.reconnect(); } catch (e) {} });
    setTimeout(() => { if (!done) { net.status('matchmaking server did not answer'); rej(new Error('matchmaking server did not answer')); try { peer.destroy(); } catch (e) {} } }, 20000);
  });
}

/* ---------- DOM UI over the 3D screen ---------- */
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
export const UI = {
  tapA: false, _menu: null, _toastT: 0,
  cine(on) { screenEl.classList.toggle('cine', on); },
  card(kicker, title, sub) { const c = $('#card'); if (!title) { c.classList.remove('on'); return; }
    c.children[0].textContent = kicker || ''; c.children[1].textContent = title; c.children[3].textContent = sub || ''; c.classList.add('on'); },
  hud(on, title) { $('#hud').classList.toggle('on', on); if (title != null) $('#hudTitle').textContent = title; if (!on) $('#hudNote').textContent = ''; },
  score(n, icon = '♥', mult = 1) { $('#hudScore').innerHTML = `${icon} <b>${n}</b>${mult > 1 ? ` <em>×${mult}</em>` : ''}`; },
  time(s) { const e = $('#hudTime'); e.textContent = s == null ? '' : `${Math.max(0, Math.ceil(s))}s`; e.style.visibility = s == null ? 'hidden' : 'visible'; e.classList.toggle('low', s != null && s < 6); },
  note(t) { $('#hudNote').textContent = t || ''; },
  pop(t) { const p = $('#pop'); p.textContent = t; p.classList.remove('go'); void p.offsetWidth; p.classList.add('go'); },
  toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(this._toastT); this._toastT = setTimeout(() => e.classList.remove('on'), 2200); },
  say(who, text) { const d = $('#dialog'); if (!text) { d.classList.remove('on'); return; } d.querySelector('.who').textContent = who || ''; d.querySelector('.txt').textContent = text; d.classList.add('on'); },
  panel(html, clear = false) { const p = $('#panel'); this._menu = null; if (html == null) { p.classList.remove('on'); p.innerHTML = ''; return p; } p.innerHTML = `<div class="win">${html}</div>`; p.classList.remove('dark'); p.classList.toggle('clear', clear); p.classList.add('on'); return p; },
  // d-pad + tap navigable list. items: [{label, hint, off, fn}]
  menu({ kicker = '', title = '', text = '', items, back, clear = false, sel = 0 }) {
    const p = this.panel(`${kicker ? `<div class="kicker">${esc(kicker)}</div>` : ''}${title ? `<h2>${esc(title)}</h2>` : ''}${text ? `<p>${esc(text)}</p>` : ''}<div class="list"></div>`, clear);
    const list = p.querySelector('.list'), m = { items, sel, back, top: 0 };
    const MAXV = 5;
    const draw = () => { if (m.sel < m.top) m.top = m.sel; if (m.sel >= m.top + MAXV) m.top = m.sel - MAXV + 1;
      list.innerHTML = items.map((it, i) => (i < m.top || i >= m.top + MAXV) ? '' : `<div class="item${i === m.sel ? ' sel' : ''}${it.off ? ' off' : ''}" data-i="${i}"><span>${i === m.sel ? '▸ ' : ''}${esc(it.label)}</span><small>${it.hint || ''}</small></div>`).join(''); };
    list.onpointerdown = (e) => { const el = e.target.closest('[data-i]'); if (!el) return; const i = +el.dataset.i; if (m.sel !== i) { m.sel = i; draw(); Sfx.move(); } else m.input('A'); };
    m.input = (a) => {
      const n = items.length; let s = m.sel;
      if (a === 'UP' || a === 'DOWN') { const d = a === 'UP' ? -1 : 1; for (let k = 0; k < n; k++) { s = (s + d + n) % n; if (!items[s].off) break; } if (s !== m.sel) { m.sel = s; draw(); Sfx.move(); } }
      else if (a === 'A' || a === 'START') { const it = items[m.sel]; if (it && !it.off && it.fn) { Sfx.ok(); it.fn(); } else Sfx.back(); }
      else if (a === 'B' && back) { Sfx.back(); back(); }
    };
    while (items[m.sel] && items[m.sel].off && m.sel < items.length - 1) m.sel++;
    draw(); this._menu = m; return m;
  },
};

/* ---------- main loop ---------- */
export const App = { mode: null, t: 0 };
export function setMode(m) { App.mode = m || null; }
Input.onDown = (a) => {
  if (a === 'SELECT') { UI.toast(Sfx.toggleMute() ? 'sound off' : 'sound on'); return; }
  if (UI._menu) { UI._menu.input(a); return; }
  App.mode && App.mode.down && App.mode.down(a);
};
let last = 0, errShown = 0;
function report(e) { console.error('[three-years]', e); Diag.add('error', (e && e.message || e) + ' @ ' + String(e && e.stack || '').split('\n')[1]); if (errShown++ < 3) UI.toast('oops: ' + String(e && e.message || e).slice(0, 60)); }
addEventListener('error', (e) => report(e.error || e.message)); addEventListener('unhandledrejection', (e) => report(e.reason));
export function start() {
  loop = (ms) => {
    const dt = Math.min(.05, (ms - last) / 1000 || .016); Quality.tick(ms - last); Quality.apply(); last = ms; App.t += dt;
    Input.refreshAxis();
    // one bad frame must never freeze the game: catch, report on screen, keep drawing
    try {
      for (let i = tweens.length - 1; i >= 0; i--) { const w = tweens[i]; if (!w) continue; w.t += dt; const k = Math.min(1, w.t / w.dur); w.fn(w.e(k)); if (k >= 1) { const j = tweens.indexOf(w); if (j >= 0) tweens.splice(j, 1); w.res(); } }
      App.mode && App.mode.update && App.mode.update(dt, App.t);
    } catch (e) { report(e); }
    Cam.update(dt);
    if (!lost) { try { renderer.render(scene, camera); } catch (e) { report(e); } }
    Input.just.clear();
  };
  renderer.setAnimationLoop(loop);
}
export function snapshot() { try { renderer.render(scene, camera); return canvas.toDataURL('image/jpeg', .86); } catch (e) { return ''; } }
export { THREE };
