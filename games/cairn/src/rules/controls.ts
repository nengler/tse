import { createControls } from "@tsengine/runtime";

/** The game's actions and the keys and gamepad buttons for each: the one place to rebind. */
export const controls = createControls({
  left: ["ArrowLeft", "A", "PadLeft"],
  right: ["ArrowRight", "D", "PadRight"],
  jump: ["Z", "Space", "ArrowUp", "W", "PadA"],
  /** Start, and back to the foot of the pass once it is lit. */
  confirm: ["Enter", "Z", "Space", "PadA", "PadStart"],
});
