/**
 * Finds a replay that climbs the whole pass, and writes it to `test/replays.ts` with `--write`. A small pilot plays the game with
 * no window, a step at a time: it holds right, and jumps when the ground ahead is a wall, a drop with nothing under it, or a
 * platform to reach. What it pressed is the replay, so the tests and the parity check play the same climb without the pilot.
 * Run it again when the level or the walker's numbers change:
 *
 *   node games/cairn/tools/pilot.ts --write     (npm run cairn:pilot)
 */
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { createPlayer, parseInputScript, RecordingBackend } from "@tsengine/player";

import { bindings, gameConfig, screen } from "../game.ts";
import { useGame } from "../src/GameState.ts";
import { CELL, SOLIDS, WORLD_WIDTH } from "../src/rules/level.ts";

/** The top of whatever is solid under a point, at or below `y`: where feet would land. Infinity over a drop. */
function floorUnder(x: number, y: number): number {
  let top = Infinity;
  for (const b of SOLIDS) if (x >= b.x && x < b.x + b.width && b.y >= y - 1 && b.y < top) top = b.y;
  return top;
}

/** The top of the highest solid thing at a point, from a height of `reach` above `y` down: a wall or a ledge to get onto. */
function stepAhead(x: number, y: number, reach: number): number {
  let top = Infinity;
  for (const b of SOLIDS) if (x >= b.x && x < b.x + b.width && b.y >= y - reach && b.y < top) top = b.y;
  return top;
}

const backend = new RecordingBackend({ keepFrames: 1 });
const player = createPlayer(backend, { ...gameConfig, warn: () => {} });
const pressed: string[] = [];
const step = (keys: string): void => {
  for (const frame of parseInputScript(keys, { bindings, screen })) backend.queueInput(frame);
  player.step();
  pressed.push(keys);
};

player.step();
for (let i = 0; i < 5; i++) step("_");
step("confirm");
for (let i = 0; i < 5; i++) step("_");

let holding = 0;
for (let i = 0; i < 60 * 120 && useGame.getState().screen === "play"; i++) {
  const { hero, lit } = useGame.getState();
  if (lit.every((l) => l)) {
    step("_");
    continue;
  }
  const grounded = floorUnder(hero.x - 3, hero.y) === hero.y || floorUnder(hero.x + 3, hero.y) === hero.y;
  if (holding > 0) holding -= 1;
  else if (grounded && hero.x < WORLD_WIDTH - 24) {
    // A wall or a ledge just ahead, higher than the feet: jump when close enough to clear it.
    const wall = stepAhead(hero.x + 10, hero.y, 40) < hero.y;
    // The ground stops just ahead, and what is beyond is not simply a step down to walk off.
    const edge = floorUnder(hero.x + 5, hero.y) === Infinity;
    const far = Math.min(
      floorUnder(hero.x + 5 + CELL * 2, hero.y - 40),
      floorUnder(hero.x + 5 + CELL * 4, hero.y - 40),
      floorUnder(hero.x + 5 + CELL * 6, hero.y - 40)
    );
    const gap = floorUnder(hero.x + 5, hero.y) > hero.y && (edge || far <= hero.y);
    if (wall || gap) holding = 16;
  }
  if (process.env["PILOT_LOG"] !== undefined && hero.x > Number(process.env["PILOT_LOG"]) && i < 2000)
    console.log(i, Math.round(hero.x), Math.round(hero.y), grounded, holding);
  step(holding > 0 ? "right+jump" : "right");
}
const end = useGame.getState();
player.close();

// The replay: runs of the same keys, written as `keys*count`.
const runs: string[] = [];
for (let i = 0; i < pressed.length;) {
  let n = 1;
  while (i + n < pressed.length && pressed[i + n] === pressed[i]) n++;
  const keys = pressed[i]!;
  runs.push(
    n === 1
      ? keys
      : keys.includes("+")
        ? keys
            .split("+")
            .map((k) => `${k}*${n}`)
            .join("+")
        : `${keys}*${n}`
  );
  i += n;
}
console.log(
  `${pressed.length} steps: screen ${end.screen}, lit ${end.lit.filter((l) => l).length}, falls ${end.falls}, at ${Math.round(end.hero.x)}, ${Math.round(end.hero.y)}`
);
if (end.screen !== "end" || end.falls > 0) {
  console.error("The pilot did not finish the climb without a fall: nothing written.");
  process.exit(1);
}
if (process.argv.includes("--write")) {
  const lines: string[] = [];
  for (let i = 0; i < runs.length; i += 6) lines.push(`  "${runs.slice(i, i + 6).join(", ")}",`);
  const file = join(dirname(fileURLToPath(import.meta.url)), "../test/replays.ts");
  writeFileSync(
    file,
    `/**\n * The whole climb, from the title to the end's words: every cairn lit and no fall. Written by \`tools/pilot.ts --write\`; run it again\n * when the level or the walker's numbers change.\n */\nexport const CLIMB = [\n${lines.join("\n")}\n].join(", ");\n\n/** How many steps the climb takes. */\nexport const CLIMB_STEPS = ${pressed.length};\n`
  );
  console.log(`wrote ${file}`);
}
