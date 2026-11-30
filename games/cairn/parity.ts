/**
 * Plays the whole climb against a recording backend and prints the run as one line of JSON (numbers rounded to 1e-9). It runs
 * unchanged under Node and, bundled, under the Rust host (QuickJS-ng): `tse check` requires the two outputs to be identical, and
 * two runs under Node to be identical too.
 */
import { createPlayer, parseInputScript, RecordingBackend } from "@tsengine/player";

import { bindings, gameConfig, screen } from "./game.ts";
import { useGame } from "./src/GameState.ts";
import { CLIMB } from "./test/replays.ts";

const frames = parseInputScript(CLIMB, { bindings, screen });
const backend = new RecordingBackend({ keepFrames: 1 });
const warnings: string[] = [];
for (const frame of frames) backend.queueInput(frame);
const player = createPlayer(backend, { ...gameConfig, warn: (message) => warnings.push(message) });
const states: unknown[] = [];
for (let i = 0; i < frames.length + 1; i++) {
  player.step();
  if (i % 60 === 0 || i === frames.length) {
    const g = useGame.getState();
    states.push({ i, screen: g.screen, hero: g.hero, lit: g.lit, falls: g.falls, time: g.time });
  }
}
const records = backend.lastFrame.records.length;
player.close();

const round = (_key: string, value: unknown): unknown => (typeof value === "number" ? Math.round(value * 1e9) / 1e9 : value);
console.log(JSON.stringify({ states, plays: backend.plays, textureLoads: backend.textureLoads, records, warnings }, round));
