// Saves a finished reconciliation run to the database.
//
// This file only copies what the engine decided. It never changes a type, an
// amount, a reference or the order of the exceptions, and it never touches
// the result object it is given.
//
// Saving is best-effort: the merchant's result must not depend on it. See
// trySaveRun() at the bottom, which is what the upload action calls.

import { parseDate } from "./csv"
import type {
  Exception,
  ExceptionType,
  Language,
  ReconcileResult,
} from "./types"

/** How long an upload may wait for the database before giving up on saving. */
export const SAVE_TIMEOUT_MS = 5000

/** What a run was run with. Stored next to the result. */
export interface RunInput {
  /** As the user gave it: YYYY-MM-DD or DD/MM/YYYY. */
  statementEndDate: string
  /** Language of the explanations in the result. */
  language: Language
}

/** One row of reconciliation_exceptions, without the run id. */
export interface ExceptionRecord {
  exceptionId: string
  position: number
  type: ExceptionType
  amountAtRiskPaise: bigint
  settlementRef: string | null
  bankRef: string | null
  candidateBankRefs: string[]
  settlementDate: Date | null
  bankDate: Date | null
  explanation: string | null
}

/**
 * One row of reconciliation_runs together with all of its exceptions, in the
 * shape of a single nested Prisma create. Money is in whole paise.
 */
export interface RunRecord {
  statementEndDate: Date
  language: Language
  totalSettlements: number
  matchedCount: number
  cleanMatchCount: number
  pendingCount: number
  exceptionCount: number
  totalAtRiskPaise: bigint
  totalOverReceivedPaise: bigint
  totalUnverifiedPaise: bigint
  exceptions: { createMany: { data: ExceptionRecord[] } }
}

/** Writes one RunRecord. The real one talks to Neon; tests pass a fake. */
export type RunWriter = (record: RunRecord) => Promise<void>

/** Options for saveRun() and trySaveRun(). Only tests need to change these. */
export interface SaveOptions {
  /** Defaults to the real database. */
  write?: RunWriter
  /** Defaults to SAVE_TIMEOUT_MS. Used by trySaveRun() only. */
  timeoutMs?: number
}

// ---------------------------------------------------------------------------
// Converting values
// ---------------------------------------------------------------------------

/**
 * Rupees to whole paise. The engine works in integer paise and divides by 100
 * at the very end, so multiplying by 100 and rounding gives back exactly the
 * number it started from (the engine does the same in its own totals).
 *
 * Refuses anything that is not a sane amount. A wrong figure in the database
 * is worse than a run that was not saved.
 */
function toPaise(rupees: number, field: string): bigint {
  const paise = Math.round(rupees * 100)
  if (!Number.isSafeInteger(paise) || paise < 0) {
    throw new Error(`Cannot save the run: ${field} is not a valid amount.`)
  }
  return BigInt(paise)
}

/** YYYY-MM-DD to a Date at midnight UTC, which is how a DATE column is sent. */
function toDate(isoDate: string): Date {
  return new Date(`${isoDate}T00:00:00.000Z`)
}

function toExceptionRecord(
  exception: Exception,
  position: number
): ExceptionRecord {
  return {
    exceptionId: exception.id,
    // The index in the engine's ranked list. Stored so the order survives.
    position,
    type: exception.type,
    amountAtRiskPaise: toPaise(
      exception.amountAtRisk,
      `amountAtRisk of ${exception.id}`
    ),
    settlementRef: exception.settlementRef,
    bankRef: exception.bankRef,
    // A copy, so the saved record never shares an array with the result.
    candidateBankRefs: [...(exception.candidateBankRefs ?? [])],
    settlementDate: exception.settlementDate
      ? toDate(exception.settlementDate)
      : null,
    bankDate: exception.bankDate ? toDate(exception.bankDate) : null,
    explanation: exception.explanation,
  }
}

/**
 * Turns a result into the one record that is written. A pure function: same
 * input, same output, nothing read from or sent anywhere.
 */
export function toRunRecord(
  result: ReconcileResult,
  input: RunInput
): RunRecord {
  // reconcile() has already accepted this date, so null means a caller bug.
  const statementEndDate = parseDate(input.statementEndDate)
  if (statementEndDate === null) {
    throw new Error("Cannot save the run: the statement end date is not valid.")
  }

  const { summary } = result
  return {
    statementEndDate: toDate(statementEndDate),
    language: input.language,
    totalSettlements: summary.totalSettlements,
    matchedCount: summary.matchedCount,
    cleanMatchCount: summary.cleanMatchCount,
    pendingCount: summary.pendingCount,
    exceptionCount: summary.exceptionCount,
    // Three separate totals, exactly as the engine reports them. Never netted.
    totalAtRiskPaise: toPaise(summary.totalAtRisk, "totalAtRisk"),
    totalOverReceivedPaise: toPaise(
      summary.totalOverReceived,
      "totalOverReceived"
    ),
    totalUnverifiedPaise: toPaise(summary.totalUnverified, "totalUnverified"),
    exceptions: {
      createMany: { data: result.exceptions.map(toExceptionRecord) },
    },
  }
}

// ---------------------------------------------------------------------------
// Writing
// ---------------------------------------------------------------------------

/**
 * The real writer. One Prisma create with the exceptions nested inside it,
 * which Prisma runs in a single transaction: the run and all of its
 * exceptions are saved together, or nothing is.
 *
 * lib/prisma.ts is loaded here, not at the top of the file, so the tests
 * (plain Node, with a fake writer) never load the Prisma Client. Passing
 * `record` as `data` is also what keeps this file honest: the typecheck fails
 * if RunRecord ever stops matching prisma/schema.prisma.
 */
async function writeToDatabase(record: RunRecord): Promise<void> {
  const { getPrisma } = await import("./prisma")
  // `select` keeps the reply to the new id. Without it Prisma would send the
  // whole row back, BigInt totals included, for nothing.
  await getPrisma().reconciliationRun.create({
    data: record,
    select: { id: true },
  })
}

/**
 * Saves one run with all of its exceptions, atomically. Throws if the result
 * cannot be converted or the database refuses the write.
 *
 * Returns nothing on purpose. No BigInt and no database row leaves this file,
 * so nothing here can reach JSON or a Client Component.
 */
export async function saveRun(
  result: ReconcileResult,
  input: RunInput,
  options: SaveOptions = {}
): Promise<void> {
  const write = options.write ?? writeToDatabase
  await write(toRunRecord(result, input))
}

// ---------------------------------------------------------------------------
// Failing safely
// ---------------------------------------------------------------------------

/**
 * A short, safe description of an error for the server log.
 *
 * The error object itself is never logged. A database error can carry the
 * connection string or the host name, and a Prisma validation error prints
 * the whole query, which here means the merchant's references and amounts.
 * Only the error's name, its Prisma code and the last line of its message
 * are kept, with anything that looks like a connection string blanked out.
 */
export function describeSaveError(error: unknown): string {
  if (!(error instanceof Error)) return "unknown error"

  const code = (error as { code?: unknown }).code
  const lines = error.message
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "")
  const lastLine = (lines[lines.length - 1] ?? "")
    .replace(/\b[a-z][a-z0-9+.-]*:\/\/\S+/gi, "[redacted url]")
    .replace(/\b[\w.-]+\.neon\.tech\b/gi, "[redacted host]")
    // Postgres names the login in errors such as: password authentication
    // failed for user "someone".
    .replace(/\b(user|role)\s+["'`][^"'`]*["'`]/gi, "$1 [redacted]")
    .slice(0, 300)

  const label = typeof code === "string" ? `${error.name} ${code}` : error.name
  return lastLine === "" ? label : `${label}: ${lastLine}`
}

/**
 * Saves a run, but never throws and never waits longer than the timeout.
 * Returns true if the run was saved.
 *
 * This is what the upload action calls. The reconciliation has already
 * succeeded by then, so a database that is down, slow or misconfigured must
 * cost the merchant nothing: the failure goes to the server log and the
 * result is returned as usual.
 */
export async function trySaveRun(
  result: ReconcileResult,
  input: RunInput,
  options: SaveOptions = {}
): Promise<boolean> {
  const timeoutMs = options.timeoutMs ?? SAVE_TIMEOUT_MS
  let timer: ReturnType<typeof setTimeout> | undefined

  try {
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(
        () => reject(new Error(`Timed out after ${timeoutMs} ms.`)),
        timeoutMs
      )
    })
    // Whichever finishes first wins. If the timeout wins, the write is left
    // to finish or fail by itself. It is one transaction, so the run is
    // still either saved whole or not at all.
    await Promise.race([saveRun(result, input, options), timeout])
    return true
  } catch (error) {
    console.error(`Run was not saved: ${describeSaveError(error)}`)
    return false
  } finally {
    clearTimeout(timer)
  }
}
