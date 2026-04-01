import { useMemo } from "react"
import {
  Fn,
  instanceIndex,
  int,
  ivec2,
  textureLoad,
  textureStore,
  uint,
  uniform,
  vec4,
} from "three/tsl"
import type * as THREE from "three/webgpu"

export const useViscous = (
  fboSize: THREE.Vector2,
  velocity: THREE.StorageTexture, // The original un-diffused velocity (b)
  velocity_new: THREE.StorageTexture, // The current guess in the ping-pong loop (x)
  writeText: THREE.StorageTexture, // Where we write the next guess (x_new)
  vValue: number, // kinematic viscosity
  dtValue: number // time step
) => {
  // Pre-calculate constants on the CPU to save millions of GPU operations per frame!
  // These represent your `v * dt` and `4.0 * (1.0 + v * dt)` formulas.
  const v_dt_Value = vValue * dtValue
  const denominator_Value = 4.0 * (1.0 + v_dt_Value)

  const v_dt = useMemo(() => uniform(v_dt_Value), [v_dt_Value])
  const denominator = useMemo(
    () => uniform(denominator_Value),
    [denominator_Value]
  )

  const viscousNode = useMemo(() => {
    const computeLogic = Fn(() => {
      // 1. Calculate integer pixel coordinates
      const w = uint(fboSize.x)
      const x = instanceIndex.mod(w)
      const y = instanceIndex.div(w)
      const pos = ivec2(int(x), int(y))

      // 2. Read 'old' (the static base velocity)
      const old = textureLoad(velocity, pos, 0).xy

      // 3. Read neighbors from 'velocity_new' (the ping-ponging guess)
      // Because we use integer coordinates, `px.x * 2.0` translates simply to shifting the index by 2 pixels!
      const new0 = textureLoad(velocity_new, pos.add(ivec2(2, 0)), 0).xy
      const new1 = textureLoad(velocity_new, pos.sub(ivec2(2, 0)), 0).xy
      const new2 = textureLoad(velocity_new, pos.add(ivec2(0, 2)), 0).xy
      const new3 = textureLoad(velocity_new, pos.sub(ivec2(0, 2)), 0).xy

      // 4. Perform the mathematical calculation
      // vec2 new = 4.0 * old + v * dt * (new0 + new1 + new2 + new3);
      const sum = new0.add(new1).add(new2).add(new3)
      const newCalculated = old.mul(4.0).add(sum.mul(v_dt))

      // new /= 4.0 * (1.0 + v * dt);
      const result = newCalculated.div(denominator)

      // 5. Write the output
      textureStore(writeText, pos, vec4(result, 0.0, 0.0))
    })

    return computeLogic().compute(fboSize.x * fboSize.y)
  }, [velocity, velocity_new, writeText, fboSize, v_dt, denominator])

  return viscousNode
}
