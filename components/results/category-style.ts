import type { MoneyCategory } from "@/components/results/money"

// One colour per money category: the accent edge and icon of the summary
// cards, the amount bars and the row edge in the table. Badges keep their own
// per-type colours (exception-badge.tsx). Class names are written out in full
// so Tailwind can find them.
export const categoryStyle: Record<
  MoneyCategory,
  { edge: string; icon: string; rowEdge: string }
> = {
  not_received: {
    rowEdge: "shadow-[inset_3px_0_0_var(--color-red-500)]",
    edge: "bg-red-500",
    icon: "bg-red-500/10 text-red-700 dark:text-red-300",
  },
  received_extra: {
    rowEdge: "shadow-[inset_3px_0_0_var(--color-blue-500)]",
    edge: "bg-blue-500",
    icon: "bg-blue-500/10 text-blue-700 dark:text-blue-300",
  },
  unverified: {
    rowEdge: "shadow-[inset_3px_0_0_var(--color-amber-500)]",
    edge: "bg-amber-500",
    icon: "bg-amber-500/10 text-amber-700 dark:text-amber-300",
  },
  late: {
    rowEdge: "shadow-[inset_3px_0_0_var(--color-amber-500)]",
    edge: "bg-amber-500",
    icon: "bg-amber-500/10 text-amber-700 dark:text-amber-300",
  },
}
