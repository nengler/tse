# Cairn: design note

A short climb up a snowy pass at dusk. You walk and jump from the hut at the foot to the gate at the summit and light four cairns
on the way; each one lit brings the aurora out further. It takes under a minute.

**Why this game.** No picture or sound in it was drawn or recorded. It is here to show how far an engine game gets on art made
by code, and which of the engine's parts that leans on: a layer's shader, `<Lighting>`, layers inside layers, and a build step
that writes PNGs.

```
npm run play:cairn      play it (a window; needs the native build)
npm run check:cairn     compile, type-check, test, parity
npm run cairn:assets    paint assets/ again from tools/make-assets.ts
npm run cairn:pilot     find the replay again after changing the level or the walker's numbers
```

To see the shaders without a window: `tse screenshot games/cairn --gpu --script "confirm, right*120" --at 120 --out /tmp/cairn`.

## Where each part of the picture comes from

| Part | Made by | When |
| --- | --- | --- |
| Sky, stars, moon, aurora, three ranges of mountains, fog, far snow | `assets/sky.glsl`, on a `<Layer>` | every frame |
| Rock, snow, icicles, pines, hut, gate, bridges, lamp posts, flags | `tools/make-assets.ts` into `world.png` and `front.png` | at build time |
| The walker, the cairns, the flame | `tools/make-assets.ts` into sprite sheets | at build time |
| Dusk, and the pools of light | `<Lighting>` and `<Light>`, stepped by `assets/light.glsl` | every frame |
| The glow round each flame, on the sky | the same lights, faint, in an `add` layer behind the world | every frame |
| Near snow, sparks | `<Particles>` | every frame |
| Footsteps, bells, wind | `tools/make-assets.ts` into `.wav` files | at build time |

What is far away and moves with the camera is a shader; what the walker stands on and collides with is a painted picture. A
shader cannot be collided with and the software renderer does not run one, so the level has to exist as pixels the tests can
load. The sky needs neither, and as a shader it gets parallax, twinkle and drift for nothing.

## How it is built

- **The level is data** (`src/rules/level.ts`): spans of ground on an 8 pixel grid, platforms, and where the cairns and lamps
  stand. The game makes its solid boxes from it and the painter draws the rock from it, so the picture and the collision cannot
  drift apart. The painter's rock is wider than the solid boxes only below a hanging ledge.
- **The painter** builds a mask of where rock is, measures each rock pixel's distance from the air, and colours by that:
  strata, seams and cracks near the surface, flat dark inside. Snow goes on every pixel of rock with air above it, icicles
  under every pixel with air below. Pines, the hut and the rest are small functions that take a place and a seed. All of it
  comes from a seeded generator, so a run writes the same bytes.
- **Parallax without knowing the camera.** The sky's layer is in the world, so in its shader `place - pixel` is the camera's
  position. Nothing is passed in but the number of cairns lit.
- **The world is a layer of its own**, with the `<Lighting>` inside it. A `<Lighting>` darkens everything under it; inside
  the world's layer that is the world and not the sky behind.
- **Light in steps.** `light.glsl` cuts the light map's brightness into six levels through a 4 × 4 dither fixed to the
  world, and keeps the hue. Stepping each channel on its own frayed warm light over blue dusk into red and green dots.
- **Everything is drawn in whole game pixels.** Both shaders work from `floor(pixel)` or `floor(place)`, so a 960 × 540
  window shows 320 × 180 square pixels.
- **The walker is small and dark.** Ten 16 × 16 frames are enough because a silhouette with a scarf and a lantern needs
  little animation to read.

## What it found

- An empty layer is not drawn, so a layer whose shader makes the whole picture still needs a child. Cairn gives it `sky.png`,
  which is also what the software renderer shows there.
- The software renderer shows the world lit but unstepped and the sky as flat bands. Tests and plain screenshots are
  therefore not what a player sees; `tse screenshot --gpu` is.
- The camera does not say where it is. The shader does not need it (above), but placing `sky.png` for the software renderer
  does, and `skyAt` guesses from the walker.

## Not in this game

Enemies, a map, saving, more than one screen of rules. The level is as long as it needs to be to show the four backdrops the
aurora has.
