/**
 * The whole climb, from the title to the end's words: every cairn lit and no fall. Written by `tools/pilot.ts --write`; run it again
 * when the level or the walker's numbers change.
 */
export const CLIMB = [
  "_*5, confirm, _*5, right*48, right*16+jump*16, right*23",
  "right*16+jump*16, right*28, right*16+jump*16, right*72, right*16+jump*16, right*165",
  "right*16+jump*16, right*61, right*16+jump*16, right*32, right*16+jump*16, right*72",
  "right*16+jump*16, right*32, right*16+jump*16, right*22, right*16+jump*16, right*54",
  "right*16+jump*16, right*150, right*16+jump*16, right*28, right*16+jump*16, right*24",
  "right*16+jump*16, right*62, _*181",
].join(", ");

/** How many steps the climb takes. */
export const CLIMB_STEPS = 1289;
