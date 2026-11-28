"use client"

import { formatRupees } from "@/components/results/format"
import { useCountUp } from "@/components/results/use-count-up"

// A rupee amount that can count up. Screen readers only ever get the final
// amount: the moving digits are hidden from them.
export function MoneyFigure({
  amount,
  animate,
}: {
  amount: number
  animate: boolean
}) {
  const shown = useCountUp(amount, animate)
  return (
    <>
      <span aria-hidden className="tabular-nums">
        {formatRupees(shown)}
      </span>
      <span className="sr-only">{formatRupees(amount)}</span>
    </>
  )
}
