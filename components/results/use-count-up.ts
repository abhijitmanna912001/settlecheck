"use client"

import { useEffect, useState } from "react"

const DURATION_MS = 700

function shouldAnimate(enabled: boolean) {
  return (
    enabled &&
    typeof window !== "undefined" &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches
  )
}

// Counts from 0 up to `target`. Only for results produced in this browser:
// pages rendered on the server already show the real number, and animating
// them would flash it, drop to 0 and climb back. Reduced motion: no animation.
export function useCountUp(target: number, enabled: boolean) {
  const [animate] = useState(() => shouldAnimate(enabled))
  const [value, setValue] = useState(animate ? 0 : target)

  useEffect(() => {
    if (!animate) return
    let frame = 0
    const start = performance.now()
    function tick(now: number) {
      const progress = Math.min(1, (now - start) / DURATION_MS)
      const eased = 1 - (1 - progress) ** 3 // ease-out: fast, then settles
      // Whole rupees while moving, so the width doesn't jitter. Exact at the end.
      setValue(progress < 1 ? Math.round(target * eased) : target)
      if (progress < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [animate, target])

  return animate ? value : target
}
