// Seven memories. Each level = a set built from real things you would see there (build) + one mechanic from games.js (game + P).
// Everything static is baked into one mesh per level, so detail costs vertices, not draw calls.
import { THREE, scene, world } from './engine.js';
import { turf, island, tree, pine, lamp, house, stringLights, sky, lights, orb, ambient, makeChar, critter, sign, items, Batch } from './kit.js';
import { stand } from './look.js';
import { NOLA } from './nola.js';

const fog = (c, a, b) => { scene.fog = new THREE.Fog(c, a, b); };
const ring = (n, r, fn, off = 0) => { for (let i = 0; i < n; i++) { const a = off + i / n * Math.PI * 2; fn(Math.cos(a) * r, Math.sin(a) * r, a, i); } };
const PARTY = [0xffd27a, 0xff7ab6, 0x7ad7ff, 0x9bff9b];
const IRON = 0x24222c, WOOD = 0x8a5a36;

/* background people: wedding guests, spectators, a crowd on a balcony */
const SKINS = [0xe6b596, 0xd59a70, 0xb9794f, 0xf0c8a4, 0x9a6a48], HAIRS = [0x1a1412, 0x3a2a20, 0x6b3a24, 0xc8a050, 0x555060], TOPS = [0xe5484d, 0x3d8bd9, 0xf2efe6, 0xffd27a, 0x4fae6a, 0x8a5ad0, 0x2a2a33, 0xff9ab8];
function person(i, x, z, face = 0, y = 0, o = {}) {
  const c = makeChar({ skin: SKINS[i % 5], hair: HAIRS[(i * 3) % 5], top: TOPS[(i * 5) % 8], legs: [0x2a2a33, 0x3b4a8a, 0x6a5240][i % 3], style: ['short', 'long', 'bun', 'curly'][i % 4], ...o });
  c.g.position.set(x, y, z); c.face = face; c.anim(0, 0); c.sh.visible = false; if (y === 0) stand(x, z); world.add(c.g); return c;          // a guest never moves, so their shadow is baked
}
/* a white pop-up vendor canopy with a table of goods */
function tent(b, x, z, ry, goods = 0xe5484d) {
  const c = Math.cos(ry), s = Math.sin(ry);
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.cyl(x + (c * dx - s * dz) * 1.05 * -1 * -1, 0, z + (s * dx + c * dz) * 1.05, .04, 2, 0xd8d8de, 1, 5);
  b.box(x, 1.86, z, 2.3, .22, 2.3, 0xffffff, -ry); b.cyl(x, 2.08, z, 1.62, .7, 0xffffff, .001, 4);
  b.box(x + s * .5, 0, z + c * .5, 1.7, .74, .6, 0xb0763e, -ry); b.box(x + s * .5, .74, z + c * .5, 1.8, .05, .7, 0xf2e6c8, -ry);
  for (let i = -1; i <= 1; i++) b.box(x + s * .5 + c * i * .5, .79, z + c * .5 - s * i * .5, .28, .16, .28, [goods, 0xffd27a, 0x3d8bd9][i + 1], -ry);
}
function chair(b, x, z, ry, col = 0xffffff) { b.box(x, 0, z, .46, .46, .46, col, ry); b.box(x - Math.sin(ry) * .2, .46, z - Math.cos(ry) * .2, .46, .56, .07, col, ry); }
function ropeLine(b, X0, X1, Z0, Z1, skip = '') {            // posts with a rope and a light on each: the visible edge of a lawn. skip: sides to leave open, from 'nsew'
  const post = (x, z) => { b.cyl(x, 0, z, .07, .62, 0xf6f2e8, 1, 6); b.dot(x, .7, z, .08, 0xffe9b0, 1.25); }, nx = Math.round((X1 - X0) / 2.2), nz = Math.round((Z1 - Z0) / 2.2);
  for (const [z, k] of [[Z0, 'n'], [Z1, 's']]) if (!skip.includes(k)) { for (let i = 0; i <= nx; i++) post(X0 + (X1 - X0) * i / nx, z); b.box((X0 + X1) / 2, .5, z, X1 - X0, .05, .05, 0xd9c8a0); }
  for (const [x, k] of [[X0, 'w'], [X1, 'e']]) if (!skip.includes(k)) { for (let i = 0; i <= nz; i++) post(x, Z0 + (Z1 - Z0) * i / nz); b.box(x, .5, (Z0 + Z1) / 2, .05, .05, Z1 - Z0, 0xd9c8a0); }
}
function roundTable(b, x, z) { b.cyl(x, 0, z, .09, .78, 0x6a5240, 1, 6); b.cyl(x, .78, z, 1.08, .07, 0xfff6e6, 1, 12); b.cyl(x, .5, z, 1.02, .28, 0xfff6e6, 1.04, 12);
  b.ball(x, 1.02, z, .17, 0xff9ab8); b.ball(x + .12, 1, z + .06, .12, 0xffffff); b.cyl(x, .85, z, .05, .1, 0x7ad7ff, 1, 6); b.dot(x + .34, .95, z, .05, 0xffe9a0, 1.25);
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .6; chair(b, x + Math.cos(a) * 1.5, z + Math.sin(a) * 1.5, Math.atan2(-Math.cos(a), -Math.sin(a)), 0xf2e6d0); } }
/* a bare winter cherry tree wrapped in fairy lights */
function cherry(b, x, z, i) {
  b.cyl(x, 0, z, .17, 1.3, 0x5a4034, .75, 7);
  for (let k = 0; k < 5; k++) { const a = k * 1.26 + i; b.box(x + Math.cos(a) * .42, 1.15, z + Math.sin(a) * .42, .08, 1.5, .08, 0x5a4034, -a, 0, 0, -.62); }
  for (let k = 0; k < 16; k++) { const a = k * 2.4 + i, h = 1.5 + (k % 5) * .32, r = .5 + ((k * 7) % 6) * .16; b.dot(x + Math.cos(a) * r, h, z + Math.sin(a) * r, .06, k % 3 ? 0xffc4dc : 0xffffff, 1.25); }
}

export const LEVELS = [
  /* ───────────── 1 · LIGHTSCAPE — Brooklyn Botanic Garden ─────────────
     Laid out from satellite views. Lily Pool Terrace (two long pools, the round fountain between them, the Palm House
     alongside) is the start. A path west runs through the Winter Cathedral to Cherry Esplanade, with the Cranford Rose
     Garden beside it. North is up the screen. */
  { id: 'lightscape', tint: 0xc8ccf4, shot: [4, 2.9], prop: 'lantern', outfit: { her: { top: 0xc8a878, cap: 0xc8a878 }, him: { top: 0x1c1a1e, zip: 0x9a9aa4 } },   // what you wore: tan jacket and tan hat; leather jacket
    caption: 'taken by two strangers who also love Spirited Away', kicker: 'December 2023 · Brooklyn Botanic Garden', title: 'Lightscape', sub: 'a secret garden, lit in neon. one missing glove.',
    game: 'explore', icon: '✦', stars: [8, 16, 24],
    how: 'Take photos together at the glowing frames around the garden: stand in one and press A.\nThen ask couples (A) until one will take a picture of you both, and lead them to the fountain.\nMind the other visitors and the squirrels; dash (A) past them. There is a hot toddy cart. Somewhere there is a glove.',
    P: { col: [0xffd77e, 0xff9a62], bounds: [-22.5, 8.4, -33.4, 25.2], goal: { x: 6.7, z: 2.9 },
      // the photo quest: stand in the frame together and press A. pressing as the frame swells is a perfect shot
      photos: [{ x: 4, z: 22.9, name: 'the entrance' }, { x: 7.3, z: 7.2, name: 'the koi pond' }, { x: 7.3, z: -1.6, name: 'the Palm House' }, { x: -4.8, z: .65, name: 'the Winter Cathedral' },
        { x: -9, z: -16, name: 'Sea of Light' }, { x: -9, z: -30.2, name: 'the Supernova' }, { x: -18.8, z: -17.4, name: 'the rose garden' }, { x: -13.2, z: 4.8, name: 'the toddy cart' }],
      // other visitors walking the paths
      walkers: [{ a: [1, 12.6], b: [1, -10], speed: 1.7, look: { skin: 0xd59a70, hair: 0x1a1412, top: 0x4fae6a, legs: 0x2a2a33 } }, { a: [6.6, -9.6], b: [6.6, 11.6], speed: 2, look: { skin: 0xf0c8a4, hair: 0xc8a050, top: 0xe5484d, legs: 0x3b4a8a, style: 'long' } },
        { a: [5.2, 19.6], b: [5.2, 13.6], speed: 1.5, look: { skin: 0xb9794f, hair: 0x15100e, top: 0xffd27a, legs: 0x6a5240, style: 'bun' } }, { a: [2.8, 13.8], b: [2.8, 24.6], speed: 2.1, look: { skin: 0xe6b596, hair: 0x555060, top: 0x6a7ac8, legs: 0x2a2a33, cap: 0x2a2a33 } },
        { a: [-9.6, -1], b: [-9.6, -10], speed: 1.6, look: { skin: 0x9a6a48, hair: 0x1a1412, top: 0xf2efe6, legs: 0x2a2a33, style: 'curly' } }, { a: [-7.6, -12], b: [-7.6, -31], speed: 2.2, look: { skin: 0xe6b596, hair: 0x6b3a24, top: 0x8a5ad0, legs: 0x3b4a8a } },
        { a: [-10.6, -30.6], b: [-10.6, -12.4], speed: 1.8, look: { skin: 0xd59a70, hair: 0x3a2a20, top: 0xff9ab8, legs: 0x2a2a33, style: 'long' } }, { a: [-1.4, 1.5], b: [-12, 1.5], speed: 1.5, look: { skin: 0xf0c8a4, hair: 0x1a1412, top: 0x3d8bd9, legs: 0x6a5240, beard: 0x1a1412 } }],
      cart: { x: -13.2, z: 1.2, name: 'hot toddy cart', lines: ['one hot toddy. for warmth.', 'another one. still for warmth.', 'a third. you two are very warm now.', 'that is a lot of hot toddies. walk carefully.', 'at this point i should just give you the cart.'] },
      gloveAt: [[-20.6, -9.6], [-3.6, -22], [-15.4, 9], [-6.4, -9.4], [-17, 6.4]],
      gloveLines: [['NUNU', 'found it. your glove. i was absolutely not the one who lost it.'], ['TEK', 'you were absolutely the one who lost it.']],
      opening: [['TEK', 'wait. where is my other glove?'], ['NUNU', '...we should take some pictures. look. it is like falling down the rabbit hole.']],
      note: 'then find a couple to take yours', escortNote: 'lead them to the fountain between the ponds',
      hazAt: [[-9, -21, 2.8], [-12, 9, 2.6]], hazard: () => critter('squirrel'), hazPop: 'squirrel!', yesFrom: [0],   // it was the couple by the koi pond
      yesLines: (who) => [[who, 'a picture? of course. we were just watching the koi.'], ['NUNU', 'could you take it by the fountain, between the two ponds?'],
        [who, 'good choice. with all these lights on the water it looks like Spirited Away.'], ['TEK', 'the bathhouse at night. that is exactly what we said.'],
        [who, "just don't eat anything in here or you'll turn into pigs."], ['NUNU', 'too late. we already had the hot chocolate.'], [who, 'ha. okay, lead the way. we will follow you.']],
      couples: [
        { x: 7.75, z: -6.4, face: -1.57, name: 'couple by the koi pond', looks: [{ skin: 0xe6b596, hair: 0x3a2a20, top: 0x6a7ac8, legs: 0x2a2a33, style: 'long' }, { skin: 0xd59a70, hair: 0x1a1412, top: 0x4fae6a, legs: 0x3b4a8a, beard: 0x1a1412 }], no: [''] },
        { x: 4, z: -10.2, name: 'couple at the wall fountain', looks: [{ skin: 0xd59a70, hair: 0x1a1412, top: 0x3d8bd9, legs: 0x2a2a33, style: 'long' }, { skin: 0xe6b596, hair: 0x6b3a24, top: 0x4fae6a, legs: 0x3b4a8a }], no: ['sorry, we cannot feel our hands. december.', 'still frozen. try the people by the cherry trees.'] },
        { x: 1, z: -5.4, name: 'couple on the bench', looks: [{ skin: 0xf0c8a4, hair: 0xc8a050, top: 0xe5484d, legs: 0x2a2a33, style: 'bun' }, { skin: 0xb9794f, hair: 0x15100e, top: 0x8a5ad0, legs: 0x2a2a33, beard: 0x15100e }], no: ['one second, he is about to propose. ...never mind, he is tying his shoe.', 'he is still tying it.'] },
        { x: -9, z: 2.6, name: 'couple by the light tunnel', looks: [{ skin: 0xe6b596, hair: 0x3a2a20, top: 0xffd27a, legs: 0x3b4a8a, style: 'curly', hair2: 0x5a4030 }, { skin: 0x9a6a48, hair: 0x1a1412, top: 0xf2efe6, legs: 0x6a5240 }], no: ['we would, but our phone is at 1%. so is yours? oh no.', 'now it is at 0%.'] },
        { x: -9, z: -19, name: 'couple on the esplanade', looks: [{ skin: 0xb9794f, hair: 0x15100e, top: 0xff9ab8, legs: 0x2a2a33, style: 'long' }, { skin: 0xf0c8a4, hair: 0x555060, top: 0x2a2a33, legs: 0x3b4a8a, cap: 0x8a2a3a }], no: ['we are actually looking for someone to take OUR picture.', 'if you find someone, send them our way too.'] },
        { x: -11.6, z: -29, name: 'couple under the big star', looks: [{ skin: 0xf0c8a4, hair: 0x6b3a24, top: 0x4fae6a, legs: 0x6a5240, style: 'bun' }, { skin: 0xd59a70, hair: 0x3a2a20, top: 0xe5484d, legs: 0x2a2a33 }], no: ['sorry, we have been trying to find the exit since november.', 'is it this way? no? okay.'] },
        { x: -14.3, z: -12.4, name: 'couple by the pergola', looks: [{ skin: 0x9a6a48, hair: 0x1a1412, top: 0x7ad7ff, legs: 0x2a2a33, style: 'curly' }, { skin: 0xe6b596, hair: 0xc8a050, top: 0x8a5ad0, legs: 0x3b4a8a, beard: 0xa88040 }], no: ['we are mid-argument about whether roses count as lights. give us a minute.', 'they do not count. he is wrong.'] },
        { x: -18.8, z: -22.2, name: 'couple in the rose garden', looks: [{ skin: 0xe6b596, hair: 0x555060, top: 0xf2efe6, legs: 0x2a2a33, style: 'long' }, { skin: 0xb9794f, hair: 0x555060, top: 0x6a7ac8, legs: 0x6a5240 }], no: ['oh, we are terrible at phones. you would get our thumbs.', 'we tried. it was our thumbs.'] }] },
    build(b, c) {
      sky(0x05071c, 0x151d58, 0x111742, 800); lights(0x7684dc, 0x26483e, 1.45, 0xb4c0ff, 1.05, -4, 9, 5); fog(0x111742, 26, 82); orb(-40, 46, -90, 5, 0xdfe6ff, 1.2);
      turf(150, 150, 0x225a4a, -7, -10);
      const BRICK = 0xa8604e, STONE = 0xd8cab8, WATER = 0x161e52, PATH = 0x8f90a4, GLOBE = [0xff7ab6, 0x7ad7ff, 0xffd77e, 0x9bffb0], NEON = [0xff3fa4, 0x3fe0ff, 0xb46bff, 0x7dff6a, 0xffd23f, 0xff7a3f];
      /* Lily Pool Terrace */
      b.box(4, 0, 1, 9.6, .06, 24.8, BRICK);
      const pool = (z0, z1, round) => { const zc = (z0 + z1) / 2, len = z1 - z0; b.box(4, .06, zc, 4, .1, len + .8, STONE); b.water(() => b.box(4, .1, zc, 3.2, .08, len, WATER));
        if (round) { b.cyl(4, .06, z0, 2, .1, STONE, 1, 14); b.water(() => b.cyl(4, .1, z0, 1.6, .08, WATER, 1, 14)); }
        { const a = z0 + 1.35, e = z1 - 1.35, n = Math.ceil((e - a) / 1.2); for (let k = 0; k <= n; k++) c.colliders.push({ x: 4, z: a + (e - a) * k / n, r: 1.75 });
          for (const zz of round ? [z1] : [z0, z1]) for (const sx of [-1, 1]) c.colliders.push({ x: 4 + sx * 1.45, z: zz + (zz === z0 ? .15 : -.15), r: .55 }); if (round) c.colliders.push({ x: 4, z: z0, r: 1.75 }); }
        for (let z = z0 + .6; z < z1; z += 1.25) for (const sx of [-1, 1]) b.dot(4 + sx * 1.9, .2, z, .05, 0xffe9b0, 1.25);                    // you cannot walk on water; lights along the rim
        for (let k = 0; k < 9; k++) { const x = 4 + Math.sin(k * 2.3 + z0) * 1.2, z = z0 + .7 + (k + .5) * (len - 1) / 9; b.cyl(x, .18, z, .2, .02, 0x3f8a52, 1, 7); if (k % 2) b.ball(x + .3, .3, z + .2, .13, GLOBE[k % 4], 1.25); } };
      pool(-9, -2.2, true); pool(3.5, 10.4, false);
      const koi = items(12, 'koi', [0xff7a2a, 0xffffff, 0xffb347, 0xff5a3a]);                                           // the koi, circling under the lights
      c.amb.push({ update(dt, t) { for (let i = 0; i < 12; i++) { const south = i % 2, zc = south ? 6.95 : -5.6, a = t * (.35 + (i % 5) * .07) * (i % 3 ? 1 : -1) + i * 1.7, rx = .5 + (i % 4) * .28, rz = 1.2 + (i % 3) * .85;
        koi.set(i, 4 + Math.cos(a) * rx, .2, zc + Math.sin(a) * rz, 1.25, Math.atan2(-Math.sin(a) * rx, Math.cos(a) * rz) + (i % 3 ? 0 : Math.PI)); } koi.flush(); } });
      b.cyl(4, .02, .65, 2.7, .06, STONE, 1, 22); b.cyl(4, .08, .65, 1.6, .16, STONE, 1, 18); b.water(() => b.cyl(4, .2, .65, 1.35, .06, WATER, 1, 18));                                               // the round fountain between them
      b.cyl(4, .2, .65, .34, .5, 0xf2efe6, .8, 10); b.ball(4, .86, .65, .3, 0xf2efe6); for (let k = 0; k < 6; k++) b.dot(4 + Math.cos(k * 1.05) * .2, 1.1 + (k % 3) * .22, .65 + Math.sin(k * 1.05) * .2, .05, 0xdff4ff, 1.25);
      c.colliders.push({ x: 4, z: .65, r: 1.3 });
      b.box(4, 0, -11.7, 9.6, .3, 1.1, STONE); b.box(4, 0, -12.5, 9.6, .6, .8, STONE); b.box(4, .6, -13.2, 9.6, 1, .5, STONE); b.cyl(4, .3, -11.9, 1, .5, STONE, 1, 12); b.water(() => b.cyl(4, .78, -11.9, .8, .04, WATER, 1, 12));   // north steps and wall fountain
      for (const z of [-7, -4, 5.2, 8.4]) { b.box(.2, 0, z, .5, .44, 1.5, 0x6a4a30); b.box(-.05, .44, z, .1, .4, 1.5, 0x6a4a30); c.colliders.push({ x: .2, z, r: .7 }); }
      for (const z of [-10, -2.4, 3.6, 11.4]) for (const x of [-.4, 8.5]) { lamp(b, x, z, 0xffe9b0, 2.4); if (x < 0) c.colliders.push({ x, z, r: .2 }); }
      /* the Palm House, along the east side: glass walls, white ribs, the curved end facing the fountain */
      b.box(13.3, 0, 1, 6.2, 3.2, 23, 0xb8ddd8); b.box(13.3, 3.2, 1, 6.5, .2, 23.3, 0xeaf4f0); b.box(13.3, 3.4, 1, 4.4, .55, 22.6, 0xc8e8e2); b.box(13.3, 3.95, 1, 2.4, .45, 22.2, 0xd8f0ea);
      b.ball(10.6, 0, .65, 3.5, 0xc0e4de, 0, .98);
      for (let z = -10; z <= 12; z += 1.1) { b.box(10.17, 0, z, .07, 3.2, .09, 0xffffff); if (Math.abs(z - .65) > 3.4 && Math.round(z * 3) % 2) b.box(10.16, .4, z + .55, .04, 2.3, .8, 0xffe9b0, 0, 1.15); }
      for (let k = -4; k <= 4; k++) { const a = k * .34; b.box(10.6 - Math.cos(a) * 3.5, 0, .65 + Math.sin(a) * 3.5, .07, 2.9, .07, 0xffffff); b.dot(10.6 - Math.cos(a) * 3.45, 2.2, .65 + Math.sin(a) * 3.45, .07, 0xffe9b0, 1.2); }
      /* the path west through the Winter Cathedral, then north to the esplanade */
      b.box(-4.9, .02, .65, 8.4, .05, 2.3, PATH); b.box(-9, .02, -4.6, 2.3, .05, 12.6, PATH);
      for (let a = 0; a < 9; a++) { const x = -1.6 - a * .8; for (let k = 0; k <= 14; k++) { const t = k / 14 * Math.PI; b.dot(x, .1 + Math.sin(t) * 3.1, .65 + Math.cos(t) * 1.55, .07, NEON[a % 6], 1.25); } }
      /* Cherry Esplanade: a long lawn between double rows of cherry trees, Sea of Light across it, the Supernova at the far end */
      b.box(-9, .016, -21.6, 6.6, .03, 23.4, 0x2c6e56);
      [-13.7, -12.3, -5.7, -4.3].forEach((x, r) => { for (let i = 0; i < 7; i++) { const z = -11.2 - i * 3.4 - (r % 2) * 1.2; cherry(b, x, z, i + r * 3); c.colliders.push({ x, z, r: .35 }); } });
      for (let gx = -11.4; gx <= -6.6; gx += .8) for (let gz = -31.4; gz <= -11.4; gz += .95) { const j = Math.sin(gx * 12.9 + gz * 78.2) * .25; b.dot(gx + j, .16, gz - j, .045, [0x7ad7ff, 0x9bffe0, 0xb8c0ff, 0x7aa8ff][Math.abs(Math.round(gx * 3 + gz * 5)) % 4], 1.2); }
      b.cyl(-9, 0, -32.6, .07, 3.4, 0x3b3b4a, 1, 6); for (let k = 0; k < 8; k++) b.box(-9, 3.1, -32.6, .07, 2.8, .07, 0xfff0b0, k * .8, 1.25, k * 1.1, k * .7); b.ball(-9, 4.5, -32.6, .28, 0xffffff, 1.25); c.colliders.push({ x: -9, z: -32.6, r: .4 });
      /* Cranford Rose Garden: brick-edged beds in two columns with grass paths, and the white pergola at its south end */
      for (const x of [-22.1, -15.5]) b.box(x, .02, -21.6, .7, .05, 19.6, BRICK); b.box(-18.8, .02, -31.2, 7.3, .05, .7, BRICK); b.box(-18.8, .02, -12.2, 7.3, .05, 1.6, BRICK);
      for (const x of [-20.4, -17.2]) for (let i = 0; i < 5; i++) { const z = -29.4 + i * 3.7; b.box(x, .02, z, 2.4, .12, 2.9, 0x5a4034); c.colliders.push({ x, z: z - .7, r: 1.15 }, { x, z: z + .7, r: 1.15 });
        for (let k = 0; k < 6; k++) { const rx = x - .8 + (k % 3) * .8, rz = z - .75 + Math.floor(k / 3) * 1.5; b.ball(rx, .3, rz, .3, 0x2f7a4a, 0, .8); b.dot(rx + .1, .56, rz, .07, [0xff5a6a, 0xff9ab8, 0xffffff][(k + i) % 3], 1.2); } }
      for (let k = 0; k <= 5; k++) { const x = -21.6 + k * 1.12; for (const z of [-11.5, -12.9]) b.box(x, 0, z, .12, 2.5, .12, 0xf6f2e8); b.box(x, 2.5, -12.2, .12, .12, 2.2, 0xf6f2e8); b.dot(x, 2.36, -12.2, .07, 0xffe9a0, 1.25); b.dot(x + .56, 2.3, -11.5, .06, 0xffe9a0, 1.25); }
      for (const z of [-11.5, -12.9]) b.box(-18.8, 2.5, z, 6, .12, .12, 0xf6f2e8); c.colliders.push({ x: -21.6, z: -12.2, r: .5 }, { x: -16, z: -12.2, r: .5 });
      /* trees: some lit in colour inside the garden, a dark belt of them outside it */
      let n = 0; const neonTree = (x, z, s2, k) => { const col = NEON[k % 6]; b.cyl(x, .012, z, 1.5 * s2 * .6, .02, col, 1, 12, .5);
        for (let j = 0; j < 5; j++) b.dot(x + Math.cos(j * 1.3) * .2 * s2, .15 + j * .17 * s2, z + Math.sin(j * 1.3) * .2 * s2, .05, col, 1.25);
        for (let j = 0; j < 6; j++) { const a = j * 2.4, y = (1.1 + (j % 3) * .42) * s2, rr = (.82 - (j % 3) * .2) * s2; b.dot(x + Math.cos(a) * rr, y, z + Math.sin(a) * rr * .9 + .1, .07, j % 3 ? col : 0xffffff, 1.25); } };
      for (const [x, z, s2, col] of [[-3, -7, 1.8, 0x8a5ad8], [-20.4, -3.4, 1.6, 0x3d8ad8], [-6.4, 11.4, 1.6, 0xd85a9a], [-19.6, 12.4, 1.7, 0x3fa878], [-19.4, 3.6, 1.6, 0x8a5ad8], [-15.4, -5.4, 1.6, 0x3d8ad8], [-2.2, -17, 1.6, 0x3fa878], [-1.6, -27, 1.8, 0x8a5ad8]]) {
        tree(b, x, z, s2, col); neonTree(x, z, s2, n++); c.colliders.push({ x, z, r: .55 }); }
      let s = 3; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 26; i++) { const t = i / 26; (i % 3 ? tree : pine)(b, -26 - r() * 8, -38 + t * 56, 1.8 + r(), 0x1f5a48); (i % 3 ? pine : tree)(b, -25 + t * 40, -37.5 - r() * 8, 1.8 + r(), 0x1f5a48); }                               // nothing along the south edge: that is where the camera looks from
      for (const [x, z, r2] of [[-48, -80, 26], [-8, -92, 34], [40, -84, 28]]) b.ball(x, -8, z, r2, 0x1f4a58, 0, .5);
      c.amb.push(ambient({ n: 120, col: 0xffffff, size: .09, area: 14, h: 9, vy: -.7, drift: .3, add: false, opacity: .9 }));
      /* the entrance: you start outside the gate and walk in. piers, iron fence, the lit sign, a ticket booth */
      b.box(4, .02, 19.4, 4.4, .05, 12.6, PATH);
      for (const sx of [-1, 1]) { b.box(4 + sx * 2.7, 0, 21, .9, 3.4, .9, STONE); b.box(4 + sx * 2.7, 3.4, 21, 1.1, .2, 1.1, 0xf2efe6); b.ball(4 + sx * 2.7, 3.86, 21, .3, 0xffe9b0, 1.25); c.colliders.push({ x: 4 + sx * 2.7, z: 21, r: .6 });
        const N = sx < 0 ? 30 : 7, len = N * .9; for (let k = 0; k < N; k++) { const x = 4 + sx * (3.6 + k * .9); b.box(x, 0, 21, .09, 1.9, .09, 0x8a8698); if (k % 3 === 0) b.dot(x, 1.98, 21, .07, 0xffe9b0, 1.25); c.colliders.push({ x, z: 21, r: .5 }); }
        b.box(4 + sx * (3.2 + len / 2), 1.8, 21, len, .09, .09, 0x8a8698); b.box(4 + sx * (3.2 + len / 2), .3, 21, len, .09, .09, 0x8a8698); }
      /* the edges of the garden: clipped hedges with fairy lights, so the map never just stops */
      { const HG = 0x1f6a48, [X0, X1, Z0, Z1] = [-23.2, 9.1, -34.1, 25.9], lit = [0xff7ad0, 0x7ad8ff, 0xffe27a, 0x9aff9a];
        b.box(X0, 0, (Z0 + Z1) / 2, .9, 1.3, Z1 - Z0, HG); b.box(X1, 0, (Z0 + Z1) / 2, .9, 1.3, Z1 - Z0, HG); b.box((X0 + X1) / 2, 0, Z0, X1 - X0, 1.5, .9, HG); b.box((X0 + X1) / 2, 0, Z1, X1 - X0, .5, .9, HG);
        for (let z = Z0 + 1, k = 0; z < Z1; z += 2.4, k++) { b.dot(X0 + .3, 1.36, z, .08, lit[k % 4], 1.25); b.dot(X1 - .3, 1.36, z + 1.2, .08, lit[(k + 2) % 4], 1.25); }
        for (let x = X0 + 1, k = 0; x < X1; x += 2.4, k++) { b.dot(x, 1.56, Z0 + .3, .08, lit[(k + 1) % 4], 1.25); b.dot(x + 1.2, .56, Z1 - .3, .07, lit[(k + 3) % 4], 1.25); } }
      b.box(4, 3.5, 21, 5.4, .12, .2, 0x24222c); for (let k = 0; k <= 10; k++) { const t = k / 10 * Math.PI; b.dot(4 + Math.cos(t) * 2.5, 3.6 + Math.sin(t) * 1, 21.1, .07, 0xfff2c8, 1.25); }
      sign('LIGHTSCAPE', 4, 4.1, 21.14, 3.6, .7, { bg: '#1a1f5c', fg: '#ffe27a', border: '#ffe27a', glow: true });
      b.box(8, 0, 23.4, 1.8, 2.2, 1.6, 0x2f6a58); b.box(8, 2.2, 23.4, 2.2, .16, 2, 0xf2efe6); b.box(7.08, 1, 23.4, .06, .8, 1, 0xffe9b0, 0, 1.15); sign('TICKETS', 7.06, 2, 23.4, 1.4, .34, { bg: '#f2efe6', fg: '#1f5a35', border: '#1f5a35', ry: -Math.PI / 2 });
      for (const [x, z] of [[1.4, 17], [6.6, 17], [1.2, 23.6]]) { lamp(b, x, z, 0xffe9b0, 2.4); c.colliders.push({ x, z, r: .2 }); }
      for (const [x, z, s2, col] of [[-3, 18.2, 1.7, 0xd85a9a], [-8.4, 17.6, 1.9, 0x3d8ad8], [-14, 18.4, 1.8, 0x8a5ad8], [-19.4, 17.8, 1.9, 0x3fa878]]) { tree(b, x, z, s2, col); neonTree(x, z, s2, n++); c.colliders.push({ x, z, r: .55 }); }
      /* neon: every path is edged in a line of colour */
      const tube = (x, z, w, d, col) => b.box(x, .05, z, w, .07, d, col, 0, 1.2);
      tube(1.75, 16.2, .09, 6, NEON[0]); tube(6.25, 16.2, .09, 6, NEON[1]);                                   // in from the gate
      tube(-5, -.55, 8.2, .09, NEON[2]); tube(-5, 1.85, 8.2, .09, NEON[3]);                                   // through the light tunnel
      tube(-10.2, -5.8, .09, 9.6, NEON[1]); tube(-7.8, -5.8, .09, 9.6, NEON[0]);                              // north to the esplanade
      tube(-12.35, -21.6, .09, 23.4, NEON[0]); tube(-5.65, -21.6, .09, 23.4, NEON[2]);                        // down both sides of the lawn
      /* the wonderland part: glowing mushrooms and flowers taller than they should be, all through the grass */
      b.lo = true;
      const shroom = (x, z, s2, col) => { b.cyl(x, 0, z, .11 * s2, .62 * s2, 0xf2efe6, .7, 6, .75); b.ball(x, .6 * s2, z, .5 * s2, col, 1.15, .62);
        for (let j = 0; j < 3; j++) b.dot(x + Math.cos(j * 2.09 + x) * .3 * s2, (.82 - .02 * j) * s2, z + Math.sin(j * 2.09 + x) * .3 * s2, .07 * s2, 0xffffff, 1.25); c.colliders.push({ x, z, r: .22 * s2 }); };
      const bloom = (x, z, s2, col) => { b.cyl(x, 0, z, .05, 1.1 * s2, 0x3fa868, 1, 5, .7); for (let j = 0; j < 5; j++) b.dot(x + Math.cos(j * 1.257) * .24 * s2, 1.12 * s2, z + Math.sin(j * 1.257) * .24 * s2, .15 * s2, col, 1.15); b.dot(x, 1.2 * s2, z, .1 * s2, 0xffe27a, 1.25); c.colliders.push({ x, z, r: .15 }); };
      [[-2.4, 15.4, 1.5], [-5.6, 13.8, 1], [-10.8, 13.4, 1.7], [-16.4, 14.8, 1.2], [-21, 9, 1.6], [-17.4, -1.8, 1.1], [-6, -3.4, 1.4], [-11.9, -6.6, .9], [-3.4, -12.4, 1.6], [-1.6, -20.4, 1.2], [-3, -31, 1.7],
        [-11.4, 7.2, 1.3], [-4, 6.4, 1], [-7.6, 9.2, 1.6], [-14.6, 11.6, .9], [-2.6, 3.4, 1.2], [-21.2, -7, 1.3], [-6.2, -7.2, .8], [-15, 6.6, 1], [-1.8, 10.6, 1.4], [-9.4, 16.2, 1.1], [-20.2, 15.6, 1.4]]
        .forEach(([x, z, s2], i) => (i % 3 === 2 ? bloom : shroom)(x, z, s2, NEON[(i * 5 + 1) % 6]));
      b.lo = false;
      /* a signpost that is no help at all */
      b.cyl(-10.9, 0, -1.3, .06, 2.5, 0x3b3b4a, 1, 6); c.colliders.push({ x: -10.9, z: -1.3, r: .25 });
      sign('THIS WAY →', -10.9, 2.3, -1.24, 1.7, .34, { bg: '#1a0f3a', fg: '#ff7ad0', border: '#ff3fa4', glow: true });
      sign('← THAT WAY', -10.9, 1.86, -1.24, 1.7, .34, { bg: '#0f1f3a', fg: '#7af0ff', border: '#3fe0ff', glow: true });
      c.amb.push(ambient({ n: 70, col: 0xff7ad0, size: .11, area: 16, h: 4, vy: .25, drift: .5, add: false, opacity: .9 }), ambient({ n: 70, col: 0x7af0ff, size: .11, area: 16, h: 4, vy: .2, drift: .6, add: false, opacity: .9 }));
      /* the hot toddy cart */
      b.box(-13.2, .5, 0, 2, .9, 1.1, 0x9a3a2a); b.box(-13.2, 1.4, 0, 2.1, .08, 1.2, 0xd8b88a); for (const sx of [-1, 1]) { b.ball(-13.2 + sx * .8, .4, .58, .4, 0x2a2420, 0, 1); b.cyl(-13.2 + sx * .95, 1.4, -.45, .04, 1.3, 0x6a4a30, 1, 5); b.cyl(-13.2 + sx * .95, 1.4, .45, .04, 1.3, 0x6a4a30, 1, 5); }
      for (let k = -2; k <= 2; k++) b.box(-13.2 + k * .44, 2.7, 0, .44, .12, 1.5, k % 2 ? 0xe5484d : 0xfff6e6); b.cyl(-13.7, 1.48, 0, .22, .3, 0xc8ccd4, 1, 10); for (let k = 0; k < 4; k++) b.dot(-13.7 + Math.sin(k) * .1, 1.95 + k * .16, 0, .05, 0xffffff, 1.1);
      b.cyl(-12.8, 1.48, .1, .08, .16, 0xffe9b0, 1, 8); b.cyl(-12.55, 1.48, -.1, .08, .16, 0xffe9b0, 1, 8); sign('HOT TODDY', -13.2, 2.2, .78, 1.7, .36, { bg: '#2a1f18', fg: '#ffd27a', border: '#ffd27a', glow: true }); c.colliders.push({ x: -13.2, z: 0, r: 1.3 });
      person(7, -13.2, -1, 0, 0, { top: 0x2f6a58, cap: 0xe5484d });
      c.spawn = { x: 4, z: 24.3 };
    } },

  /* ───────────── 2 · THE HEIST — an indoor farm, after hours ─────────────
     Grow racks under purple light, gear on the floor, a van backed up to the loading bay, one guard with a flashlight. */
  { id: 'heist', shot: [6.4, 4.2], prop: 'tote', caption: 'we were never here', outfit: { her: { top: 0x1c1a1e, cap: 0x1c1a1e }, him: { top: 0x1c1a1e, cap: 0x1c1a1e } },
    kicker: 'date night · an indoor farm, after hours', title: 'The Heist', sub: 'the guard is in on it. he is also bad at it.',
    game: 'heist', icon: '$', stars: [1000, 2000, 3200],
    how: 'Fill plastic totes with gear and get them in the van before time runs out.\nA grab / put in a tote / set down · B throw (or dash, empty-handed)\nOne of you holds the tote, the other fills it. Big gear is worth the most: lean on it to push it. The guard is a friend. If he catches you, he says hi.',
    P: { time: 100, cap: 6, fine: 100, bounds: [-11.2, 12.2, -14.1, 7.4], van: [9.5, 13, .9, 5.1], vanDoor: [10.6, 3], door: { x: 9.25, z0: .6, z1: 5.4 },
      racks: [[-7.8, -6.2, -12, -3], [-2.3, -.7, -12, -3], [3.2, 4.8, -12, -3]],
      patrol: [[-9.6, -1.4], [-9.6, -13.1], [-4.25, -13.1], [-4.25, -1.6], [1.25, -1.6], [1.25, -13.1], [6.6, -13.1], [6.6, -1.4], [0, 4.6], [-8, 4.6]],
      guard: { fov: .6, range: 6.5, walk: 2.3, chase: 4.7, hi: ['i saw nothing', 'nice antlers', 'need a hand? no? ok', 'you missed a pump', 'shh. i am patrolling', 'is that my flashlight? keep it', 'tell no one. hi though'], look: { skin: 0xd59a70, hair: 0x1a1412, top: 0x3d5a9a, legs: 0x23252e, cap: 0x23252e, beard: 0x1a1412 } },
      itemSpots: [[-9.6, -11], [-9.6, -9], [-9.6, -7], [-9.6, -5], [-9.6, -3.4], [-4.25, -11], [-4.25, -9], [-4.25, -7], [-4.25, -5], [-4.25, -3.4], [1.25, -11], [1.25, -9], [1.25, -7], [1.25, -5], [1.25, -3.4],
        [6.6, -11], [6.6, -9], [6.6, -7], [6.6, -5], [6.6, -3.4], [-8, -13.3], [-1.6, -13.3], [3.4, -13.3], [-6, 1], [-3, 4.2], [0, 1.6], [-8.6, 5.6], [-1, 6]],
      items: [['light', 5], ['seeds', 2], ['ballast', 3], ['fan', 3], ['meter', 3], ['jug', 3], ['trim', 3], ['pump', 4]],
      bigs: [['dehu', 6.6, -13.2], ['tank', -10, -12.8]], totes: [[4.6, 1.6], [4.6, 3.2], [6.2, 1.6], [6.2, 3.2], [5.4, 5.2]],
      types: {
        tote:    { tote: true, label: 'tote', price: 0, vol: 0, w: 1, build(b) { b.box(0, 0, 0, .9, .08, .6, 0x3d6ad8); b.box(0, .08, .3, .9, .5, .06, 0x3d6ad8); b.box(0, .08, -.3, .9, .5, .06, 0x3d6ad8); b.box(.45, .08, 0, .06, .5, .66, 0x3d6ad8); b.box(-.45, .08, 0, .06, .5, .66, 0x3d6ad8); b.box(0, .54, .33, 1, .07, .08, 0xffd23a); b.box(0, .54, -.33, 1, .07, .08, 0xffd23a); } },
        light:   { label: 'LED grow light', price: 400, vol: 3, w: 2, build(b) { b.box(0, 0, 0, 1, .12, .55, 0x2a2a33); b.box(0, -.03, 0, .86, .04, .42, 0xd05aff, 0, 1.25); b.box(0, .12, 0, .1, .2, .1, 0x9aa0a8); } },
        seeds:   { label: 'seed vault', price: 500, vol: 1, w: 1, build(b) { b.box(0, 0, 0, .42, .34, .34, 0x2f6a45); b.box(0, .34, 0, .44, .06, .36, 0xffd77e); b.box(0, .12, .18, .1, .1, .03, 0xffd77e); } },
        ballast: { label: 'ballast', price: 250, vol: 2, w: 4, build(b) { b.box(0, 0, 0, .6, .28, .4, 0x55566a); for (let k = -2; k <= 2; k++) b.box(k * .11, .28, 0, .04, .1, .4, 0x9aa0a8); } },
        fan:     { label: 'clip fan', price: 120, vol: 2, w: 1.5, build(b) { b.cyl(0, 0, 0, .2, .06, 0x2a2a33, 1, 8); b.cyl(0, .06, 0, .04, .34, 0x2a2a33, 1, 5); b.ball(0, .56, 0, .26, 0xf2efe6, 0, 1); b.ball(0, .56, .1, .1, 0x3d8bd9); } },
        pump:    { label: 'water pump', price: 180, vol: 2, w: 2.5, build(b) { b.box(0, 0, 0, .5, .08, .34, 0x2a2a33); b.cyl(-.08, .08, 0, .17, .3, 0x3d8bd9, 1, 8); b.box(.2, .08, 0, .18, .2, .22, 0x9aa0a8); b.cyl(.2, .28, 0, .05, .14, 0x2a2a33, 1, 5); } },
        meter:   { label: 'pH meter', price: 90, vol: 1, w: .4, build(b) { b.box(0, 0, 0, .2, .42, .1, 0xffd23a); b.box(0, .22, .06, .14, .14, .02, 0x9bffb0, 0, 1.2); b.box(0, -.12, 0, .06, .14, .06, 0x9aa0a8); } },
        jug:     { label: 'nutrient jug', price: 60, vol: 2, w: 3, build(b) { b.cyl(0, 0, 0, .22, .44, 0xf2efe6, 1, 8); b.cyl(0, .44, 0, .08, .1, 0xe5484d, 1, 6); b.box(0, .14, .23, .26, .18, .02, 0x4fae6a); } },
        trim:    { label: 'trimmers', price: 40, vol: 1, w: .3, build(b) { b.box(.06, 0, 0, .05, .04, .4, 0xc8ccd4, .25); b.box(-.06, 0, 0, .05, .04, .4, 0xc8ccd4, -.25); b.ball(.1, .03, -.2, .07, 0xe5484d); b.ball(-.1, .03, -.2, .07, 0xe5484d); } },
        dehu:    { big: true, r: .8, label: 'dehumidifier', price: 1100, vol: 9, w: 7, build(b) { b.box(0, .1, 0, 1.1, 1.3, .8, 0xf2efe6); for (let k = 0; k < 5; k++) b.box(0, .5 + k * .15, .41, .8, .05, .02, 0x9aa0a8); b.box(0, 1.2, .41, .3, .12, .02, 0x9bffb0, 0, 1.2); for (const sx of [-1, 1]) b.ball(sx * .4, .12, .3, .12, 0x2a2a33); } },
        tank:    { big: true, r: .6, label: 'CO2 tank', price: 700, vol: 9, w: 4.5, build(b) { b.cyl(0, 0, 0, .34, 1.4, 0x4fae6a, 1, 10); b.ball(0, 1.4, 0, .34, 0x4fae6a, 0, .6); b.cyl(0, 1.56, 0, .1, .2, 0xc8ccd4, 1, 6); b.box(.14, 1.62, 0, .2, .08, .08, 0xe5484d); } },
      } },
    build(b, c) {
      sky(0x0b0c22, 0x1a1c44, 0x12142e, 200); lights(0xf4f2ff, 0x8a8a96, 2.5, 0xffffff, 1.7, -3, 10, 6); fog(0x2a2c44, 34, 80);          // dark outside, but the room itself is bright: grey floor, white walls
      const FLOOR = 0xa6a8b0, WALL = 0xeef0f4, STEEL = 0x9aa0a8, ORANGE = 0xf07a1a;
      b.box(0, -.3, -3.3, 21.4, .3, 22.6, FLOOR); b.box(22, -.32, -3.3, 24, .3, 40, 0x3a3c4a);                              // slab, and the lot outside
      for (let x = -9; x <= 9; x += 6) b.box(x, .001, -3.3, .06, .012, 22, 0x8e9098); b.box(0, .002, -2, 20.6, .014, .12, 0xffd23a);
      b.box(0, 0, -14.9, 22, 4.4, .5, WALL); b.box(-11.9, 0, -3.5, .5, 4.4, 23, WALL);                                       // back and west walls
      b.box(9.25, 0, -6.8, .5, 4.4, 14.6, WALL); b.box(9.25, 0, 6.6, .5, 4.4, 2, WALL); b.box(9.25, 3.3, 3, .5, 1.1, 5.2, WALL); b.box(9.25, 3.2, 3, .6, .14, 5.2, 0xffd23a);   // east wall with the loading bay
      for (let z = -14; z <= .2; z += .9) c.colliders.push({ x: 9.25, z, r: .5 }); for (let z = 5.9; z <= 7.6; z += .8) c.colliders.push({ x: 9.25, z, r: .5 });
      sign('LOADING', 9.0, 3.85, 3, 2.4, .5, { bg: '#1c1a24', fg: '#ffd23a', border: '#ffd23a', ry: -Math.PI / 2 }); sign('SECTOR 7 · PROPAGATION', 2.6, 3.4, -14.62, 6, .6, { bg: '#f2efe6', fg: '#2f6a45', border: '#2f6a45' });
      for (const r of c.P.racks) { const x = (r[0] + r[1]) / 2;                                                              // grow racks: two shelves of plants under LED bars
        for (let z = r[2] + .4; z <= r[3]; z += 1.05) c.colliders.push({ x, z, r: .95 });
        const apart = x > 3;                                                                                                  // the east rack is half taken apart
        for (const z of [r[2] + .15, (r[2] + r[3]) / 2, r[3] - .15]) for (const sx of [-1, 1]) b.box(x + sx * .72, 0, z, .1, 2.7, .1, ORANGE);
        for (const y of apart ? [.5] : [.5, 1.5]) for (const sx of [-1, 1]) b.box(x + sx * .72, y - .1, (r[2] + r[3]) / 2, .08, .14, 9, ORANGE);
        if (apart) { for (let k = 0; k < 4; k++) b.box(x - .3 + k * .2, 1.42 + (k % 2) * .1, (r[2] + r[3]) / 2 + .6, .09, .12, 8.2, ORANGE, 0, 0, 0, .05 * (k - 1.5)); b.box(x, 1.5, r[2] + .15, 1.5, .1, .1, ORANGE, .3); }   // loose beams laid across where the top shelf was
        for (const y of apart ? [.5] : [.5, 1.5]) { b.box(x, y, (r[2] + r[3]) / 2, 1.6, .08, 9, 0xf2efe6); for (let z = r[2] + .5; z < r[3]; z += .75) { b.ball(x - .35, y + .3, z, .26, y > 1 ? 0x4fae6a : 0x3f9a52, 0, .9); b.ball(x + .35, y + .28, z + .3, .24, 0x58b870, 0, .9); } }
        for (const sx of [-1, 1]) { b.box(x + sx * .45, 2.6, (r[2] + r[3]) / 2, .22, .08, 9, 0x2a2a33); b.box(x + sx * .45, 2.56, (r[2] + r[3]) / 2, .16, .04, 8.8, 0xe06aff, 0, 1.25); } b.box(x, .003, (r[2] + r[3]) / 2, 2.6, .012, 9.6, 0xa87ac8); }
      // dismantled shelving: beams stacked on the floor, uprights leaning on the walls
      for (const [x, z, n] of [[8.5, -7, 6], [-11.2, -6, 4]]) { for (let k = 0; k < n; k++) b.box(x + (k % 2) * .2 - .1, .02 + (k >> 1) * .15, z, .12, .13, 2.6, ORANGE, (x > 0 ? .05 : 0) * (k - 2)); c.colliders.push({ x, z: z - .9, r: .4 }, { x, z, r: .4 }, { x, z: z + .9, r: .4 }); }   // kept tight to the walls, out of every route
      for (let k = 0; k < 5; k++) b.box(-6.4 + k * .34, 0, -14.5, .1, 2.9, .1, ORANGE, 0, 0, -.16);                           // uprights against the back wall
      for (let k = 0; k < 3; k++) b.box(8.9, 0, -12.6 + k * .4, .1, 2.6, .1, ORANGE, 0, 0, 0, .12);
      // grow lights everywhere: hung along the back wall, and a stack waiting to be carried out
      for (let k = 0; k < 7; k++) { const x = -9.6 + k * 2.9; b.box(x, 2.5, -14.55, 1.6, .5, .08, 0x2a2a33); b.box(x, 2.5, -14.5, 1.44, .38, .04, [0xe06aff, 0xff7ad0, 0xb48aff][k % 3], 0, 1.25); }
      for (let k = 0; k < 4; k++) { b.box(-11.3, .04 + k * .16, 1.2, .6, .12, 1.1, 0x2a2a33, k * .12); b.box(-11.3, .16 + k * .16, 1.2, .46, .02, .9, 0xe06aff, k * .12, 1.2); }
      // pumps and hoses by the water barrels
      for (const [x, z] of [[-10.6, 2.4], [-9.5, 6.9]]) { b.box(x, 0, z, .6, .08, .4, 0x2a2a33); b.cyl(x - .1, .08, z, .2, .36, 0x3d8bd9, 1, 8); b.box(x + .24, .08, z, .2, .24, .26, STEEL); }
      b.box(-10.55, .03, 3, .07, .06, 1.2, 0x23252e); b.box(-10, .03, 6.3, .07, .06, 1.3, 0x23252e, .9); b.box(-10.2, .03, 2.4, 1, .06, .07, 0x4fae6a);
      sign('EVERYTHING MUST GO', -7, 3.4, -14.62, 4.4, .5, { bg: '#f07a1a', fg: '#ffffff', border: '#ffffff' });
      b.box(-8, 0, 2, 2.6, .9, 1, 0x6a5240); b.box(-8, .9, 2, 2.8, .08, 1.2, STEEL); b.box(-8.6, .98, 2, .5, .3, .4, 0x2a2a33); c.colliders.push({ x: -8.7, z: 2, r: .8 }, { x: -7.3, z: 2, r: .8 });   // workbench
      for (const z of [-1, 1.2]) { b.cyl(-10.5, 0, z + 4.6, .62, 1.3, 0x3d8bd9, 1, 12); b.cyl(-10.5, 1.3, z + 4.6, .64, .06, 0x2a2a33, 1, 12); c.colliders.push({ x: -10.5, z: z + 4.6, r: .7 }); }           // water barrels
      for (let k = 0; k < 4; k++) b.box(-11.6, 3.6, -12 + k * 5, .1, .1, .1, 0x2a2a33); b.box(-11.55, 3.3, 5.6, .14, .34, .5, 0x2a2a33); b.box(-11.46, 3.36, 5.6, .04, .1, .1, 0xff3a30, 0, 1.25);        // a camera, mostly for show
      // the van, backed up to the bay
      b.box(15.4, .5, 3, 4.6, 2.3, 2.5, 0xf2efe6); b.box(18.5, .5, 3, 1.7, 1.6, 2.4, 0xf2efe6); b.box(18.9, 1.3, 3, .9, .7, 2.2, 0x26304a); b.box(13.2, .56, 3, .3, 2.1, 2.2, 0x23252e);
      for (const sz of [-1, 1]) { b.box(12.9, .5, 3 + sz * 1.7, .1, 2.2, 1.2, 0xe4e0d6, sz * .9); for (const x of [14.2, 17.6]) b.ball(x, .45, 3 + sz * 1.25, .46, 0x18181e); }
      b.box(11.2, 0, 3, 3.6, .06, 4.2, 0xffd23a); b.box(11.2, .005, 3, 3.2, .062, 3.8, 0x55566a); sign('NO QUESTIONS\nMOVING CO.', 15.4, 1.9, 4.27, 3.4, 1.1, { bg: '#f2efe6', fg: '#3d5a9a', border: '#3d5a9a' });
      c.amb.push(ambient({ n: 50, col: 0xe8a8ff, size: .07, area: 10, h: 3, drift: .2 }));
      c.spawn = { x: 10.6, z: 3 };
    } },

  /* ───────────── 3 · METAH'S WEDDING — a garden ceremony in Portland ───────────── */
  { id: 'metah', shot: [0, 2.6], shotCam: [2.3, 4.3, 1.45], night: 0xd0ccf6, nightCam: [7.6, 11.4, -3.4],      // you set up by day; the picture is of that night
    prop: 'bouquet', caption: 'we set the whole thing up',
    outfit: { him: { top: 0x2a2a33, legs: 0x2a2a33, tie: 0xc9b6e6 }, her: { top: 0xf2c9c2, dots: 0xd9628a } },
    kicker: 'August 24, 2024 · Portland, Oregon', title: "Metah's Wedding", sub: 'a white tent, a lake, and a lot of setting up.',
    game: 'setup', icon: '❀', stars: [20, 40, 65],
    how: 'Guests arrive in an hour and nothing is set up.\nFLOWERS: take stems from the buckets and lay them on the bench. When the bench matches a ticket, press A three times to tie it, then carry the bouquet to that table.\nCHAIRS: carry them from the stack to the markers by the aisle.\nA take / set down · B dash, or toss what you hold',
    P: { time: 80, col: 0xff9ab8, bounds: [-12.6, 12.6, -3.3, 6.2], cols: [0xff5f8f, 0xffffff, 0xb08af4], tables: [[-7.4, -1.6], [7.6, -1.6], [-10.4, 2.2]], bench: [3.4, 5], stack: [10.8, 3.6],
      buckets: [[-4.6, 5.3, 0], [-3.2, 5.3, 1], [-1.8, 5.3, 2]], spots: [-1, 1].flatMap((sx) => [0, 1].flatMap((r) => [0, 1].map((k) => [sx * (1.7 + k * 1.05), -1.5 + r * 1.3, Math.PI]))) },
    /* built twice: by day to play in, then after dark for the polaroid, with whatever got finished in place and guests to match */
    build(b, c, night = false) {
      const G = night ? { lawn: 0x2c6a4c, lake: 0x223a8c, shore: 0x7a7460, far: 0x14302e, hill: 0x1f5242, hill2: 0x1a4638, knoll: 0x2a6650, leaf: 0x2c6a4c } : { lawn: 0x6cbc5a, lake: 0x4a86d0, shore: 0xd8cca0, far: 0x5a9a80, hill: 0x5aa656, hill2: 0x529a5c, knoll: 0x62ae58, leaf: 0x3f9a58 };
      if (night) { sky(0x06071e, 0x1a1c58, 0x141640, 700); lights(0x8088dc, 0x2a4a3c, 1.5, 0xffd8b0, 1.15, -5, 10, 7); fog(0x141640, 34, 110); orb(-26, 30, -120, 6, 0xe8ecff, 1.2); }
      else { sky(0x4a98e4, 0xd8ecfa, 0xd8ecfa); lights(0xe2f0ff, 0x7a9a5a, 1.8, 0xfff0d4, 2.1, -5, 10, 7); fog(0xd8ecfa, 44, 150); }
      turf(200, 200, G.lawn);                                                                                               // the big lawn: the reception is right here, next to the lake
      /* the lake, straight ahead, with the sun on it */
      b.water(() => b.box(0, .02, -52, 240, .04, 84, G.lake)); b.box(0, .03, -9.9, 240, .05, .9, G.shore);
      for (let k = 0; k < 16; k++) b.box(-9 - k * 2.1 + Math.sin(k * 2.1) * 1.4, .05, -13 - k * 4.4, 1.6 - k * .05, .02, .16, 0xffffff, 0, 1);
      for (const [x, z, r2] of [[40, -108, 26], [86, -100, 22], [-84, -104, 24], [0, -116, 20]]) b.ball(x, -8, z, r2, G.far, 0, .45);      // the far shore
      /* one side: a giant hill */
      b.ball(-26.4, -4, -17.4, 19, G.hill, 0, .85); b.ball(-40, -4, -30, 20, G.hill2, 0, .7);
      /* the other side: a small bathroom, up its own little hill, with steps and a light on */
      const HX = 9.6, HZ = -10.5, hillY = (x, z) => -2.2 + 4.5 * Math.sqrt(Math.max(0, 1 - ((x - HX) ** 2 + (z - HZ) ** 2) / 56.25));
      b.ball(HX, -2.2, HZ, 7.5, G.knoll, 0, .6);
      b.box(HX, 2.2, HZ, 2.6, 2, 2, 0xe8e0d0); b.box(HX, 4.2, HZ, 3, .22, 2.4, 0x6a5a50); b.box(HX - .5, 2.25, HZ + 1.01, .7, 1.5, .05, 0x5a4030); b.box(HX + .65, 3.2, HZ + 1.01, .5, .4, .05, 0xffe9b0, 0, 1.2);
      b.cyl(HX - 1.7, 2.1, HZ + 1.2, .05, 2, 0x3b3b4a, 1, 5); b.ball(HX - 1.7, 4.2, HZ + 1.2, .18, 0xffe9b0, 1.25);
      sign('RESTROOM', HX, 3.85, HZ + 1.03, 1.5, .3, { bg: '#f2efe6', fg: '#2a3a6a', border: '#2a3a6a' });
      for (let k = 0; k < 8; k++) { const t = k / 7, x = 7.6 + (HX - .5 - 7.6) * t, z = -4 + (HZ + 1.6 + 4) * t; b.box(x, Math.max(0, hillY(x, z)) - .1, z, .9, .16, .6, 0xb8ae9c, .6); }
      /* the small white tent on the shore, where the ceremony was */
      const TZ = -6;
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.cyl(sx * 3.3, 0, TZ + sz * 2.3, .09, 2.7, 0xffffff, 1, 6);
      b.cyl(0, 2.7, TZ, 4.9, 1.9, 0xffffff, .001, 4); b.ball(0, 4.65, TZ, .14, 0xffe9b0, 1.25);
      for (const sz of [-1, 1]) b.box(0, 2.42, TZ + sz * 2.3, 6.8, .34, .06, 0xf2efe6); for (const sx of [-1, 1]) b.box(sx * 3.3, 2.42, TZ, .06, .34, 4.7, 0xf2efe6);
      for (let k = 0; k <= 12; k++) b.dot(-3.3 + k * .55, 2.34, TZ + 2.36, .06, 0xffe9b0, 1.25);
      b.box(0, .01, TZ + 4, 1.6, .03, 7.8, 0xf6ecd8);                                                                          // the aisle runner, out of the tent and onto the lawn
      b.box(-1.1, 0, TZ - 1.7, .12, 2.1, .12, 0xffffff); b.box(1.1, 0, TZ - 1.7, .12, 2.1, .12, 0xffffff); b.box(0, 2.1, TZ - 1.7, 2.4, .14, .14, 0xffffff);   // a small arch at the back of it, the lake behind
      for (let i = 0; i < 7; i++) b.ball(-1.05 + i * .35, 2.26 + Math.sin(i * 1.3) * .1, TZ - 1.62, .2, [0xff9ab8, 0xffffff, 0xd9628a, 0x8fbf7a][i % 4]);
      /* the reception: round tables on the lawn, lights strung from the tent out over them */
      const Q = c.P; c.spawn = { x: 0, z: 2.6 };
      ropeLine(b, -13.2, 13.2, -3.9, 6.8);
      Q.tables.forEach(([x, z], i) => { b.cyl(x, 0, z, .12, .72, 0x8a8a96, 1, 6); b.cyl(x, .72, z, 1, .07, 0xf6f2ea, 1, 12); b.cyl(x, .5, z, 1.02, .22, 0xe8e2d6, 1, 12); b.dot(x, .86, z, .07, 0xffe9b0, 1.25); c.colliders.push({ x, z, r: 1.05 });
        b.cyl(x + 1.25, 0, z - .5, .04, 1.5, 0xfff6e6, 1, 5); sign(String(i + 1), x + 1.25, 1.5, z - .5, .5, .5, { bg: '#fff6e6', fg: '#2a1f5c', border: '#2a1f5c' }); });
      if (night) {
        const w = c.setup; person(3, 0, TZ - 1, 0, 0, { top: 0x2a2a33 });
        w.spots.forEach((s, i) => { if (s.on) person(i + 1, s.x, s.z + .06, Math.PI); });                                    // every chair you set out has someone in it
        Q.tables.forEach(([x, z], i) => { if (w.orders.some((o) => o.done && o.table === i)) { person(20 + i * 3, x - 1, z - .8, .6); person(21 + i * 3, x + .8, z - 1, -.7); } });      // every table you dressed has company
      } else {
      /* the work: three buckets of stems, the arranging bench, a stack of chairs, and markers where the chairs go */
      Q.buckets.forEach(([x, z, k]) => { b.cyl(x, 0, z, .34, .55, 0x8a94a8, 1.15, 10); b.cyl(x, .5, z, .36, .06, 0x3a7a56, 1, 10); for (let j = 0; j < 6; j++) { const a = j * 1.05; b.cyl(x + Math.cos(a) * .18, .5, z + Math.sin(a) * .18, .025, .4, 0x4fae6a, 1, 4); b.ball(x + Math.cos(a) * .2, .98 + (j % 2) * .1, z + Math.sin(a) * .2, .13, Q.cols[k], .8); } c.colliders.push({ x, z, r: .4 }); });
      const [bx, bz] = Q.bench; b.box(bx, 0, bz, 2.6, .78, 1, 0x8a6a4a); b.box(bx, .78, bz, 2.8, .08, 1.15, 0xc8a070); b.box(bx + 1, .86, bz + .2, .5, .05, .3, 0xd9628a); b.cyl(bx - 1.05, .86, bz + .25, .09, .16, 0xf2efe6, 1, 8); for (const dx of [-.7, .7]) c.colliders.push({ x: bx + dx, z: bz, r: .7 });
      sign('FLOWERS', bx, .42, bz + .52, 1.7, .4, { bg: '#fff6e6', fg: '#d9628a', border: '#d9628a' });
      const [kx, kz] = Q.stack; for (let j = 0; j < 5; j++) { b.box(kx, j * .14, kz, .5, .1, .5, 0xffffff); b.box(kx + .22, j * .14, kz, .06, .62, .5, 0xf2efe6, 0, 0, 0, .12); } c.colliders.push({ x: kx, z: kz, r: .55 });
      for (const [x, z] of Q.spots) { b.box(x, .012, z, .56, .012, .56, 0xfff6e6); b.box(x, .014, z, .44, .012, .44, G.lawn); b.dot(x, .08, z, .05, 0xffe9b0, 1.2); }
      }
      for (const sx of [-1, 1]) c.colliders.push({ x: sx * 10.5, z: -1.2, r: .15 });
      b.box(-5.6, 0, -4.6, 2.4, .8, .8, 0xf6f2ea); for (let k = 0; k < 5; k++) b.cyl(-6.5 + k * .45, .8, -4.6, .09, .24, [0xffd27a, 0xff9ab8, 0xc9b6e6][k % 3], .8, 6);   // the drinks table
      for (const sx of [-1, 1]) { b.cyl(sx * 10.5, 0, -1.2, .08, 4.2, 0xfff6e6, 1, 6); stringLights(b, sx * 3.3, TZ + 2.3, sx * 10.5, -1.2, 3.4, [0xffd27a, 0xffffff], 12, .8); }
      stringLights(b, -10.5, -1.2, 10.5, -1.2, 4.2, [0xffd27a, 0xffffff, 0xff9ab8], 22, 1.2);
      for (const [x, z, sc] of [[20.5, -6, 2], [24, -13, 2.4]]) tree(b, x, z, sc, G.leaf);
      c.amb.push(ambient({ n: 60, col: 0xffb3d1, size: .12, area: 11, h: 9, vy: -.7, add: false, opacity: .85 }));
    } },

  /* ───────────── 4 · ANTHONY & NICKA'S WEDDING — the reception ───────────── */
  { id: 'wedding', tint: 0xd0ccf6, shot: [0, 1.2], prop: 'toast', caption: 'we closed the dance floor', outfit: { him: { top: 0x2a2a33, tie: 0x8a2a3a, legs: 0xc2313a } }, kicker: 'September 7, 2024 · The Hampton Maid', title: "Anthony & Nicka's Wedding", sub: 'red pants. rain jacket. open bar.',
    game: 'bar', icon: '◆', stars: [30, 50, 75],
    how: 'Cocktail hour, and you two are somehow behind the bar.\nEach order shows ice, a bottle colour and a garnish, ringed in the colour of the guest who wants it.\nTake a GLASS, add ICE, HOLD A at the bottle and let go in the green, add the GARNISH, walk it over.\nSTICK walk · A use · HOLD A pour · B pour out, or dash',
    P: { time: 75, col: 0xffd77e, bounds: [-10.4, 10.4, -6.9, 5.6], cols: [0xff7a3a, 0xbfe8ff, 0xc8862a], gcols: [0x7ad84a, 0xff9a2a], spotCols: [0xff5f8f, 0x4ab8ff, 0xffd23a, 0x6ad87a, 0xb08af4, 0xff9a4a],
      glasses: [-8.8, 3.6], ice: [-3.6, 4.8], bottles: [[9.7, .8, 0], [9.7, 2.4, 1], [9.7, 4, 2]], garnish: [[2.2, 4.8, 0], [4.8, 4.8, 1]], spots: [[-3.2, -5], [0, -5.7], [3.2, -5], [-3.6, -1.9], [3.6, -1.9], [0, -3.2]] },
    build(b, c) {
      sky(0x07061e, 0x221a5c, 0x181244, 700); lights(0x8c82dc, 0x2a4a3e, 1.55, 0xffcca8, 1.3, 3, 8, 6); fog(0x181244, 30, 96);
      island(b, 26, 0x2a6a50, { woods: 0x1a4a3a, hills: 0 });                                                               // The Hampton Maid, Hampton Bays: flat lawn, no hills out east
      const SH = 0x8f8272, TRIM = 0xfff6e6, ROOF = 0x4a4650, WARM = 0xffd27a;
      /* the windmill the place is known for */
      const WX = -12.6, WZ = -21.5;
      b.cyl(WX, 0, WZ, 2.5, 6.6, SH, .55, 8); b.cyl(WX, 0, WZ, 2.62, .5, TRIM, 1, 8); b.cyl(WX, 6.6, WZ, 1.5, .3, TRIM, 1, 8); b.cone(WX, 6.9, WZ, 1.6, 1.5, ROOF);
      b.box(WX, 0, WZ + 2.42, 1, 1.9, .16, TRIM); b.box(WX, .1, WZ + 2.5, .7, 1.6, .06, 0x5a8ab0);
      for (const [y, r] of [[2.9, 2.06], [4.7, 1.72]]) { b.box(WX, y, WZ + r, .8, .9, .1, TRIM); b.box(WX, y + .1, WZ + r + .06, .56, .7, .04, WARM, 0, 1.2); }
      b.cyl(WX, 6.5, WZ + 1.75, .2, .2, 0x2a2a33, 1, 6);
      for (const rz of [.5, .5 + Math.PI / 2]) { b.box(WX, 6.6 - 4.6, WZ + 1.9, .2, 9.2, .12, TRIM, 0, 0, 0, rz);
        for (const sgn of [-1, 1]) { const d = sgn * 2.9, ox = -Math.sin(rz) * d + Math.cos(rz) * .55 * sgn, oy = Math.cos(rz) * d + Math.sin(rz) * .55 * sgn; b.box(WX + ox, 6.6 + oy - 1.6, WZ + 1.96, 1, 3.2, .05, 0xe8dcc0, 0, 0, 0, rz); } }
      /* the inn: long, low and shingled, porch lights on */
      const IX = 14, IZ = -24.5;
      b.box(IX, 0, IZ, 16, 3.2, 5, SH); b.box(IX, 3.2, IZ + .1, 16.6, .24, 5.6, TRIM);
      for (const sz of [-1, 1]) b.box(IX, 3.5, IZ + sz * 1.5, 16.6, .22, 3.6, ROOF, 0, 0, sz * .62);
      b.box(IX, 3.3, IZ, 16.2, 1.9, .3, SH); b.box(IX - 5, 4.6, IZ, .9, 1.9, .9, 0x7a4a3a);
      for (let i = -3; i <= 3; i++) { const x = IX + i * 2.2; if (i === 0) { b.box(x, 0, IZ + 2.52, 1.1, 2.2, .1, TRIM); b.box(x, .1, IZ + 2.58, .8, 1.9, .04, 0x5a8ab0); b.dot(x, 2.6, IZ + 2.7, .12, WARM, 1.3); }
        else { b.box(x, 1.1, IZ + 2.52, 1.2, 1.4, .1, TRIM); b.box(x, 1.2, IZ + 2.58, .96, 1.2, .04, WARM, 0, i % 2 ? 1.15 : .5); for (const sx of [-1, 1]) b.box(x + sx * .76, 1.1, IZ + 2.54, .26, 1.4, .06, 0x2c3a4a); } }
      for (let i = -4; i <= 4; i++) if (i) b.cyl(IX + i * 1.9, 0, IZ + 3.7, .08, 2.5, TRIM, 1, 6); b.box(IX, 2.5, IZ + 3.2, 16.2, .16, 1.4, TRIM); b.box(IX, 0, IZ + 3.2, 16.2, .2, 1.4, 0xb8a890);
      sign('THE HAMPTON MAID', 4.6, 1.5, -19.5, 4.4, .9, { bg: '#fff6e6', fg: '#2c3a4a', border: '#2c3a4a' }); for (const sx of [-1, 1]) b.cyl(4.6 + sx * 2, 0, -19.5, .08, 1.6, TRIM, 1, 6);
      /* hedges and hydrangeas round the lawn */
      b.lo = true;
      for (let i = 0; i < 15; i++) { const x = -21 + i * 3; if (Math.abs(x - 4.6) > 3.4) b.box(x, 0, -18.4, 2.9, 1.2, 1.1, 0x1f5a3c); }
      for (let i = 0; i < 26; i++) { const x = -19.5 + i * 1.55 + (i % 3) * .2; if (Math.abs(x - 4.6) < 3.2) continue; b.ball(x, .7, -17.4 + (i % 2) * .3, .62, 0x2a6a44, 0, .8); for (let k = 0; k < 3; k++) b.ball(x - .34 + k * .34, 1.02 + (k & 1) * .14, -17.1 + (i % 2) * .3, .2, [0x7a8cf0, 0xb09af4, 0xf0a8d0][(i + k) % 3], .25); }
      b.lo = false;
      /* the big white tent on the lawn: two peaks, open sides, set to one side so the windmill shows */
      const TZ = -11.5, PK = [-.6, 6.6];
      for (const x of PK) { b.cyl(x, 3.3, TZ, 5.1, 2.4, 0xffffff, .001, 4); b.cyl(x, 0, TZ, .1, 5.6, TRIM, 1, 6); b.ball(x, 5.8, TZ, .14, WARM, 1.25); }
      for (let i = 0; i <= 4; i++) for (const sz of [-1, 1]) b.cyl(-4.2 + i * 3.6, 0, TZ + sz * 3.6, .08, 3.3, TRIM, 1, 6);
      for (const sz of [-1, 1]) b.box(3, 3, TZ + sz * 3.6, 14.6, .36, .06, 0xf2efe6); for (const sx of [-1, 1]) b.box(3 + sx * 7.2, 3, TZ, .06, .36, 7.2, 0xf2efe6);
      for (let k = 0; k <= 24; k++) b.dot(-4.2 + k * .6, 2.92, TZ + 3.66, .06, 0xffe9b0, 1.25);
      for (const x of PK) for (const sz of [-1, 1]) for (let k = 1; k < 6; k++) b.dot(x + (k - 3) * .5, 5.3 - k * .36, TZ + sz * k * .56, .05, 0xffe9b0, 1.2);
      /* dance floor out front under strings of lights */
      b.box(0, 0, -2.6, 9.6, .05, 9.4, 0x6a4a30);
      for (let x = -3; x < 3; x++) for (let z = 0; z < 6; z++) b.box(x * 1.5 + .75, .05, -6.5 + z * 1.5, 1.46, .03, 1.46, (x + z) & 1 ? 0xc89a62 : 0xb5854f);
      for (const sx of [-1, 1]) { b.cyl(sx * 6.2, 0, 2.4, .09, 4.2, TRIM, 1, 6); stringLights(b, sx * 3.6, TZ + 3.6, sx * 6.2, 2.4, 3.6, [WARM, 0xffffff], 14, .7); stringLights(b, sx * 3.6, TZ + 3.6, -sx * 6.2, 2.4, 3.9, [WARM, 0xffffff], 18, 1); }
      b.box(0, 0, -8.6, 3.4, 1, 1, 0x2a2a33); for (const sx of [-1, 1]) { b.box(sx * 2.6, 0, -8.6, 1, 2, .9, 0x1c1a24); b.cyl(sx * 2.6, 1.3, -8.14, .32, .04, 0x55555f, 1, 10); }                                      // DJ booth + speakers
      sign('A ♥ N', 0, 1.25, -8.06, 2.2, .8, { bg: '#2a1f5c', fg: '#ffd77e', border: '#ffd77e', glow: true });
      /* the bar, spread round the lawn so there is running to do: glasses, ice, three bottles on the counter, two garnishes */
      { const P = c.P, W = 0xfff6e6, [gx, gz] = P.glasses, [ix, iz] = P.ice;
        b.box(gx, 0, gz, 1.5, .8, 1, 0x8a6a4a); for (let k = 0; k < 6; k++) b.cyl(gx - .5 + (k % 3) * .5, .8, gz - .2 + (k > 2 ? .42 : 0), .1, .3, 0xdff4ff, 1.4, 6, .5); sign('GLASSES', gx, .42, gz + .52, 1.3, .34, { bg: '#fff6e6', fg: '#2c3a4a', border: '#2c3a4a' }); c.colliders.push({ x: gx, z: gz, r: .85 });
        b.cyl(ix, 0, iz, .7, .7, 0x9aa4b0, 1.1, 10); for (let k = 0; k < 7; k++) b.box(ix + Math.cos(k * 2.4) * .34, .66 + (k % 2) * .1, iz + Math.sin(k * 2.4) * .34, .22, .2, .22, 0xdff4ff, k, .6); sign('ICE', ix, .3, iz + .74, .8, .32, { bg: '#fff6e6', fg: '#2c3a4a', border: '#2c3a4a' }); c.colliders.push({ x: ix, z: iz, r: .8 });
        b.box(9.9, 0, 2.4, 1, 1, 4.6, 0x6a4a30); b.box(9.9, 1, 2.4, 1.2, .08, 4.8, W); for (const [x, z, k] of P.bottles) { b.cyl(x, 1.08, z, .17, .5, P.cols[k], 1, 8, .7); b.cyl(x, 1.58, z, .07, .26, P.cols[k], 1, 6, .7); b.dot(x - .62, .5, z, .16, P.cols[k], 1.2); c.colliders.push({ x: 9.9, z, r: .75 }); }
        for (const [x, z, k] of P.garnish) { b.cyl(x, 0, z, .1, .8, W, 1, 6); b.cyl(x, .8, z, .5, .16, W, 1.25, 10); for (let j = 0; j < 5; j++) b.ball(x + Math.cos(j * 1.257) * .24, 1, z + Math.sin(j * 1.257) * .24, .15, P.gcols[k], .6); c.colliders.push({ x, z, r: .6 }); }
        for (const sx of [-1, 1]) c.colliders.push({ x: sx * 8.6, z: -3.4, r: 1.45 }, { x: sx * 7.2, z: -2.6, r: .4 }, { x: sx * 9.4, z: -1.9, r: .4 }, { x: sx * 6.2, z: 2.4, r: .2 });
        ropeLine(b, -11, 11, -7.5, 6.2); c.spawn = { x: 0, z: 2.4 }; }
      person(1, 0, -9.5, 0);
      let n = 0; for (const [x, z] of [[-8.4, -9.6], [-1.8, -12.8], [3.2, -13.2], [8, -12.4]]) { roundTable(b, x, z); person(n++ + 2, x - 1.25, z + .5, 1.2); person(n++ + 5, x + 1.25, z + .5, -1.2); }
      for (const sx of [-1, 1]) { roundTable(b, sx * 8.6, -3.4); person(n++ + 2, sx * 7.2, -2.6, sx > 0 ? -1.2 : 1.2); person(n++ + 5, sx * 9.4, -1.9, sx > 0 ? -2 : 2); }
      b.box(-7.6, 0, -14.6, 2.4, .8, .8, TRIM); b.cyl(-7.6, .8, -14.6, .5, .3, 0xffffff, 1, 12); b.cyl(-7.6, 1.1, -14.6, .36, .26, 0xffffff, 1, 12); b.cyl(-7.6, 1.36, -14.6, .22, .22, 0xff9ab8, 1, 12);              // the cake
      c.amb.push(ambient({ n: 50, col: 0xffe9a0, size: .1, area: 10, h: 6 }));
    } },

  /* ───────────── 5 · NEW ORLEANS — a TO DO list in the French Quarter (the whole level lives in nola.js) ───────────── */
  NOLA,

  /* ───────────── 6 · NOAH & CHLOE'S WEDDING — the reason for the trip: a mansion on the bayou, a brass band ───────────── */
  { id: 'noahchloe', tint: 0xd0ccf6, shot: [0, .6], prop: 'toast', caption: 'the reason we came', outfit: { him: { top: 0x2a2a33, tie: 0x4fae6a }, her: { top: 0x3fb8a8, dots: 0xfff2a8, collar: 0xffffff } },
    kicker: 'April 2025 · New Orleans', title: "Noah & Chloe's Wedding", sub: 'a mansion on the bayou. the whole reason we went.',
    game: 'parade', icon: '☂', stars: [60, 130, 220],
    how: 'A second line: you lead, everybody follows.\nWalk up to guests and they fall in behind you. Lead the line into the gold ring by the band and they all pile onto the floor.\nA longer line is worth much more, but walk through it and it breaks.\nSTICK walk · A whistle guests over · B dash',
    P: { time: 60, col: 0xffd27a, bounds: [-11.4, 7.1, -6.4, 5.8], band: [-3.6, -4.6], guests: 14,
      homes: [[-9.5, 4.2], [-5, 4.6], [-1, 4.8], [3, 4.4], [5.8, 3.2], [5.6, .9], [2.6, -4.6], [-.6, -1.4], [1.8, 1.4], [-3.6, 1.8], [-10.2, -4.6], [-10.5, -1], [-5.2, -.4], [3.2, -1.4], [.4, -5.2], [5.9, -4.9]] },
    build(b, c) {
      sky(0x07061e, 0x1c2258, 0x141a40, 600); lights(0x8c8adc, 0x2a4a3e, 1.55, 0xffcca8, 1.3, 3, 8, 6); fog(0x141a40, 30, 90);
      island(b, 26, 0x275c42, { woods: 0x1a4a3a, hills: 0 });
      const WHITE = 0xf4f0e6, SHUT = 0x2f5a48, ROOF = 0x4a4650, WARM = 0xffd27a, MOSS = 0x8fa08a, BARK = 0x6a5648;
      const moss = (x, y, z, n, r) => { for (let k = 0; k < n; k++) { const a = k * 2.4, h = .7 + (k % 3) * .45; b.box(x + Math.cos(a) * r * (.5 + (k % 4) * .16), y - h, z + Math.sin(a) * r * .8, .12, h, .12, MOSS); } };
      /* the mansion: white columns, two galleries, every window lit */
      const MX = -3.6, MZ = -18, FZ = MZ + 3;
      b.box(MX, 0, MZ, 16, 7.6, 6, WHITE); b.box(MX, 0, FZ + 1.3, 16.8, .5, 2.8, 0xd8d2c4); b.box(MX, 3.8, FZ + 1.2, 16.6, .16, 2.4, 0xd8d2c4);
      b.box(MX, 7.6, MZ + 1.2, 17.2, .7, 9, WHITE); for (const sz of [-1, 1]) b.box(MX, 9.4, MZ + 1.2 + sz * 2.3, 17.6, .22, 5.3, ROOF, 0, 0, sz * .5); b.box(MX, 8.3, MZ + 1.2, 17, 2.3, .4, WHITE);
      for (const sx of [-1, 1]) b.box(MX + sx * 5.4, 9.6, MZ + 1.2, .9, 2, .9, 0x8a5a4a);
      for (let k = 0; k < 6; k++) { const x = MX + (k - 2.5) * 3.1; b.cyl(x, .5, FZ + 2.3, .3, 7.1, WHITE, .86, 10); b.box(x, .5, FZ + 2.3, .8, .3, .8, WHITE); b.box(x, 7.3, FZ + 2.3, .8, .3, .8, WHITE); }
      for (let k = 0; k <= 30; k++) b.box(MX - 7.75 + k * .517, 3.96, FZ + 2.3, .05, .8, .05, WHITE); b.box(MX, 4.76, FZ + 2.3, 15.6, .08, .1, WHITE);
      for (let k = -2; k <= 2; k++) { const x = MX + k * 3.1; for (const y of [.5, 4]) { const door = !k && y < 1; b.box(x, y, FZ + .04, 1.3, door ? 2.9 : 2.6, .1, WHITE); b.box(x, y + .1, FZ + .1, 1, door ? 2.7 : 2.3, .04, door ? 0x3a2a24 : WARM, 0, door ? 0 : (k + y > 2 ? .7 : 1.15)); if (!door) for (const sx of [-1, 1]) b.box(x + sx * .82, y, FZ + .06, .3, 2.6, .06, SHUT); } }
      b.dot(MX, 3.5, FZ + 1.2, .14, WARM, 1.3); for (let k = 0; k < 3; k++) b.box(MX, 0, FZ + 3 + k * .32, 4.4 - k * .1, .36 - k * .12, .34, 0xd8d2c4);
      sign('N ♥ C', MX, 5.4, FZ + 2.42, 2.4, .9, { bg: '#2a1f5c', fg: '#ffd77e', border: '#ffd77e', glow: true });
      for (let k = 0; k < 13; k++) { const x = MX - 7.6 + k * 1.27; if (Math.abs(x - MX) > 2.5) b.ball(x, .3, FZ + 3.1, .55, 0x2a6a44, 0, .8); }
      /* a live oak dripping moss beside the house */
      b.lo = true;
      b.cyl(-13.4, 0, -9.6, .75, 3, BARK, .7, 8); for (const [x, y, z, r] of [[-13.4, 4.6, -9.6, 3.2], [-10.9, 4.1, -9, 2.2], [-15.6, 4.2, -10.6, 2.4], [-12.6, 5.4, -11.4, 2.4]]) { b.ball(x, y, z, r, 0x1f5a3c, 0, .6); moss(x, y - r * .3, z, 6, r); }
      /* the bayou: still dark water, cypress standing in it, a dock with lanterns */
      const BX = 7.6;
      b.water(() => b.box(BX + 30, .02, -22, 60, .04, 70, 0x1c5a6e)); b.box(BX + .2, .03, -22, .7, .05, 70, 0x3a7a56);
      orb(30, 17, -62, 3.2, 0xfff2c8); for (let k = 0; k < 11; k++) b.box(BX + 9.5 - k * .5 + (k % 3) * .7, .05, -30 + k * 2.4, 2.6 - (k % 4) * .5, .02, .22, 0xcfe0ff, 0, .75);   // the moon, and its trail on the water
      for (let k = 0; k < 16; k++) { const x = BX + 1.2 + (k * 2.7) % 9, z = -1.5 - k * 1.9; b.cyl(x, .05, z, .34, .02, 0x3f9a52, 1, 7); if (k % 3 === 0) b.ball(x + .1, .14, z, .12, 0xff9ab8, .3); }
      for (const [x, z, h] of [[BX + 3.4, -15.5, 6.4], [BX + 7.4, -11, 5.6], [BX + 5.6, -21.5, 7], [BX + 10.6, -17.5, 6], [BX + 1.6, -24.5, 6.6], [BX + 12, -7, 5.2]]) {
        b.cyl(x, 0, z, .95, .9, BARK, .45, 8); b.cyl(x, .9, z, .42, h - .9, BARK, .6, 7); for (let k = 0; k < 3; k++) b.cone(x + Math.cos(k * 2.1 + x) * 1.2, 0, z + Math.sin(k * 2.1 + x) * 1.2, .16, .5, BARK);
        b.ball(x, h, z, 1.9, 0x1c5240, 0, .5); b.ball(x + .9, h - .5, z + .3, 1.3, 0x226048, 0, .5); moss(x, h - .2, z, 5, 1.7); }
      b.lo = false;
      b.box(BX + 2.6, .34, -5.4, 5.6, .12, 1.5, 0x8a6a4a); for (let k = 0; k < 4; k++) for (const sz of [-1, 1]) b.cyl(BX + .2 + k * 1.6, 0, -5.4 + sz * .7, .08, k === 3 ? 1.5 : .5, 0x6a5240, 1, 6);
      for (const sz of [-1, 1]) b.dot(BX + 5, 1.62, -5.4 + sz * .7, .14, WARM, 1.3);
      b.box(BX + 4.2, .06, -3.6, 2.4, .3, .8, 0x7a4a36, .3); b.box(BX + 4.2, .3, -3.6, 2, .08, .5, 0x4a2e22, .3);                                                // a pirogue tied up
      b.box(BX + 6.4, .05, -9.4, 1.5, .12, .44, 0x2a4a34, -.4); b.box(BX + 5.7, .1, -9.1, .5, .14, .36, 0x2a4a34, -.4); for (const d of [-.1, .1]) b.dot(BX + 5.74 + d, .27, -9.05 + d * .4, .06, 0xfff2a8, 1.3);   // someone is watching the party
      /* the dance floor on the lawn, lights strung from the columns */
      b.box(0, 0, -1.6, 9.6, .05, 9.4, 0x6a4a30);
      for (let x = -3; x < 3; x++) for (let z = 0; z < 6; z++) b.box(x * 1.5 + .75, .05, -5.5 + z * 1.5, 1.46, .03, 1.46, (x + z) & 1 ? 0xc89a62 : 0xb5854f);
      for (const sx of [-1, 1]) { b.cyl(sx * 6.4, 0, 3.6, .09, 4.2, WHITE, 1, 6); stringLights(b, MX + sx * 4.65, FZ + 2.3, sx * 6.4, 3.6, 4, [WARM, 0xb04ad9, 0x4fae6a], 18, 1); stringLights(b, MX - sx * 1.55, FZ + 2.3, sx * 6.4, 3.6, 4.2, [WARM, 0xffffff], 18, 1.1); }
      /* the brass band by the steps, guests round the edge */
      b.box(-6.6, 0, -8.4, 3.8, .25, 2, 0x3a3540); for (let k = 0; k < 4; k++) { person(30 + k, -8 + k * .9, -8.4, .3, .25, { top: k % 2 ? 0xf2efe6 : 0x2a2a33, cap: 0x2a2a33 }); b.cyl(-8 + k * .9, 1.05, -8, .13, .34, 0xffd23a, .5, 6, .4); }
      b.cyl(-4.4, .25, -7.7, .45, .6, 0xe5484d, 1, 10); b.cyl(-4.4, .85, -7.7, .46, .04, 0xf2efe6, 1, 10);
      let n = 0; for (const [x, z, sx] of [[-7.4, -2.6, -1], [-8.4, 1, -1], [5.9, -1.8, 1]]) { roundTable(b, x, z); person(n++ + 12, x - sx * 1, z - .9, sx > 0 ? -1.2 : 1.2); person(n++ + 15, x + sx * .3, z - 1.3, sx > 0 ? -.6 : .6); }
      for (const [x, z, f] of [[-1.6, -9.6, .2], [1.2, -9.8, -.1], [3.4, -9, -.3], [BX + 3.4, -5.4, -1.4, .46], [5.4, -7.4, -.6]]) person(n++ + 20, x, z, f, x > BX ? .46 : 0);
      b.box(5.2, 0, -10.6, 2.2, .8, .8, 0xfff6e6); for (let k = 0; k < 6; k++) b.ball(4.5 + k * .28, .92, -10.6, .11, 0xf2e6c8);                                                  // a table of beignets, obviously
      { const [gx, gz] = c.P.band; b.cyl(gx, .06, gz, 2.3, .03, 0xffd23a, 1, 28, .9); b.cyl(gx, .07, gz, 2, .03, 0x7a5236, 1, 28); for (let k = 0; k < 12; k++) b.dot(gx + Math.cos(k * .524) * 2.15, .16, gz + Math.sin(k * .524) * 2.15, .09, k % 2 ? 0xffd23a : 0xb04ad9, 1.25);      // where the parade ends: a gold ring in front of the band
        for (const [x, z] of [[-7.4, -2.6], [-8.4, 1], [5.9, -1.8]]) c.colliders.push({ x, z, r: 1.5 }); for (const sx of [-1, 1]) c.colliders.push({ x: sx * 6.4, z: 3.6, r: .2 });
        ropeLine(b, -12, 7.8, -7, 6.4, 'e'); c.spawn = { x: 0, z: 3 }; }
      c.amb.push(ambient({ n: 70, col: 0xc8ff7a, size: .1, area: 14, h: 5 }));
    } },

  /* ───────────── 7 · A DAY AT THE SPA — QC NY on Governors Island: heated pools, old brick barracks, the skyline across the water ───────────── */
  { id: 'spa', shot: [0, 3.4], prop: 'drop', caption: 'pruney fingers, nowhere to be', outfit: { him: { top: 0xf6dcc6, legs: 0x2b6ad0 }, her: { top: 0xe5352f, dots: 0xffffff, collar: 0xe5352f, legs: 0xecc4a0 } },
    kicker: 'QC NY · Governors Island', title: 'A Day at the Spa', sub: 'warm water, cold air, the whole skyline.',
    game: 'swim', icon: '≈', stars: [70, 130, 190],
    how: 'Three games, one pool.\n1 · RINGS  swim with the stick, A to kick\n2 · THE RACE  tap A to stroke, there and back\n3 · GOING UNDER  hold A to sink, come up before your air runs out. Together counts double.',
    P: { pool: [-7, 7, -5.4, 1], each: 16, cam: [5.6, 13.4, 2.2, -3.4], col: 0x9fe8ff },
    build(b, c) {
      sky(0x3f8ae0, 0xcfe8ff, 0xd8ecff); lights(0xe6f2ff, 0x8a9aa8, 1.9, 0xfff2d8, 2.1, 5, 10, 6); fog(0xcfe4f8, 70, 190);
      const DECK = 0xd8d0c0, COPE = 0xf6f2ea, BRICK = 0xa8503c, TRIM = 0xf6f2ea, SLATE = 0x4a4e5a, WOOD = 0xb8864e;
      c.spawn = { x: -.8, z: -2.2 };
      /* the deck, with the pool cut into it */
      b.box(0, -.5, 5.3, 44, .5, 7.4, DECK); b.box(0, -.5, -7.5, 44, .5, 3, DECK); for (const sx of [-1, 1]) b.box(sx * 14.8, -.5, -2.2, 14.4, .5, 7.6, DECK);
      for (let x = -21; x <= 21; x += 3) { b.box(x, .001, 5.3, .04, .01, 7.4, 0xc8c0b0); b.box(x, .001, -7.5, .04, .01, 3, 0xc8c0b0); if (Math.abs(x) > 8) b.box(x, .001, -2.2, .04, .01, 7.6, 0xc8c0b0); }
      for (const z of [-8, 4, 7]) b.box(0, .001, z, 44, .01, .04, 0xc8c0b0); for (const z of [-5, -2, 1]) for (const sx of [-1, 1]) b.box(sx * 15, .001, z, 14, .01, .04, 0xc8c0b0);
      b.water(() => b.box(0, -.72, -2.2, 15.2, .5, 7.6, 0x38bcd8)); for (let k = 0; k < 9; k++) b.box(-6 + (k * 5.3) % 12.4, -.215, -5.2 + (k * 2.9) % 6, 1.6 + (k % 3) * .7, .005, .1, 0x9fe8ff);
      for (const sz of [-1, 1]) b.box(0, 0, -2.2 + sz * 3.95, 16, .06, .4, COPE); for (const sx of [-1, 1]) b.box(sx * 7.8, 0, -2.2, .4, .06, 8.3, COPE);
      for (const sx of [-1, 1]) for (const dz of [-.25, .25]) { b.cyl(sx * 6.4, -.2, 1.5 + dz, .04, 1.1, 0xc8ccd4, 1, 6); }                                                       // ladder rails
      /* glass rail, a strip of lawn, then the harbour and Manhattan */
      for (let k = -7; k <= 7; k++) b.cyl(k * 3, 0, -8.9, .05, 1, 0xc8ccd4, 1, 6); b.box(0, 1, -8.9, 42.2, .05, .08, 0xc8ccd4); b.box(0, .1, -8.9, 42, .8, .03, 0xdff2fa);
      b.box(0, -.5, -11.5, 120, .46, 5, 0x5aa860); b.box(0, -.5, -14.2, 120, .5, .6, 0x9a9488); b.water(() => b.box(0, -.9, -80, 400, .5, 132, 0x3a7ab8));
      let q = 5; const r = () => (q = (q * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 34; i++) { const x = -62 + i * 3.7 + r() * 1.2, h = 9 + r() * 20 * (1 - Math.abs(i - 15) / 24), w = 2.2 + r() * 2; b.box(x, -.6, -92 - r() * 10, w, h, w, [0x8fa6c4, 0x9cb2cc, 0x7f98b8, 0xa8bcd4][i % 4]); if (i % 5 === 2) b.box(x, h - .6, -93, w * .5, 2 + r() * 3, w * .5, 0x8fa6c4); }
      b.cyl(-14, -.6, -90, 3, 34, 0x9cc0dc, .45, 4); b.cyl(-14, 33.4, -90, .14, 9, 0xd8e4f0, .3, 4);                                                                            // the tall one, with its spire
      b.box(0, -.7, -88, 150, .9, 6, 0x6a8a78);
      b.box(22, -.7, -34, 9, 1.6, 2.8, 0xf08a2a); b.box(22, .9, -34, 7.4, 1, 2.4, 0xf08a2a); b.box(22, 1.9, -34, 4, .7, 1.8, 0xf6f2ea); b.box(22, .1, -32.58, 8.6, .16, .04, 0x1f3a6a); for (let k = 0; k < 8; k++) b.box(18.9 + k * .9, 1.2, -32.78, .5, .4, .04, 0x2a3a4a);   // the orange ferry, going the other way
      /* the old brick barracks along the left side, white porch out front */
      const BXX = -18.6;
      b.box(BXX, 0, -1.5, 6, 7.4, 15, BRICK); b.box(BXX, 7.4, -1.5, 6.5, .3, 15.5, TRIM); for (const sx of [-1, 1]) b.box(BXX + sx * 1.55, 8.4, -1.5, 3.7, .22, 15.6, SLATE, 0, 0, 0, -sx * .55); b.box(BXX, 7.6, -1.5, .4, 1.7, 15.2, BRICK);
      for (let k = 0; k < 6; k++) { const z = -7.8 + k * 2.5; for (const y of [.9, 3.2, 5.4]) { b.box(BXX + 3.02, y, z, .08, 1.5, 1.1, TRIM); b.box(BXX + 3.06, y + .1, z, .04, 1.3, .86, 0x2a3a4a); }
        b.cyl(BXX + 4.5, 0, z + 1.25, .13, 2.8, TRIM, 1, 6); }
      b.box(BXX + 3.9, 2.8, -1.5, 1.7, .2, 15.2, TRIM); b.box(BXX + 3.9, 0, -1.5, 1.7, .12, 15.2, 0xc8c0b0); b.box(BXX + 1, 8.2, -6, .8, 1.8, .8, BRICK);
      sign('QC NY', -11.4, .9, -6.9, 2.4, .9, { bg: '#f6f2ea', fg: '#2a3a4a', border: '#2a3a4a' }); for (const sx of [-1, 1]) b.cyl(-11.4 + sx * 1.1, 0, -6.9, .06, 1, 0x2a3a4a, 1, 6);
      /* the right side: loungers under white umbrellas, robes, a little sauna cabin */
      for (let k = 0; k < 4; k++) { const x = 10.4 + (k % 2) * 3.3, z = -4.6 + (k >> 1) * 3.6; b.box(x, .28, z, .8, .1, 1.9, 0xf6f2ea); b.box(x, .3, z - .8, .8, .1, .9, 0xf6f2ea, 0, 0, -.8); for (const dz of [-.7, .7]) b.box(x, 0, z + dz, .7, .28, .06, 0x8a8478);
        if (k % 2 === 0) { b.cyl(x + 1.6, 0, z - .3, .05, 2.6, 0xc8ccd4, 1, 6); b.cone(x + 1.6, 2.3, z - .3, 1.7, .7, 0xffffff); } if (k === 2) b.box(x, .39, z + .2, .7, .04, .9, 0x4fc4d8); }
      person(3, 10.4, -4.5, -.6, .36, { top: 0xffffff, legs: 0xffffff }); person(8, 13.4, 1.6, -1.2, 0, { top: 0xffffff, legs: 0xffffff }); person(6, 14.6, 1.9, -1.9, 0, { top: 0xffffff, legs: 0xffffff });
      b.box(17.6, 0, -6.6, 4.4, 2.7, 3.2, WOOD); b.box(17.6, 2.7, -6.6, 4.9, .18, 3.7, 0x6a4a30); b.box(16.6, 0, -4.98, 1, 2, .06, 0x6a4a30); b.box(18.4, 1, -4.98, 1.4, 1, .06, 0xbfe6f4);
      for (const [dx, h] of [[-.5, .5], [-.25, .8], [0, .4], [.25, .65], [.5, .35]]) b.box(18.4 + dx, 1, -4.94, .2, h, .03, 0x6a4a30);                                              // the skyline cut out of wood in the sauna window
      sign('SAUNA', 17.6, 2.25, -4.96, 1.7, .5, { bg: '#6a4a30', fg: '#fff2d8' });
      /* a round hot tub, towels, and steam coming off the water */
      b.cyl(-11.6, 0, 4.4, 1.7, .34, COPE, 1, 14); b.cyl(-11.6, .3, 4.4, 1.4, .06, 0x38bcd8, 1, 14);
      for (const [x, z, col, ry] of [[-4.6, 2.6, 0xffffff, .2], [3.2, 2.9, 0xff9ab8, -.3], [8.6, 3.6, 0x4fc4d8, .1]]) b.box(x, 0, z, .7, .05, 1.2, col, ry);
      c.amb.push(ambient({ n: 46, col: 0xffffff, size: .2, area: 7.5, h: 1.6, drift: .35, add: false, opacity: .3 }));
    } },

  /* ───────────── 7 · NOVEMBER 19 — the old town from the first games, by the lake ───────────── */
  { id: 'birthday', shot: [0, -8.1], prop: 'cake', caption: 'my only one', kicker: 'November 19 · today', title: 'Happy Birthday', sub: 'one key for every year.',
    game: 'collect', R: 12, icon: '♥', stars: [1, 2, 3], finale: true,
    how: 'The old town again, a little less bleak.\nFind the three keys, then open the box on the dock.',
    P: { count: 3, shape: 'key', col: 0xffd77e, itemScale: 1.7, goal: { x: 0, z: -9.3 }, goalNote: 'three keys. go open the box. (A)',
      npcs: [
        { x: -4.5, z: 2.5, name: 'npc', look: { skin: 0xcfb98a, hair: 0x555060, top: 0xa09060, legs: 0x2a4a35 }, lines: ['you are dreaming. probably. happy birthday anyway.', 'five keys last time. three now. inflation, but backwards.', 'i used to be a person. now i am dialogue. she still looks great though.'] },
        { x: 5, z: -1.5, name: 'npc', look: { skin: 0xe0b890, hair: 0x7a4a2a, top: 0x6a7ac8, legs: 0x3b3030, style: 'bun' }, lines: ['he loves you more than pizza.', 'i am told you love pizza more. this is fine.', 'saw seven blue jays today. felt like a sign.'] },
        { x: -4.2, z: -6.2, name: 'npc', look: { skin: 0xb9794f, hair: 0x15100e, top: 0x4fae6a, legs: 0x2b2b3a }, lines: ['the dock used to lead nowhere. now there is a box on it.', 'time is not real. three years is, though.'] }] },
    build(b, c) {
      sky(0x5aa2e8, 0xffe8c8, 0xffe8c8); lights(0xdfeeff, 0x7a9a5a, 1.8, 0xfff0d0, 2.2, -4, 9, 5); fog(0xffe8d0, 40, 130); orb(30, 44, -100, 6, 0xfff0d0, 1.2);
      island(b, 12, 0x6fc25a, { edge: 'fence', woods: 0, hills: 0x5aa870 });
      b.water(() => b.box(0, .015, -52, 160, .02, 80, 0x4a78d0)); b.box(0, .02, -12.3, 160, .03, .9, 0xe8d8a8);                                // the lake and its shore
      for (let i = 0; i < 9; i++) (i % 2 ? tree : pine)(b, (i < 5 ? -1 : 1) * (15 + (i % 5) * 3.4), 4 - (i % 5) * 4.2, 1.6 + (i % 3) * .5, 0x2f8a5c);
      b.box(0, .02, 0, 2, .03, 16, 0xe8d8b0); b.box(0, .021, 1, 16, .03, 2, 0xe8d8b0);                                          // crossing paths
      const hs = [[-6, -3.5, 0xf6e6c8], [6, -5, 0xc8e0f6], [-6.5, 5, 0xf6d0d8], [6.2, 5.2, 0xf6e6c8]];
      hs.forEach(([x, z, col], i) => { const ry = x < 0 ? .25 : -.25; house(b, x, z, 3.2, 2.4, 2.8, col, 0xd8584a, ry); b.cyl(x, 2.58, z, 2.5, 1.3, 0xe0685a, .001, 4);
        b.box(x + Math.sin(ry) * 1.42, 0, z + Math.cos(ry) * 1.42, .7, 1.3, .06, 0x7a4a2a, ry); b.box(x + .8, 2.9, z - .5, .44, 1.2, .44, 0xb86a5a);                    // door + chimney
        for (let k = -2; k <= 2; k++) { b.ball(x + k * .5 + Math.sin(ry) * 1.9, .14, z + Math.cos(ry) * 1.9, .15, 0x3f9a52); b.dot(x + k * .5 + Math.sin(ry) * 1.9, .34, z + Math.cos(ry) * 1.9, .07, PARTY[(k + i + 4) % 4], 1.2); }   // flower beds
        c.colliders.push({ x, z, r: 2.1 }); });
      ring(6, 10.4, (x, z, a, i) => { if (z < -3) return; (i % 2 ? tree : pine)(b, x, z, 1.2, 0x3f9a62); c.colliders.push({ x, z, r: .5 }); }, .5);
      for (const [x, z] of [[-1.6, 3], [1.6, -2.5], [-3.4, -7.4], [1.6, 6]]) { lamp(b, x, z); c.colliders.push({ x, z, r: .2 }); }
      b.box(0, .1, -11.4, 3, .16, 6, 0xb0763e); for (let k = 0; k < 7; k++) b.box(0, .262, -8.7 - k * .86, 3, .012, .05, 0x8a5a36); for (const x of [-1.4, 1.4]) for (const z of [-9, -11.4, -14]) b.cyl(x, -.6, z, .13, 1.2, 0x6a4a30, 1, 6);    // the dock
      b.box(0, .27, -10.6, 1.3, 1.1, 1.3, 0xff7ab6); b.box(0, .27, -10.6, 1.34, 1.12, .22, 0xffd77e); b.box(0, .27, -10.6, .22, 1.12, 1.34, 0xffd77e);                                                               // the present
      b.ball(-.2, 1.52, -10.6, .22, 0xffd77e); b.ball(.2, 1.52, -10.6, .22, 0xffd77e); c.colliders.push({ x: 0, z: -10.6, r: .95 });
      stringLights(b, -6, -3.5, 6, -5, 3.2, PARTY, 14, .9); stringLights(b, -6.5, 5, 6.2, 5.2, 3.2, PARTY, 14, .9);
      c.amb.push(ambient({ n: 90, col: 0xffe9a0, size: .12, area: 12, h: 5 }));
      c.spawn = { x: 0, z: 7.5 };
    } },
];

/* the title screen: a little house on a hill */
export function titleScene(look1, look2) {
  sky(0x5aa2e8, 0xffe8c8, 0xffe8c8); lights(0xdfeeff, 0x7a9a5a, 1.8, 0xfff0d0, 2.2, 4, 8, 6); fog(0xffe8d0, 36, 110); orb(-26, 22, -60, 5, 0xfff0d0, 1.2);
  const b = new Batch();
  island(b, 7, 0x6fc25a, { woods: 0, hills: 0 });
  ring(22, 24, (x, z, a, i) => (i % 3 ? pine : tree)(b, x * (1 + (i % 4) * .14), z * (1 + (i % 4) * .14), 1.8 + (i % 3) * .6, 0x2f8a5c));
  ring(7, 70, (x, z) => b.ball(x, -8, z, 26, 0x5aa870, 0, .5), .4);
  house(b, -1.8, -1.6, 3, 2.3, 2.6, 0xf6e6c8, 0xd8584a, .3); b.cyl(-1.8, 2.48, -1.6, 2.4, 1.3, 0xe0685a, .001, 4); b.box(-1.8 + Math.sin(.3) * 1.32, 0, -1.6 + Math.cos(.3) * 1.32, .7, 1.3, .06, 0x7a4a2a, .3); b.box(-1, 2.8, -2.1, .44, 1.2, .44, 0xb86a5a);
  tree(b, 3.2, -1.4, 1.5); pine(b, -4.2, 1.2, 1.2); pine(b, 4.2, 2.2, .9); lamp(b, 1.2, 1.8);
  stringLights(b, -1.8, -.2, 3.2, -1.4, 2.7, PARTY, 12, .7);
  b.box(.65, 0, 2.7, 1.7, .4, .5, WOOD); b.box(.65, .4, 2.5, 1.7, .5, .08, WOOD);                                               // their bench
  for (let i = 0; i < 12; i++) { const a = i * 2.1, r = 2.6 + (i % 4); b.dot(Math.cos(a) * r, .2, Math.sin(a) * r + 1, .07, PARTY[i % 4], 1.2); }
  b.build(world, [[-16, 16, -16, 16]]);
  const a = makeChar(look1), t = makeChar(look2); a.g.position.set(.25, 0, 3.3); t.g.position.set(1.05, 0, 3.3); a.face = .3; t.face = -.3; world.add(a.g, t.g);
  return { chars: [a, t], amb: ambient({ n: 80, col: 0xffe9a0, size: .12, area: 7, h: 5 }) };
}
