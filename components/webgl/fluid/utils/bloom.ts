// @ts-nocheck
import { Fn } from "three/tsl"

/**
 * Creates a simple bloom-style thresholded falloff.
 * @param {float} value - The source value.
 * @param {float} edge - The threshold edge.
 * @param {float} exponent - The bloom exponent.
 * @returns {float} The bloomed value.
 */
export const bloom = Fn(([value, edge, exponent]) => {
  return value.sub(edge).max(0.0).pow(exponent)
})
