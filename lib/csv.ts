// CSV parsing and validation for the two uploaded files.
// No dependencies: the tokenizer below is a small state machine.
//
// Settlement CSV columns: settlement_id, settlement_date, amount, utr (optional)
// Bank CSV columns:       txn_id, txn_date, amount, utr / narration / type (optional)
// Extra columns are ignored. Header names are case-insensitive.

import type { BankCredit, InputIssue, SettlementRecord } from "./types"

/** Thrown when the input cannot be reconciled. `issues` lists every problem. */
export class InputValidationError extends Error {
  issues: InputIssue[]

  constructor(issues: InputIssue[]) {
    const first = issues[0]
    const where = [
      first.source,
      first.row === null ? null : `row ${first.row}`,
      first.column === null ? null : `column "${first.column}"`,
    ]
      .filter(Boolean)
      .join(", ")
    super(
      `${issues.length} problem(s) in the input. First: ${where}: ${first.message}`
    )
    this.name = "InputValidationError"
    this.issues = issues
  }
}

// ---------------------------------------------------------------------------
// Step 1: split raw text into rows of cells
// ---------------------------------------------------------------------------

/**
 * Splits CSV text into rows of cells. Handles quoted fields, commas and line
 * breaks inside quotes, escaped quotes (""), CRLF line endings and a BOM.
 * Throws a plain Error if a quoted field is never closed.
 */
export function splitCsv(text: string): string[][] {
  const input = text.replace(/^\uFEFF/, "")
  const rows: string[][] = []
  let row: string[] = []
  let field = ""
  let inQuotes = false

  for (let i = 0; i < input.length; i++) {
    const ch = input[i]

    if (inQuotes) {
      if (ch !== '"') {
        field += ch
      } else if (input[i + 1] === '"') {
        field += '"' // "" inside quotes is one literal quote
        i++
      } else {
        inQuotes = false
      }
    } else if (ch === '"') {
      inQuotes = true
    } else if (ch === ",") {
      row.push(field)
      field = ""
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && input[i + 1] === "\n") i++
      row.push(field)
      rows.push(row)
      row = []
      field = ""
    } else {
      field += ch
    }
  }

  if (inQuotes) {
    throw new Error(
      'A quoted field is never closed. Check for a stray " character.'
    )
  }
  // Last row when the file does not end with a line break.
  if (field !== "" || row.length > 0) {
    row.push(field)
    rows.push(row)
  }
  return rows
}

// ---------------------------------------------------------------------------
// Step 2: turn rows into objects keyed by header name
// ---------------------------------------------------------------------------

interface TableRow {
  /** Row number as a spreadsheet shows it. The header is row 1. */
  rowNumber: number
  values: Record<string, string>
}

function readTable(
  text: string,
  source: InputIssue["source"],
  requiredColumns: string[],
  issues: InputIssue[]
): TableRow[] {
  const fileIssue = (message: string) =>
    issues.push({ source, row: null, column: null, message })

  let rows: string[][]
  try {
    rows = splitCsv(text)
  } catch (error) {
    fileIssue((error as Error).message)
    return []
  }

  const isBlank = (cells: string[]) => cells.every((cell) => cell.trim() === "")
  const headerIndex = rows.findIndex((cells) => !isBlank(cells))
  if (headerIndex === -1) {
    fileIssue("The file is empty.")
    return []
  }

  const headers = rows[headerIndex].map((name) => name.trim().toLowerCase())
  const missing = requiredColumns.filter((name) => !headers.includes(name))
  if (missing.length > 0) {
    fileIssue(
      `Missing required column(s): ${missing.join(", ")}. Found: ${headers.join(", ")}.`
    )
    return []
  }

  const table: TableRow[] = []
  for (let i = headerIndex + 1; i < rows.length; i++) {
    const cells = rows[i]
    if (isBlank(cells)) continue

    const rowNumber = i + 1
    if (cells.length !== headers.length) {
      issues.push({
        source,
        row: rowNumber,
        column: null,
        message: `Expected ${headers.length} columns but found ${cells.length}. A value containing a comma must be wrapped in double quotes.`,
      })
      continue
    }

    const values: Record<string, string> = {}
    headers.forEach((name, index) => {
      values[name] = cells[index].trim()
    })
    table.push({ rowNumber, values })
  }
  return table
}

// ---------------------------------------------------------------------------
// Step 3: validate single values
// ---------------------------------------------------------------------------

/**
 * Accepts YYYY-MM-DD, DD/MM/YYYY and DD-MM-YYYY. Returns YYYY-MM-DD, or null
 * if the text is not a real calendar date (for example 31/02/2026).
 */
export function parseDate(value: string): string | null {
  const text = value.trim()
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text)
  const indian = /^(\d{2})[/-](\d{2})[/-](\d{4})$/.exec(text)

  let year: number, month: number, day: number
  if (iso) {
    ;[year, month, day] = [Number(iso[1]), Number(iso[2]), Number(iso[3])]
  } else if (indian) {
    ;[day, month, year] = [
      Number(indian[1]),
      Number(indian[2]),
      Number(indian[3]),
    ]
  } else {
    return null
  }

  // Date.UTC rolls 31 Feb over into March, so check it round-trips.
  const date = new Date(Date.UTC(year, month - 1, day))
  const isReal =
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  if (!isReal) return null

  const pad = (n: number) => String(n).padStart(2, "0")
  return `${year}-${pad(month)}-${pad(day)}`
}

const MS_PER_DAY = 24 * 60 * 60 * 1000

/** Whole calendar days from one ISO date to another. Negative if `to` is earlier. */
export function daysBetween(from: string, to: string): number {
  const fromMs = Date.parse(`${from}T00:00:00Z`)
  const toMs = Date.parse(`${to}T00:00:00Z`)
  return Math.round((toMs - fromMs) / MS_PER_DAY)
}

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
]

/** Turns an ISO date into text for messages: 2026-11-05 becomes "5 Nov 2026". */
export function formatDisplayDate(isoDate: string): string {
  const [year, month, day] = isoDate.split("-").map(Number)
  return `${day} ${MONTHS[month - 1]} ${year}`
}

/** The first and last date in a file, as ISO dates. */
export interface DateRange {
  from: string
  to: string
}

/**
 * Parses a rupee amount such as "1,24,500.00", "₹999" or "48250.5" into
 * paise. Returns null for anything else: negatives, text, or more than two
 * decimal places.
 */
export function parseAmountToPaise(value: string): number | null {
  const cleaned = value.replace(/[₹,\s]/g, "")
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(cleaned)
  if (!match) return null

  const rupees = Number(match[1])
  const paise = Number((match[2] ?? "").padEnd(2, "0"))
  return rupees * 100 + paise
}

const DATE_HELP = "Use YYYY-MM-DD or DD/MM/YYYY."
const AMOUNT_HELP =
  "Use a positive rupee amount with at most two decimals, for example 48250.50."

/** Reads and validates a date cell. Reports an issue and returns null if bad. */
function readDate(
  row: TableRow,
  source: InputIssue["source"],
  column: string,
  issues: InputIssue[]
): string | null {
  const raw = row.values[column]
  const date = parseDate(raw)
  if (date === null) {
    const message =
      raw === ""
        ? `Date is missing. ${DATE_HELP}`
        : `"${raw}" is not a valid date. ${DATE_HELP}`
    issues.push({ source, row: row.rowNumber, column, message })
  }
  return date
}

/**
 * Reads and validates the amount cell: a positive rupee amount. Reports an
 * issue and returns null if bad.
 */
function readAmount(
  row: TableRow,
  source: InputIssue["source"],
  issues: InputIssue[]
): number | null {
  const raw = row.values.amount
  const amountPaise = parseAmountToPaise(raw)

  let message: string | null = null
  if (raw === "") message = `Amount is missing. ${AMOUNT_HELP}`
  else if (amountPaise === null)
    message = `"${raw}" is not a valid amount. ${AMOUNT_HELP}`
  else if (amountPaise === 0) message = "Amount must be greater than zero."

  if (message !== null) {
    issues.push({ source, row: row.rowNumber, column: "amount", message })
    return null
  }
  return amountPaise
}

/** Reports a value that already appeared on an earlier row. */
function checkUnique(
  seen: Map<string, number>,
  value: string,
  row: TableRow,
  source: InputIssue["source"],
  column: string,
  issues: InputIssue[]
): boolean {
  const firstRow = seen.get(value)
  if (firstRow === undefined) {
    seen.set(value, row.rowNumber)
    return true
  }
  issues.push({
    source,
    row: row.rowNumber,
    column,
    message: `"${value}" already appears on row ${firstRow}. Each ${column} must be unique.`,
  })
  return false
}

/** Empty UTR cells become null. UTRs are compared in upper case. */
function readUtr(row: TableRow): string | null {
  const utr = (row.values.utr ?? "").toUpperCase()
  return utr === "" ? null : utr
}

// ---------------------------------------------------------------------------
// Step 4: the two file parsers
// ---------------------------------------------------------------------------

export function parseSettlementCsv(text: string): {
  records: SettlementRecord[]
  issues: InputIssue[]
} {
  const source = "settlementCsv"
  const issues: InputIssue[] = []
  const records: SettlementRecord[] = []
  const seenIds = new Map<string, number>()
  const seenUtrs = new Map<string, number>()

  const table = readTable(
    text,
    source,
    ["settlement_id", "settlement_date", "amount"],
    issues
  )

  for (const row of table) {
    const issuesBefore = issues.length

    const settlementId = row.values.settlement_id
    if (settlementId === "") {
      issues.push({
        source,
        row: row.rowNumber,
        column: "settlement_id",
        message: "Settlement ID is missing.",
      })
    } else {
      checkUnique(seenIds, settlementId, row, source, "settlement_id", issues)
    }

    // One settlement is one bank transfer, so a UTR cannot repeat here.
    const utr = readUtr(row)
    if (utr !== null) checkUnique(seenUtrs, utr, row, source, "utr", issues)

    const settlementDate = readDate(row, source, "settlement_date", issues)
    const amountPaise = readAmount(row, source, issues)

    // Keep the row only if nothing on it was reported.
    if (
      settlementDate !== null &&
      amountPaise !== null &&
      issues.length === issuesBefore
    ) {
      records.push({ settlementId, utr, settlementDate, amountPaise })
    }
  }

  return { records, issues }
}

export function parseBankCsv(text: string): {
  records: BankCredit[]
  issues: InputIssue[]
  /**
   * First and last transaction date in the file, counting debits too: a
   * statement covers a period whatever direction the money moved. Null when
   * the file has no dated rows.
   */
  period: DateRange | null
} {
  const source = "bankCsv"
  const issues: InputIssue[] = []
  const records: BankCredit[] = []
  const seenIds = new Map<string, number>()
  // The date of every row, debits included, to work out the period.
  const allDates: string[] = []

  const table = readTable(
    text,
    source,
    ["txn_id", "txn_date", "amount"],
    issues
  )

  for (const row of table) {
    const issuesBefore = issues.length

    const bankRef = row.values.txn_id
    if (bankRef === "") {
      issues.push({
        source,
        row: row.rowNumber,
        column: "txn_id",
        message: "Transaction ID is missing.",
      })
    } else {
      checkUnique(seenIds, bankRef, row, source, "txn_id", issues)
    }

    // "type" is optional. An empty cell means a credit. Anything other than
    // CR or DR is rejected, never guessed.
    const type = (row.values.type ?? "").toUpperCase() || "CR"
    if (type !== "CR" && type !== "DR") {
      issues.push({
        source,
        row: row.rowNumber,
        column: "type",
        message: `"${row.values.type}" is not a valid type. Use CR for credits or DR for debits.`,
      })
    }

    const date = readDate(row, source, "txn_date", issues)
    if (date !== null) allDates.push(date)

    // Debit rule (intentional): an explicit DR row is left out of
    // reconciliation, because only money coming in can settle a payout.
    //   Still enforced: column count, transaction ID present and unique,
    //                   type is CR or DR, date is valid.
    //   Not checked:    the amount. Banks often write debits as negative or
    //                   bracketed numbers, and a debit's amount is never used.
    if (type === "DR") continue

    const amountPaise = readAmount(row, source, issues)

    // Keep the row only if nothing on it was reported.
    if (
      date !== null &&
      amountPaise !== null &&
      issues.length === issuesBefore
    ) {
      records.push({
        bankRef,
        utr: readUtr(row),
        date,
        narration: row.values.narration ?? "",
        amountPaise,
      })
    }
  }

  // ISO dates sort correctly as plain text.
  allDates.sort()
  const period =
    allDates.length === 0
      ? null
      : { from: allDates[0], to: allDates[allDates.length - 1] }

  return { records, issues, period }
}
