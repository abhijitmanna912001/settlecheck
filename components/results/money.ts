import { differenceInCalendarDays, parseISO } from "date-fns"

import { formatRupees } from "@/components/results/format"
import type { Exception, ExceptionType } from "@/lib/types"

// amountAtRisk means a different kind of money for each type. These groups
// match the three totals in ReconcileSummary. They are never added together.
export type MoneyCategory =
  "not_received" | "received_extra" | "unverified" | "late"

const categoryOf: Record<ExceptionType, MoneyCategory> = {
  missing_credit: "not_received",
  short_credit: "not_received",
  duplicate_credit: "received_extra",
  excess_credit: "received_extra",
  ambiguous_match: "unverified",
  orphan_credit: "unverified",
  // amountAtRisk is always 0 here: the money arrived in full.
  late_settlement: "late",
}

export const categoryLabel: Record<MoneyCategory, string> = {
  not_received: "Not received",
  received_extra: "Received extra",
  unverified: "Needs a check",
  late: "Paid in full, late",
}

export function categoryOfType(type: ExceptionType) {
  return categoryOf[type]
}

export function moneyCategory(exception: Exception) {
  return categoryOf[exception.type]
}

// Drawer title: "₹18,450.00 not received", or a label for late rows,
// which must never show ₹0.
export function amountHeadline(exception: Exception) {
  const category = moneyCategory(exception)
  if (category === "late") return "Paid in full, but late"
  return `${formatRupees(exception.amountAtRisk)} ${categoryLabel[category].toLowerCase()}`
}

// Calendar days from settlement to bank credit, or null if a date is missing.
export function daysLate(exception: Exception) {
  if (!exception.settlementDate || !exception.bankDate) return null
  return differenceInCalendarDays(
    parseISO(exception.bankDate),
    parseISO(exception.settlementDate)
  )
}
