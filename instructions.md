# NuGameBoy — graphics style and aesthetic

Read this before changing anything visual in `three-years/`. It records what was decided, what was rejected, and why.
The short version: **16-bit pixel people in a soft, rounded 3D toy world, with blue RPG windows. Cute first. Real places, real objects.**

The owner's answers so far are in the table near the end. The "Still open" list after it is what to ask next.

---

## 1. The look in one paragraph

A classic 16-bit RPG feeling, rebuilt in three.js as a small diorama you look down into. References named by the owner: *Secret of Mana* (sprites, windows, warmth), *Tunic* (the tilted toy-box view, clean rounded shapes), *Little Devil Inside* (small figures in a big readable scene), *The Legend of Zelda* (walk-around levels with things to find). The diorama view is the part the owner loves most: every level should read as a little model of a real place. Characters and background people are pixel-art sprites with a dark one-pixel outline, standing in a 3D world made of smooth, rounded, brightly coloured shapes on a checkerboard lawn. All UI is the blue gradient window with a white border from SNES-era RPGs. Nothing cinematic is layered on top: no letterbox, no vignette, no film grain, no bloom.

## 2. Hard rules

These came from direct feedback. Do not undo them without being asked.

| Rule | Why |
|---|---|
| **Cute over cinematic.** | The first version was moody low-poly with bloom and letterboxing. It was rejected as "trying to do too much". |
| **No post-processing at all.** Render straight to the canvas. | Bloom, float render targets and a custom shader pass blanked the screen on a real phone GPU. |
| **No white flashes.** Fades use the dark DOM overlay (`#fade`). | Explicit request. The camera-flash effect was removed for this. |
| **No shadow maps.** Shadows are baked on the CPU instead (section 10b). | Removed as the likeliest remaining trigger for lost graphics contexts. |
| **No floating islands.** Ground runs to the horizon. | "I don't like the floating map, how it looks in space." |
| **Real objects, not abstract shapes.** A pickup is a croissant, a key, a lantern; an obstacle is a car or a barricade. | Coloured boxes and glowing balls were called out as "shapes that don't make sense". |
| **Levels are real places.** Build from what is actually there; use satellite views or sourced descriptions when available. | Lightscape was rebuilt twice to match Brooklyn Botanic Garden. |
| **No photographs in the game, ever.** Photos sent in chat are reference for how people and places look, nothing more. | Explicit, and the repo is public. |
| **Nothing between the camera and the player.** The camera looks north from the south, so tall things go north of where the player walks, never south. | Trees and a gate repeatedly hid the player. |

## 3. Characters (pixel sprites)

Drawn procedurally in `three-years/js/kit.js` (`drawFrame`, `atlas`, `makeChar`). No image files.

- **Canvas:** 24 × 30 pixels per frame, 7 frames in a strip: front idle, front step, back idle, back step, side idle, side step, cheer. Side frames face right and are mirrored for left.
- **In the world:** a `THREE.Sprite`, 1.44 × 1.8 units, nearest-neighbour filtering, `alphaTest` 0.5 (hard pixel edges, no blending), not affected by fog.
- **Outline:** every sprite gets a one-pixel `#2a1a2c` outline, added automatically around filled pixels.
- **Proportions:** chibi. The head is roughly half the height. Two-by-three pixel eyes with a one-pixel white highlight, a pink blush pixel pair, a one-pixel mouth.
- **Animation:** two-frame walk with a small bob. Idle breathes very slightly. Keep it this simple.
- **The two leads** (defaults in `three-years/config.js`):
  - **NUNU:** big curly pink hair in two tones (`0xff5fa8`, highlights `0xffa6cf`), small **red antlers** (`antlers: 0xe5352f`, drawn over hair and hats), light skin with a slight tan, a lilac dress with pale dots, a white collar with a red bow, red shoes.
  - **TEK:** short dark brown hair and beard, fair skin with freckles, dark top, blue jeans. **No blue hair.** It was tried and rejected outright.
  - The in-game names are NUNU and TEK. Do not use any other name for either lead in dialogue, titles or docs.
- **Outfits change per level** through the level's `outfit` field, never by editing the defaults. Examples in use: tan jacket and tan hat with a leather jacket (Lightscape), suit and floral dress (Metah's wedding), red trousers (Anthony & Nicka's), all black with beanies, antlers poking through (The Heist).
- **Everyone else** (guests, visitors, the guard, couples) uses the same sprite system with varied skin, hair and tops, so the whole cast matches.

## 4. The world (3D)

Built with the `Batch` helper in `kit.js`: every static piece of a level is merged into one mesh.

- **Shapes:** smooth and rounded. Lumpy spheres for tree canopies and bushes, cylinders and boxes for the rest. No flat-shaded faceting.
- **Material:** `MeshLambertMaterial` with vertex colours, extended in `look.js` (section 10b). Each piece gets a slight automatic tint variation so large surfaces are not flat.
- **Ground:** `turf()` gives the two-tone checkerboard lawn (1-unit tiles). Paths, paving and floors are thin boxes laid on top.
- **Lights and glow:** light sources are unlit bright shapes (`glow` argument, capped at 1.25 × so colours stay colours instead of clipping to white). Strings of fairy lights are tiny cubes from `Batch.dot()`.
- **Signs carry real lettering.** Use `sign()` (canvas text) for anything that would have words on it: gate names, exit signs, marquees, stall banners.
- **Sky:** a three-colour gradient dome, optional stars, one sun or moon disc. Distance fog matched to the horizon colour hides the edge of the ground.
- **Edges of a play area** are something physical: path lights, a rope line, a picket fence, a wall, an iron fence.
- **Beyond the play area:** a belt of trees and a few low hills, kept to the north and sides.

## 5. Colour

- **Saturated and warm**, in the SNES register. Daytime levels: blue sky into a cream horizon, greens around `0x6fc25a`.
- **Only three levels are at night:** Lightscape, Anthony & Nicka's wedding and Noah & Chloe's wedding. Metah's wedding was at night too, but its level is the setting up, which happened during the day; only its polaroid is after dark (`night` on the level, which rebuilds the scenery with `build(b, c, true)` just before the photo). Everything else, including the title screen and the finale, is daytime. Do not turn a level to night without being asked.
- **Night means properly dark, but readable.** Sky near `0x05071c` into `0x151d58`, hemisphere light about 1.5, sun (moon) about 1.1, fog matched to the horizon. The glowing things in the level (fairy lights, installations, lamps) should be what stands out. A first pass with light levels near 1.0 was called too dark; the original dusk-blue (`0x1c2470` sky, lights at 2.5) was called too bright.
- **Night levels set `tint`** on the level object (around `0xc8ccf4`), which cools the character sprites so they sit in the scene instead of glowing.
- **Accent set** used for party lights and UI highlights: gold `0xffd27a`, pink `0xff7ab6`, sky `0x7ad7ff`, mint `0x9bff9b`.
- **Recurring materials:** brick `0xa8604e`, stone `0xd8cab8`, wood `0x8a5a36`, iron `0x24222c`, steel `0x9aa0a8`.
- Tone mapping is ACES at exposure 1.15, applied by the renderer. That is the only "grade".

## 6. UI

All UI is HTML over the canvas, styled in `three-years/index.html`.

- **Windows:** vertical gradient `#3a52c8` → `#1a2470`, 2 px white border, 7 px radius, a 2 px dark outer ring `#14143a`, white text with a 1 px dark drop shadow.
- **Type:** bold `"Courier New"`, monospace. Headings in gold `#ffe27a`. Small labels in `#9fb4ff`.
- **Menus:** the selected row has a gold border and a `▸` marker. Every menu works by d-pad and A, and by tapping.
- **Level opening:** a small banner window with the date and place, the level name, and one dry line. No letterbox.
- **In-play prompts** sit as outlined text low on the screen ("A · photo at the Supernova").
- **Never require the phone keyboard.** Text entry is an on-screen pad.
- **The shell** around the screen is the periwinkle NuGameBoy body (`#4f50db`), a round thumb-stick, magenta A and B, tilted SELECT and START pills.

## 7. Camera

- Vertical field of view 54° when the screen is squarer than 1.2 : 1 (phones in portrait), otherwise 44°.
- Walk-around levels: the camera sits about 9 units up and 9 units south of the player, looking slightly down at them, and follows smoothly.
- Fixed-view levels (dance, swim, catch, runner) use one camera each; see each game's `cam()`. The dance camera sits close on the couple and drifts with them.
- Level openings are a short push-in from higher and further back. No orbiting.

## 8. Tone and writing

- **Dry and deadpan, never sappy**, until the very end. NPC lines are short, lowercase, and slightly absurd ("one second, he is about to propose. ...never mind, he is tying his shoe.").
- **The ending is the one sincere moment** and is kept to a single line.
- Captions under polaroids are a few lowercase words.
- Real names and inside references live in `three-years/config.js` and `three-years/js/levels.js`, nowhere else.

## 9. Reward: the polaroid

Each level ends by posing the two leads in the scene with one prop from that level and taking an in-engine snapshot, shown as a slightly rotated polaroid with a short caption. It is always rendered from the game. It is the level's reward, so it should show the place clearly.

## 10. Performance budget

Measured with `renderer.info` during play. Stay inside these.

| | Target | Today |
|---|---|---|
| Draw calls | under 80 | 14 to 75. Noah & Chloe's is the highest, because its guests walk around. |
| Triangles drawn | under 90k | Lightscape about 88k (at the limit: add nothing without removing something). New Orleans about 58k: its sets are separate meshes, so only the one in view is drawn. |

- Static scenery: one merged mesh per area, plus one for unlit glow and one for water. A level made of several far-apart sets lists them in `lit` (and `zones` for sets that need no baked light).
- Repeated moving things: pooled `InstancedMesh` via `items()`. Never one mesh per pickup for the whole level.
- Guests who never move: use `person()`. Their shadow is baked, which saves a draw call each.
- Small props use the low-detail sphere; build them with `b.lo = true`.
- Phone pixel ratio is capped at 1.5. `Quality` in `engine.js` steps resolution down if frames average over 27 ms, then hides grass and halos. There is also a low-resolution safe mode after a graphics loss.

## 10b. How the light works (`three-years/js/look.js`)

Shadow maps, render targets and post-processing are still banned (section 2). The lighting is worked out **once, on the CPU**, when a level is built:

- **Sun shadows and contact shade:** each merged piece's outline is projected onto the ground and drawn into a small canvas. Shadows fall mostly sideways on purpose: straight back, the camera would never see them.
- **Pools of light:** every `glow` piece lights the ground around it in its own colour. Strong at night, faint by day. Placing a lamp is enough; there is nothing else to set up.
- Both end up in one ordinary texture per area, read by world position. Only things standing on the ground (y near 0) receive shadows.
- **Characters** cast their own pixel silhouette, and pick up a little of the light they stand in.
- **Materials:** a lighter line along every edge, a darker foot near the ground, dabbed leaves on green round shapes, faint paving on large floors.
- **Water:** build it inside `b.water(() => ...)` and it ripples and foams at its edges.
- **Grass** grows by itself on `turf()` wherever nothing else stands. **Halos** round lights are one additive Points call, at night only.
- If a phone rejects the shader, everything falls back to plain Lambert and the reason is logged under DIAGNOSTICS.

## 11. Sound

Synthesized with Web Audio; no audio files except one. Each level has its own upbeat major-key chiptune (`three-years/js/songs.js`). The recorded track *Boatfriend* plays on the title screen and menus only. The ending plays "Happy Birthday to You".

## 12. Checklist for a new level

1. What is the real place? Find a satellite view, a venue description, or ask.
2. List the five to eight things someone who was there would recognise. Build those first.
3. What do the two of them wear there? Set `outfit`.
4. What are the pickups and hazards as real objects? Add models to `MODELS` in `kit.js`.
5. What has words on it? Use `sign()`.
6. What is the prop in the polaroid, and where do they stand (`shot`) so the place shows behind them?
7. Run it and check: nothing tall south of the walking area, draw calls and triangles inside budget, readable on a small screen.

---

## Answered by the owner

| Question | Answer |
|---|---|
| Reference games | *Secret of Mana*, *Tunic*, *Little Devil Inside*, *The Legend of Zelda*. |
| "How we usually do our cool 3D games" | An earlier 3D game with a diorama feel, probably deleted. The diorama view is the thing to keep building on. |
| The two leads | See section 3. Named NUNU and TEK. Nunu is the stylised one: pink hair, red antlers. |
| How dark is night | See section 5. Night only for Lightscape, Anthony & Nicka's and Noah & Chloe's. Metah's level is daytime, with a night polaroid. |
| Voice | The deadpan NPC tone is right. |

## Per-level mood (from the owner)

| Level | Mood |
|---|---|
| Lightscape | Neon lights covering the botanic garden. An Alice in Wonderland light show in a secret garden. Cool and fun. Built as: neon-edged paths, colour-lit trees, oversized glowing mushrooms and flowers, a rainbow light tunnel, drifting pink and cyan lights. |
| The Heist | Super goofy, not tense. The grow room is grey and white, with orange shelving being taken apart, lots of grow lights, and pumps. The guard is a friend: if he catches you he says something and looks away. No fine, no dropped gear, no stun. |
| Metah's Wedding | A small white tent next to a lake. A giant hill on one side. On the other side, a small bathroom up its own hill. The reception was on a big lawn right next to the lake. Built with the camera looking across the lawn at the tent, lake behind it, hill left, bathroom right. The wedding was at night, but the level is set during the day because that is when they set it up (confirmed). The owner found the dance boring and said they spent a lot of the day setting up, so this level is now a kitchen-chaos setup game (`setup`): match flower tickets on a bench, tie bouquets, carry them to numbered tables, set out chairs. |
| Anthony & Nicka's Wedding | At night, at The Hampton Maid in Hampton Bays. The windmill is the thing that must be recognisable; white tent on the lawn, dance floor out front under string lights. Sourced: the vintage windmill, large outdoor evening weddings under a tent, rooms on the property. Guessed: the inn's exact look (long, low, grey shingle, white trim), the hedge and hydrangeas, the tent's size and position. |
| Noah & Chloe's Wedding | In New Orleans, at night, at a mansion on the bayou. It was the reason for the New Orleans trip. Its own level, right after New Orleans. The owner gave only "a mansion on the bayou"; everything else is a guess: white columns and two galleries, live oak and cypress with moss, dock, moon on the water, brass band, beignets. |
| New Orleans | Sunny and rainy on alternate days: showers roll in and out while you walk the Quarter. A giant red steamboat. They stayed in the French Quarter the whole time. |
| A Day at the Spa | QC NY on Governors Island, daytime. Replaces Waiting for Godot. Three swimming games in one pool (rings, a race, going under together). Sourced: restored brick army barracks, heated outdoor pools facing lower Manhattan, a pool with music underwater, a sauna with the skyline cut out of wood. Guessed: the deck layout, loungers, the orange ferry passing. |

## Weddings were dances (superseded: see "Each wedding is its own game")

Kept for the record of what the owner asked for at the time. No level uses the dance now.

Every wedding level is a dance, and it is a **couples dance**: the two leads dance with each other, not side by side in time. The old three-lane falling-note game was rejected as a "guitar hero rip off" and removed. Do not bring back lanes or falling notes.

How it works (`three-years/js/dance.js`):

- The two stand close, facing each other. One leads a move on the beat; the other answers the same move on the next strong beat; then both do it together.
- The lead swaps every four moves. Every fifth move has no leader: both press A together.
- Moves: step left, step right, spin, dip, jump. A level can limit the set (`P.moves`); the slow dance by the lake has no spin.
- What the player sees: one line saying whose turn it is, one bubble over the couple with the move, one ring closing on the bubble as the beat arrives. Hearts along the bottom count how well it is going.
- Two phones: the leader's phone sends the move, the follower's phone sends back whether they kept up. Each phone answers on its own beat, because their clocks never match exactly.

## Still open

Ask about these one level at a time; do not guess in bulk.

1. **Per-level mood, one line each:** weather and the single thing that must be recognisable. Happy Birthday stays as it is (owner's call). Still to ask: the date of the spa day.
2. **Sprite detail:** keep 24 × 30, or go larger? More animation for the leads (sitting, hugging, dancing)?
3. **Type:** stay with Courier New, or bundle a real pixel font?
4. **Shell colour:** keep the periwinkle body?
5. **Off limits:** people, places, jokes or details that should never appear.

## No invisible walls

From direct feedback. Every place the player is stopped must have something visible stopping them.

- The edge of a map is a real thing: a hedge, a fence, a rope line, a row of buildings, water. Never bare ground that just stops.
- A collider is no bigger than the object it belongs to. Long shapes (ponds, walls) get a row of circles fitted to the rim, with small ones on the corners, not a few large ones.
- Anything thin and dark is invisible at night. Fences and railings get a light colour and a few lights.
- Check with a top-down render that draws the colliders and bounds over the scene before saying a level is done.

## Each wedding is its own game

The owner found the dances boring. Every wedding now has a different job to do, all with stations to run between, built for two:

| Wedding | Game | Mode |
|---|---|---|
| Metah's | setting up: flower tickets, bouquets, chairs | `setup` |
| Anthony & Nicka's | cocktail hour: glass, ice, a held pour, garnish, deliver | `bar` |
| Noah & Chloe's | a second line: gather guests into a line, lead it to the band, do not cross it | `parade` |

The couples dance (`dance.js`) is not used by any level.
