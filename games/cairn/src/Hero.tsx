import { AnimatedSprite, Entity, useBody, useMutable, useSound, useUpdate } from "@tsengine/runtime/jsx";

import { useGame } from "./GameState.ts";
import { CAIRNS, FALL_Y, respawnAt, START } from "./rules/level.ts";
import { AIR_ACCEL, approach, BODY, BUFFER, COYOTE, GRAVITY, GROUND_ACCEL, JUMP, JUMP_CUT, MAX_FALL, REACH, RUN } from "./rules/walk.ts";

/**
 * The walker: runs, jumps (a tap is a hop, a hold the full height), and lights a cairn by reaching it. `useBody` moves it against
 * the level's solid boxes; a fall out of the world puts it back beside the last cairn it lit. It only moves while the climb is on
 * (`screen` is `"play"`): on the title it stands by the hut, and at the end it stays where it lit the last cairn.
 */
export function Hero() {
  const screen = useGame((g) => g.screen);
  const climb = useGame((g) => g.climb);
  const lit = useGame((g) => g.lit);
  const { moved, light, fell, tick } = useGame.actions();
  const { x, y, move, blocked, place } = useBody({
    x: START.x - BODY.width / 2,
    y: START.y - BODY.height,
    width: BODY.width,
    height: BODY.height,
  });
  const s = useMutable({ vx: 0, vy: 0, facing: 1, grounded: true, sinceGround: 0, sinceJump: 1, stride: 0, climb: 0 });
  const playStep = useSound("step.wav");
  const playJump = useSound("jump.wav");
  const playLand = useSound("land.wav");
  const playFall = useSound("fall.wav");
  const playLight = useSound("light.wav");
  const playSummit = useSound("summit.wav");

  useUpdate((dt, input) => {
    // A new climb starts at the hut.
    if (s.climb !== climb) {
      s.climb = climb;
      place(START.x - BODY.width / 2, START.y - BODY.height);
      s.vx = 0;
      s.vy = 0;
      s.facing = 1;
      s.grounded = true;
    }
    const playing = screen === "play";
    tick(dt);
    const run = playing ? (input.down("right") ? 1 : 0) - (input.down("left") ? 1 : 0) : 0;
    if (run !== 0) s.facing = run;

    const standing = s.vy >= 0 && blocked(0, 1);
    s.sinceGround = standing ? 0 : s.sinceGround + dt;
    s.sinceJump = playing && input.pressed("jump") ? 0 : s.sinceJump + dt;

    s.vx = approach(s.vx, run * RUN, (standing ? GROUND_ACCEL : AIR_ACCEL) * dt);
    if (s.sinceJump <= BUFFER && s.sinceGround <= COYOTE) {
      s.vy = -JUMP;
      s.sinceJump = 1;
      s.sinceGround = 1;
      playJump(0.5);
    } else if (!standing) {
      s.vy = Math.min(MAX_FALL, s.vy + GRAVITY * dt);
      // Letting go early cuts the rise short.
      if (s.vy < -JUMP_CUT && !(playing && input.down("jump"))) s.vy = -JUMP_CUT;
    } else s.vy = 0;

    const hit = move(s.vx * dt, s.vy * dt);
    if (hit.left || hit.right) s.vx = 0;
    if (hit.up) s.vy = 0;
    const landed = !s.grounded && hit.down;
    if (hit.down) s.vy = 0;
    if (landed) playLand(0.4);
    s.grounded = hit.down || (s.vy >= 0 && blocked(0, 1));

    // A footstep every dozen pixels run.
    if (s.grounded && Math.abs(s.vx) > 20) {
      s.stride += Math.abs(s.vx) * dt;
      if (s.stride > 13) {
        s.stride = 0;
        playStep(0.25);
      }
    }

    const feetX = x + BODY.width / 2;
    const feetY = y + BODY.height;
    if (feetY > FALL_Y) {
      const back = respawnAt(lit);
      place(back.x - BODY.width / 2, back.y - BODY.height);
      s.vx = 0;
      s.vy = 0;
      fell();
      playFall(0.5);
      moved(back.x, back.y);
      return;
    }
    moved(feetX, feetY);

    if (!playing) return;
    for (const c of CAIRNS) {
      if (lit[c.id] === true || Math.abs(c.x - feetX) > REACH.x || Math.abs(c.y - feetY) > REACH.y) continue;
      light(c.id);
      // The last one lit rings the summit's bell, whichever it is.
      if (lit.filter((l) => l).length === CAIRNS.length - 1) playSummit(0.8);
      else playLight(0.7);
    }
  });

  const animation = !s.grounded ? (s.vy < 0 ? "jump" : "fall") : Math.abs(s.vx) > 12 ? "run" : "idle";
  return (
    <Entity x={x} y={y}>
      {/* The picture is 16 × 16 and the box 8 × 12: its feet on the box's bottom, turning about its middle. */}
      <AnimatedSprite
        sheet="hero.png"
        frameWidth={16}
        frameHeight={16}
        animations="idle:0-1@2, run:2-7@13, jump:8@1, fall:9@1"
        animation={animation}
        flipX={s.facing < 0}
        originX={8}
        x={BODY.width / 2}
        y={BODY.height - 16}
      />
    </Entity>
  );
}
