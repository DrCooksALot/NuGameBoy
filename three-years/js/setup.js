// Three Years — setting up a wedding, kitchen-chaos style. Two people, one lawn, not enough hands.
//   flowers   take stems from the buckets, lay them on the bench; when the bench matches a ticket, tie it (A ×3) and carry the bouquet to its table
//   chairs    carry chairs from the stack to the markers by the aisle
// Tickets, the bench and the chairs are shared, so two phones (or you and your solo partner) split the work.
import { $, Input, Cam, UI, Sfx, rumble, clamp } from './engine.js';
import { items, FX } from './kit.js';

const NAME = ['rose', 'daisy', 'lavender'], BENCH = 3, TIE = 3;

export function setup(ctx) {
  const P = ctx.P, me = ctx.me, pal = ctx.pal, B = ctx.bounds = P.bounds, mp = me.g.position, pp = pal.g.position, COL = P.cols, [BX, BZ] = P.bench, [SX, SZ] = P.stack;
  const css = COL.map((c) => '#' + c.toString(16).padStart(6, '0'));
  /* every ticket for the whole level, laid out up front so two phones agree */
  const orders = []; for (let i = 0; i < 60; i++) { const n = i < 2 ? 2 : 2 + (ctx.rnd() < .55 ? 1 : 0), r = []; for (let k = 0; k < n; k++) r.push(Math.floor(ctx.rnd() * 3)); r.sort(); orders.push({ i, r, table: Math.floor(ctx.rnd() * P.tables.length), done: false, made: false }); }
  const open = () => orders.filter((o) => !o.done).slice(0, 3);
  const bench = [], spots = P.spots.map(([x, z, ry]) => ({ x, z, ry: ry || 0, on: false })), onTable = P.tables.map(() => 0), hand = { me: null, pal: null };
  let T = P.time, tie = 0, dash = 0, cd = 0, over = false, noteNow = null, chipNow = '', placed = 0;
  const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
  const match = () => { const s = bench.slice().sort(); return open().find((o) => !o.made && same(o.r, s)) || null; };
  const note = (s) => { if (s !== noteNow) { noteNow = s; UI.note(s); } };

  /* what you see: three tickets across the top. dots are the stems, the number is the table */
  const hud = document.createElement('div');
  hud.style.cssText = 'position:absolute;left:0;right:0;top:12.5%;z-index:4;display:flex;justify-content:center;gap:6px;pointer-events:none;font:700 11px \'Courier New\',monospace';
  $('#screen').appendChild(hud);
  const chips = () => { const m = match(), key = open().map((o) => o.i + (o.made ? 'm' : '') + (o === m ? 'r' : '')).join(','); if (key === chipNow) return; chipNow = key;
    hud.innerHTML = open().map((o) => `<div style="display:flex;align-items:center;gap:3px;padding:3px 6px;border-radius:6px;border:2px solid ${o === m ? '#4fd67a' : '#2a1a2c'};background:${o.made ? '#ffe9a0' : '#fff'};color:#2a1a2c;box-shadow:0 2px 0 #14143a">${o.made ? '<span>💐</span>' : o.r.map((k) => `<i style="width:10px;height:10px;border-radius:50%;background:${css[k]};border:1.5px solid #2a1a2c;display:block"></i>`).join('')}<span>▸${o.table + 1}</span></div>`).join(''); };

  /* the things that move: stems, bouquets and chairs, each one instanced mesh */
  const stems = items(2 + BENCH, 'stem'), bqs = items(2 + P.tables.length * 5, 'bouquet'), chairs = items(2 + spots.length, 'chairw');
  const show = (c, h, slot, t) => { const p = c.g.position, y = 1.72 + c.y + Math.sin(t * 5) * .03;
    if (h && h.k === 'stem') { stems.color(slot, COL[h.kind]); stems.set(slot, p.x, y, p.z, 1.5, t); } else stems.set(slot, 0, -9, 0, 0);
    if (h && h.k === 'bq') bqs.set(slot, p.x, y + .1, p.z, 1.5, t); else bqs.set(slot, 0, -9, 0, 0);
    if (h && h.k === 'chair') chairs.set(slot, p.x, y - .25, p.z, 1, c.face); else chairs.set(slot, 0, -9, 0, 0); };

  /* shared state changes; the same functions run for you, your solo partner and the other phone */
  const benchSet = (arr, mine) => { bench.length = 0; bench.push(...arr); tie = 0; if (mine) ctx.send('sb', bench.slice()); };
  const made = (i, v, mine) => { orders[i].made = !!v; if (mine) ctx.send('sm', [i, v ? 1 : 0]); };
  const deliver = (i, mine) => { const o = orders[i]; if (o.done) return; o.done = true; o.made = true; const [x, z] = P.tables[o.table], k = onTable[o.table]++ % 5, a = k * 1.257;
    bqs.set(2 + o.table * 5 + k, x + Math.cos(a) * .48, 1.02, z + Math.sin(a) * .48, 1.25, a); FX.confetti(x, 1.6, z, 26);
    if (mine) { ctx.add(3 + o.r.length, x, 1.4, z); ctx.send('so', i); UI.pop(`table ${o.table + 1} is dressed`); rumble(50, .3); } else Sfx.big(); };
  const seat = (i, mine) => { const s = spots[i]; if (!s || s.on) return false; s.on = true; placed++; chairs.set(2 + i, s.x, 0, s.z, 1, s.ry); FX.burst(s.x, .5, s.z, 0xffffff, 5, 2, 3, .4, 1);
    if (mine) { ctx.add(1, s.x, .9, s.z); ctx.send('sc', i); } else Sfx.pick();
    if (placed === spots.length) { UI.pop('everyone has a seat!'); if (mine) ctx.add(5, s.x, 1.4, s.z); } return true; };
  const hold = (h) => { hand.me = h; ctx.send('sh', h ? (h.k === 'stem' ? h.kind : h.k === 'bq' ? 3 : 4) : -1); };
  ctx.on('sb', (arr) => benchSet(arr, false)); ctx.on('sm', ([i, v]) => made(i, v, false)); ctx.on('so', (i) => deliver(i, false)); ctx.on('sc', (i) => seat(i, false));
  ctx.on('sh', (c) => { hand.pal = c < 0 ? null : c < 3 ? { k: 'stem', kind: c } : c === 3 ? { k: 'bq' } : { k: 'chair' }; });

  const push = (p, s) => { for (const c of ctx.colliders) { const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), m = c.r + .35; if (d < m && d > .001) { p.x = c.x + dx / d * m - dz / d * s; p.z = c.z + dz / d * m + dx / d * s; } } p.x = clamp(p.x, B[0], B[1]); p.z = clamp(p.z, B[2], B[3]); };
  const near = (list, x, z, r, ok) => { let best = -1, bd = r; list.forEach((q, i) => { if (ok && !ok(q, i)) return; const d = Math.hypot((q.x ?? q[0]) - x, (q.z ?? q[1]) - z); if (d < bd) { bd = d; best = i; } }); return best; };

  /* solo: your partner fetches the stems the first ticket still needs, and sets out chairs in between */
  const ai = { goal: null };
  const need = () => { const o = open().find((q) => !q.made); if (!o || bench.length >= BENCH) return -1; const want = o.r.slice(); for (const k of bench) { const j = want.indexOf(k); if (j < 0) return -1; want.splice(j, 1); }
    if (hand.me && hand.me.k === 'stem') { const j = want.indexOf(hand.me.kind); if (j >= 0) want.splice(j, 1); } return want.length ? want[0] : -1; };
  const walkTo = (x, z, dt, gap) => { const dx = x - pp.x, dz = z - pp.z, d = Math.hypot(dx, dz); if (d <= gap) { pal.anim(dt, 0); return true; } const s = Math.min(3.9 * dt, d - gap + .01); pp.x += dx / d * s; pp.z += dz / d * s; pal.face = Math.atan2(dx, dz); push(pp, s * .7); pal.anim(dt, .8); return false; };
  const partner = (dt) => { const h = hand.pal;
    if (!h) { const k = need(), sp = k < 0 ? spots.findIndex((s) => !s.on) : -1;
      if (k >= 0) { const b = P.buckets.find((q) => q[2] === k); if (walkTo(b[0], b[1] - 1, dt, .5)) { hand.pal = { k: 'stem', kind: k }; Sfx.move(); } }
      else if (sp >= 0) { if (walkTo(SX - 1.1, SZ, dt, .5)) hand.pal = { k: 'chair' }; }
      else walkTo(mp.x, mp.z, dt, 1.7); }
    else if (h.k === 'stem') { if (walkTo(BX, BZ - 1.3, dt, .5)) { if (need() === h.kind || (bench.length < BENCH && open().some((o) => !o.made && o.r.includes(h.kind)))) benchSet([...bench, h.kind], false); hand.pal = null; pal.cheer = .3; } }
    else if (h.k === 'chair') { const i = spots.findIndex((s) => !s.on); if (i < 0) hand.pal = null; else if (walkTo(spots[i].x, spots[i].z, dt, .7)) { seat(i, false); ctx.add(1, spots[i].x, .9, spots[i].z); hand.pal = null; } } };

  ctx.setup = { orders, bench, hand, spots, open, match };
  const api = {
    cam() { Cam.set(mp.x * .45, 10.6, mp.z * .4 + 11.6, mp.x * .45, .4, mp.z * .4 - 1); },
    dispose() { hud.remove(); },
    update(dt, t) {
      if (over) return; T -= dt; cd -= dt; dash -= dt;
      const h = hand.me, A = Input.just.has('A'), Bk = Input.just.has('B'), m = match();
      const atBench = Math.hypot(BX - mp.x, BZ - mp.z) < 2, bk = near(P.buckets, mp.x, mp.z, 1.7), tb = near(P.tables, mp.x, mp.z, 2.2), atStack = Math.hypot(SX - mp.x, SZ - mp.z) < 1.9, sp = near(spots, mp.x, mp.z, 1.35, (s) => !s.on);
      if (A) {
        if (!h) {
          if (atBench && m) { tie++; Sfx.beep(420 + tie * 90, .06, 'triangle', .08); me.cheer = .2; if (tie >= TIE) { benchSet([], true); made(m.i, 1, true); hold({ k: 'bq', o: m.i }); Sfx.big(); UI.pop(`bouquet for table ${m.table + 1}!`); } }
          else if (atBench && bench.length) { const k = bench[bench.length - 1]; benchSet(bench.slice(0, -1), true); hold({ k: 'stem', kind: k }); Sfx.move(); }
          else if (bk >= 0) { hold({ k: 'stem', kind: P.buckets[bk][2] }); Sfx.move(); }
          else if (atStack && placed < spots.length) { hold({ k: 'chair' }); Sfx.move(); }
        } else if (h.k === 'stem') {
          if (atBench && bench.length < BENCH) { benchSet([...bench, h.kind], true); hold(null); Sfx.pick(); }
          else if (atBench) { UI.pop('bench is full'); Sfx.back(); }
          else if (bk >= 0) { hold(null); Sfx.back(); }
          else UI.pop('to the bench');
        } else if (h.k === 'bq') { const o = orders[h.o];
          if (tb === o.table) { hold(null); deliver(o.i, true); } else UI.pop(`table ${o.table + 1}!`);
        } else if (h.k === 'chair') { if (sp >= 0) { hold(null); seat(sp, true); } else if (atStack) { hold(null); Sfx.back(); } else UI.pop('on a marker by the aisle'); }
      }
      if (Bk) { if (h) { if (h.k === 'bq') made(h.o, 0, true); hold(null); Sfx.back(); UI.pop('tossed'); ctx.miss(); } else if (cd <= 0) { dash = .22; cd = .7; Sfx.dash(); } }
      const ax = Input.axis.x, az = Input.axis.y, l = Math.hypot(ax, az), v = dash > 0 ? 12 : hand.me && hand.me.k === 'chair' ? 4.3 : 5.4;
      if (l > .05) { mp.x += ax * v * dt; mp.z += az * v * dt; me.face = Math.atan2(ax, az); push(mp, 0); } me.anim(dt, l * v / 5);
      if (ctx.twoP) ctx.palNet(dt); else partner(dt);

      show(me, hand.me, 0, t); show(pal, hand.pal, 1, t);
      for (let i = 0; i < BENCH; i++) { if (i < bench.length) { stems.color(2 + i, COL[bench[i]]); stems.set(2 + i, BX - .6 + i * .6, .98 + (m ? Math.abs(Math.sin(t * 6 + i)) * .12 : 0), BZ, 1.5, i); } else stems.set(2 + i, 0, -9, 0, 0); }
      stems.flush(); bqs.flush(); chairs.flush(); chips();
      const h2 = hand.me;
      note(!h2 ? (atBench && m ? `A · tie it  ${'●'.repeat(tie)}${'○'.repeat(TIE - tie)}` : atBench && bench.length ? 'A · take a stem back' : bk >= 0 ? `A · take a ${NAME[P.buckets[bk][2]]}` : atStack && placed < spots.length ? 'A · take a chair' : `chairs ${placed}/${spots.length} · match a ticket on the bench`)
        : h2.k === 'stem' ? (atBench ? 'A · lay it on the bench' : `${NAME[h2.kind]} · to the bench · B toss`) : h2.k === 'bq' ? (tb === orders[h2.o].table ? 'A · set it down' : `bouquet · table ${orders[h2.o].table + 1}`) : sp >= 0 ? 'A · set the chair down' : 'chair · to a marker by the aisle');
      UI.time(T); if (T <= 0) { over = true; hud.remove(); note(''); ctx.finish(); }
      this.cam();
    },
  };
  ctx.onPhoto = () => { hud.remove(); for (let i = 0; i < 2; i++) { bqs.set(i, 0, -9, 0, 0); chairs.set(i, 0, -9, 0, 0); } for (let i = 0; i < 2 + BENCH; i++) stems.set(i, 0, -9, 0, 0); stems.flush(); bqs.flush(); chairs.flush(); };
  return api;
}
