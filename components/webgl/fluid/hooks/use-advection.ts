import { useMemo } from "react"
import {
  Fn,
  instanceIndex,
  int,
  ivec2,
  texture,
  textureStore,
  uint,
  uniform,
  vec2,
  vec4,
} from "three/tsl"
import type * as THREE from "three/webgpu"

export const useAdvection = (
  fboSize: THREE.Vector2,
  velocity: THREE.StorageTexture,
  writeText: THREE.StorageTexture,
  dtValue: number
) => {
  // Pass dt as a uniform so we can update it without recompiling the shader if needed
  const dt = useMemo(() => uniform(dtValue), [dtValue])

  const advectionNode = useMemo(() => {
    const computeLogic = Fn(() => {
      // 1. Calculate x, y pixel coordinates and st (our uv replacement)
      const w = uint(fboSize.x)
      const x = instanceIndex.mod(w)
      const y = instanceIndex.div(w)

      const pos = ivec2(int(x), int(y))
      const st = vec2(x, y).div(vec2(fboSize.x, fboSize.y)) // 0.0 to 1.0
      const spot_new = st
      const vel_old = texture(velocity, spot_new).xy

      // pre-calculate max ratio on the CPU/JS side for better performance
      const maxXY = Math.max(fboSize.x, fboSize.y)
      const ratio = vec2(maxXY / fboSize.x, maxXY / fboSize.y)

      //backtrace1
      const spot_old = spot_new.sub(vel_old.mul(dt).mul(ratio))
      const new_vel = texture(velocity, spot_old).xy

      //foward trace
      const spot_new2 = spot_old.add(new_vel.mul(dt).mul(ratio))

      //erorr
      const error = spot_new2.sub(spot_new)

      const spot_new3 = spot_new.sub(error.div(2.0))
      const vel2 = texture(velocity, spot_new3).xy

      //backtrace2
      const spot_old2 = spot_new3.sub(vel2.mul(dt).mul(ratio))

      // Sample velocity again using the back-traced UV (bilinear interpolation is crucial here)
      const new_vel2 = texture(velocity, spot_old2).xy

      //write directly to the integer pixel coordinate
      textureStore(writeText, pos, vec4(new_vel2, 0.0, 0.0))
    })

    return computeLogic().compute(fboSize.x * fboSize.y)
  }, [velocity, writeText, fboSize, dt])

  return advectionNode
}
