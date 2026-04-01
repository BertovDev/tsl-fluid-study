"use client"

import { Preload } from "@react-three/drei"
import { Canvas } from "@react-three/fiber"
import dynamic from "next/dynamic"

import { FORCE_WEBGL } from "@/lib/renderer"
import { cn } from "@/lib/styles/cn"

const Scene = dynamic(
  () =>
    import("@/components/webgl/components/scene").then((mod) => mod.default),
  {
    ssr: false,
  }
)

export default function AppCanvas({ ...props }) {
  return (
    <Canvas
      className={cn("pointer-events-none h-lvh! w-full")}
      dpr={[1, 2]}
      frameloop="always"
      camera={{
        far: 1000,
        near: 0.01,
        fov: 16,
        position: [0, 17, 350],
      }}
      renderer={FORCE_WEBGL ? { forceWebGL: true } : true}
      onCreated={(state) => {
        state.setEvents({
          compute: (event, nextState) => {
            const pointerEvent = event as MouseEvent & {
              offsetX?: number
              offsetY?: number
            }
            const clientX = pointerEvent.clientX ?? pointerEvent.offsetX ?? 0
            const clientY = pointerEvent.clientY ?? pointerEvent.offsetY ?? 0

            const x = clientX - nextState.size.left
            const y = clientY - nextState.size.top

            nextState.pointer.set(
              (x / nextState.size.width) * 2 - 1,
              -(y / nextState.size.height) * 2 + 1
            )
            nextState.raycaster.setFromCamera(nextState.pointer, nextState.camera)
          },
        })
      }}
      {...props}
    >
      <Scene />
      <Preload all />
    </Canvas>
  )
}
