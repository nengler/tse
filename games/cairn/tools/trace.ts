/**
 * Plays an input script with no window and prints where the walker is once a second, and at every change (a cairn lit, a fall, a
 * new screen): how a replay is written and checked. With no script it plays the climb the tests use.
 *
 *   node games/cairn/tools/trace.ts "confirm, right*60+jump*14"
 */
import { parseInputScript, runScript } from "@tsengine/player";

import { bindings, gameConfig, screen } from "../game.ts";
import { useGame } from "../src/GameState.ts";
import { CLIMB } from "../test/replays.ts";

const frames = parseInputScript(process.argv[2] ?? CLIMB, { bindings, screen });
const { states, warnings } = runScript(gameConfig, frames, () => {
  const g = useGame.getState();
  return {
    x: Math.round(g.hero.x),
    y: Math.round(g.hero.y),
    lit: g.lit.map((l) => (l ? 1 : 0)).join(""),
    falls: g.falls,
    screen: g.screen,
  };
});
for (const w of warnings) console.log(`warning: ${w}`);
let last = "";
states.forEach((s, i) => {
  const key = `${s.lit} ${s.falls} ${s.screen}`;
  if (key !== last || i % 60 === 0 || i === states.length - 1)
    console.log(String(i).padStart(5), `x ${s.x} y ${s.y} lit ${s.lit} falls ${s.falls} ${s.screen}`);
  last = key;
});
