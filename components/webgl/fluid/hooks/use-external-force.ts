import { useMemo } from "react"
import {
  Fn,
  float,
  instanceIndex,
  int,
  ivec2,
  textureLoad,
  textureStore,
  uint,
  uniform,
  vec2,
  vec4,
} from "three/tsl"
import type * as THREE from "three/webgpu"

export const useExternalForce = (
  fboSize: THREE.Vector2,
  forceVec: THREE.Vector2,
  centerVec: THREE.Vector2,
  radiusValue: number,
  velocity: THREE.StorageTexture,
  writeText: THREE.StorageTexture,
  dValue = 1
) => {
  const force = useMemo(() => uniform(forceVec), [forceVec])
  const center = useMemo(() => uniform(centerVec), [centerVec])
  const radius = useMemo(() => uniform(radiusValue), [radiusValue])
  const d = useMemo(() => uniform(dValue), [dValue])

  const computeNode = useMemo(() => {
    const computeLogic = Fn(() => {
      const w = uint(fboSize.x)
      const x = instanceIndex.mod(w)
      const y = instanceIndex.div(w)

      const pos = ivec2(int(x), int(y))
      const st = vec2(x, y).div(vec2(fboSize.x, fboSize.y))

      const oldVel = textureLoad(velocity, pos, 0).xy

      const uvCentered = st.mul(2.0).sub(1.0)
      const intensity = float(1.0)
        .sub(uvCentered.sub(center).length().div(radius))
        .max(0.0)

      const newVel = oldVel.add(force.mul(intensity))

      textureStore(writeText, pos, vec4(newVel, 0.0, d))
    })

    return computeLogic().compute(fboSize.x * fboSize.y)
  }, [velocity, writeText, fboSize, force, center, radius, d])

  return computeNode
}
