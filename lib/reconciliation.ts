// The deterministic matching engine. No network, no randomness, no LLM:
// the same input always gives the same output.
//
// How it works, in four passes:
//   1. Duplicates   Bank credits that repeat a UTR. The earliest is kept as
//                   the real credit, every later one is a duplicate_credit.
//   2. UTR match    Each settlement is paired with the bank credit carrying
//                   its UTR, then checked for short, excess or late.
//   3. Fallback     Settlements still unpaired are matched by amount and date,
//                   but only when the pairing is unambiguous.
//   4. Orphans      Bank credits that nothing above explained.

import {
  AMOUNT_TOLERANCE_PAISE,
  MAX_EXCEPTIONS,
  SETTLEMENT_WINDOW_DAYS,
} from "./config"
import {
  daysBetween,
  InputValidationError,
  parseBankCsv,
  parseDate,
  parseSettlementCsv,
} from "./csv"
import { explainException } from "./explanations"
import { checkPeriods } from "./period-guard"
import type {
  BankCredit,
  Exception,
  ExceptionType,
  InputIssue,
  ReconcileInput,
  ReconcileResult,
  SettlementRecord,
} from "./types"

// Re-exported so existing imports keep working.
export { AMOUNT_TOLERANCE_PAISE, MAX_EXCEPTIONS, SETTLEMENT_WINDOW_DAYS }

/**
 * The order of exceptions in the result. Lower comes first:
 *   0  not received    missing_credit, short_credit
 *   1  received extra  duplicate_credit, excess_credit
 *   2  unverified      ambiguous_match, orphan_credit
 *   3  late            late_settlement
 * These are the same groups as the three totals in ReconcileSummary.
 */
export const CATEGORY_RANK: Record<ExceptionType, number> = {
  missing_credit: 0,
  short_credit: 0,
  duplicate_credit: 1,
  excess_credit: 1,
  ambiguous_match: 2,
  orphan_credit: 2,
  late_settlement: 3,
}

function makeException(
  type: ExceptionType,
  amountAtRiskPaise: number,
  settlement: SettlementRecord | null,
  credit: BankCredit | null
): Exception {
  // Duplicates and orphans are about one bank line, so the bank ref is the
  // key. Every other type is about one settlement.
  const isBankKeyed = type === "duplicate_credit" || type === "orphan_credit"
  const key = isBankKeyed ? credit?.bankRef : settlement?.settlementId

  const exception: Exception = {
    id: `${type}:${key}`,
    type,
    amountAtRisk: amountAtRiskPaise / 100,
    settlementRef: settlement?.settlementId ?? null,
    bankRef: credit?.bankRef ?? null,
    explanation: null,
  }
  if (settlement) exception.settlementDate = settlement.settlementDate
  if (credit) exception.bankDate = credit.date
  return exception
}

/**
 * Compares the amount of a settlement with the bank credit it was paired
 * with by UTR. Returns a short_credit or excess_credit exception, or null
 * when the two are within ₹1.
 */
function checkAmount(
  settlement: SettlementRecord,
  credit: BankCredit
): Exception | null {
  const difference = credit.amountPaise - settlement.amountPaise

  if (difference < -AMOUNT_TOLERANCE_PAISE) {
    return makeException("short_credit", -difference, settlement, credit)
  }
  if (difference > AMOUNT_TOLERANCE_PAISE) {
    return makeException("excess_credit", difference, settlement, credit)
  }
  return null
}

/** True when the credit landed after the settlement window closed. */
function isLate(settlement: SettlementRecord, credit: BankCredit): boolean {
  const daysTaken = daysBetween(settlement.settlementDate, credit.date)
  return daysTaken > SETTLEMENT_WINDOW_DAYS
}

/** Adds up the amounts of the exceptions of the given types, in rupees. */
function totalOf(exceptions: Exception[], types: ExceptionType[]): number {
  let paise = 0
  for (const exception of exceptions) {
    if (types.includes(exception.type)) {
      paise += Math.round(exception.amountAtRisk * 100)
    }
  }
  return paise / 100
}

/**
 * Fallback rule, used only when a UTR is unavailable on at least one side:
 * the amount must be within ₹1 and the credit must land inside the window.
 */
function isFallbackCandidate(
  settlement: SettlementRecord,
  credit: BankCredit
): boolean {
  // Two different UTRs mean two different transfers. (Equal UTRs were
  // already paired in the UTR pass.)
  if (settlement.utr !== null && credit.utr !== null) return false

  const difference = Math.abs(credit.amountPaise - settlement.amountPaise)
  const daysTaken = daysBetween(settlement.settlementDate, credit.date)
  return (
    difference <= AMOUNT_TOLERANCE_PAISE &&
    daysTaken >= 0 &&
    daysTaken <= SETTLEMENT_WINDOW_DAYS
  )
}

/** The engine itself, working on already-validated records. */
export function reconcileRecords(
  settlements: SettlementRecord[],
  credits: BankCredit[],
  statementEndDate: string
): ReconcileResult {
  const exceptions: Exception[] = []

  // Each settlement is counted once, however many exceptions point at it.
  let matchedCount = 0 // paired with one identified bank credit
  let cleanMatchCount = 0 // paired, and nothing wrong with the pair
  let pendingCount = 0 // no credit yet, still inside the window

  // Bank credits that have been explained: matched, flagged as a duplicate,
  // or listed as a candidate of an ambiguous match. Whatever is left at the
  // end is an orphan.
  const explained = new Set<BankCredit>()

  const settlementByUtr = new Map<string, SettlementRecord>()
  for (const settlement of settlements) {
    if (settlement.utr !== null) settlementByUtr.set(settlement.utr, settlement)
  }

  // --- Pass 1: duplicates --------------------------------------------------
  const creditsByUtr = new Map<string, BankCredit[]>()
  for (const credit of credits) {
    if (credit.utr === null) continue
    const group = creditsByUtr.get(credit.utr) ?? []
    group.push(credit)
    creditsByUtr.set(credit.utr, group)
  }

  const firstCreditByUtr = new Map<string, BankCredit>()
  const duplicatedUtrs = new Set<string>()
  // The duplicate exceptions raised for each first credit, so pass 3 can
  // link them to a settlement if that credit is matched by fallback.
  const duplicatesOfFirstCredit = new Map<BankCredit, Exception[]>()

  for (const [utr, group] of creditsByUtr) {
    // Earliest first. Array.sort is stable, so same-day credits keep file order.
    const byDate = [...group].sort((a, b) => daysBetween(b.date, a.date))
    const firstCredit = byDate[0]
    firstCreditByUtr.set(utr, firstCredit)

    // Null when no settlement carries this UTR. Pass 3 may fill it in later.
    const settlement = settlementByUtr.get(utr) ?? null
    const duplicates: Exception[] = []

    for (const extra of byDate.slice(1)) {
      const duplicate = makeException(
        "duplicate_credit",
        extra.amountPaise,
        settlement,
        extra
      )
      duplicates.push(duplicate)
      exceptions.push(duplicate)
      explained.add(extra)
      duplicatedUtrs.add(utr)
    }
    duplicatesOfFirstCredit.set(firstCredit, duplicates)
  }

  // --- Pass 2: exact UTR match ---------------------------------------------
  const unpaired: SettlementRecord[] = []

  for (const settlement of settlements) {
    const credit =
      settlement.utr === null ? undefined : firstCreditByUtr.get(settlement.utr)
    if (credit === undefined) {
      unpaired.push(settlement)
      continue
    }
    explained.add(credit)
    matchedCount++

    // Pass 1 has already reported any extra credits on this UTR.
    const hasDuplicate = duplicatedUtrs.has(credit.utr!)
    const amountException = checkAmount(settlement, credit)

    if (amountException) {
      // A wrong amount is always reported, even next to a duplicate: the
      // duplicate is about the extra credit, this is about the first one.
      // It outranks lateness; the exception keeps both dates, so a short
      // credit that was also late still shows how late it was.
      exceptions.push(amountException)
    } else if (hasDuplicate) {
      // Paid in full, plus a duplicate. The duplicate outranks lateness, so
      // nothing more is reported for this settlement.
    } else if (isLate(settlement, credit)) {
      // The money arrived in full, so the amount is zero.
      exceptions.push(makeException("late_settlement", 0, settlement, credit))
    } else {
      cleanMatchCount++
    }
  }

  // --- Pass 3: fallback match by amount and date ---------------------------
  // Candidates are worked out for every settlement before anything is
  // matched, so the result does not depend on the order of rows in the file.
  const freeCredits = credits.filter((credit) => !explained.has(credit))
  const candidatesBySettlement = new Map<SettlementRecord, BankCredit[]>()
  const claimsByCredit = new Map<BankCredit, number>()

  for (const settlement of unpaired) {
    const candidates = freeCredits.filter((credit) =>
      isFallbackCandidate(settlement, credit)
    )
    candidatesBySettlement.set(settlement, candidates)
    for (const credit of candidates) {
      claimsByCredit.set(credit, (claimsByCredit.get(credit) ?? 0) + 1)
    }
  }

  for (const settlement of unpaired) {
    const candidates = candidatesBySettlement.get(settlement) ?? []

    if (candidates.length === 0) {
      const daysCovered = daysBetween(
        settlement.settlementDate,
        statementEndDate
      )
      if (daysCovered > SETTLEMENT_WINDOW_DAYS) {
        exceptions.push(
          makeException(
            "missing_credit",
            settlement.amountPaise,
            settlement,
            null
          )
        )
      } else {
        // Pending: the statement ends before the window does, so the credit
        // may simply not have arrived yet. Counted, but not an exception.
        pendingCount++
      }
      continue
    }

    // Candidates of any settlement are never reported as orphans.
    for (const credit of candidates) explained.add(credit)

    // A safe match needs exactly one candidate that no other settlement wants.
    const isUnique =
      candidates.length === 1 && claimsByCredit.get(candidates[0]) === 1
    if (isUnique) {
      // The pair itself is always fine: the fallback rule requires the
      // amount to be within ₹1 and the date to be inside the window.
      matchedCount++

      // If the matched credit was the first of a repeated UTR, its duplicates
      // were raised in pass 1 without a settlement, because no settlement
      // carried that UTR. Now the settlement is known, so link them. This
      // only adds a reference after an unambiguous match: it never changes
      // which pairs are matched, so the result stays deterministic.
      const duplicates = duplicatesOfFirstCredit.get(candidates[0]) ?? []
      for (const duplicate of duplicates) {
        duplicate.settlementRef = settlement.settlementId
        duplicate.settlementDate = settlement.settlementDate
      }

      // Clean means no exception points at this settlement.
      if (duplicates.length === 0) cleanMatchCount++
    } else {
      const exception = makeException(
        "ambiguous_match",
        settlement.amountPaise,
        settlement,
        null
      )
      // List every credit it could be, earliest first (same-day credits
      // keep file order), so the UI can show them. bankRef stays null.
      exception.candidateBankRefs = [...candidates]
        .sort((a, b) => daysBetween(b.date, a.date))
        .map((credit) => credit.bankRef)
      exceptions.push(exception)
    }
  }

  // --- Pass 4: orphans -----------------------------------------------------
  for (const credit of credits) {
    if (!explained.has(credit)) {
      exceptions.push(
        makeException("orphan_credit", credit.amountPaise, null, credit)
      )
    }
  }

  // Rank for the dashboard: money category first, then the largest amount,
  // then id. Ids are unique, so the order is always the same.
  exceptions.sort(
    (a, b) =>
      CATEGORY_RANK[a.type] - CATEGORY_RANK[b.type] ||
      b.amountAtRisk - a.amountAtRisk ||
      (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
  )

  // Three separate totals, because they are different kinds of money and
  // adding them together would overstate what the merchant stands to lose.
  // Late settlements have an amount of zero and are in none of them.
  return {
    exceptions,
    summary: {
      totalSettlements: settlements.length,
      matchedCount,
      cleanMatchCount,
      pendingCount,
      exceptionCount: exceptions.length,
      // Money not received.
      totalAtRisk: totalOf(exceptions, ["missing_credit", "short_credit"]),
      // Money received that was not owed and may have to be returned. This
      // is a gross figure: a shortfall on the same settlement is not netted
      // off here, it is counted separately in totalAtRisk.
      totalOverReceived: totalOf(exceptions, [
        "duplicate_credit",
        "excess_credit",
      ]),
      // Could not be tied either way.
      totalUnverified: totalOf(exceptions, [
        "ambiguous_match",
        "orphan_credit",
      ]),
    },
  }
}

/** Options for reconcile(). Only tests need to change these. */
export interface ReconcileOptions {
  /** Defaults to MAX_EXCEPTIONS. */
  maxExceptions?: number
}

/**
 * Entry point. In order:
 *   1. Parse and validate both CSV files and the statement end date.
 *   2. Check the two files cover the same period (see period-guard.ts).
 *   3. Run the matching engine.
 *   4. Refuse the run if it has more exceptions than can be reviewed.
 *   5. Write an explanation on each exception, in `input.language`.
 *
 * Throws InputValidationError listing every problem if a check fails. The
 * result is never shortened: it is returned whole or not at all.
 */
export function reconcile(
  input: ReconcileInput,
  options: ReconcileOptions = {}
): ReconcileResult {
  const settlements = parseSettlementCsv(input.settlementCsv)
  const bank = parseBankCsv(input.bankCsv)
  const issues: InputIssue[] = [...settlements.issues, ...bank.issues]

  const statementEndDate = parseDate(input.statementEndDate)
  if (statementEndDate === null) {
    issues.push({
      source: "statementEndDate",
      row: null,
      column: null,
      message: `"${input.statementEndDate}" is not a valid date. Use YYYY-MM-DD or DD/MM/YYYY.`,
    })
  }

  if (statementEndDate === null || issues.length > 0) {
    throw new InputValidationError(issues)
  }

  const periodIssues = checkPeriods(
    settlements.records,
    bank.records,
    bank.period,
    statementEndDate
  )
  if (periodIssues.length > 0) throw new InputValidationError(periodIssues)

  const result = reconcileRecords(
    settlements.records,
    bank.records,
    statementEndDate
  )

  // Too many exceptions to review usually means the wrong files were paired.
  // Say so clearly instead of returning part of the list: a financial result
  // with rows quietly missing would be worse than no result.
  const maxExceptions = options.maxExceptions ?? MAX_EXCEPTIONS
  if (result.exceptions.length > maxExceptions) {
    const count = new Intl.NumberFormat("en-IN")
    throw new InputValidationError([
      {
        source: "settlementCsv",
        row: null,
        column: null,
        message: `This check found ${count.format(result.exceptions.length)} exceptions, more than the ${count.format(maxExceptions)} that can be reviewed in one run. Nothing was hidden or dropped. Please check that both files cover the same period, or split the report into shorter periods.`,
      },
    ])
  }

  // Explanations only describe what the engine decided. They read the
  // finished exceptions and never change a type, an amount or a reference.
  for (const exception of result.exceptions) {
    exception.explanation = explainException(exception, input.language)
  }

  return result
}
