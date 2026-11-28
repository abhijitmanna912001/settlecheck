// Staggered fade-in for sections of the results. `motion-safe:` means nothing
// moves when the user has asked their system for reduced motion.
const delays = ["", "motion-safe:delay-75", "motion-safe:delay-150", "motion-safe:delay-225", "motion-safe:delay-300"]

export function fadeIn(step: number) {
  return `motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 motion-safe:duration-500 motion-safe:fill-mode-both ${delays[Math.min(step, delays.length - 1)]}`
}
