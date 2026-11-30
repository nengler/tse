import { Camera, Entity, Layer, Lighting, Particles, Sprite } from "@tsengine/runtime/jsx";

import { Cairn } from "./Cairn.tsx";
import { useGame } from "./GameState.ts";
import { Hero } from "./Hero.tsx";
import { Lights } from "./Lights.tsx";
import { CAIRNS, skyAt, SOLIDS, WORLD_HEIGHT, WORLD_WIDTH } from "./rules/level.ts";
import { Solid } from "./Solid.tsx";

/**
 * The pass, back to front: the sky (a shader, drawn afresh every frame), the painted world, the cairns, the walker in a camera that
 * stays inside the world, what stands in front of it, the light, and the snow. The lights are what make it dusk: `<Lighting>`
 * darkens everything under it to its ambient colour, and each lamp, fire and the walker's own lantern lifts that again.
 */
export function Scene() {
  const lit = useGame((g) => g.lit);
  const hero = useGame((g) => g.hero);
  const count = lit.filter((l) => l).length;
  const sky = skyAt(hero);

  return (
    <Entity>
      {/* The layer needs something in it to be drawn at all; the shader replaces every pixel of it. The software renderer runs no
          shaders, so in tests and plain screenshots this picture of the sky's bands is what shows. */}
      <Layer shader="sky.glsl" params={[count]}>
        <Sprite image="sky.png" x={sky.x} y={sky.y} />
      </Layer>
      {/* The glow each flame has in the snowy air, behind the world: the same lights, faint and wide, added to the sky. */}
      <Layer blend="add" childBlend="add" shader="light.glsl" params={[8, 0.04]}>
        <Lights reach={1.25} strength={0.34} />
      </Layer>
      {/* The world is a layer of its own so that its light darkens only it, and not the sky behind. */}
      <Layer>
        <Sprite image="world.png" />
        {SOLIDS.map((b) => (
          <Solid key={b.id} x={b.x} y={b.y} width={b.width} height={b.height} />
        ))}
        {CAIRNS.map((c) => (
          <Cairn key={c.id} x={c.x} y={c.y} lit={lit[c.id] === true} />
        ))}
        <Camera bounds={[0, 0, WORLD_WIDTH, WORLD_HEIGHT]} deadzone={[28, 20]} smoothing={0.1}>
          <Hero />
        </Camera>
        <Sprite image="front.png" />
        <Lighting ambient="#4a5aa0" shader="light.glsl" params={[6]}>
          <Lights />
        </Lighting>
      </Layer>
      {/* Snow in the air near the walker, falling on a wind from the left. It is made above the screen and left in the world. */}
      <Particles
        rate={26}
        lifetime={7}
        speed={34}
        angle={72}
        spread={14}
        size={1}
        color="#eef4ff"
        width={520}
        height={2}
        x={hero.x - 300}
        y={hero.y - 190}
        max={220}
        prewarm
        space="world"
      />
    </Entity>
  );
}
