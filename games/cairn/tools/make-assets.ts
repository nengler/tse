/**
 * Writes the game's assets, all made here in code: nothing in `assets/` was drawn by hand or recorded. Run it with
 * `node games/cairn/tools/make-assets.ts` (`npm run cairn:assets`); the outputs are committed.
 *
 * - `world.png`: the whole pass, 1600 × 360, painted from the level's data (`src/rules/level.ts`): rock with strata and cracks, snow
 *   lying on every top, icicles under every overhang, plank bridges, pines, lamp posts, lines of flags, the hut and the summit's gate.
 * - `front.png`: what stands in front of the walker: tufts of grass, the near rail of each bridge, a few drifts.
 * - `hero.png`, `cairn.png`, `flame.png`: the sheets of the things that move.
 * - `sky.png`: what the sky's layer holds for `sky.glsl` to replace; the software renderer, which runs no shaders, shows it as it is.
 * - the sounds.
 *
 * Everything random comes from a seeded generator, so a run writes the same bytes every time.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { encodePng } from "@tsengine/player-node";

import { CAIRNS, CELL, GROUND, groundRow, LAMP_HEIGHT, LAMPS, PLATFORMS, SKY, WORLD_HEIGHT, WORLD_WIDTH } from "../src/rules/level.ts";

const assets = join(dirname(fileURLToPath(import.meta.url)), "../assets");
mkdirSync(assets, { recursive: true });

// -- colour ---------------------------------------------------------------------------------------------------------------------

type Rgb = readonly [number, number, number];

const hex = (s: string): Rgb => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [
  Math.round(a[0] + (b[0] - a[0]) * t),
  Math.round(a[1] + (b[1] - a[1]) * t),
  Math.round(a[2] + (b[2] - a[2]) * t),
];

/** Rock, darkest first. */
const ROCK = ["#161a30", "#1f2440", "#2b3152", "#3a4268", "#4f5a84"].map(hex);
/** Snow, brightest first. */
const SNOW = ["#eef4ff", "#c9d6f2", "#a3b3de", "#8291c6"].map(hex);
const WOOD = ["#2c2028", "#473035", "#664639", "#8a6446"].map(hex);
const PINE = ["#101f2a", "#173238", "#214a44", "#2f6652"].map(hex);
const WARM = ["#fff1c2", "#ffd98a", "#ffae57", "#e2703a", "#a63f2d"].map(hex);
const FLAGS = ["#c8473f", "#e2b04a", "#3f9c96", "#e6ecff", "#4a6ad0"].map(hex);
const GRASS = ["#2c3a44", "#3c4e50"].map(hex);
/** The colour of the far air: what is further away is mixed toward it. */
const HAZE = hex("#39477a");
const INK = hex("#0e1122");

// -- numbers that look random ---------------------------------------------------------------------------------------------------

/** A number from 0 to 1 for a pair of whole numbers, the same every time. */
function hash(x: number, y: number): number {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Smooth noise, 0 to 1: the hash at whole numbers, eased between them. */
function noise(x: number, y: number): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const top = hash(x0, y0) + (hash(x0 + 1, y0) - hash(x0, y0)) * sx;
  const bottom = hash(x0, y0 + 1) + (hash(x0 + 1, y0 + 1) - hash(x0, y0 + 1)) * sx;
  return top + (bottom - top) * sy;
}

/** Noise with finer noise laid over it, 0 to 1. */
function fbm(x: number, y: number, octaves = 3): number {
  let sum = 0;
  let size = 0.5;
  let total = 0;
  for (let i = 0; i < octaves; i++) {
    sum += noise(x, y) * size;
    total += size;
    x = x * 2 + 17.3;
    y = y * 2 + 9.1;
    size /= 2;
  }
  return sum / total;
}

/** A generator of numbers from 0 to 1, started from a seed. */
function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// -- a picture ------------------------------------------------------------------------------------------------------------------

class Canvas {
  readonly width: number;
  readonly height: number;
  readonly rgba: Uint8Array;
  constructor(width: number, height: number) {
    this.width = width;
    this.height = height;
    this.rgba = new Uint8Array(width * height * 4);
  }
  inside(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.width && y < this.height;
  }
  set(x: number, y: number, [r, g, b]: Rgb): void {
    x = Math.round(x);
    y = Math.round(y);
    if (!this.inside(x, y)) return;
    this.rgba.set([r, g, b, 255], (y * this.width + x) * 4);
  }
  clear(x: number, y: number): void {
    if (this.inside(x, y)) this.rgba.fill(0, (y * this.width + x) * 4, (y * this.width + x) * 4 + 4);
  }
  filled(x: number, y: number): boolean {
    return this.inside(x, y) && this.rgba[(y * this.width + x) * 4 + 3] !== 0;
  }
  rect(x: number, y: number, w: number, h: number, c: Rgb): void {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c);
  }
  line(x0: number, y0: number, x1: number, y1: number, c: Rgb): void {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= steps; i++) this.set(x0 + ((x1 - x0) * i) / steps, y0 + ((y1 - y0) * i) / steps, c);
  }
  write(name: string): void {
    writeFileSync(join(assets, name), encodePng({ width: this.width, height: this.height, rgba: this.rgba }));
  }
}

// -- the pass -------------------------------------------------------------------------------------------------------------------

const world = new Canvas(WORLD_WIDTH, WORLD_HEIGHT);
const front = new Canvas(WORLD_WIDTH, WORLD_HEIGHT);

/** Where rock is, a pixel each: the ground's spans and the hanging ledges (a ledge's rock goes deeper than the one cell that is solid). */
const rock = new Uint8Array(WORLD_WIDTH * WORLD_HEIGHT);
const isRock = (x: number, y: number): boolean =>
  x >= 0 && x < WORLD_WIDTH && y >= 0 && (y >= WORLD_HEIGHT || rock[y * WORLD_WIDTH + x] === 1);

for (const s of GROUND) {
  for (let x = s.from * CELL; x < s.to * CELL; x++) {
    // A side that faces a drop is not sheer: it leans in a little as it goes down, raggedly.
    const fromEdge = Math.min(x - s.from * CELL, s.to * CELL - 1 - x);
    for (let y = s.row * CELL; y < WORLD_HEIGHT; y++) {
      const down = y - s.row * CELL;
      const overDrop = groundRow(x < (s.from + s.to) * 4 ? s.from - 1 : s.to) === null;
      const lean = overDrop ? Math.min(7, down / 14) + noise(y * 0.13, s.from) * 3 - 1 : 0;
      if (down > 3 && fromEdge < lean) continue;
      rock[y * WORLD_WIDTH + x] = 1;
    }
  }
}
for (const p of PLATFORMS) {
  if (p.kind !== "ledge") continue;
  const x0 = p.from * CELL;
  const x1 = p.to * CELL;
  for (let x = x0; x < x1; x++) {
    // A lump that hangs in the air: flat on top, and deepest under its middle.
    const across = (x - x0 + 0.5) / (x1 - x0);
    const depth = CELL + Math.round(Math.sin(across * Math.PI) * 9 + noise(x * 0.3, p.row) * 4 - 2);
    for (let y = p.row * CELL; y < p.row * CELL + Math.max(4, depth); y++) rock[y * WORLD_WIDTH + x] = 1;
  }
}

/** How far a pixel of rock is from the air, up to `REACH`: 1 at the surface. */
const REACH = 28;
const depthOf = new Uint8Array(WORLD_WIDTH * WORLD_HEIGHT);
{
  let frontier: number[] = [];
  for (let y = 0; y < WORLD_HEIGHT; y++)
    for (let x = 0; x < WORLD_WIDTH; x++) {
      if (!isRock(x, y)) continue;
      if (!isRock(x - 1, y) || !isRock(x + 1, y) || !isRock(x, y - 1) || !isRock(x, y + 1)) {
        depthOf[y * WORLD_WIDTH + x] = 1;
        frontier.push(y * WORLD_WIDTH + x);
      }
    }
  for (let d = 2; d <= REACH && frontier.length > 0; d++) {
    const next: number[] = [];
    for (const at of frontier) {
      const x = at % WORLD_WIDTH;
      const y = (at - x) / WORLD_WIDTH;
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ] as const) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= WORLD_WIDTH || ny >= WORLD_HEIGHT) continue;
        const to = ny * WORLD_WIDTH + nx;
        if (rock[to] === 1 && depthOf[to] === 0) {
          depthOf[to] = d;
          next.push(to);
        }
      }
    }
    frontier = next;
  }
}

/** The thickness of the snow lying on a top at a column, in pixels. */
const snowDepth = (x: number): number => 3 + Math.round(fbm(x * 0.09, 3.7) * 4 - 1);

function paintRock(): void {
  for (let y = 0; y < WORLD_HEIGHT; y++)
    for (let x = 0; x < WORLD_WIDTH; x++) {
      if (!isRock(x, y)) continue;
      const d = depthOf[y * WORLD_WIDTH + x] === 0 ? REACH : depthOf[y * WORLD_WIDTH + x]!;
      // Strata: bands that run across, bent a little, each its own shade.
      const bend = fbm(x * 0.012, y * 0.02) * 26;
      const band = Math.floor((y + bend) / 7);
      let shade = 1 + Math.floor(hash(band, 5) * 2.4);
      // The moon is up and to the left: a face that looks that way is lit, the other is in shadow.
      const lit = !isRock(x - 1, y) || !isRock(x - 2, y);
      const shadowed = !isRock(x + 1, y) || !isRock(x, y + 1);
      if (lit && !shadowed) shade += 1;
      if (shadowed) shade -= 1;
      // Deep inside, the rock goes dark: detail belongs at the edges, where the eye is.
      if (d > 9) shade -= 1;
      if (d > 18) shade -= 1;
      // A seam between two bands, and here and there a crack down through them.
      if ((y + Math.round(bend)) % 7 === 0 && hash(x >> 2, band) > 0.35 && d < 16) shade -= 1;
      const crack = Math.abs(noise(x * 0.07, y * 0.015 + 40) - 0.5);
      if (crack < 0.012 && d < 20) shade -= 1;
      // Grit.
      if (hash(x, y) > 0.93 && d < 12) shade += hash(y, x) > 0.5 ? 1 : -1;
      world.set(x, y, ROCK[Math.max(0, Math.min(ROCK.length - 1, shade))]!);
    }
}

function paintSnow(): void {
  for (let x = 0; x < WORLD_WIDTH; x++)
    for (let y = 0; y < WORLD_HEIGHT; y++) {
      if (!isRock(x, y) || isRock(x, y - 1)) continue;
      // A top. Snow lies on it, thinner at an edge, where it also hangs over.
      const edge = !isRock(x - 3, y) || !isRock(x + 3, y);
      const depth = Math.max(2, snowDepth(x) - (edge ? 1 : 0));
      for (let i = 0; i < depth && isRock(x, y + i); i++) {
        const tone = i === 0 ? 0 : i < depth - 1 ? 1 : 2;
        // The last row breaks up, so the snow's underside is not a ruled line.
        if (i === depth - 1 && hash(x, y + i) > 0.6) continue;
        world.set(x, y + i, SNOW[tone]!);
      }
      // A sparkle, rarely.
      if (hash(x * 3, y) > 0.985) world.set(x, y + 1, SNOW[0]!);
    }
  // Snow hangs over a top's ends, and drips of it run a little way down the face.
  for (let y = 1; y < WORLD_HEIGHT; y++)
    for (let x = 1; x < WORLD_WIDTH - 1; x++) {
      if (!isRock(x, y) || isRock(x, y - 1)) continue;
      for (const side of [-1, 1]) {
        if (isRock(x + side, y) || isRock(x + side, y + 1)) continue;
        world.set(x + side, y, SNOW[1]!);
        world.set(x + side, y + 1, SNOW[2]!);
        const run = 2 + Math.floor(hash(x, y) * 5);
        for (let i = 1; i <= run; i++) if (isRock(x, y + i)) world.set(x, y + i, SNOW[i < run ? 1 : 2]!);
      }
    }
}

function paintIcicles(): void {
  for (let x = 0; x < WORLD_WIDTH; x++)
    for (let y = 0; y < WORLD_HEIGHT - 1; y++) {
      // An underside: rock with air beneath it.
      if (!isRock(x, y) || isRock(x, y + 1)) continue;
      if (hash(x, y * 7) < 0.72) continue;
      const length = 2 + Math.floor(hash(x * 5, y) * 6);
      for (let i = 1; i <= length && !isRock(x, y + i); i++)
        world.set(x, y + i, i === length ? SNOW[0]! : i > length / 2 ? SNOW[1]! : SNOW[2]!);
    }
}

/** A pine: a trunk and tiers of boughs, each wider than the one above, snow lying on their upper sides. `far` (0 to 1) fades it into the air. */
function pine(c: Canvas, cx: number, base: number, height: number, seed: number, far: number): void {
  const tone = (i: number): Rgb => mix(PINE[i]!, HAZE, far);
  const snow = mix(SNOW[1]!, HAZE, far * 0.8);
  const random = seeded(seed);
  const trunk = Math.max(3, Math.round(height * 0.14));
  for (let y = base - trunk; y < base; y++) c.rect(cx - 1, y, 2, 1, mix(WOOD[0]!, HAZE, far));
  const top = base - height;
  const tiers = Math.max(3, Math.round(height / 8));
  const tierHeight = (height - trunk) / tiers;
  for (let t = 0; t < tiers; t++) {
    const y0 = top + t * tierHeight;
    const widest = 2 + ((t + 1) / tiers) * (height * 0.3) + random() * 1.5;
    const narrow = t === 0 ? 0 : widest * 0.35;
    const rows = Math.ceil(tierHeight) + 2;
    for (let i = 0; i < rows; i++) {
      const half = narrow + ((widest - narrow) * i) / (rows - 1);
      const y = Math.round(y0 + i);
      for (let dx = -Math.round(half); dx <= Math.round(half); dx++) {
        // Lighter on the side the moon is, darker under the tier above, ragged at the tips.
        if (Math.abs(dx) === Math.round(half) && random() > 0.7) continue;
        let shade = dx < -half * 0.3 ? 2 : dx > half * 0.45 ? 0 : 1;
        if (i < 2 && t > 0) shade = 0;
        if (shade === 2 && random() > 0.8) shade = 3;
        c.set(cx + dx, y, tone(shade));
      }
      // Snow on the tier's upper edge, mostly on the lit side.
      if (i > 0 && i < rows - 1) {
        const reach = Math.round(half);
        if (random() > 0.25) c.set(cx - reach + 1, y, snow);
        if (random() > 0.6) c.set(cx - reach + 2, y, snow);
        if (random() > 0.7) c.set(cx + reach - 1, y, mix(SNOW[2]!, HAZE, far));
      }
    }
  }
  c.set(cx, Math.round(top) - 1, tone(1));
}

/** A boulder half sunk in the snow. */
function boulder(cx: number, base: number, rx: number, ry: number, seed: number): void {
  for (let dy = -ry; dy <= 0; dy++)
    for (let dx = -rx; dx <= rx; dx++) {
      const r = (dx * dx) / (rx * rx) + (dy * dy) / (ry * ry);
      if (r > 1 + (hash(dx + seed, dy) - 0.5) * 0.25) continue;
      let shade = dx < -rx * 0.2 && dy < -ry * 0.3 ? 3 : dx > rx * 0.4 ? 1 : 2;
      if (r > 0.8) shade -= 1;
      if (hash(dx * 3 + seed, dy * 5) > 0.9) shade -= 1;
      world.set(cx + dx, base + dy, ROCK[Math.max(0, shade)]!);
      if (dy <= -ry + 1 + Math.floor(hash(dx, seed) * 2) && r < 1) world.set(cx + dx, base + dy, SNOW[dx < 0 ? 0 : 1]!);
    }
}

/** A lamp post: the post, an arm, and the lantern hanging from it. The game puts a light where the flame is. */
function lampPost(x: number, ground: number): void {
  const top = ground - LAMP_HEIGHT - 6;
  world.rect(x - 1, top, 2, ground - top, WOOD[1]!);
  for (let y = top; y < ground; y++) world.set(x - 1, y, WOOD[2]!);
  world.rect(x - 2, top - 1, 4, 1, SNOW[0]!);
  world.rect(x - 1, top + 2, 7, 1, WOOD[1]!);
  world.set(x + 2, top + 3, WOOD[0]!);
  world.set(x + 1, top + 4, WOOD[0]!);
  // The lantern: a frame, and the flame inside it.
  const lx = x + 5;
  const ly = ground - LAMP_HEIGHT;
  world.set(lx, ly - 3, WOOD[0]!);
  world.rect(lx - 2, ly - 2, 5, 1, WOOD[0]!);
  world.rect(lx - 2, ly - 1, 5, 4, WARM[3]!);
  world.rect(lx - 1, ly - 1, 3, 4, WARM[1]!);
  world.rect(lx, ly, 1, 2, WARM[0]!);
  world.rect(lx - 2, ly + 3, 5, 1, WOOD[0]!);
}

/** A line of flags hung between two points, sagging. */
function flags(x0: number, y0: number, x1: number, y1: number, sag: number, seed: number): void {
  const n = Math.abs(x1 - x0);
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = Math.round(x0 + (x1 - x0) * t);
    const y = Math.round(y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * sag);
    world.set(x, y, INK);
    // A flag every five pixels, three wide, hanging by one edge; each a little longer or shorter, as cloth in wind is.
    if (i % 5 === 1 && i < n - 3) {
      const colour = FLAGS[(Math.floor(i / 5) + seed) % FLAGS.length]!;
      const length = 3 + Math.floor(hash(i, seed) * 2);
      for (let j = 1; j <= length; j++)
        for (let k = 0; k < 3; k++) if (!(j === length && k === 1)) world.set(x + k, y + j, j === 1 ? mix(colour, INK, 0.25) : colour);
    }
  }
}

/** A pole for a line of flags. */
function pole(x: number, ground: number, height: number): void {
  world.rect(x, ground - height, 1, height, WOOD[1]!);
  world.set(x, ground - height - 1, SNOW[0]!);
}

/** A plank bridge across a drop: posts at each end, planks, rope under it; its near rail goes on `front`. */
function bridge(from: number, to: number, row: number): void {
  const x0 = from * CELL;
  const x1 = to * CELL;
  const y = row * CELL;
  // The ropes the planks hang on, sagging below them, tied up every few planks.
  const n = x1 - x0;
  for (let i = 0; i <= n; i++) {
    const sag = Math.round(Math.sin((i / n) * Math.PI) * 7);
    world.set(x0 + i, y + 3 + sag, WOOD[0]!);
    if (i % 8 === 4) for (let j = 3; j < 3 + sag; j++) world.set(x0 + i, y + j, WOOD[0]!);
  }
  // Planks, a gap between each, snow on some.
  for (let x = x0; x < x1; x++) {
    const plank = Math.floor((x - x0) / 5);
    if ((x - x0) % 5 === 4) continue;
    const tone = 1 + Math.floor(hash(plank, row) * 2.6);
    world.set(x, y, WOOD[Math.min(3, tone + 1)]!);
    world.set(x, y + 1, WOOD[tone]!);
    world.set(x, y + 2, WOOD[0]!);
    if (hash(plank * 7, row) > 0.45) world.set(x, y, SNOW[hash(x, row) > 0.5 ? 0 : 1]!);
  }
  // A post at each end and a rope rail between: the far rail behind the walker, the near one in front.
  for (const [canvas, lift, tone] of [
    [world, 11, WOOD[1]!],
    [front, 9, WOOD[0]!],
  ] as const) {
    for (const px of [x0 - 2, x1 + 1]) {
      canvas.rect(px, y - lift, 2, lift + 2, tone);
      canvas.rect(px, y - lift - 1, 2, 1, SNOW[0]!);
    }
    for (let i = 0; i <= n + 2; i++) canvas.set(x0 - 1 + i, y - lift + 2 + Math.round(Math.sin((i / (n + 2)) * Math.PI) * 4), tone);
  }
}

/** The hut at the foot of the pass: stone walls, a timber front, a steep roof under snow, a lit window. */
function hut(x: number, ground: number): void {
  const w = 44;
  const h = 22;
  const top = ground - h;
  // Walls: courses of stone, each stone its own shade.
  for (let y = top; y < ground; y++)
    for (let i = 0; i < w; i++) {
      const course = Math.floor((y - top) / 4);
      const stone = Math.floor((i + (course % 2) * 3) / 6);
      const joint = (y - top) % 4 === 3 || (i + (course % 2) * 3) % 6 === 5;
      world.set(x + i, y, joint ? ROCK[0]! : ROCK[2 + Math.floor(hash(stone, course) * 2.5)]!);
    }
  // Timber: corner posts and a beam.
  world.rect(x, top, 2, h, WOOD[1]!);
  world.rect(x + w - 2, top, 2, h, WOOD[1]!);
  world.rect(x, top, w, 2, WOOD[1]!);
  // The door, and the window with the fire behind it.
  world.rect(x + 8, ground - 14, 9, 14, WOOD[0]!);
  world.rect(x + 9, ground - 13, 7, 13, WOOD[1]!);
  world.set(x + 14, ground - 7, WARM[1]!);
  world.rect(x + 25, ground - 15, 10, 8, WOOD[0]!);
  world.rect(x + 26, ground - 14, 8, 6, WARM[2]!); // its middle is `HUT_WINDOW` in the level
  world.rect(x + 27, ground - 13, 6, 4, WARM[1]!);
  world.rect(x + 29, ground - 14, 1, 6, WOOD[0]!);
  world.rect(x + 26, ground - 11, 8, 1, WOOD[0]!);
  // The roof: steep, overhanging, deep in snow, with a chimney.
  world.rect(x + 34, top - 20, 5, 12, ROCK[2]!);
  world.rect(x + 33, top - 21, 7, 2, SNOW[0]!);
  const peak = 17;
  for (let i = -5; i < w + 5; i++) {
    const across = Math.abs(i - (w - 1) / 2) / (w / 2 + 5);
    const lift = Math.round((1 - across) * peak);
    const thick = 3 + Math.round(fbm(i * 0.2, 9) * 3);
    for (let j = 0; j < lift + 2; j++) {
      const y = top + 1 - j;
      const fromTop = lift + 1 - j;
      world.set(x + i, y, fromTop < thick ? SNOW[fromTop === 0 ? 0 : fromTop < thick - 1 ? 1 : 2]! : WOOD[(i + j) % 4 === 0 ? 0 : 1]!);
    }
  }
}

/** The gate at the summit: two pillars of piled stone and a lintel across them. */
function gate(x: number, ground: number): void {
  const pillar = (px: number, h: number): void => {
    for (let y = ground - h; y < ground; y++)
      for (let i = 0; i < 7; i++) {
        const course = Math.floor((ground - y) / 5);
        const joint = (ground - y) % 5 === 0 || (i + course * 3) % 7 === 6;
        const shade = i === 0 ? 4 : i > 4 ? 1 : 2 + Math.floor(hash(course, px) * 1.6);
        world.set(px + i, y, joint ? ROCK[0]! : ROCK[shade]!);
      }
  };
  pillar(x, 40);
  pillar(x + 33, 40);
  world.rect(x - 4, ground - 46, 48, 6, ROCK[2]!);
  world.rect(x - 4, ground - 46, 48, 1, ROCK[4]!);
  world.rect(x - 4, ground - 41, 48, 1, ROCK[0]!);
  for (let i = -5; i < 45; i++) {
    const depth = 2 + Math.round(fbm(i * 0.25, 21) * 3);
    for (let j = 0; j < depth; j++) world.set(x + i, ground - 47 - j, SNOW[j === depth - 1 ? 0 : 1]!);
  }
}

/** Where things that stand on the ground may not be put: near a cairn or a lamp, or too near an edge. */
function clear(col: number, margin: number): boolean {
  const row = groundRow(col);
  if (row === null || groundRow(col - 1) !== row || groundRow(col + 1) !== row) return false;
  const x = col * CELL;
  for (const c of CAIRNS) if (Math.abs(c.x - x) < margin) return false;
  for (const l of LAMPS) if (Math.abs(l.x - x) < margin) return false;
  return true;
}

{
  const random = seeded(77);
  const groundY = (col: number): number => (groundRow(col) ?? 0) * CELL;

  // Furthest first: a row of pines behind everything, faded into the air; then the nearer ones.
  for (let col = 2; col < 198; col++) {
    if (!clear(col, 10) || col < 9) continue;
    if (random() < 0.32)
      pine(world, col * CELL + Math.floor(random() * 6), groundY(col) + 1, 26 + Math.floor(random() * 22), col * 31, 0.55);
  }
  hut(6, groundY(1));
  for (let col = 2; col < 198; col++) {
    if (!clear(col, 22) || col < 10 || col > 190) continue;
    if (random() < 0.2)
      pine(world, col * CELL + Math.floor(random() * 6), groundY(col) + 1, 20 + Math.floor(random() * 26), col * 57 + 3, 0.12);
    else if (random() < 0.09) boulder(col * CELL + 3, groundY(col) + 2, 5 + Math.floor(random() * 5), 4 + Math.floor(random() * 4), col);
  }
  gate(1532, groundY(192));

  // Lines of flags: from the hut's roof to the first lamp, over the first cairn, and down from the gate.
  pole(92, groundY(11), 34);
  flags(50, groundY(1) - 38, 92, groundY(11) - 33, 7, 0);
  pole(60 * CELL, groundY(60), 30);
  pole(69 * CELL - 2, groundY(68), 30);
  flags(60 * CELL, groundY(60) - 29, 69 * CELL - 2, groundY(68) - 29, 9, 2);
  pole(1480, groundY(185), 26);
  flags(1480, groundY(185) - 25, 1530, groundY(192) - 44, 6, 1);
  pole(1596, groundY(198), 22);
  flags(1574, groundY(192) - 44, 1596, groundY(198) - 21, 4, 3);

  for (const l of LAMPS) lampPost(l.x, l.y);

  paintRock();
  paintSnow();
  paintIcicles();
  for (const p of PLATFORMS) if (p.kind === "bridge") bridge(p.from, p.to, p.row);

  // In front of the walker: grass through the snow, and a drift here and there.
  for (let x = 0; x < WORLD_WIDTH; x++) {
    const col = Math.floor(x / CELL);
    const row = groundRow(col);
    if (row === null || groundRow(Math.floor((x - 4) / CELL)) !== row || groundRow(Math.floor((x + 4) / CELL)) !== row) continue;
    const y = row * CELL;
    if (fbm(x * 0.05, 31) > 0.62 && hash(x, 11) > 0.45) {
      const blade = 2 + Math.floor(hash(x, 13) * 4);
      for (let i = 0; i < blade; i++) front.set(x + (i > 2 ? (hash(x, 17) > 0.5 ? 1 : -1) : 0), y - i, GRASS[i > 1 ? 1 : 0]!);
    }
    const drift = Math.round((fbm(x * 0.035, 53) - 0.6) * 16);
    for (let i = 0; i < drift; i++) front.set(x, y - i, SNOW[i === drift - 1 ? 0 : 1]!);
  }

  world.write("world.png");
  front.write("front.png");
}

// -- the walker: ten 16 × 16 frames (idle 0-1, run 2-7, jump 8, fall 9) ----------------------------------------------------------
{
  const c = new Canvas(160, 16);
  const cloak = hex("#171a30");
  const rim = hex("#3d466e");
  const skin = hex("#f0c9a4");
  const scarf = WARM[3]!;
  const scarfDark = WARM[4]!;

  /**
   * One frame. `bob` lifts the body, `stride` (-1 to 1) swings the legs, `tuck` draws them up, and the scarf trails by `trail`
   * pixels, rising by `lift` at its end.
   */
  const frame = (index: number, bob: number, stride: number, tuck: number, trail: number, lift: number): void => {
    const x = index * 16;
    const feet = 15;
    // Legs: one forward, one back; the back one lifts.
    const reach = Math.round(stride * 2);
    const legTop = 12 - bob;
    for (const [leg, raised] of [
      [reach, stride < 0 ? 1 : 0],
      [-reach, stride > 0 ? 1 : 0],
    ] as const) {
      const footY = feet - tuck - (Math.abs(stride) > 0.3 ? raised : 0);
      for (let y = legTop; y <= footY; y++) c.set(x + 8 + Math.round((leg * (y - legTop)) / Math.max(1, footY - legTop)), y, cloak);
    }
    // The cloak: narrow at the shoulders, wide at the hem, which swings back as it runs.
    for (let y = 6; y <= 12; y++) {
      const half = 1.6 + (y - 6) * 0.42;
      const sway = Math.round(((y - 6) / 6) * -Math.abs(stride) * 1.2);
      for (let dx = -Math.round(half); dx <= Math.round(half); dx++)
        c.set(x + 8 + dx + sway, y - bob, dx === -Math.round(half) ? rim : cloak);
    }
    // The hood, the face looking right.
    for (let dy = -3; dy <= 2; dy++)
      for (let dx = -3; dx <= 2; dx++) if (dx * dx + dy * dy <= 7.5) c.set(x + 9 + dx, 4 + dy - bob, dx === -3 || dy === -3 ? rim : cloak);
    c.set(x + 10, 4 - bob, skin);
    c.set(x + 11, 4 - bob, skin);
    c.set(x + 10, 5 - bob, skin);
    // The scarf: round the neck and out behind.
    c.rect(x + 7, 6 - bob, 4, 1, scarf);
    for (let i = 1; i <= trail; i++)
      c.set(
        x + 7 - i,
        6 - bob - Math.round((lift * i) / trail) + (i === trail ? 0 : Math.round(Math.sin(i * 1.3 + index) * 0.6)),
        i === trail ? scarfDark : scarf
      );
    // The lantern, held out in front.
    c.set(x + 12, 8 - bob, cloak);
    c.set(x + 13, 8 - bob, cloak);
    c.set(x + 13, 9 - bob, WARM[0]!);
    c.set(x + 13, 10 - bob, WARM[2]!);
  };

  frame(0, 0, 0.15, 0, 3, 0);
  frame(1, 1, 0.15, 0, 3, -1);
  for (let i = 0; i < 6; i++) {
    const phase = (i / 6) * Math.PI * 2;
    frame(2 + i, i % 3 === 1 ? 1 : 0, Math.sin(phase), 0, 5, 1 + Math.round(Math.sin(phase * 2)));
  }
  frame(8, 1, 0.6, 2, 4, -2);
  frame(9, 0, -0.5, 1, 5, 3);
  c.write("hero.png");
}

// -- a cairn: two 32 × 32 frames, cold and lit ----------------------------------------------------------------------------------
{
  const c = new Canvas(64, 32);
  for (let f = 0; f < 2; f++) {
    const lit = f === 1;
    const x = f * 32 + 16;
    // Stones piled up, each smaller than the one under it and a little off its middle.
    const stones = [
      { y: 31, rx: 11, ry: 5, dx: 0 },
      { y: 24, rx: 9, ry: 4, dx: -1 },
      { y: 18, rx: 7, ry: 4, dx: 1 },
      { y: 12, rx: 5, ry: 3, dx: 0 },
      { y: 8, rx: 4, ry: 2, dx: -1 },
    ];
    stones.forEach((s, n) => {
      for (let dy = -s.ry * 2; dy <= 0; dy++)
        for (let dx = -s.rx; dx <= s.rx; dx++) {
          const ny = (dy + s.ry) / s.ry;
          const r = (dx * dx) / (s.rx * s.rx) + ny * ny;
          if (r > 1) continue;
          let shade = dx < -s.rx * 0.25 && ny < 0 ? 4 : dx > s.rx * 0.45 || ny > 0.5 ? 2 : 3;
          if (r > 0.78) shade -= 1;
          if (hash(dx + n * 9, dy + n * 5) > 0.9) shade -= 1;
          let colour = ROCK[Math.max(1, shade)]!;
          // Lit, the fire on top warms the stones it shines down on.
          if (lit && ny < -0.1 && r < 0.8) colour = mix(colour, WARM[2]!, 0.35 - n * 0.02);
          c.set(x + s.dx + dx, s.y + dy, colour);
          // Cold, snow lies on each stone's shoulder; lit, the fire has melted the top one's.
          if (ny < -0.55 && r < 0.95 && (!lit || n < 3)) c.set(x + s.dx + dx, s.y + dy, SNOW[dx < 0 ? 0 : 1]!);
        }
    });
    if (lit) {
      // The bowl the fire sits in.
      c.rect(x - 4, 3, 7, 1, WOOD[0]!);
      c.rect(x - 3, 4, 5, 1, WOOD[1]!);
    } else {
      c.rect(x - 3, 3, 5, 1, SNOW[0]!);
      c.rect(x - 4, 4, 7, 1, SNOW[1]!);
    }
  }
  c.write("cairn.png");
}

// -- a flame: six 12 × 16 frames ------------------------------------------------------------------------------------------------
{
  const c = new Canvas(72, 16);
  for (let f = 0; f < 6; f++) {
    const x = f * 12;
    for (let y = 0; y < 16; y++)
      for (let dx = -5; dx <= 5; dx++) {
        // A teardrop that leans and licks: wide at the foot, a point at the top, its edge moved by noise that climbs.
        const up = (15 - y) / 15;
        const lean = Math.sin(f * 1.05 + up * 3) * up * 2;
        const half = (1 - up) ** 0.7 * 4.2 * (0.75 + 0.5 * noise(dx * 0.5 + f * 1.7, y * 0.45 - f * 1.3)) - up * 1.2;
        const d = Math.abs(dx - lean);
        if (d > half) continue;
        const heat = (1 - d / Math.max(0.5, half)) * (1 - up * 0.75);
        c.set(x + 6 + dx, y, heat > 0.7 ? WARM[0]! : heat > 0.45 ? WARM[1]! : heat > 0.2 ? WARM[2]! : WARM[3]!);
      }
  }
  c.write("flame.png");
}

// -- the sky the software renderer shows: the same bands of colour `sky.glsl` starts from -----------------------------------------
{
  const c = new Canvas(SKY.width, SKY.height);
  const bands = ["#10143a", "#181f50", "#222e68", "#303f80", "#445498", "#6270ac", "#8c8ebc", "#baa4b4"].map(hex);
  for (let y = 0; y < SKY.height; y++)
    for (let x = 0; x < SKY.width; x++) {
      const at = (y / SKY.height) * (bands.length - 1);
      const i = Math.floor(at);
      // Two bands meet in a dither, not a line.
      const next = at - i > 0.5 + (((x + y) % 2) - 0.5) * 0.5 ? 1 : 0;
      c.set(x, y, bands[Math.min(bands.length - 1, i + next)]!);
    }
  c.write("sky.png");
}

// -- sound ----------------------------------------------------------------------------------------------------------------------
const RATE = 22050;

function wav(samples: Float32Array): Buffer {
  const data = Buffer.alloc(samples.length * 2);
  for (let i = 0; i < samples.length; i++) data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, samples[i]!)) * 32767), i * 2);
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write("WAVEfmt ", 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(RATE, 24);
  header.writeUInt32LE(RATE * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36);
  header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
}

const sine = (phase: number): number => Math.sin(phase * 2 * Math.PI);
const hiss = seeded(4242);
const white = (): number => hiss() * 2 - 1;

/** Noise through a low-pass filter, dying away: a footstep in snow, a landing. */
function crunch(seconds: number, volume: number, lowpass: number, decay: number): Float32Array {
  const n = Math.round(seconds * RATE);
  const out = new Float32Array(n);
  let last = 0;
  for (let i = 0; i < n; i++) {
    last += (white() - last) * lowpass;
    out[i] = last * volume * Math.exp((-decay * i) / n) * Math.min(1, i / 40);
  }
  return out;
}

/** A tone that slides from one pitch to another and dies away. */
function slide(seconds: number, from: number, to: number, volume: number, decay: number): Float32Array {
  const n = Math.round(seconds * RATE);
  const out = new Float32Array(n);
  let phase = 0;
  for (let i = 0; i < n; i++) {
    const t = i / n;
    phase += (from + (to - from) * t) / RATE;
    out[i] = sine(phase) * volume * Math.exp(-decay * t) * Math.min(1, i / 60);
  }
  return out;
}

/** Bells: each note a sine with a quieter one an octave and a fifth above, ringing on over the next. */
function bells(list: readonly (readonly [number, number])[], volume: number, ring: number): Float32Array {
  const total = list.reduce((a, [, s]) => a + s, 0);
  const out = new Float32Array(Math.round((total + ring) * RATE));
  let at = 0;
  for (const [hz, seconds] of list) {
    const start = Math.round(at * RATE);
    const n = Math.round(ring * RATE);
    for (let i = 0; i < n && start + i < out.length; i++) {
      const t = i / RATE;
      const env = Math.exp(-3.2 * t) * Math.min(1, i / 30);
      out[start + i] = out[start + i]! + (sine(hz * t) + 0.35 * sine(hz * 3 * t) * Math.exp(-6 * t)) * volume * env;
    }
    at += seconds;
  }
  return out;
}

/** Wind: noise through a filter that opens and closes slowly, made to loop by fading its end into its start. */
function wind(seconds: number): Float32Array {
  const n = Math.round(seconds * RATE);
  const overlap = Math.round(0.8 * RATE);
  const raw = new Float32Array(n + overlap);
  let low = 0;
  let lower = 0;
  for (let i = 0; i < raw.length; i++) {
    const t = i / RATE;
    const gust = 0.5 + 0.3 * Math.sin(t * 0.9) + 0.2 * Math.sin(t * 2.3 + 1);
    low += (white() - low) * (0.02 + 0.05 * gust);
    lower += (low - lower) * 0.15;
    raw[i] = lower * (0.5 + 0.9 * gust) * 1.6;
  }
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const fade = i < overlap ? i / overlap : 1;
    out[i] = raw[i]! * fade + (i < overlap ? raw[n + i]! * (1 - fade) : 0);
  }
  return out;
}

const put = (name: string, samples: Float32Array): void => writeFileSync(join(assets, name), wav(samples));
put("step.wav", crunch(0.07, 0.5, 0.35, 5));
put("jump.wav", slide(0.12, 300, 520, 0.18, 3));
put("land.wav", crunch(0.12, 0.7, 0.12, 6));
put("fall.wav", slide(0.5, 500, 110, 0.2, 2));
put(
  "light.wav",
  bells(
    [
      [392, 0.12],
      [523.25, 0.12],
      [659.25, 0.12],
      [783.99, 0.3],
    ],
    0.2,
    1.4
  )
);
put(
  "summit.wav",
  bells(
    [
      [392, 0.18],
      [493.88, 0.18],
      [587.33, 0.18],
      [783.99, 0.18],
      [987.77, 0.18],
      [1174.66, 0.5],
    ],
    0.16,
    2.2
  )
);
put("wind.wav", wind(8));
