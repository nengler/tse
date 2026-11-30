import type { InputBindings, PlayerConfig } from "@tsengine/player";

import { Main } from "./generated/Main.ts";

/** The game's entry: just its root. The window, background, assets folder and game state are the root's `<Game>` props. */
export const gameConfig: PlayerConfig = {
  root: () => new Main(),
};

/** The game's canvas in its window. */
export const screen = { width: 320, height: 180, windowWidth: 960, windowHeight: 540, fit: "contain" } as const;

/** The names an input script may use (`confirm, right*60+jump`): the keyboard's keys for each action. */
export const bindings: InputBindings = {
  left: ["ArrowLeft"],
  right: ["ArrowRight"],
  jump: ["Z"],
  confirm: ["Enter"],
};
