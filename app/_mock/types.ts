// TEMPORARY: mirrors the contract in CLAUDE.md until lib/types.ts exists.
// When it does, delete this file and replace imports of "@/app/_mock/types"
// with "@/lib/types". Do not add fields here that the contract doesn't have.

export type ExceptionType =
  | "missing_credit"
  | "short_credit"
  | "excess_credit"
  | "duplicate_credit"
  | "late_settlement"
  | "orphan_credit"
  | "ambiguous_match"

export type Language = "en" | "hinglish"

export type Exception = {
  id: string
  type: ExceptionType
  amountAtRisk: number // rupees, not paise
  settlementRef: string | null
  bankRef: string | null
  settlementDate?: string
  bankDate?: string
  explanation: string | null
}

export type ReconcileResult = {
  exceptions: Exception[]
  summary: {
    totalSettlements: number
    matchedCount: number
    exceptionCount: number
    totalAtRisk: number
  }
}
