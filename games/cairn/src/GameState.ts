import { createGameState } from "@tsengine/runtime";

import { CAIRNS, START } from "./rules/level.ts";

type Screen = "title" | "play" | "end";

/**
 * The game's shared state: which screen is showing, which cairns are lit, and where the walker is (the lights, the snow and the
 * tests read it; the walker itself moves in `Hero.tsx` and reports here).
 */
export const useGame = createGameState(
  {
    screen: "title" as Screen,
    /** Counts the climbs begun: the walker goes back to the start when it changes. */
    climb: 0,
    lit: CAIRNS.map(() => false) as boolean[],
    /** The walker's feet: `x` its middle, `y` the ground under it. */
    hero: { x: START.x, y: START.y },
    falls: 0,
    /** Seconds since the climb began, stopped when the last cairn is lit. */
    time: 0,
  },
  {
    /** Start a climb from the hut, every cairn cold. */
    begin(s) {
      s.screen = "play";
      s.climb += 1;
      s.lit = CAIRNS.map(() => false);
      s.hero = { x: START.x, y: START.y };
      s.falls = 0;
      s.time = 0;
    },
    /** The walker reached a cairn. */
    light(s, id: number) {
      s.lit[id] = true;
    },
    /** Every cairn is lit and the summit's bell has rung. */
    finished(s) {
      s.screen = "end";
    },
    moved(s, x: number, y: number) {
      s.hero = { x, y };
    },
    fell(s) {
      s.falls += 1;
    },
    tick(s, dt: number) {
      if (s.screen === "play" && !s.lit.every((l) => l)) s.time += dt;
    },
  }
);
