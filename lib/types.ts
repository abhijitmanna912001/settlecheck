// The shared contract between the UI (Abhijit) and the backend (Garvit).
// Never change this file without telling both of us.

// ---------------------------------------------------------------------------
// Output contract
// ---------------------------------------------------------------------------

export const EXCEPTION_TYPES = [
  "missing_credit",
  "short_credit",
  "excess_credit",
  "duplicate_credit",
  "late_settlement",
  "orphan_credit",
  "ambiguous_match",
] as const

export type ExceptionType = (typeof EXCEPTION_TYPES)[number]

export type Language = "en" | "hinglish"

export interface Exception {
  /**
   * Stable and deterministic: `${type}:${ref}`. The ref is the bank ref for
   * duplicate_credit and orphan_credit, and the settlement ref for the rest.
   */
  id: string
  type: ExceptionType
  /**
   * The rupee amount (INR) this exception is about. Never negative. What it
   * means depends on the type:
   *   missing_credit    the full settlement amount, not received
   *   short_credit      the shortfall: settlement amount minus the credit
   *   excess_credit     the surplus: the credit minus the settlement amount
   *   duplicate_credit  the full amount of the extra credit
   *   orphan_credit     the full amount of the unexplained credit
   *   ambiguous_match   the full settlement amount, receipt not confirmed
   *   late_settlement   0, because the money arrived in full
   * Only missing and short are money not received. See ReconcileSummary.
   */
  amountAtRisk: number
  /** Settlement ID from the gateway file, or null for bank-only exceptions. */
  settlementRef: string | null
  /** Transaction ID from the bank file, or null when no single bank line applies. */
  bankRef: string | null
  /**
   * Only on ambiguous_match: the bank transaction IDs of every credit that
   * could be this settlement, earliest first. bankRef stays null.
   */
  candidateBankRefs?: string[]
  /** ISO date, YYYY-MM-DD. */
  settlementDate?: string
  /** ISO date, YYYY-MM-DD. */
  bankDate?: string
  /**
   * Plain-language explanation in the language of the run (ReconcileInput
   * .language), written by the fixed templates in lib/explanations.ts.
   * reconcile() always fills it in. It is null only on exceptions that come
   * straight from reconcileRecords(). To show the other language without a
   * new run, call explainException(exception, language).
   */
  explanation: string | null
}

export interface ReconcileSummary {
  /**
   * Number of rows in the settlement file. Every settlement is exactly one of:
   * matched, pending, missing or ambiguous.
   */
  totalSettlements: number
  /**
   * Settlements paired with one identified bank credit. Includes pairs that
   * have an exception: short, excess, late, or an extra duplicate credit.
   */
  matchedCount: number
  /** The part of matchedCount that has no exception at all. */
  cleanMatchCount: number
  /** Settlements with no credit yet, still inside the settlement window. */
  pendingCount: number
  /**
   * Same as exceptions.length. One settlement can have more than one
   * exception (for example a short credit plus a duplicate credit).
   */
  exceptionCount: number
  /** Money not received, in rupees: missing_credit + short_credit. */
  totalAtRisk: number
  /**
   * Money received beyond what was owed, which may have to be returned, in
   * rupees: duplicate_credit + excess_credit.
   *
   * This is a gross sum of those exception amounts, not the net overpayment.
   * Example: ₹10,000 owed and ₹9,000 credited twice gives totalAtRisk 1,000
   * (the first credit was short) and totalOverReceived 9,000 (the second
   * credit), while the net overpayment is 8,000. Do not add or subtract
   * these totals to present a single net figure.
   */
  totalOverReceived: number
  /**
   * Amounts that could not be tied either way and need a human look, in
   * rupees: ambiguous_match + orphan_credit.
   */
  totalUnverified: number
}

export interface ReconcileResult {
  /**
   * Ranked for the dashboard. First by money category: not received (missing,
   * short), then received extra (duplicate, excess), then unverified
   * (ambiguous, orphan), then late. Inside a category the largest amount
   * comes first, and equal amounts are ordered by id.
   */
  exceptions: Exception[]
  summary: ReconcileSummary
}

// ---------------------------------------------------------------------------
// Input types
// ---------------------------------------------------------------------------

export interface ReconcileInput {
  /** Raw text of the payment gateway settlement CSV. */
  settlementCsv: string
  /** Raw text of the bank statement CSV. */
  bankCsv: string
  /** Last date covered by the bank statement. YYYY-MM-DD or DD/MM/YYYY. */
  statementEndDate: string
  /** Language of the explanation written on each exception. */
  language: Language
}

/** One problem found while validating the input. Shown to the user as-is. */
export interface InputIssue {
  /** Which field of ReconcileInput the problem is in. */
  source: "settlementCsv" | "bankCsv" | "statementEndDate"
  /** Row number as a spreadsheet shows it (header is row 1). Null for file-level problems. */
  row: number | null
  /** Column name, or null when the problem is about the whole row or file. */
  column: string | null
  message: string
}

/** One validated row of the settlement CSV. */
export interface SettlementRecord {
  settlementId: string
  /** Upper-cased UTR, or null when the gateway did not provide one. */
  utr: string | null
  /** ISO date, YYYY-MM-DD. */
  settlementDate: string
  /** Amount in paise. Integers keep the ₹1 tolerance check exact. */
  amountPaise: number
}

/** One validated credit row of the bank statement CSV. Debits are dropped. */
export interface BankCredit {
  bankRef: string
  /** Upper-cased UTR, or null when the bank line does not carry one. */
  utr: string | null
  /** ISO date, YYYY-MM-DD. */
  date: string
  narration: string
  /** Amount in paise. */
  amountPaise: number
}
