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

import { categoryOfType } from "@/components/results/money"
import { categoryTone, toneStyle } from "@/components/results/status"
import { Badge } from "@/components/ui/badge"
import type { ExceptionType } from "@/lib/types"
import { cn } from "@/lib/utils"

// Colour + icon + label for every type, so the badge never relies on colour.
// The colour comes from the money category (status.ts), so the two "not
// received" types share red and are told apart by their icon and label.
// `Record` makes TypeScript fail if a type is added to the contract but not here.
export const exceptionMeta: Record<
  ExceptionType,
  { label: string; icon: LucideIcon }
> = {
  missing_credit: { label: "Missing credit", icon: CircleX },
  short_credit: { label: "Short credit", icon: TrendingDown },
  excess_credit: { label: "Excess credit", icon: TrendingUp },
  duplicate_credit: { label: "Duplicate credit", icon: Copy },
  late_settlement: { label: "Late settlement", icon: Clock },
  ambiguous_match: { label: "Ambiguous match", icon: CircleQuestionMark },
  orphan_credit: { label: "Orphan credit", icon: Unlink },
}

export function ExceptionBadge({ type }: { type: ExceptionType }) {
  const { label, icon: Icon } = exceptionMeta[type]
  const tone = categoryTone[categoryOfType(type)]

  return (
    <Badge className={cn("h-6 px-2", toneStyle[tone].badge)}>
      <Icon aria-hidden />
      {label}
    </Badge>
  )
}
