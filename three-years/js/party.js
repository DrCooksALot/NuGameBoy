// Three Years — two wedding receptions, two different jobs.
//   bar      cocktail hour: build each guest's drink (glass, ice, a held pour, garnish) and walk it over
//   parade   a second line: gather guests into a line behind you and lead them to the band without crossing it
// Both run for you and a solo partner, or for two phones.
import { $, Input, Cam, UI, Sfx, rumble, clamp, world } from './engine.js';
import { items, FX, makeChar } from './kit.js';

const SK = [0xe6b596, 0xd59a70, 0xb9794f, 0xf0c8a4, 0x9a6a48], HR = [0x1a1412, 0x3a2a20, 0x6b3a24, 0xc8a050, 0x555060], TP = [0xe5484d, 0x3d8bd9, 0xf2efe6, 0xffd27a, 0x4fae6a, 0x8a5ad0, 0xff9ab8, 0x3fb8a8];
const small = (c) => { c.g.scale.setScalar(.82); return c; };      // guests stand a little smaller than the two of you, so you never lose yourselves in the crowd
const guest = (i) => small(makeChar({ skin: SK[i % 5], hair: HR[(i * 3) % 5], top: TP[(i * 5) % 8], legs: [0x2a2a33, 0x3b4a8a, 0x6a5240][i % 3], style: ['short', 'long', 'bun', 'curly'][i % 4] }));
const hex = (c) => '#' + c.toString(16).padStart(6, '0');
const push = (ctx, p, s = 0) => { const B = ctx.bounds; for (const c of ctx.colliders) { const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), m = c.r + .35; if (d < m && d > .001) { p.x = c.x + dx / d * m - dz / d * s; p.z = c.z + dz / d * m + dx / d * s; } } p.x = clamp(p.x, B[0], B[1]); p.z = clamp(p.z, B[2], B[3]); };
const steer = (ctx, c, dt, v) => { const p = c.g.position, ax = Input.axis.x, az = Input.axis.y, l = Math.hypot(ax, az); if (l > .05) { p.x += ax * v * dt; p.z += az * v * dt; c.face = Math.atan2(ax, az); push(ctx, p); } c.anim(dt, l * v / 5); return l; };
const stepTo = (ctx, c, x, z, dt, gap, v) => { const p = c.g.position, dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); if (d <= gap) { c.anim(dt, 0); return true; } const s = Math.min(v * dt, d - gap + .01); p.x += dx / d * s; p.z += dz / d * s; c.face = Math.atan2(dx, dz); push(ctx, p, s * .7); c.anim(dt, .8); return false; };
const overlay = (top) => { const el = document.createElement('div'); el.style.cssText = `position:absolute;left:0;right:0;top:${top};z-index:4;display:flex;flex-direction:column;align-items:center;gap:5px;pointer-events:none;font:700 11px 'Courier New',monospace`; $('#screen').appendChild(el); return el; };

/* ───────────────────────── cocktail hour ───────────────────────── */
const SPIRIT = ['spritz', 'gin', 'whiskey'], GARN = ['lime', 'orange'], LOW = .68, PERFECT = .86, POUR = 1.7;      // a pour is good from LOW to 1, spills past 1; POUR = seconds to fill

export function bar(ctx) {
  const P = ctx.P, me = ctx.me, pal = ctx.pal, mp = me.g.position, pp = pal.g.position, COL = P.cols, GC = P.gcols, SPOT = P.spots, SC = P.spotCols; ctx.bounds = P.bounds;
  const orders = []; for (let i = 0; i < 60; i++) orders.push({ i, ice: i < 2 ? 0 : ctx.rnd() < .6 ? 1 : 0, sp: Math.floor(ctx.rnd() * 3), g: i < 2 ? 2 : Math.floor(ctx.rnd() * 3), spot: i % SPOT.length, done: false });
  const open = () => orders.filter((o) => !o.done).slice(0, 3);
  const guests = SPOT.map(([x, z], i) => { const c = guest(i + 3); c.g.position.set(x, 0, z); c.anim(0, 0); world.add(c.g); ctx.colliders.push({ x, z, r: .4 }); return c; });
  const hand = { me: null, pal: null }; let T = P.time, over = false, dash = 0, cd = 0, pouring = false, noteNow = null, chipNow = '', served = 0;
  const note = (s) => { if (s !== noteNow) { noteNow = s; UI.note(s); } };
  const fits = (h, o) => h && h.fill >= LOW && h.sp === o.sp && h.ice === o.ice && h.g === o.g;
  const says = (h) => [h.ice ? 'ice' : '', h.sp >= 0 ? SPIRIT[h.sp] + (h.fill < LOW ? ' (short)' : '') : '', h.g < 2 ? GARN[h.g] : ''].filter(Boolean).join(' · ') || 'empty glass';

  /* what you see: three orders across the top (ice cube, bottle colour, garnish), each ringed in its guest's colour; a pour meter under them */
  const hud = overlay('12.5%');
  hud.innerHTML = `<div class="ch" style="display:flex;gap:6px"></div><div class="pm" style="width:120px;height:12px;border:2px solid #fff;border-radius:6px;box-shadow:0 0 0 2px #14143a;background:linear-gradient(90deg,#2a2a44 0 ${LOW * 80}%,#3fbf6a ${LOW * 80}% 80%,#d83a4a 80%);position:relative;visibility:hidden"><i style="position:absolute;top:-3px;width:4px;height:14px;background:#fff;border:1px solid #14143a;border-radius:2px;left:0"></i></div>`;
  const elChips = hud.querySelector('.ch'), elPour = hud.querySelector('.pm'), elPin = elPour.firstChild;
  const chips = () => { const key = open().map((o) => o.i + (fits(hand.me, o) ? 'r' : '')).join(','); if (key === chipNow) return; chipNow = key;
    elChips.innerHTML = open().map((o) => `<div style="display:flex;align-items:center;gap:4px;padding:3px 6px;border-radius:6px;border:3px solid ${hex(SC[o.spot])};background:${fits(hand.me, o) ? '#d8ffe0' : '#fff'};box-shadow:0 2px 0 #14143a">
      ${o.ice ? '<i style="width:9px;height:9px;background:#dff4ff;border:1.5px solid #3a6a9a;display:block"></i>' : ''}<i style="width:9px;height:15px;border-radius:3px 3px 2px 2px;background:${hex(COL[o.sp])};border:1.5px solid #2a1a2c;display:block"></i>${o.g < 2 ? `<i style="width:10px;height:10px;border-radius:50%;background:${hex(GC[o.g])};border:1.5px solid #2a1a2c;display:block"></i>` : ''}</div>`).join(''); };

  const cups = items(2, 'cup'), discs = items(SPOT.length, 'disc'), bits = items(4, 'ball');
  const show = (c, h, slot, t) => { const p = c.g.position, y = 1.74 + c.y + Math.sin(t * 5) * .03;
    if (h) { cups.color(slot, h.sp >= 0 ? COL[h.sp] : 0xdff4ff); cups.set(slot, p.x, y, p.z, 1.3, 0); } else cups.set(slot, 0, -9, 0, 0);
    if (h && h.g < 2) { bits.color(slot, GC[h.g]); bits.set(slot, p.x + .14, y + .3, p.z, .42, 0); } else bits.set(slot, 0, -9, 0, 0);
    if (h && h.ice) { bits.color(2 + slot, 0xffffff); bits.set(2 + slot, p.x - .1, y + .27, p.z, .36, 0); } else bits.set(2 + slot, 0, -9, 0, 0); };
  const serve = (i, mine, perfect) => { const o = orders[i]; if (o.done) return false; o.done = true; served++; const [x, z] = SPOT[o.spot], g = guests[o.spot]; g.cheer = 1.2; FX.confetti(x, 1.8, z, perfect ? 34 : 16);
    if (mine) { ctx.add(4 + (perfect ? 2 : 0), x, 1.6, z); ctx.send('bs', i); UI.pop(perfect ? 'perfect pour! cheers' : 'cheers!'); rumble(50, .3); } else Sfx.big(); return true; };
  const hold = (h) => { hand.me = h; ctx.send('bh', h ? [h.ice, h.sp, h.g, h.fill >= LOW ? 1 : 0] : 0); };
  ctx.on('bs', (i) => serve(i, false)); ctx.on('bh', (m) => { hand.pal = m ? { ice: m[0], sp: m[1], g: m[2], fill: m[3] ? 1 : .3 } : null; });
  const near = (list, x, z, r) => { let best = -1, bd = r; list.forEach((q, i) => { const d = Math.hypot(q[0] - x, q[1] - z); if (d < bd) { bd = d; best = i; } }); return best; };

  /* solo: your partner works the last order on the rail, start to finish, a little slower than you */
  const ai = { o: null, step: 0, wait: 0 };
  const partner = (dt) => { let o = ai.o; if (!o || o.done) { hand.pal = null; const list = open().filter((q) => !fits(hand.me, q)); o = ai.o = list[list.length - 1] || null; ai.step = 0; ai.wait = 0; if (!o) { stepTo(ctx, pal, mp.x - 1.4, mp.z + .6, dt, .4, 3.6); return; } }
    const plan = [[P.glasses, () => { hand.pal = { ice: 0, sp: -1, g: 2, fill: 0 }; }, .3], ...(o.ice ? [[P.ice, () => { hand.pal.ice = 1; }, .4]] : []), [P.bottles[o.sp], () => { hand.pal.sp = o.sp; hand.pal.fill = .8; }, 1.5], ...(o.g < 2 ? [[P.garnish[o.g], () => { hand.pal.g = o.g; }, .4]] : []), [SPOT[o.spot], () => { if (serve(o.i, false)) ctx.add(4, SPOT[o.spot][0], 1.6, SPOT[o.spot][1]); hand.pal = null; ai.o = null; }, .3]];
    const [at, act, wait] = plan[ai.step]; if (stepTo(ctx, pal, at[0], at[1], dt, 1.25, 3.7)) { ai.wait += dt; if (ai.wait >= wait) { act(); ai.wait = 0; ai.step++; Sfx.move(); } } };

  ctx.party = { orders, open, hand, P };
  const api = {
    cam() { Cam.set(mp.x * .5, 13, mp.z * .45 + 13.4, mp.x * .5, .4, mp.z * .45 - 1.4); },
    dispose() { hud.remove(); for (const g of guests) world.remove(g.g); },
    update(dt, t) {
      if (over) return; T -= dt; cd -= dt; dash -= dt;
      const A = Input.just.has('A'), hA = Input.held.has('A'), Bk = Input.just.has('B'); let h = hand.me;
      const atGl = Math.hypot(P.glasses[0] - mp.x, P.glasses[1] - mp.z) < 1.9, atIce = Math.hypot(P.ice[0] - mp.x, P.ice[1] - mp.z) < 1.8, bt = near(P.bottles, mp.x, mp.z, 1.75), gn = near(P.garnish, mp.x, mp.z, 1.6), gs = near(SPOT, mp.x, mp.z, 1.7);
      const canPour = h && bt >= 0 && (h.sp < 0 || (h.sp === P.bottles[bt][2] && h.fill < 1));
      if (canPour && hA) { if (!pouring) { pouring = true; h.sp = P.bottles[bt][2]; } h.fill += dt / POUR; if (Math.floor(t * 14) !== Math.floor((t - dt) * 14)) Sfx.beep(300 + h.fill * 500, .03, 'sine', .04);
        if (h.fill > 1) { pouring = false; hold(null); h = null; ctx.miss(); Sfx.back(); UI.pop('spilled it!'); rumble(80, .5); } }
      else if (pouring) { pouring = false; hold(h); if (h.fill >= PERFECT) { UI.pop('perfect pour'); Sfx.pick(); } else if (h.fill >= LOW) Sfx.pick(); else UI.pop('a bit short · hold A again'); }
      else if (A) {
        if (!h) { if (atGl) { hold({ ice: 0, sp: -1, g: 2, fill: 0 }); Sfx.move(); } else if (gs >= 0) UI.pop('they want a drink'); }
        else if (gs >= 0 && !(bt >= 0 && h.sp < 0)) { const o = open().find((q) => q.spot === gs && fits(h, q)); if (o) { const perfect = h.fill >= PERFECT; hold(null); serve(o.i, true, perfect); } else { UI.pop(open().some((q) => q.spot === gs) ? 'not what they ordered' : 'they are fine for now'); Sfx.back(); } }
        else if (atIce && !h.ice) { h.ice = 1; hold(h); Sfx.pick(); }
        else if (gn >= 0 && h.g !== P.garnish[gn][2]) { h.g = P.garnish[gn][2]; hold(h); Sfx.pick(); }
        else if (atGl) { hold(null); Sfx.back(); }
      }
      if (Bk) { if (hand.me) { hold(null); Sfx.back(); UI.pop('poured it out'); ctx.miss(); } else if (cd <= 0) { dash = .22; cd = .7; Sfx.dash(); } }
      if (!pouring) steer(ctx, me, dt, dash > 0 ? 12 : 5.4); else me.anim(dt, 0);
      if (ctx.twoP) ctx.palNet(dt); else partner(dt);

      show(me, hand.me, 0, t); show(pal, hand.pal, 1, t);
      const op = open(); SPOT.forEach(([x, z], i) => { const on = op.some((o) => o.spot === i); if (on) { discs.color(i, SC[i]); discs.set(i, x, .07, z, 1 + Math.sin(t * 4 + i) * .06, 0); } else discs.set(i, 0, -9, 0, 0); guests[i].anim(dt, 0); });
      cups.flush(); discs.flush(); bits.flush(); chips();
      h = hand.me; elPour.style.visibility = h && bt >= 0 && h.fill < 1 && (h.sp < 0 || h.sp === P.bottles[bt][2]) ? 'visible' : 'hidden'; if (h) elPin.style.left = clamp(h.fill * 80, 0, 97) + '%';
      note(!h ? (atGl ? 'A · take a glass' : `served ${served} · glasses are on the left`) : canPour ? `HOLD A · pour the ${SPIRIT[P.bottles[bt][2]]} · let go in the green` : gs >= 0 && op.some((o) => o.spot === gs && fits(h, o)) ? 'A · hand it over' : atIce && !h.ice ? 'A · ice' : gn >= 0 && h.g !== P.garnish[gn][2] ? `A · ${GARN[P.garnish[gn][2]]}` : says(h) + ' · B pour out');
      UI.time(T); if (T <= 0) { over = true; hud.remove(); note(''); ctx.finish(); }
      this.cam();
    },
  };
  ctx.onPhoto = () => { hud.remove(); for (let i = 0; i < 4; i++) bits.set(i, 0, -9, 0, 0); for (let i = 0; i < 2; i++) cups.set(i, 0, -9, 0, 0); for (let i = 0; i < SPOT.length; i++) discs.set(i, 0, -9, 0, 0); cups.flush(); bits.flush(); discs.flush(); };
  return api;
}

/* ───────────────────────── the second line ───────────────────────── */
const GAP = 6, SAMPLE = .16, WORTH = (n) => n * (1 + Math.floor(n / 3));        // trail samples between dancers; what a line of n is worth at the band

export function parade(ctx) {
  const P = ctx.P, me = ctx.me, pal = ctx.pal, mp = me.g.position, pp = pal.g.position, [GX, GZ] = P.band, HOME = P.homes, N = P.guests || 14, solo = !ctx.twoP; ctx.bounds = P.bounds;
  const home = (g) => { const [x, z] = HOME[(g.i * 3 + g.v * 5) % HOME.length]; return [x + ((g.i % 3) - 1) * .45, z + ((g.i % 2) - .5) * .5]; };
  const gs = []; for (let i = 0; i < N; i++) { const g = { i, v: 0, st: 'idle', c: guest(i + 1), t: 0 }; const [x, z] = home(g); g.c.g.position.set(x, 0, z); g.c.face = (i * 1.7) % 6.28; g.c.anim(0, 0); world.add(g.c.g); gs.push(g); }
  const trail = { me: [], pal: [] }, line = { me: [], pal: [] };
  let T = P.time, over = false, dash = 0, cd = 0, wh = 0, safe = 0, noteNow = null, banked = 0;
  const note = (s) => { if (s !== noteNow) { noteNow = s; UI.note(s); } };
  const lay = (tr, p) => { const h = tr[0]; if (!h || Math.hypot(p.x - h[0], p.z - h[1]) > SAMPLE) { tr.unshift([p.x, p.z]); if (tr.length > (N + 4) * GAP) tr.pop(); } };
  const slot = (who, k) => { const tr = trail[who]; return tr[Math.min(tr.length - 1, (k + 1 + (solo && who === 'me' ? 1 : 0)) * GAP)]; };
  const free = (g) => g.st === 'idle' || g.st === 'walk' || g.st === 'come';
  const join = (i, who, mine) => { const g = gs[i]; if (!free(g)) { if (!(who === 'pal' && g.st === 'me' && !ctx.isHost)) return; line.me.splice(line.me.indexOf(i), 1); }          // both phones grabbed the same guest: the host keeps them
    g.st = who; line[who].push(i); g.c.cheer = .4; if (mine) { ctx.add(1, g.c.g.position.x, 1.5, g.c.g.position.z); ctx.send('pj', i); Sfx.pick(); } };
  const cut = (who, n, mine) => { const out = line[who].splice(n); for (const i of out) { const g = gs[i]; g.st = 'walk'; g.v++; } if (mine && out.length) { ctx.send('px', n); ctx.miss(); Sfx.back(); UI.pop('the line broke!'); rumble(80, .5); safe = 1.2; } };
  const bank = (who, mine) => { const n = line[who].length; if (!n) return; line[who].splice(0).forEach((i, k) => { const g = gs[i], a = k / n * 6.283; g.st = 'floor'; g.t = 4.5 + (k % 3) * .4; g.fx = GX + Math.cos(a) * (1.1 + (k % 2) * .7); g.fz = GZ + Math.sin(a) * (1.1 + (k % 2) * .7); g.v++; });
    FX.confetti(GX, 2.2, GZ, 20 + n * 6); if (mine) { banked += n; ctx.add(WORTH(n), GX, 1.8, GZ); ctx.send('pk', 0); UI.pop(n >= 6 ? `${n} dancers! the band goes off` : `${n} to the band`); rumble(60, .4); } else Sfx.big(); };
  ctx.on('pj', (i) => join(i, 'pal', false)); ctx.on('px', (n) => cut('pal', n, false)); ctx.on('pk', () => bank('pal', false));

  const brolly = items(2, 'parasol'); brolly.color(0, 0xff5f8f); brolly.color(1, 0xffd23a);
  ctx.party = { gs, line, trail, P };
  const api = {
    cam() { Cam.set(mp.x * .5, 13.4, mp.z * .45 + 13.6, mp.x * .5, .4, mp.z * .45 - 1.4); },
    dispose() { for (const g of gs) world.remove(g.c.g); },
    update(dt, t) {
      if (over) return; T -= dt; cd -= dt; dash -= dt; wh -= dt; safe -= dt;
      if (Input.just.has('A') && wh <= 0) { wh = 2.2; me.cheer = .5; Sfx.beep(880, .08, 'square', .06); Sfx.beep(1320, .12, 'square', .05); FX.burst(mp.x, 1.6, mp.z, 0xffe27a, 8, 3, 3, .5, 1);
        for (const g of gs) if (free(g) && Math.hypot(g.c.g.position.x - mp.x, g.c.g.position.z - mp.z) < 4.6) { g.st = 'come'; g.t = 2.6; } }
      if (Input.just.has('B') && cd <= 0) { dash = .22; cd = .7; Sfx.dash(); }
      steer(ctx, me, dt, dash > 0 ? 12 : 5.2); lay(trail.me, mp);
      if (solo) { const s = trail.me[Math.min(trail.me.length - 1, GAP)] || [mp.x, mp.z + .9], dx = s[0] - pp.x, dz = s[1] - pp.z, d = Math.hypot(dx, dz); pp.x += dx * Math.min(1, dt * 12); pp.z += dz * Math.min(1, dt * 12); if (d > .02) pal.face = Math.atan2(dx, dz); pal.anim(dt, Math.min(1, d * 6)); }
      else { ctx.palNet(dt); lay(trail.pal, pp); }

      for (const g of gs) { const p = g.c.g.position;
        if (g.st === 'me' || g.st === 'pal') { const s = slot(g.st, line[g.st].indexOf(g.i)); if (s) { const dx = s[0] - p.x, dz = s[1] - p.z, d = Math.hypot(dx, dz); p.x += dx * Math.min(1, dt * 12); p.z += dz * Math.min(1, dt * 12); if (d > .02) g.c.face = Math.atan2(dx, dz); g.c.anim(dt, Math.min(1, d * 6)); } g.c.y = Math.abs(Math.sin(t * 7 + g.i)) * .08; continue; }
        g.c.y = 0;
        if (g.st === 'floor') { g.t -= dt; stepTo(ctx, g.c, g.fx, g.fz, dt, .1, 4); if (Math.floor(t * 2 + g.i) !== Math.floor((t - dt) * 2 + g.i)) g.c.cheer = .3; if (g.t <= 0) g.st = 'walk'; continue; }
        if (g.st === 'come') { g.t -= dt; stepTo(ctx, g.c, mp.x, mp.z, dt, .6, 4.2); if (g.t <= 0) g.st = 'walk'; }
        else if (g.st === 'walk') { const [x, z] = home(g); if (stepTo(ctx, g.c, x, z, dt, .15, 3)) g.st = 'idle'; }
        else g.c.anim(dt, 0);
        if (Math.hypot(p.x - mp.x, p.z - mp.z) < 1.05) join(g.i, 'me', true); }

      /* walk through a line and it breaks there. Your own counts from the third dancer back, your partner's from the first */
      if (safe <= 0) { const hit = (who, from) => line[who].findIndex((i, k) => k >= from && Math.hypot(gs[i].c.g.position.x - mp.x, gs[i].c.g.position.z - mp.z) < .62);
        const own = hit('me', 3); if (own >= 0) cut('me', own, true); else if (!solo && line.me.length && hit('pal', 0) >= 0) cut('me', Math.floor(line.me.length / 2), true); }
      const n = line.me.length; if (n && Math.hypot(GX - mp.x, GZ - mp.z) < 2.3) bank('me', true);
      brolly.set(0, mp.x, 2.75 + me.y + Math.abs(Math.sin(t * 6)) * .16, mp.z, .9, t * 1.5); brolly.set(1, pp.x, 2.75 + pal.y + Math.abs(Math.sin(t * 6 + 1.5)) * .16, pp.z, .9, -t * 1.5); brolly.flush();
      note(n ? `line of ${n} · worth ${WORTH(n)} at the band · do not cross it` : `walk up to guests · A whistle · ${banked} danced`);
      UI.time(T); if (T <= 0) { over = true; note(''); ctx.finish(); }
      this.cam();
    },
  };
  ctx.onPhoto = () => { for (let i = 0; i < 2; i++) brolly.set(i, 0, -9, 0, 0); brolly.flush(); };
  return api;
}
