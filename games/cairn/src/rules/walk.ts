/** How the walker moves: the numbers its step uses, in pixels and seconds. */

/** The walker's box: narrower than its picture, so a ledge is caught by its feet and not by its scarf. */
export const BODY = { width: 8, height: 12 } as const;

/** Top speed along the ground, pixels a second. */
export const RUN = 84;
/** How fast it reaches that speed, on the ground and in the air. */
export const GROUND_ACCEL = 900;
export const AIR_ACCEL = 620;
/** Pixels a second added to the fall each second. */
export const GRAVITY = 760;
/** The speed a jump starts with, upward: 41 pixels of height, a little over five cells. */
export const JUMP = 250;
/** Letting go of jump early cuts the rise to this speed, so a tap is a hop. */
export const JUMP_CUT = 90;
/** The fastest fall. */
export const MAX_FALL = 300;
/** Seconds after walking off an edge in which a jump still counts. */
export const COYOTE = 0.09;
/** Seconds before landing in which a press of jump is remembered. */
export const BUFFER = 0.1;
/** How near the walker's feet must come to a cairn to light it, in pixels along the ground and up from it. */
export const REACH = { x: 12, y: 10 } as const;

/** Move `value` toward `target` by at most `step`. */
export function approach(value: number, target: number, step: number): number {
  return value < target ? Math.min(target, value + step) : Math.max(target, value - step);
}

/** Fire does not burn evenly: how far a flame's light reaches at a time, as a share of its usual reach, each flame (`n`) in its own time. */
export function waver(time: number, n: number): number {
  return 1 + 0.05 * Math.sin(time * 9 + n * 2.1) + 0.03 * Math.sin(time * 23 + n);
}
