"use client"

import { Leva } from "leva"
import dynamic from "next/dynamic"
import { Suspense, useEffect, useState } from "react"
import { cn } from "@/lib/styles/cn"

const WebGLCanvas = dynamic(() => import("./index"), {
  ssr: false,
})

export default function DynamicCanvas() {
  const [eventSource, setEventSource] = useState<HTMLElement | null>(null)

  useEffect(() => {
    setEventSource(document.body)
  }, [])

  return (
    <>
      <Leva collapsed />
      <div
        className={cn(
          "pointer-events-none fixed top-0 left-0 z-50 h-lvh w-full overflow-hidden bg-[#BFB0E3]"
        )}
      >
        <Suspense
          fallback={
            <div className="flex h-full w-full items-center justify-center bg-black/10">
              <span className="font-mono text-xs uppercase tracking-widest opacity-30">
                Loading WebGL...
              </span>
            </div>
          }
        >
          <WebGLCanvas eventSource={eventSource ?? undefined} />
        </Suspense>
      </div>
    </>
  )
}
