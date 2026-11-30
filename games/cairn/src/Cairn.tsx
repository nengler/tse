import { AnimatedSprite, Entity, Particles, Sprite } from "@tsengine/runtime/jsx";

interface CairnProps {
  /** Its middle, and the ground it stands on. */
  x: number;
  y: number;
  lit: boolean;
}

/** A pile of stones: cold under snow, or lit, with a fire on top and sparks going up from it. Its light is the scene's to give. */
export function Cairn({ x, y, lit }: CairnProps) {
  return (
    <Entity x={x} y={y}>
      <Sprite image="cairn.png" frameWidth={32} frameHeight={32} frame={lit ? 1 : 0} x={-16} y={-30} />
      {lit && (
        <AnimatedSprite sheet="flame.png" frameWidth={12} frameHeight={16} animations="burn:0-5@11" animation="burn" x={-7} y={-42} />
      )}
      {lit && (
        <Particles
          rate={9}
          lifetime={1.6}
          speed={16}
          angle={270}
          spread={50}
          gravity={-14}
          size={1}
          fade
          color="#ffd98a"
          endColor="#e2703a"
          width={6}
          height={2}
          x={-3}
          y={-34}
          max={24}
          space="world"
        />
      )}
    </Entity>
  );
}
