// Period guard: stops a run when the two files clearly do not belong to the
// same reporting period. Without it, a November settlement report paired
// with a March bank statement would turn every settlement into a missing
// credit and every bank credit into an orphan.
//
// The guard looks only at dates and UTRs. It never looks at how many
// settlements matched, so a merchant who genuinely has many missing credits
// in the right period is not turned away.
//
// Assumptions
//   - The bank statement covers its first transaction date up to the
//     statement end date the user picked. Debits count: a statement covers a
//     period whatever direction the money moved.
//   - A credit normally lands on or after its settlement date.
//   - If even one UTR appears in both files, the files are related, however
//     far apart the dates are. This is what keeps genuine late settlements
//     safe: a late credit can only be recognised through its UTR.
//
// Rules, checked in this order
//   1. The statement has transactions dated after the statement end date.
//      The end date is wrong, and a wrong end date hides missing credits by
//      making them look pending.
//   2. No shared UTR, and the statement ends before the first settlement.
//      Nothing in the statement can be a payout for these settlements.
//   3. No shared UTR, and the statement's first transaction is more than
//      SETTLEMENT_WINDOW_DAYS + PERIOD_GAP_TOLERANCE_DAYS (2 + 31 = 33 days)
//      after the last settlement.
//   4. No shared UTR, and the statement's last transaction is more than the
//      same 33 days before the first settlement. This catches an old
//      statement uploaded with a recent end date.
//
// Why a month for rules 3 and 4
//   A CSV has no "statement start date", so the guard uses the first and
//   last transaction instead. That cannot tell "this statement is for other
//   dates" from "this account was quiet". The user cannot override the
//   guard, so a wrong rejection blocks them completely, while a wrong
//   acceptance still gives a result they can read. The gap is therefore set
//   wide: only files whose transactions are more than a month apart are
//   refused. Rules 1 and 2 need no tolerance because they are contradictions
//   in the input itself, and the user can fix them by picking another date.
//
// Known limitations (the guard is deliberately not smarter than this)
//   - Files less than about a month apart are accepted even with no shared
//     UTR, for example an October statement with a November settlement
//     report and a November end date. Every settlement is then reported as
//     missing. MAX_EXCEPTIONS is the only backstop for that case.
//   - Files that overlap only partly (a full-month report with a half-month
//     statement) share UTRs, so they run; the settlements the statement does
//     not cover are reported as missing.
//   - An empty bank statement is accepted. It may be a real "nothing was
//     paid" case.
//   - A statement end date later than the real last day is accepted. A
//     statement can legitimately have quiet days at the end.
//   - Rules 3 and 4 can still refuse a real run in one rare case: no UTR is
//     shared, and the account had no transaction of any kind within 33 days
//     of the settlement period.
//   - The shared-UTR test trusts the UTR column. Two unrelated files that
//     happened to share a UTR would be accepted.

import { PERIOD_GAP_TOLERANCE_DAYS, SETTLEMENT_WINDOW_DAYS } from "./config"
import { daysBetween, formatDisplayDate, type DateRange } from "./csv"
import type { BankCredit, InputIssue, SettlementRecord } from "./types"

export const PERIOD_MISMATCH_MESSAGE =
  "These files don't seem to cover the same period. Please check that both files belong to the same reporting period."

/** Returns the problems found, or an empty list when the periods are fine. */
export function checkPeriods(
  settlements: SettlementRecord[],
  credits: BankCredit[],
  bankPeriod: DateRange | null,
  statementEndDate: string
): InputIssue[] {
  // ISO dates (YYYY-MM-DD) compare correctly as plain text.

  // Rule 1: the end date must not be before the statement's own last row.
  if (bankPeriod !== null && bankPeriod.to > statementEndDate) {
    return [
      {
        source: "statementEndDate",
        row: null,
        column: null,
        message: `The bank statement has transactions after this date (the latest is ${formatDisplayDate(bankPeriod.to)}). Choose the last day the statement covers.`,
      },
    ]
  }

  if (settlements.length === 0) return []

  // One shared UTR is proof the files are related.
  const bankUtrs = new Set(credits.map((credit) => credit.utr))
  const sharesUtr = settlements.some(
    (settlement) => settlement.utr !== null && bankUtrs.has(settlement.utr)
  )
  if (sharesUtr) return []

  const settlementDates = settlements.map((s) => s.settlementDate).sort()
  const firstSettlement = settlementDates[0]
  const lastSettlement = settlementDates[settlementDates.length - 1]
  const settlementSpan = `The settlement report runs from ${formatDisplayDate(firstSettlement)} to ${formatDisplayDate(lastSettlement)}`

  // Rule 2: the statement ends before the first settlement.
  if (statementEndDate < firstSettlement) {
    if (bankPeriod === null) {
      return [
        {
          source: "statementEndDate",
          row: null,
          column: null,
          message: `${PERIOD_MISMATCH_MESSAGE} ${settlementSpan}, but the statement end date is ${formatDisplayDate(statementEndDate)}.`,
        },
      ]
    }
    return [
      {
        source: "bankCsv",
        row: null,
        column: null,
        message: `${PERIOD_MISMATCH_MESSAGE} ${settlementSpan}, but the bank statement runs from ${formatDisplayDate(bankPeriod.from)} to ${formatDisplayDate(statementEndDate)}.`,
      },
    ]
  }

  // Rule 3: the statement starts well after the last settlement.
  const allowedGap = SETTLEMENT_WINDOW_DAYS + PERIOD_GAP_TOLERANCE_DAYS
  if (
    bankPeriod !== null &&
    daysBetween(lastSettlement, bankPeriod.from) > allowedGap
  ) {
    return [
      {
        source: "bankCsv",
        row: null,
        column: null,
        message: `${PERIOD_MISMATCH_MESSAGE} ${settlementSpan}, but the bank statement starts on ${formatDisplayDate(bankPeriod.from)}.`,
      },
    ]
  }

  // Rule 4: the statement's transactions stop well before the first settlement.
  if (
    bankPeriod !== null &&
    daysBetween(bankPeriod.to, firstSettlement) > allowedGap
  ) {
    return [
      {
        source: "bankCsv",
        row: null,
        column: null,
        message: `${PERIOD_MISMATCH_MESSAGE} ${settlementSpan}, but the last transaction in the bank statement is on ${formatDisplayDate(bankPeriod.to)}.`,
      },
    ]
  }

  return []
}
