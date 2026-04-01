// @ts-nocheck
import { Fn, float } from "three/tsl"

/**
 * Repeats a scalar pattern over time and recenters it around zero.
 * @param {float} pattern - The input pattern value.
 * @param {float} repeat - The repeat frequency.
 * @param {float} [_time=0] - The time offset.
 * @returns {float} The repeated pattern value.
 */
export const repeatingPattern = Fn(
  ([pattern, repeat, _time = float(0)]) => {
    return pattern.mul(repeat).add(_time).fract().sub(0.5)
  }
)
