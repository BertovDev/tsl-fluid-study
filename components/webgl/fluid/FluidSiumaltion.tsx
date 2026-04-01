import { useFrame, useThree } from "@react-three/fiber" // <-- Import useFrame
import { useControls } from "leva"
import { useMemo, useRef } from "react"
import { mix, texture, vec3 } from "three/tsl"
import * as THREE from "three/webgpu"
import { useAdvection } from "@/components/webgl/fluid/hooks/use-advection"
import { useDivergence } from "@/components/webgl/fluid/hooks/use-divergence"
import { useExternalForce } from "@/components/webgl/fluid/hooks/use-external-force"
import { usePoisson } from "@/components/webgl/fluid/hooks/use-poisson"
import { usePressure } from "@/components/webgl/fluid/hooks/use-pressure"
import { useViscous } from "@/components/webgl/fluid/hooks/use-viscous"
import { cosinePalette } from "@/components/webgl/fluid/utils/cosine_palette"

export const FluidSimulation = () => {
  const { width, height } = useThree((state) => state.size)
  const viewport = useThree((state) => state.viewport)
  const pointer = useThree((state) => state.pointer)
  // We need the renderer (gl) to dispatch our compute nodes
  const gl = useThree((state) => state.gl) as any

  const {
    planeScaleX,
    planeScaleY,
    forceScale,
    cursorRadius,
    dt,
    viscosity,
    viscousIterations,
    pressureIterations,
    // displayStrength,
    paletteBaseColor,
    paletteAmplitudeColor,
    paletteScale,
    palettePhaseX,
    palettePhaseY,
    palettePhaseZ,
  } = useControls("Fluid", {
    planeScaleX: { value: 0.73, min: 0.5, max: 1.5, step: 0.01 },
    planeScaleY: { value: 0.65, min: 0.5, max: 1.5, step: 0.01 },
    forceScale: { value: 28, min: 0, max: 120, step: 1 },
    cursorRadius: { value: 0.11, min: 0.02, max: 0.8, step: 0.01 },
    dt: { value: 0.01, min: 0.001, max: 0.05, step: 0.001 },
    viscosity: { value: 0.1, min: 0, max: 2, step: 0.01 },
    viscousIterations: { value: 8, min: 0, max: 60, step: 1 },
    pressureIterations: { value: 8, min: 0, max: 80, step: 1 },
    // displayStrength: { value: 1, min: 0, max: 3, step: 0.05 },
    paletteBaseColor: { value: "#808080" },
    paletteAmplitudeColor: { value: "#808080" },
    paletteScale: { value: 1.25, min: 0, max: 4, step: 0.01 },
    palettePhaseX: { value: 0.0, min: 0, max: 1, step: 0.01 },
    palettePhaseY: { value: 0.15, min: 0, max: 1, step: 0.01 },
    palettePhaseZ: { value: 0.3, min: 0, max: 1, step: 0.01 },
  })

  const planeG = useMemo(
    () =>
      new THREE.PlaneGeometry(
        viewport.width * planeScaleX,
        viewport.height * planeScaleY
      ),
    [viewport.width, viewport.height, planeScaleX, planeScaleY]
  )
  const simulationSizeRef = useRef<THREE.Vector2 | null>(null)
  if (simulationSizeRef.current === null && width > 0 && height > 0) {
    simulationSizeRef.current = new THREE.Vector2(width, height)
  }
  const fboSize = simulationSizeRef.current ?? new THREE.Vector2(1, 1)
  const mousePosition = useMemo(() => new THREE.Vector2(), [])
  const previousPointer = useMemo(() => new THREE.Vector2(), [])
  const mouseForce = useMemo(() => new THREE.Vector2(), [])

  const fbos = useMemo(() => {
    const buffers: Record<string, THREE.StorageTexture | null> = {
      vel_0: null,
      vel_1: null,
      vel_viscous0: null,
      vel_viscous1: null,
      div: null,
      pressure_0: null,
      pressure_1: null,
    }
    for (const key in buffers) {
      buffers[key] = new THREE.StorageTexture(fboSize.x, fboSize.y)
      buffers[key].type = THREE.FloatType
    }
    return buffers as Record<string, THREE.StorageTexture>
  }, [fboSize])

  // 1. Initialize Compute Nodes (Static DAG)
  // We explicitly map the reads and writes instead of swapping JS variables
  // This is the fastest and most foolproof pattern for WebGPU!

  const externalForce = useExternalForce(
    fboSize,
    mouseForce,
    mousePosition,
    cursorRadius,
    fbos.vel_0!, // Read Current Velocity
    fbos.vel_1!, // Write Force to vel_1
    1
  )

  const advection = useAdvection(
    fboSize,
    fbos.vel_1!, // Read the force-applied velocity from vel_1
    fbos.vel_0!, // Write the advected result BACK into vel_0
    dt
  )

  // -- Viscous Jacobi Loop Nodes --
  // vel_0 now holds the fully advected velocity (b). We pass that to Both nodes!
  const viscousEven = useViscous(
    fboSize,
    fbos.vel_0!, // Static base velocity
    fbos.vel_viscous0!, // Read guess from viscous0
    fbos.vel_viscous1!, // Write new guess to viscous1
    viscosity,
    dt
  )

  const viscousOdd = useViscous(
    fboSize,
    fbos.vel_0!, // Static base velocity
    fbos.vel_viscous1!, // Read guess from viscous1
    fbos.vel_viscous0!, // Write new guess to viscous0
    viscosity,
    dt
  )

  const divergence = useDivergence(fboSize, fbos.vel_viscous0!, fbos.div!, dt)

  // These two nodes are the TSL/WebGPU equivalent of:
  // even iteration: pressure_0 -> pressure_1
  // odd iteration:  pressure_1 -> pressure_0
  const poissonEven = usePoisson(
    fboSize,
    fbos.pressure_0!,
    fbos.div!,
    fbos.pressure_1!
  )

  const poissonOdd = usePoisson(
    fboSize,
    fbos.pressure_1!,
    fbos.div!,
    fbos.pressure_0!
  )

  const pressure = usePressure(
    fboSize,
    fbos.pressure_0!,
    fbos.vel_viscous0!,
    fbos.vel_0!,
    dt
  )

  // 2. Execute the Pipeline Every Frame
  useFrame(() => {
    const pointerPositionX = THREE.MathUtils.clamp(
      pointer.x / planeScaleX,
      -1,
      1
    )
    const pointerPositionY = THREE.MathUtils.clamp(
      pointer.y / planeScaleY,
      -1,
      1
    )
    const pointerVelocityX = pointerPositionX - previousPointer.x
    const pointerVelocityY = pointerPositionY - previousPointer.y

    mousePosition.set(pointerPositionX, pointerPositionY)
    mouseForce
      .set(pointerVelocityX, pointerVelocityY)
      .multiplyScalar(forceScale)
    previousPointer.set(pointerPositionX, pointerPositionY)

    // Step 1: External Forces
    gl.compute(externalForce)

    // Step 2: Advection
    gl.compute(advection)

    // Step 3: Viscosity Iteration
    // We loop 20 times (10 Even, 10 Odd) to allow the fluid to diffuse.
    for (let i = 0; i < viscousIterations; i++) {
      if (i % 2 === 0) {
        gl.compute(viscousEven)
      } else {
        gl.compute(viscousOdd)
      }
    }

    // Step 4: Compute divergence of the diffused velocity field
    gl.compute(divergence)

    // Step 5: Pressure solve via Jacobi iteration
    // This is the same ping-pong pattern as:
    // p_in = output0, p_out = output1, then swap every iteration.
    for (let i = 0; i < pressureIterations; i++) {
      if (i % 2 === 0) {
        gl.compute(poissonEven)
      } else {
        gl.compute(poissonOdd)
      }
    }

    // Step 6: Project the velocity field by subtracting the pressure gradient.
    // Because we ended on an odd Poisson iteration (i=19), the latest pressure
    // estimate was written into `fbos.pressure_0!`.
    gl.compute(pressure)
  })

  const velocitySample = texture(fbos.vel_0!).xy
  const velocityLength = velocitySample.length()
  const paletteABase = useMemo(
    () => new THREE.Color(paletteBaseColor),
    [paletteBaseColor]
  )
  const paletteBAmplitude = useMemo(
    () => new THREE.Color(paletteAmplitudeColor),
    [paletteAmplitudeColor]
  )
  const paletteT = velocityLength
    .mul(paletteScale)
    .add(velocitySample.x.mul(1.25))
    .add(velocitySample.y.mul(1.25))
  const velocityColor = cosinePalette(
    paletteT,
    vec3(paletteABase.r, paletteABase.g, paletteABase.b),
    vec3(paletteBAmplitude.r, paletteBAmplitude.g, paletteBAmplitude.b),
    vec3(paletteABase.r, paletteABase.g, 1),
    vec3(palettePhaseX, palettePhaseY, palettePhaseZ)
  )
  const baseColorNode = mix(
    vec3(1.0, 1.0, 1.0),
    velocityColor,
    vec3(velocityColor.r, velocityColor.g, 0).mul(3.0).mul(1.0).clamp(0, 1)
  )
  const colorNode = baseColorNode

  return (
    <mesh geometry={planeG}>
      <meshBasicNodeMaterial colorNode={colorNode} />
    </mesh>
  )
}
