// Three Years — a day at the spa: three short swimming games in one pool, one after the other.
//   1 · rings      swim with the stick and scoop up the floating rings, A to kick
//   2 · the race   tap A to stroke, across the pool and back, side by side
//   3 · going under  hold A to sink below the surface; it counts double while you are both down there
import { Input, Cam, UI, Sfx, rumble, clamp } from './engine.js';
import { items, FX } from './kit.js';

const WY = -.78, DEEP = -2.1, RINGS = 7, AIR = 6;      // how low a swimmer sits in the water, how low a diver goes, rings afloat at once, pips on the breath meter

export function swim(ctx) {
  const P = ctx.P, me = ctx.me, pal = ctx.pal, [X0, X1, Z0, Z1] = P.pool, each = P.each || 16, names = ctx.names || { me: 'you', pal: 'partner' };
  const cx = (X0 + X1) / 2, cz = (Z0 + Z1) / 2, guest = ctx.twoP && !ctx.isHost, mp = me.g.position, pp = pal.g.position;
  const laneMe = cz + (guest ? -1.3 : 1.3), lanePal = cz + (guest ? 1.3 : -1.3), side = guest ? 1 : -1;
  const NAME = ['RINGS', 'THE RACE', 'GOING UNDER'];
  const NOTE = ['stick · swim     A · kick', 'tap A to stroke · there and back', ''];
  const START = [[cx + side * .8, cz], [X0 + .9, laneMe], [cx + side * .75, cz + .4]], PAL0 = [[cx - side * .8, cz], [X0 + .9, lanePal], [cx - side * .75, cz + .4]];
  let round = -1, rt = 0, gap = 0, T = 0, over = false, noteNow = null;
  const note = (s) => { if (s !== noteNow) { noteNow = s; UI.note(s); } };
  const splash = (x, z, n = 5) => FX.burst(x, .1, z, 0xffffff, n, 2, 2.4, .45, 1);

  /* 1 · rings */
  const spots = [], ring = items(RINGS, 'ring', [0xffd23f, 0xff7ab6, 0xffffff]);
  let left = 0, dash = 0, cd = 0, palGoal = -1;
  const place = () => { spots.length = 0; let g = 0; while (spots.length < RINGS && g++ < 2000) { const x = X0 + .9 + ctx.rnd() * (X1 - X0 - 1.8), z = Z0 + .9 + ctx.rnd() * (Z1 - Z0 - 1.8);
    if (!spots.some((s) => Math.hypot(s.x - x, s.z - z) < 1.7)) spots.push({ x, z, on: true }); } left = spots.length; };
  const pick = (i, mine, x, z) => { const s = spots[i]; if (!s || !s.on) return; s.on = false; left--; splash(s.x, s.z, 4);
    if (mine) { ctx.add(1, s.x, .7, s.z); ctx.send('ring', i); } else Sfx.pick();
    if (!left && round === 0) { place(); Sfx.big(); } };
  ctx.on('ring', (i) => pick(i, false));

  /* 2 · the race */
  let v = 0, dir = 1, walls = 0, palWalls = 0, palDir = 1;
  ctx.on('wall', () => { palWalls++; });

  /* 3 · going under */
  let air = 1, gasp = 0, acc = 0, under = false, palUnder = false, sent = false;
  ctx.on('dive', (d) => { palUnder = !!d; });

  const begin = (r) => { round = r; rt = each; gap = 2.3; UI.pop(NAME[r]); Sfx.big(); v = 0; dir = palDir = 1; dash = 0; under = false; me.body.rotation.z = pal.body.rotation.z = 0;
    for (let i = 0; i < RINGS; i++) ring.set(i, 0, -9, 0, 0, 0); if (r === 0) place(); };
  const end = () => {
    if (round === 1) { const d = walls - palWalls; if (d > 0) { ctx.add(4, mp.x, 1, mp.z); UI.pop(`${names.me} takes it!`); me.cheer = .9; } else if (d < 0) { UI.pop(`${names.pal} takes it!`); pal.cheer = .9; } else { ctx.add(2, mp.x, 1, mp.z); UI.pop('photo finish!'); } }
    if (round === 2) { if (under && ctx.twoP) ctx.send('dive', 0); under = false; }
    if (round < 2) begin(round + 1); else { over = true; note(''); me.y = pal.y = WY; ctx.finish(); } };
  const glide = (c, x, z, dt) => { const p = c.g.position, k = 1 - Math.exp(-4 * dt); p.x += (x - p.x) * k; p.z += (z - p.z) * k; };
  const sink = (c, to, dt) => { c.y += (to - c.y) * (1 - Math.exp(-9 * dt)); };

  me.sh.visible = pal.sh.visible = false; me.y = pal.y = WY;
  const api = {
    cam() { const x = cx + (mp.x - cx) * .22, v2 = P.cam || [6.4, 9.4, 1.1, -2.2]; Cam.set(x, v2[0], Z1 + v2[1], x, v2[2], cz + v2[3]); },
    dispose() { me.y = pal.y = 0; },
    update(dt, t) {
      if (over) return; T += dt;
      if (round < 0) begin(0);
      const bob = Math.sin(t * 2.4) * .04, A = Input.just.has('A');
      if (gap > 0) {                                                                 // between games: everyone drifts to their mark
        gap -= dt; note(NOTE[round] || 'hold A to go under · together counts double'); glide(me, START[round][0], START[round][1], dt); me.anim(dt, .4); sink(me, WY + bob, dt);
        if (!ctx.twoP) { glide(pal, PAL0[round][0], PAL0[round][1], dt); pal.anim(dt, .4); sink(pal, WY + bob, dt); } else ctx.palNet(dt);
        me.face = pal.face = round === 1 ? Math.PI / 2 : 0; UI.time(rt); ring.flush(); this.cam(); return; }
      rt -= dt; UI.time(rt);

      if (round === 0) {
        cd -= dt; dash -= dt; if (A && cd <= 0) { dash = .25; cd = .7; Sfx.dash(); splash(mp.x, mp.z); }
        const ax = Input.axis.x, az = Input.axis.y, l = Math.hypot(ax, az), sp = dash > 0 ? 9.5 : 4.3;
        if (l > .05) { mp.x = clamp(mp.x + ax * sp * dt, X0 + .5, X1 - .5); mp.z = clamp(mp.z + az * sp * dt, Z0 + .5, Z1 - .5); me.face = Math.atan2(ax, az); }
        me.anim(dt, l); me.y = WY + bob; me.body.rotation.z = 0;
        if (ctx.twoP) ctx.palNet(dt);
        else { if (palGoal < 0 || !spots[palGoal] || !spots[palGoal].on) { palGoal = -1; let far = -1; spots.forEach((s, i) => { const d = Math.hypot(s.x - mp.x, s.z - mp.z); if (s.on && d > far) { far = d; palGoal = i; } }); }   // solo: your partner goes for the ring furthest from you
          const s = spots[palGoal]; if (s) { const dx = s.x - pp.x, dz = s.z - pp.z, d = Math.hypot(dx, dz) || 1; pp.x += dx / d * 2.5 * dt; pp.z += dz / d * 2.5 * dt; pal.face = Math.atan2(dx, dz); if (d < .7) { pick(palGoal, false); ctx.add(1, s.x, .7, s.z); pal.cheer = .3; } }
          pal.anim(dt, .7); pal.y = WY + bob; }
        for (let i = 0; i < spots.length; i++) { const s = spots[i]; if (s.on && Math.hypot(s.x - mp.x, s.z - mp.z) < .95) pick(i, true); }
      }

      else if (round === 1) {
        if (A) { v = Math.min(v + 2.2, 7.6); Sfx.beep(300 + v * 40, .05, 'triangle', .06); splash(mp.x - dir * .4, mp.z, 3); }
        v *= Math.exp(-1.5 * dt); mp.x += dir * v * dt; mp.z += (laneMe - mp.z) * Math.min(1, dt * 6);
        if ((dir > 0 && mp.x >= X1 - .8) || (dir < 0 && mp.x <= X0 + .8)) { mp.x = clamp(mp.x, X0 + .8, X1 - .8); dir = -dir; walls++; v *= .5; ctx.add(3, mp.x, .8, mp.z); ctx.send('wall', 0); rumble(40, .3); splash(mp.x, mp.z, 8); UI.pop(dir > 0 ? 'lap!' : 'turn!'); }
        me.face = dir * Math.PI / 2; me.anim(dt, v / 3); me.y = WY + bob; me.body.rotation.z = dir * clamp(v / 7.6, 0, 1) * .5;       // leaning into it
        if (ctx.twoP) ctx.palNet(dt);
        else { const pv = 2.9 + Math.sin(T * 1.3) * .7; pp.x += palDir * pv * dt; pp.z += (lanePal - pp.z) * Math.min(1, dt * 6);
          if ((palDir > 0 && pp.x >= X1 - .8) || (palDir < 0 && pp.x <= X0 + .8)) { palDir = -palDir; palWalls++; splash(pp.x, pp.z, 6); }
          pal.face = palDir * Math.PI / 2; pal.anim(dt, 1); pal.y = WY + bob; pal.body.rotation.z = palDir * .22; }
        note(`walls   ${names.me} ${walls}  ·  ${names.pal} ${palWalls}     tap A`);
      }

      else {
        gasp -= dt; const want = Input.held.has('A') && gasp <= 0 && air > 0;
        if (want !== under) { under = want; if (ctx.twoP) ctx.send('dive', under ? 1 : 0); Sfx.beep(under ? 220 : 440, .08, 'sine', .08); splash(mp.x, mp.z, under ? 4 : 7); }
        air = clamp(air + (under ? -.24 : .42) * dt, 0, 1);
        if (under && air <= 0) { under = false; gasp = 1.5; ctx.miss(); if (ctx.twoP) ctx.send('dive', 0); rumble(90, .5); Sfx.bad(); UI.pop('*gasp*'); splash(mp.x, mp.z, 10); }
        if (!ctx.twoP) { const ph = (each - rt) % 5.6; palUnder = ph > 1.1 && ph < 4.3; }
        if (under) { acc += dt; while (acc > .5) { acc -= .5; ctx.add(palUnder ? 2 : 1, mp.x, .8, mp.z); if (palUnder) FX.burst(cx, .3, cz + .4, 0xff7ab6, 3, 1.2, 2, .6, 1); } }
        glide(me, START[2][0], START[2][1], dt); me.face = 0; me.anim(dt, 0); sink(me, under ? DEEP : WY + bob, dt); me.body.rotation.z = gasp > 0 ? Math.sin(t * 38) * .16 : 0;
        if (ctx.twoP) ctx.palNet(dt); else { glide(pal, PAL0[2][0], PAL0[2][1], dt); pal.face = 0; pal.anim(dt, 0); sink(pal, palUnder ? DEEP : WY + bob, dt); }
        const n = Math.ceil(air * AIR);
        note(`air ${'●'.repeat(n)}${'○'.repeat(AIR - n)}   ${under && palUnder ? 'together ♥ ×2' : palUnder ? `${names.pal} is under · hold A` : 'hold A to go under'}`);
      }

      for (let i = 0; i < RINGS; i++) { const s = spots[i]; if (s && s.on && round === 0) ring.set(i, s.x, .06 + Math.sin(t * 3 + i) * .05, s.z, 1.5, t * 1.5 + i); else ring.set(i, 0, -9, 0, 0, 0); }
      ring.flush();
      if (rt <= 0) end();
      this.cam();
    },
  };
  ctx.onPhoto = () => { me.y = pal.y = 0; me.body.rotation.z = pal.body.rotation.z = 0; };
  return api;
}
