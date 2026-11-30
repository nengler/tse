import { Entity, Light, useTime } from "@tsengine/runtime/jsx";

import { useGame } from "./GameState.ts";
import { CAIRNS, HUT_WINDOW, LAMP_HEIGHT, LAMPS } from "./rules/level.ts";
import { waver } from "./rules/walk.ts";

interface LightsProps {
  /** How far each light reaches, as a share of its usual reach. */
  reach?: number;
  /** How strong each is, 0 to 1. */
  strength?: number;
}

/**
 * Every light in the pass: the walker's lantern, the lamps on their posts, the hut's window, and each cairn that is lit. The scene
 * uses them twice: at full strength inside its `<Lighting>`, where they lift the dusk off the ground, and faintly and wider in the
 * air behind the world, where they are the glow a flame has in falling snow.
 */
export function Lights({ reach = 1, strength = 1 }: LightsProps) {
  const lit = useGame((g) => g.lit);
  const hero = useGame((g) => g.hero);
  const time = useTime();
  return (
    <Entity>
      <Light radius={50 * reach * waver(time, 0)} color="#ffe2b0" intensity={0.8 * strength} x={hero.x} y={hero.y - 7} />
      {LAMPS.map((l) => (
        <Light
          key={l.id}
          radius={72 * reach * waver(time, l.id + 1)}
          color="#ffcf8a"
          intensity={strength}
          x={l.x + 5}
          y={l.y - LAMP_HEIGHT + 1}
        />
      ))}
      <Light radius={44 * reach} color="#ffb870" intensity={0.85 * strength} x={HUT_WINDOW.x} y={HUT_WINDOW.y} />
      {CAIRNS.map(
        (c) =>
          lit[c.id] === true && (
            <Light key={c.id} radius={112 * reach * waver(time, c.id + 7)} color="#ffc27a" intensity={strength} x={c.x} y={c.y - 30} />
          )
      )}
    </Entity>
  );
}
