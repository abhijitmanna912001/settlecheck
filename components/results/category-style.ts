import type { MoneyCategory } from "@/components/results/money"

// One colour per money category, used for the accent edge and icon of the
// summary cards. Badges keep their own per-type colours (exception-badge.tsx).
export const categoryStyle: Record<
  MoneyCategory,
  { edge: string; icon: string }
> = {
  not_received: {
    edge: "bg-red-500",
    icon: "bg-red-500/10 text-red-700 dark:text-red-300",
  },
  received_extra: {
    edge: "bg-blue-500",
    icon: "bg-blue-500/10 text-blue-700 dark:text-blue-300",
  },
  unverified: {
    edge: "bg-amber-500",
    icon: "bg-amber-500/10 text-amber-700 dark:text-amber-300",
  },
  late: {
    edge: "bg-amber-500",
    icon: "bg-amber-500/10 text-amber-700 dark:text-amber-300",
  },
}
