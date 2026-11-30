import { Game, Music, Screen, useMutable, useUpdate } from "@tsengine/runtime/jsx";

import { useGame } from "./GameState.ts";
import { Overlay } from "./Overlay.tsx";
import { controls } from "./rules/controls.ts";
import { Scene } from "./Scene.tsx";

/** Seconds between the last cairn catching and the end's words: long enough to hear the bell and see the sky answer. */
const LINGER = 3;

/**
 * The game's root: a 320 × 180 screen showing the pass, with the words of the title, the climb or the end over it. There is one
 * scene and no other screen: the title is the foot of the pass, waiting.
 */
export default function Main() {
  const screen = useGame((g) => g.screen);
  const done = useGame((g) => g.lit.every((l) => l));
  const { finished } = useGame.actions();
  const s = useMutable({ since: 0 });

  useUpdate((dt) => {
    s.since = done && screen === "play" ? s.since + dt : 0;
    if (s.since > LINGER) finished();
  });

  return (
    <Game
      vsync={false}
      controls={controls}
      upscale="sharp"
      title="Cairn"
      width={960}
      height={540}
      background="#10143a"
      assets="assets"
      font="tse:small"
      fixedStep={60}
    >
      <Screen width={320} height={180} fit="contain">
        <Scene />
        <Overlay />
        {/* The wind, under everything, for as long as the game is open. */}
        <Music src="wind.wav" volume={0.5} fade={1} />
      </Screen>
    </Game>
  );
}
