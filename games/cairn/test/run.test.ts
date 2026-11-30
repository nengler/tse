import assert from "node:assert/strict";
/**
 * The game itself, played by its input scripts: the replay climbs the whole pass, lights every cairn and reaches the end; the same
 * script plays the same climb twice, one of them checked frame by frame against a rebuild from nothing (`retain: "check"`); a walk
 * off the first drop is a fall, and puts the walker back.
 */
import { describe, it } from "node:test";

import { parseInputScript, runScript } from "@tsengine/player";

import { bindings, gameConfig, screen } from "../game.ts";
import { useGame } from "../src/GameState.ts";
import { CAIRNS, START } from "../src/rules/level.ts";
import { CLIMB, CLIMB_STEPS } from "./replays.ts";

function play(script: string, config = gameConfig) {
  const frames = parseInputScript(script, { bindings, screen });
  return runScript(
    config,
    frames,
    () => {
      const g = useGame.getState();
      return { screen: g.screen, x: g.hero.x, y: g.hero.y, lit: g.lit.filter((l) => l).length, falls: g.falls, time: g.time };
    },
    { keepFrames: 1 }
  );
}

describe("the climb", () => {
  it("waits at the foot of the pass until it is begun", () => {
    const { states, warnings } = play("right*60");
    assert.deepEqual(warnings, []);
    const last = states.at(-1)!;
    assert.equal(last.screen, "title");
    assert.deepEqual({ x: last.x, y: last.y }, START);
  });

  it("lights every cairn in order, without a fall, and ends", () => {
    const { states, warnings } = play(CLIMB);
    assert.deepEqual(warnings, []);
    assert.equal(states.length, CLIMB_STEPS);
    const last = states.at(-1)!;
    assert.equal(last.screen, "end");
    assert.equal(last.lit, CAIRNS.length);
    assert.equal(last.falls, 0);
    // One more cairn at a time, never fewer.
    for (let i = 1; i < states.length; i++)
      assert.ok(states[i]!.lit - states[i - 1]!.lit === 0 || states[i]!.lit - states[i - 1]!.lit === 1);
    // The clock stops when the last cairn is lit, before the end's words come up.
    const done = states.findIndex((s) => s.lit === CAIRNS.length);
    assert.equal(last.time, states[done]!.time);
    assert.ok(last.time > 10 && last.time < 60, `the climb took ${last.time}s`);
  });

  it("plays the same way twice, and every frame of it is what a rebuild from nothing draws", () => {
    const script = CLIMB.split(", ").slice(0, 40).join(", ");
    const a = play(script, { ...gameConfig, retain: "check" }).states.at(-1);
    const b = play(script).states.at(-1);
    assert.deepEqual(a, b);
    assert.ok((a?.x ?? 0) > START.x + 100, "the walker set out");
  });

  it("puts a walker that falls back at the start, and counts the fall", () => {
    // Up the first three steps, then straight off the edge of the first drop.
    const { states } = play("confirm, _*5, right*50, right*20+jump*16, right*40, right*20+jump*16, right*200");
    const last = states.at(-1)!;
    assert.ok(last.falls >= 1, "it fell");
    assert.equal(last.lit, 0);
    assert.ok(
      states.some((s, i) => i > 0 && s.falls > states[i - 1]!.falls && s.x === START.x && s.y === START.y),
      "back at the start"
    );
  });
});
