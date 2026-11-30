/**
 * The pass, as data: where the ground is, what stands on it, and where the cairns are. Plain numbers, so the game, the painter
 * (`tools/make-assets.ts`, which draws `world.png` from this file) and the tests all read the same level.
 *
 * The world is a grid of 8 pixel cells, 200 across and 45 down (1600 × 360). The ground is a run of spans, each with the row its
 * top is at; the columns between two spans are a drop. The climb goes from the hut at the bottom left to the summit at the top
 * right.
 */

/** The side of a cell, in pixels. */
export const CELL = 8;
export const COLS = 200;
export const ROWS = 45;
export const WORLD_WIDTH = COLS * CELL;
export const WORLD_HEIGHT = ROWS * CELL;

/** A stretch of ground: columns `from` up to (not including) `to`, its top at `row`. Rock from there to the bottom of the world. */
export interface Span {
  readonly from: number;
  readonly to: number;
  readonly row: number;
}

export const GROUND: readonly Span[] = [
  { from: 0, to: 18, row: 38 },
  { from: 18, to: 24, row: 36 },
  { from: 24, to: 30, row: 33 },
  { from: 34, to: 46, row: 33 },
  { from: 46, to: 52, row: 30 },
  { from: 58, to: 70, row: 30 },
  { from: 70, to: 76, row: 34 },
  { from: 80, to: 90, row: 32 },
  { from: 90, to: 96, row: 28 },
  { from: 100, to: 112, row: 26 },
  { from: 112, to: 118, row: 22 },
  { from: 124, to: 136, row: 19 },
  { from: 136, to: 142, row: 16 },
  { from: 150, to: 164, row: 16 },
  { from: 164, to: 170, row: 13 },
  { from: 176, to: 200, row: 10 },
];

/** Something to stand on that is not the ground: a plank bridge across a drop, or a ledge of rock hanging in the air. One cell thick. */
export interface Platform {
  readonly kind: "bridge" | "ledge";
  readonly from: number;
  readonly to: number;
  readonly row: number;
}

export const PLATFORMS: readonly Platform[] = [
  { kind: "bridge", from: 52, to: 58, row: 30 },
  { kind: "ledge", from: 121, to: 124, row: 20 },
  { kind: "bridge", from: 142, to: 150, row: 16 },
  { kind: "ledge", from: 173, to: 176, row: 12 },
];

/** A solid box, in pixels: what a body is stopped by. */
export interface Box {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** Everything solid: each span of ground down to the world's floor, each platform, and a wall at either end of the world. */
export const SOLIDS: readonly Box[] = [
  ...GROUND.map((s) => ({
    id: `ground-${s.from}`,
    x: s.from * CELL,
    y: s.row * CELL,
    width: (s.to - s.from) * CELL,
    height: (ROWS - s.row) * CELL,
  })),
  ...PLATFORMS.map((p) => ({ id: `${p.kind}-${p.from}`, x: p.from * CELL, y: p.row * CELL, width: (p.to - p.from) * CELL, height: CELL })),
  { id: "wall-left", x: -CELL, y: -WORLD_HEIGHT, width: CELL, height: WORLD_HEIGHT * 2 },
  { id: "wall-right", x: WORLD_WIDTH, y: -WORLD_HEIGHT, width: CELL, height: WORLD_HEIGHT * 2 },
];

/** The row of the ground's top at a column, or null over a drop. */
export function groundRow(col: number): number | null {
  for (const s of GROUND) if (col >= s.from && col < s.to) return s.row;
  return null;
}

/** A pile of stones to light. `x` is its middle and `y` the ground it stands on, in pixels. */
export interface CairnSpot {
  readonly id: number;
  readonly x: number;
  readonly y: number;
}

const onGround = (col: number): { x: number; y: number } => ({ x: col * CELL, y: (groundRow(col) ?? ROWS) * CELL });

/** The four cairns, in the order the climb reaches them; the last is the summit's. */
export const CAIRNS: readonly CairnSpot[] = [64, 106, 157, 189].map((col, id) => ({ id, ...onGround(col) }));

/** A lamp on a post: `x` is the post and `y` the ground under it, in pixels. The painter draws it, and the game hangs a light on it. */
export interface LampSpot {
  readonly id: number;
  readonly x: number;
  readonly y: number;
}

export const LAMPS: readonly LampSpot[] = [13, 39, 85, 129, 181].map((col, id) => ({ id, ...onGround(col) }));

/** How far above the ground a lamp's flame hangs, in pixels: where its light goes. */
export const LAMP_HEIGHT = 21;

/** Where the walker starts: its feet on the ground beside the hut. `x` is its middle. */
export const START = onGround(9);

/** Below this the walker has fallen out of the world, and is put back at the last cairn it lit. */
export const FALL_Y = WORLD_HEIGHT + 24;

/** Where a fall puts the walker back: beside the last cairn lit (the highest one, as they are lit in any order), or the start. */
export function respawnAt(lit: readonly boolean[]): { x: number; y: number } {
  for (let i = CAIRNS.length - 1; i >= 0; i--) if (lit[i] === true) return { x: CAIRNS[i]!.x - 12, y: CAIRNS[i]!.y };
  return START;
}

/** The middle of the hut's lit window, in pixels: the painter puts the hut here, and the game a light. */
export const HUT_WINDOW = { x: 36, y: START.y - 11 };

/** The size of `sky.png`: the screen and a margin, so it still covers the view when the camera lags behind the walker. */
export const SKY = { width: 400, height: 240 } as const;

/**
 * Where to put `sky.png` so it covers the screen: about where the camera is, which follows the walker and stops at the world's
 * edges. Only the software renderer shows that picture (the shader that replaces it needs no placing), so near enough is enough.
 */
export function skyAt(hero: { x: number; y: number }): { x: number; y: number } {
  const cx = Math.max(160, Math.min(WORLD_WIDTH - 160, hero.x));
  const cy = Math.max(90, Math.min(WORLD_HEIGHT - 90, hero.y - 6));
  return { x: Math.round(cx - SKY.width / 2), y: Math.round(cy - SKY.height / 2) };
}
