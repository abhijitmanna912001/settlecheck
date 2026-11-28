import {
  CircleQuestionMark,
  CircleX,
  Clock,
  Copy,
  TrendingDown,
  TrendingUp,
  Unlink,
  type LucideIcon,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import type { ExceptionType } from "@/lib/types"
import { cn } from "@/lib/utils"

// Colour + icon + label for every type, so the badge never relies on colour.
// The two amber types are told apart by their icon and label.
// `Record` makes TypeScript fail if a type is added to the contract but not here.
export const exceptionMeta: Record<
  ExceptionType,
  { label: string; icon: LucideIcon; className: string }
> = {
  missing_credit: {
    label: "Missing credit",
    icon: CircleX,
    className:
      "border-red-200 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200",
  },
  short_credit: {
    label: "Short credit",
    icon: TrendingDown,
    className:
      "border-orange-200 bg-orange-50 text-orange-800 dark:border-orange-900 dark:bg-orange-950 dark:text-orange-200",
  },
  excess_credit: {
    label: "Excess credit",
    icon: TrendingUp,
    className:
      "border-blue-200 bg-blue-50 text-blue-800 dark:border-blue-900 dark:bg-blue-950 dark:text-blue-200",
  },
  duplicate_credit: {
    label: "Duplicate credit",
    icon: Copy,
    className:
      "border-purple-200 bg-purple-50 text-purple-800 dark:border-purple-900 dark:bg-purple-950 dark:text-purple-200",
  },
  late_settlement: {
    label: "Late settlement",
    icon: Clock,
    className:
      "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200",
  },
  ambiguous_match: {
    label: "Ambiguous match",
    icon: CircleQuestionMark,
    className:
      "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200",
  },
  orphan_credit: {
    label: "Orphan credit",
    icon: Unlink,
    className:
      "border-zinc-200 bg-zinc-100 text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200",
  },
}

export function ExceptionBadge({ type }: { type: ExceptionType }) {
  const { label, icon: Icon, className } = exceptionMeta[type]

  return (
    <Badge className={cn("h-6 px-2.5", className)}>
      <Icon aria-hidden />
      {label}
    </Badge>
  )
}
