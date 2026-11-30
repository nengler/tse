import { Flex, Hud, Shape, Text, useTime } from "@tsengine/runtime/jsx";

import { useGame } from "./GameState.ts";
import { CAIRNS } from "./rules/level.ts";

const PALE = "#eef4ff";
const DIM = "#a3b3de";
const WARM = "#ffd98a";

/** What is written over the pass: the title before the climb, a pip for each cairn during it, and how it went once every cairn is lit. */
export function Overlay() {
  const screen = useGame((g) => g.screen);
  const lit = useGame((g) => g.lit);
  const falls = useGame((g) => g.falls);
  const seconds = useGame((g) => Math.floor(g.time));
  const { begin } = useGame.actions();
  const time = useTime();
  const blink = time % 1.2 < 0.8;

  return (
    <Hud>
      {screen === "play" && (
        <Flex direction="row" gap={3} padding={6}>
          {CAIRNS.map((c) => (
            <Shape key={c.id} kind="circle" width={5} height={5} color={lit[c.id] === true ? WARM : "#3a4268"} />
          ))}
        </Flex>
      )}
      {screen === "title" && (
        <Flex direction="column" alignItems="center" width="grow" height="grow" padding={22} gap={5} pressKey="confirm" onPress={begin}>
          <Text size={32} color={PALE} outline="#161a30">
            CAIRN
          </Text>
          <Text color={DIM} outline="#161a30">
            LIGHT THE FOUR CAIRNS OF THE PASS
          </Text>
          <Text color={blink ? WARM : DIM} outline="#161a30">
            ARROWS WALK. Z JUMPS. ENTER TO SET OUT
          </Text>
        </Flex>
      )}
      {screen === "end" && (
        <Flex direction="column" alignItems="center" width="grow" height="grow" padding={22} gap={5} pressKey="confirm" onPress={begin}>
          <Text size={16} color={WARM} outline="#161a30">
            THE PASS IS LIT
          </Text>
          <Text
            color={PALE}
            outline="#161a30"
          >{`${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}   ${falls} ${falls === 1 ? "FALL" : "FALLS"}`}</Text>
          <Text color={blink ? DIM : "#566399"} outline="#161a30">
            ENTER TO CLIMB AGAIN
          </Text>
        </Flex>
      )}
    </Hud>
  );
}
