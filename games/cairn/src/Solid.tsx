import { Collider } from "@tsengine/runtime/jsx";

interface SolidProps {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Something a body is stopped by. It draws nothing: the rock and the planks are painted into `world.png` where these are. */
export function Solid({ x, y, width, height }: SolidProps) {
  return <Collider x={x} y={y} width={width} height={height} tag="ground" solid />;
}
