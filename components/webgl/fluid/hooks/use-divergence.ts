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

export const useDivergence = (
  fboSize: THREE.Vector2,
  velocity: THREE.StorageTexture,
  writeText: THREE.StorageTexture,
  dtValue: number
) => {
  const dt = useMemo(() => uniform(dtValue), [dtValue])
  const px = useMemo(
    () => uniform(new THREE.Vector2(1 / fboSize.x, 1 / fboSize.y)),
    [fboSize.x, fboSize.y]
  )

  const divergenceNode = useMemo(() => {
    const computeLogic = Fn(() => {
      const w = uint(fboSize.x)
      const x = instanceIndex.mod(w)
      const y = instanceIndex.div(w)

      const pos = ivec2(int(x), int(y))
      const uv = vec2(x, y).div(vec2(fboSize.x, fboSize.y))

      const x0 = texture(velocity, uv.sub(vec2(px.x, 0.0))).x
      const x1 = texture(velocity, uv.add(vec2(px.x, 0.0))).x
      const y0 = texture(velocity, uv.sub(vec2(0.0, px.y))).y
      const y1 = texture(velocity, uv.add(vec2(0.0, px.y))).y

      const divergence = x1.sub(x0).add(y1.sub(y0)).div(10.0).div(dt)

      textureStore(
        writeText,
        pos,
        vec4(divergence, divergence, divergence, divergence)
      )
    })

    return computeLogic().compute(fboSize.x * fboSize.y)
  }, [fboSize, velocity, writeText, dt, px])

  return divergenceNode
}
