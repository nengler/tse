import assert from "node:assert/strict";
/** The pass as data: everything stands on ground, and every step of the climb is one the walker can make. */
import { describe, it } from "node:test";

import { CAIRNS, CELL, COLS, GROUND, groundRow, LAMPS, PLATFORMS, respawnAt, ROWS, SOLIDS, START } from "../src/rules/level.ts";
import { GRAVITY, JUMP, RUN } from "../src/rules/walk.ts";

/** The most a jump rises, in pixels, and how far it carries along the level before it is back at the height it left from. */
const RISE = (JUMP * JUMP) / (2 * GRAVITY);
const CARRY = ((2 * JUMP) / GRAVITY) * RUN;

describe("the pass", () => {
  it("is spans of ground in order, inside the world", () => {
    let last = 0;
    for (const s of GROUND) {
      assert.ok(s.from >= last && s.to > s.from && s.to <= COLS, `span ${s.from}-${s.to}`);
      assert.ok(s.row > 0 && s.row < ROWS, `row ${s.row}`);
      last = s.to;
    }
    assert.equal(GROUND[0]!.from, 0);
    assert.equal(GROUND.at(-1)!.to, COLS);
  });

  it("stands every cairn and lamp, and the start, on ground", () => {
    for (const spot of [...CAIRNS, ...LAMPS, START]) {
      const row = groundRow(Math.floor(spot.x / CELL));
      assert.notEqual(row, null, `nothing under x ${spot.x}`);
      assert.equal(spot.y, row! * CELL);
    }
  });

  it("asks for no step up higher than a jump, and no drop wider than one without a platform in it", () => {
    for (let i = 1; i < GROUND.length; i++) {
      const from = GROUND[i - 1]!;
      const to = GROUND[i]!;
      const between = PLATFORMS.filter((p) => p.from >= from.to - 1 && p.to <= to.from + 1);
      // The way up goes by any platform in the drop: each rise on the way must be within a jump.
      const tops = [from.row, ...between.map((p) => p.row), to.row];
      for (let j = 1; j < tops.length; j++)
        assert.ok((tops[j - 1]! - tops[j]!) * CELL < RISE, `the rise at column ${to.from} is ${(tops[j - 1]! - tops[j]!) * CELL}px`);
      if (between.length === 0)
        assert.ok((to.from - from.to) * CELL < CARRY, `the drop at column ${from.to} is ${(to.from - from.to) * CELL}px wide`);
    }
  });

  it("gives every solid box a name of its own", () => {
    assert.equal(new Set(SOLIDS.map((b) => b.id)).size, SOLIDS.length);
  });

  it("puts a fall back at the start, or beside the highest cairn lit", () => {
    assert.deepEqual(respawnAt([false, false, false, false]), START);
    assert.deepEqual(respawnAt([true, false, true, false]), { x: CAIRNS[2]!.x - 12, y: CAIRNS[2]!.y });
  });
});
