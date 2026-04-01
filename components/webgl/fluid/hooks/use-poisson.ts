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
import * as THREE from "three/webgpu"

export const usePoisson = (
  fboSize: THREE.Vector2,
  pressure: THREE.StorageTexture,
  divergence: THREE.StorageTexture,
  writeText: THREE.StorageTexture
) => {
  const px = useMemo(
    () => uniform(new THREE.Vector2(1 / fboSize.x, 1 / fboSize.y)),
    [fboSize.x, fboSize.y]
  )

  const poissonNode = useMemo(() => {
    const computeLogic = Fn(() => {
      const w = uint(fboSize.x)
      const x = instanceIndex.mod(w)
      const y = instanceIndex.div(w)

      const pos = ivec2(int(x), int(y))
      const uv = vec2(x, y).div(vec2(fboSize.x, fboSize.y))

      const p0 = texture(pressure, uv.add(vec2(px.x.mul(2.0), 0.0))).r
      const p1 = texture(pressure, uv.sub(vec2(px.x.mul(2.0), 0.0))).r
      const p2 = texture(pressure, uv.add(vec2(0.0, px.y.mul(2.0)))).r
      const p3 = texture(pressure, uv.sub(vec2(0.0, px.y.mul(2.0)))).r
      const div = texture(divergence, uv).r

      const newP = p0.add(p1).add(p2).add(p3).div(4.0).sub(div)

      textureStore(writeText, pos, vec4(newP, newP, newP, newP))
    })

    return computeLogic().compute(fboSize.x * fboSize.y)
  }, [fboSize, pressure, divergence, writeText, px])

  return poissonNode
}
