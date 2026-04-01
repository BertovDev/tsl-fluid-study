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

export const usePressure = (
  fboSize: THREE.Vector2,
  pressure: THREE.StorageTexture,
  velocity: THREE.StorageTexture,
  writeText: THREE.StorageTexture,
  dtValue: number
) => {
  const dt = useMemo(() => uniform(dtValue), [dtValue])
  const px = useMemo(
    () => uniform(new THREE.Vector2(1 / fboSize.x, 1 / fboSize.y)),
    [fboSize.x, fboSize.y]
  )

  const pressureNode = useMemo(() => {
    const computeLogic = Fn(() => {
      const w = uint(fboSize.x)
      const x = instanceIndex.mod(w)
      const y = instanceIndex.div(w)

      const pos = ivec2(int(x), int(y))
      const uv = vec2(x, y).div(vec2(fboSize.x, fboSize.y))
      const step = 1.0

      const p0 = texture(pressure, uv.add(vec2(px.x.mul(step), 0.0))).r
      const p1 = texture(pressure, uv.sub(vec2(px.x.mul(step), 0.0))).r
      const p2 = texture(pressure, uv.add(vec2(0.0, px.y.mul(step)))).r
      const p3 = texture(pressure, uv.sub(vec2(0.0, px.y.mul(step)))).r

      const v = texture(velocity, uv).xy
      const gradP = vec2(p0.sub(p1), p2.sub(p3)).mul(0.5)
      const projectedVelocity = v.sub(gradP.mul(dt))

      textureStore(writeText, pos, vec4(projectedVelocity, 0.0, 1.0))
    })

    return computeLogic().compute(fboSize.x * fboSize.y)
  }, [fboSize, pressure, velocity, writeText, dt, px])

  return pressureNode
}
