// Tests for the CSV parser and the reconciliation engine.
// Uses Node's built-in test runner, so there is nothing to install.
//
// Run from the project root in PowerShell. The first command compiles both
// test files to a temp folder outside the repo, the second runs them:
//   npx tsc lib/reconciliation.test.ts lib/demo-readiness.test.ts --outDir $env:TEMP\settlecheck-tests --module commonjs --target es2022 --moduleResolution node10 --esModuleInterop --skipLibCheck --types node
//   node --test $env:TEMP\settlecheck-tests\reconciliation.test.js $env:TEMP\settlecheck-tests\demo-readiness.test.js

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, test } from "node:test"

import {
  InputValidationError,
  parseAmountToPaise,
  parseBankCsv,
  parseDate,
  parseSettlementCsv,
  splitCsv,
} from "./csv"
import { reconcile } from "./reconciliation"
import type { ReconcileResult } from "./types"

// --- helpers ----------------------------------------------------------------

const SETTLEMENT_HEADER = "settlement_id,settlement_date,amount,utr"
const BANK_HEADER = "txn_id,txn_date,narration,utr,type,amount"

/** Runs the engine on inline rows. The statement ends on 30 Nov by default. */
function run(
  settlementRows: string[],
  bankRows: string[],
  statementEndDate = "2026-11-30"
): ReconcileResult {
  return reconcile({
    settlementCsv: [SETTLEMENT_HEADER, ...settlementRows].join("\n"),
    bankCsv: [BANK_HEADER, ...bankRows].join("\n"),
    statementEndDate,
    language: "en",
  })
}

/** A compact view of the exceptions: "type:settlementRef:bankRef:amount". */
function shape(result: ReconcileResult): string[] {
  return result.exceptions.map(
    (e) => `${e.type}:${e.settlementRef}:${e.bankRef}:${e.amountAtRisk}`
  )
}

function issuesOf(action: () => unknown): InputValidationError["issues"] {
  try {
    action()
  } catch (error) {
    assert.ok(error instanceof InputValidationError)
    return error.issues
  }
  assert.fail("Expected an InputValidationError")
}

// --- sample dataset ---------------------------------------------------------

describe("sample dataset", () => {
  const dataDir = join(process.cwd(), "data")
  const metadata = JSON.parse(
    readFileSync(join(dataDir, "sample-metadata.json"), "utf8")
  )
  const input = {
    settlementCsv: readFileSync(join(dataDir, metadata.settlementFile), "utf8"),
    bankCsv: readFileSync(join(dataDir, metadata.bankFile), "utf8"),
    statementEndDate: metadata.statementEndDate as string,
    language: "en" as const,
  }
  const result = reconcile(input)

  test("summary matches the metadata", () => {
    assert.deepEqual(result.summary, metadata.expectedSummary)
  })

  test("exceptions match the metadata, in ranked order", () => {
    // Compare only the fields the engine produces (the metadata also has notes).
    const pick = (e: Record<string, unknown>) => ({
      type: e.type,
      settlementRef: e.settlementRef,
      bankRef: e.bankRef,
      amountAtRisk: e.amountAtRisk,
    })
    assert.deepEqual(
      result.exceptions.map((e) => pick({ ...e })),
      metadata.expectedExceptions.map(pick)
    )
  })

  test("contains every one of the seven exception types", () => {
    const types = new Set(result.exceptions.map((e) => e.type))
    assert.equal(types.size, 7)
  })

  test("the pending settlement is not an exception", () => {
    const pending = "setl_RhD2x5AhRy42Pq"
    assert.ok(result.exceptions.every((e) => e.settlementRef !== pending))
  })

  test("ambiguous candidates are not reported as orphans", () => {
    const orphans = result.exceptions.filter((e) => e.type === "orphan_credit")
    assert.deepEqual(
      orphans.map((e) => e.bankRef),
      ["S40226635"]
    )
  })

  test("the ambiguous match lists its candidate bank refs", () => {
    const expected = metadata.expectedExceptions.find(
      (e: { type: string }) => e.type === "ambiguous_match"
    )
    const actual = result.exceptions.find((e) => e.type === "ambiguous_match")
    assert.deepEqual(actual?.candidateBankRefs, expected.candidateBankRefs)
    assert.deepEqual(actual?.candidateBankRefs, ["S40205990", "S40213347"])
    assert.equal(actual?.bankRef, null)
  })

  test("every settlement is counted exactly once", () => {
    const { summary, exceptions } = result
    const count = (type: string) =>
      exceptions.filter((e) => e.type === type).length
    assert.equal(
      summary.matchedCount +
        summary.pendingCount +
        count("missing_credit") +
        count("ambiguous_match"),
      summary.totalSettlements
    )
  })

  test("ids are unique and every exception has an explanation", () => {
    const ids = new Set(result.exceptions.map((e) => e.id))
    assert.equal(ids.size, result.exceptions.length)
    // reconcile() fills in the explanation. See demo-readiness.test.ts for
    // the tests of the explanation text itself.
    for (const exception of result.exceptions) {
      assert.equal(typeof exception.explanation, "string")
      assert.notEqual(exception.explanation, "")
    }
  })

  test("is deterministic: same input, same output", () => {
    assert.deepEqual(reconcile(input), result)
  })
})

// --- the ₹1 tolerance -------------------------------------------------------

describe("amount tolerance of ₹1", () => {
  const settlement = "S1,2026-11-10,1000.00,UTR1"
  const credit = (amount: string) => `B1,2026-11-11,,UTR1,CR,${amount}`

  test("exactly ₹1 short is a clean match", () => {
    const result = run([settlement], [credit("999.00")])
    assert.deepEqual(shape(result), [])
    assert.equal(result.summary.matchedCount, 1)
    assert.equal(result.summary.cleanMatchCount, 1)
  })

  test("₹1.01 short is a short credit: matched, but not clean", () => {
    const result = run([settlement], [credit("998.99")])
    assert.deepEqual(shape(result), ["short_credit:S1:B1:1.01"])
    assert.equal(result.summary.matchedCount, 1)
    assert.equal(result.summary.cleanMatchCount, 0)
    assert.equal(result.summary.totalAtRisk, 1.01)
  })

  test("exactly ₹1 over is a clean match", () => {
    assert.deepEqual(shape(run([settlement], [credit("1001.00")])), [])
  })

  test("₹1.01 over is an excess credit", () => {
    const result = run([settlement], [credit("1001.01")])
    assert.deepEqual(shape(result), ["excess_credit:S1:B1:1.01"])
  })

  test("is exact where floating point is not (1000.10 - 999.10)", () => {
    const result = run(
      ["S1,2026-11-10,1000.10,UTR1"],
      ["B1,2026-11-11,,UTR1,CR,999.10"]
    )
    assert.deepEqual(shape(result), [])
  })
})

// --- the 2-day window -------------------------------------------------------

describe("settlement window of 2 days", () => {
  const settlement = "S1,2026-11-10,1000.00,UTR1"

  test("credit on day 2 is on time", () => {
    const result = run([settlement], ["B1,2026-11-12,,UTR1,CR,1000.00"])
    assert.deepEqual(shape(result), [])
  })

  test("credit on day 3 is a late settlement with nothing at risk", () => {
    const result = run([settlement], ["B1,2026-11-13,,UTR1,CR,1000.00"])
    assert.deepEqual(shape(result), ["late_settlement:S1:B1:0"])
    assert.equal(result.exceptions[0].settlementDate, "2026-11-10")
    assert.equal(result.exceptions[0].bankDate, "2026-11-13")
    // Matched but not clean, and it adds nothing to any of the three totals.
    assert.deepEqual(result.summary, {
      totalSettlements: 1,
      matchedCount: 1,
      cleanMatchCount: 0,
      pendingCount: 0,
      exceptionCount: 1,
      totalAtRisk: 0,
      totalOverReceived: 0,
      totalUnverified: 0,
    })
  })

  test("the window crosses a month end correctly", () => {
    const result = run(
      ["S1,2026-10-30,1000.00,UTR1"],
      ["B1,2026-11-01,,UTR1,CR,1000.00"]
    )
    assert.deepEqual(shape(result), [])
  })

  test("no credit, statement ends on day 2: pending, not an exception", () => {
    const result = run([settlement], [], "2026-11-12")
    assert.deepEqual(shape(result), [])
    assert.deepEqual(result.summary, {
      totalSettlements: 1,
      matchedCount: 0,
      cleanMatchCount: 0,
      pendingCount: 1,
      exceptionCount: 0,
      totalAtRisk: 0,
      totalOverReceived: 0,
      totalUnverified: 0,
    })
  })

  test("no credit, statement ends on day 3: missing credit", () => {
    const result = run([settlement], [], "2026-11-13")
    assert.deepEqual(shape(result), ["missing_credit:S1:null:1000"])
  })
})

// --- fallback matching ------------------------------------------------------

describe("fallback matching without a UTR", () => {
  const settlement = "S1,2026-11-10,1000.00,"

  test("exactly one candidate is a clean match", () => {
    const result = run([settlement], ["B1,2026-11-11,,,CR,1000.50"])
    assert.deepEqual(shape(result), [])
    assert.equal(result.summary.matchedCount, 1)
    assert.equal(result.summary.cleanMatchCount, 1)
  })

  test("also works when only the bank line lacks the UTR", () => {
    const result = run(
      ["S1,2026-11-10,1000.00,UTR1"],
      ["B1,2026-11-11,,,CR,1000.00"]
    )
    assert.deepEqual(shape(result), [])
  })

  test("two candidates are ambiguous, never missing or orphan", () => {
    const result = run(
      [settlement],
      ["B1,2026-11-11,,,CR,1000.00", "B2,2026-11-12,,,CR,999.50"]
    )
    assert.deepEqual(shape(result), ["ambiguous_match:S1:null:1000"])
    assert.equal(result.summary.matchedCount, 0)
    assert.equal(result.summary.totalUnverified, 1000)
  })

  test("an ambiguous match lists its candidates, earliest first", () => {
    // B2 comes first in the file but B1 is dated earlier.
    const result = run(
      [settlement],
      ["B2,2026-11-12,,,CR,1000.00", "B1,2026-11-11,,,CR,1000.00"]
    )
    assert.equal(result.exceptions.length, 1)
    assert.equal(result.exceptions[0].type, "ambiguous_match")
    assert.equal(result.exceptions[0].bankRef, null)
    assert.deepEqual(result.exceptions[0].candidateBankRefs, ["B1", "B2"])
  })

  test("two settlements wanting one credit are both ambiguous", () => {
    const result = run(
      [settlement, "S2,2026-11-10,1000.00,"],
      ["B1,2026-11-11,,,CR,1000.00"]
    )
    assert.deepEqual(shape(result), [
      "ambiguous_match:S1:null:1000",
      "ambiguous_match:S2:null:1000",
    ])
    // Both point at the same credit, so the UI can group them.
    assert.deepEqual(result.exceptions[0].candidateBankRefs, ["B1"])
    assert.deepEqual(result.exceptions[1].candidateBankRefs, ["B1"])
  })

  test("candidateBankRefs is set only on ambiguous matches", () => {
    // One of each other type: missing, short, excess, late, duplicate, orphan.
    const result = run(
      [
        "S1,2026-11-10,1000.00,UTR1",
        "S2,2026-11-10,1000.00,UTR2",
        "S3,2026-11-10,1000.00,UTR3",
        "S4,2026-11-10,1000.00,UTR4",
        "S5,2026-11-10,1000.00,UTR5",
      ],
      [
        "B2,2026-11-11,,UTR2,CR,900.00",
        "B3,2026-11-11,,UTR3,CR,1100.00",
        "B4,2026-11-20,,UTR4,CR,1000.00",
        "B5,2026-11-11,,UTR5,CR,1000.00",
        "B6,2026-11-12,,UTR5,CR,1000.00",
        "B7,2026-11-11,,UTR9,CR,250.00",
      ]
    )
    assert.equal(result.exceptions.length, 6)
    for (const exception of result.exceptions) {
      assert.equal("candidateBankRefs" in exception, false)
    }
  })

  test("the result does not depend on row order", () => {
    const rows = [settlement, "S2,2026-11-10,1000.00,"]
    const credits = ["B1,2026-11-11,,,CR,1000.00"]
    assert.deepEqual(run(rows, credits), run([...rows].reverse(), credits))
  })

  test("amount off by ₹1.01 is not a candidate", () => {
    const result = run([settlement], ["B1,2026-11-11,,,CR,998.99"])
    assert.deepEqual(shape(result), [
      "missing_credit:S1:null:1000",
      "orphan_credit:null:B1:998.99",
    ])
  })

  test("credit on day 3 is not a candidate", () => {
    const result = run([settlement], ["B1,2026-11-13,,,CR,1000.00"])
    assert.deepEqual(shape(result), [
      "missing_credit:S1:null:1000",
      "orphan_credit:null:B1:1000",
    ])
  })

  test("credit dated before the settlement is not a candidate", () => {
    const result = run([settlement], ["B1,2026-11-09,,,CR,1000.00"])
    assert.deepEqual(shape(result), [
      "missing_credit:S1:null:1000",
      "orphan_credit:null:B1:1000",
    ])
  })

  test("two different UTRs never fall back to an amount match", () => {
    const result = run(
      ["S1,2026-11-10,1000.00,UTR1"],
      ["B1,2026-11-11,,UTR9,CR,1000.00"]
    )
    assert.deepEqual(shape(result), [
      "missing_credit:S1:null:1000",
      "orphan_credit:null:B1:1000",
    ])
  })

  test("UTRs match regardless of case and spaces", () => {
    const result = run(
      ["S1,2026-11-10,1000.00, utibn26314000001 "],
      ["B1,2026-11-11,,UTIBN26314000001,CR,1000.00"]
    )
    assert.deepEqual(shape(result), [])
  })
})

// --- duplicates and priority ------------------------------------------------

describe("duplicates and priority", () => {
  test("a repeated UTR is a duplicate; the earliest credit is the real one", () => {
    const result = run(
      ["S1,2026-11-10,1000.00,UTR1"],
      ["B2,2026-11-12,,UTR1,CR,1000.00", "B1,2026-11-11,,UTR1,CR,1000.00"]
    )
    assert.deepEqual(shape(result), ["duplicate_credit:S1:B2:1000"])
  })

  test("₹10,000 settlement, ₹10,000 credit plus a duplicate: duplicate only", () => {
    const result = run(
      ["SETL1,2026-11-10,10000,UTR123"],
      [
        "TXN001,2026-11-11,,UTR123,CR,10000",
        "TXN002,2026-11-11,,UTR123,CR,10000",
      ]
    )
    assert.deepEqual(shape(result), ["duplicate_credit:SETL1:TXN002:10000"])
    // The settlement is matched (to TXN001) but not clean.
    assert.deepEqual(result.summary, {
      totalSettlements: 1,
      matchedCount: 1,
      cleanMatchCount: 0,
      pendingCount: 0,
      exceptionCount: 1,
      totalAtRisk: 0,
      totalOverReceived: 10000,
      totalUnverified: 0,
    })
  })

  test("₹10,000 settlement, two ₹9,000 credits: short credit and duplicate", () => {
    const result = run(
      ["SETL1,2026-11-10,10000,UTR123"],
      ["TXN001,2026-11-11,,UTR123,CR,9000", "TXN002,2026-11-11,,UTR123,CR,9000"]
    )
    // Not received (the shortfall) ranks before received extra (the copy).
    assert.deepEqual(shape(result), [
      "short_credit:SETL1:TXN001:1000",
      "duplicate_credit:SETL1:TXN002:9000",
    ])
    // Two exceptions point at one settlement, which is still counted once.
    assert.deepEqual(result.summary, {
      totalSettlements: 1,
      matchedCount: 1,
      cleanMatchCount: 0,
      pendingCount: 0,
      exceptionCount: 2,
      totalAtRisk: 1000,
      totalOverReceived: 9000,
      totalUnverified: 0,
    })
    const ids = result.exceptions.map((e) => e.id)
    assert.deepEqual(ids, ["short_credit:SETL1", "duplicate_credit:TXN002"])
  })

  test("an excess first credit plus a duplicate reports both", () => {
    const result = run(
      ["SETL1,2026-11-10,10000,UTR123"],
      [
        "TXN001,2026-11-11,,UTR123,CR,10500",
        "TXN002,2026-11-11,,UTR123,CR,10500",
      ]
    )
    assert.deepEqual(shape(result), [
      "duplicate_credit:SETL1:TXN002:10500",
      "excess_credit:SETL1:TXN001:500",
    ])
    // 21,000 received against 10,000 owed is exactly 11,000 over.
    assert.equal(result.summary.totalOverReceived, 11000)
    assert.equal(result.summary.matchedCount, 1)
  })

  test("a duplicate outranks lateness when the first credit is paid in full", () => {
    const result = run(
      ["SETL1,2026-11-10,10000,UTR123"],
      [
        "TXN001,2026-11-20,,UTR123,CR,10000",
        "TXN002,2026-11-21,,UTR123,CR,10000",
      ]
    )
    assert.deepEqual(shape(result), ["duplicate_credit:SETL1:TXN002:10000"])
  })

  test("three credits give two duplicate exceptions", () => {
    const result = run(
      ["S1,2026-11-10,1000.00,UTR1"],
      [
        "B1,2026-11-11,,UTR1,CR,1000.00",
        "B2,2026-11-11,,UTR1,CR,1000.00",
        "B3,2026-11-12,,UTR1,CR,1000.00",
      ]
    )
    assert.deepEqual(shape(result), [
      "duplicate_credit:S1:B2:1000",
      "duplicate_credit:S1:B3:1000",
    ])
  })

  test("short outranks late, and both dates are kept", () => {
    const result = run(
      ["S1,2026-11-10,1000.00,UTR1"],
      ["B1,2026-11-20,,UTR1,CR,900.00"]
    )
    assert.deepEqual(shape(result), ["short_credit:S1:B1:100"])
    assert.equal(result.exceptions[0].settlementDate, "2026-11-10")
    assert.equal(result.exceptions[0].bankDate, "2026-11-20")
  })

  test("a repeated UTR with no settlement: one orphan, one duplicate", () => {
    const result = run(
      [],
      ["B1,2026-11-11,,UTR7,CR,500.00", "B2,2026-11-12,,UTR7,CR,500.00"]
    )
    assert.deepEqual(shape(result), [
      "duplicate_credit:null:B2:500",
      "orphan_credit:null:B1:500",
    ])
    // The first credit is unexplained money; the second is an extra copy.
    assert.deepEqual(result.summary, {
      totalSettlements: 0,
      matchedCount: 0,
      cleanMatchCount: 0,
      pendingCount: 0,
      exceptionCount: 2,
      totalAtRisk: 0,
      totalOverReceived: 500,
      totalUnverified: 500,
    })
  })

  test("three credits on a UTR with no settlement: one orphan, two duplicates", () => {
    const result = run(
      ["SETL1,2026-11-10,10000,UTR123"],
      [
        "TXN000,2026-11-11,,UTR123,CR,10000",
        "TXN001,2026-11-11,,UTR999,CR,7000",
        "TXN002,2026-11-12,,UTR999,CR,7000",
        "TXN003,2026-11-13,,UTR999,CR,7000",
      ]
    )
    assert.deepEqual(shape(result), [
      "duplicate_credit:null:TXN002:7000",
      "duplicate_credit:null:TXN003:7000",
      "orphan_credit:null:TXN001:7000",
    ])
    // The unrelated settlement is still a clean match.
    assert.equal(result.summary.matchedCount, 1)
    assert.equal(result.summary.cleanMatchCount, 1)
    assert.equal(result.summary.totalOverReceived, 14000)
    assert.equal(result.summary.totalUnverified, 7000)
  })

  test("exceptions are ranked by category, then amount, largest first", () => {
    const result = run(
      ["S1,2026-11-10,100.00,UTR1", "S2,2026-11-10,5000.00,UTR2"],
      ["B1,2026-11-11,,UTR9,CR,700.00"]
    )
    // Both missing credits (not received) come before the orphan
    // (unverified), even though the orphan is larger than one of them.
    assert.deepEqual(
      result.exceptions.map((e) => e.amountAtRisk),
      [5000, 100, 700]
    )
    assert.equal(result.summary.totalAtRisk, 5100)
    assert.equal(result.summary.totalUnverified, 700)
  })
})

// --- duplicates linked through a fallback match -----------------------------

describe("duplicate linked to a fallback-matched settlement", () => {
  // No settlement carries UTR999, and SETL2 has no UTR at all, so SETL2 can
  // only be paired with TXN001 by amount and date.
  const settlement = "SETL2,2026-11-10,7000,"
  const first = "TXN001,2026-11-11,,UTR999,CR,7000"
  const second = "TXN002,2026-11-12,,UTR999,CR,7000"

  test("the duplicate takes the settlement its first credit matched", () => {
    const result = run([settlement], [first, second])
    assert.deepEqual(shape(result), ["duplicate_credit:SETL2:TXN002:7000"])

    const duplicate = result.exceptions[0]
    assert.equal(duplicate.id, "duplicate_credit:TXN002")
    assert.equal(duplicate.settlementDate, "2026-11-10")
    assert.equal(duplicate.bankDate, "2026-11-12")

    // Matched once, but not clean: an exception points at the settlement.
    assert.deepEqual(result.summary, {
      totalSettlements: 1,
      matchedCount: 1,
      cleanMatchCount: 0,
      pendingCount: 0,
      exceptionCount: 1,
      totalAtRisk: 0,
      totalOverReceived: 7000,
      totalUnverified: 0,
    })
  })

  test("every duplicate in the group is linked", () => {
    const third = "TXN003,2026-11-13,,UTR999,CR,7000"
    const result = run([settlement], [first, second, third])
    assert.deepEqual(shape(result), [
      "duplicate_credit:SETL2:TXN002:7000",
      "duplicate_credit:SETL2:TXN003:7000",
    ])
    assert.equal(result.summary.matchedCount, 1)
    assert.equal(result.summary.totalOverReceived, 14000)
  })

  test("row order does not change the result", () => {
    const other = "SETL9,2026-11-10,300,UTR300"
    const otherCredit = "TXN900,2026-11-11,,UTR300,CR,300"
    const inOrder = run([settlement, other], [first, second, otherCredit])
    const reversed = run([other, settlement], [otherCredit, second, first])
    assert.deepEqual(reversed, inOrder)
    assert.deepEqual(shape(inOrder), ["duplicate_credit:SETL2:TXN002:7000"])
  })

  test("not linked when two settlements compete for the first credit", () => {
    const result = run([settlement, "SETL3,2026-11-10,7000,"], [first, second])
    // Received extra (the duplicate) ranks before unverified (ambiguous).
    assert.deepEqual(shape(result), [
      "duplicate_credit:null:TXN002:7000",
      "ambiguous_match:SETL2:null:7000",
      "ambiguous_match:SETL3:null:7000",
    ])
    assert.deepEqual(result.exceptions[1].candidateBankRefs, ["TXN001"])
    assert.deepEqual(result.exceptions[2].candidateBankRefs, ["TXN001"])
    assert.equal(result.summary.matchedCount, 0)
  })

  test("not linked when the first credit matches no settlement", () => {
    const result = run(["SETL2,2026-11-10,5000,"], [first, second])
    assert.deepEqual(shape(result), [
      "missing_credit:SETL2:null:5000",
      "duplicate_credit:null:TXN002:7000",
      "orphan_credit:null:TXN001:7000",
    ])
  })

  test("a settlement with its own UTR never takes another UTR's duplicates", () => {
    const result = run(["SETL2,2026-11-10,7000,UTR123"], [first, second])
    assert.deepEqual(shape(result), [
      "missing_credit:SETL2:null:7000",
      "duplicate_credit:null:TXN002:7000",
      "orphan_credit:null:TXN001:7000",
    ])
  })
})

// --- the three financial totals ---------------------------------------------

describe("financial totals", () => {
  // One of every outcome, each with a different amount.
  const result = run(
    [
      "S1,2026-11-10,5000,UTR1", // no credit              -> missing 5000
      "S2,2026-11-10,1000,UTR2", // credited 900           -> short 100
      "S3,2026-11-10,1000,UTR3", // credited 1250          -> excess 250
      "S4,2026-11-10,2000,UTR4", // credited twice         -> duplicate 2000
      "S5,2026-11-10,3000,UTR5", // credited 10 days later -> late, amount 0
      "S6,2026-11-10,400,", //      two possible credits   -> ambiguous 400
      "S7,2026-11-10,800,UTR7", //  credited correctly     -> clean
      "S8,2026-11-29,600,UTR8", //  statement ends 30 Nov  -> pending
    ],
    [
      "B2,2026-11-11,,UTR2,CR,900",
      "B3,2026-11-11,,UTR3,CR,1250",
      "B4,2026-11-11,,UTR4,CR,2000",
      "B4X,2026-11-12,,UTR4,CR,2000",
      "B5,2026-11-20,,UTR5,CR,3000",
      "B6A,2026-11-11,,,CR,400",
      "B6B,2026-11-12,,,CR,400",
      "B7,2026-11-11,,UTR7,CR,800",
      "B9,2026-11-11,,UTR9,CR,750", // no settlement        -> orphan 750
    ]
  )

  test("the scenario produces one of each exception type", () => {
    // Dashboard order: not received, received extra, unverified, late.
    assert.deepEqual(shape(result), [
      "missing_credit:S1:null:5000",
      "short_credit:S2:B2:100",
      "duplicate_credit:S4:B4X:2000",
      "excess_credit:S3:B3:250",
      "orphan_credit:null:B9:750",
      "ambiguous_match:S6:null:400",
      "late_settlement:S5:B5:0",
    ])
  })

  test("totalAtRisk is missing + short", () => {
    assert.equal(result.summary.totalAtRisk, 5000 + 100)
  })

  test("totalOverReceived is duplicate + excess", () => {
    assert.equal(result.summary.totalOverReceived, 2000 + 250)
  })

  test("totalUnverified is ambiguous + orphan", () => {
    assert.equal(result.summary.totalUnverified, 400 + 750)
  })

  test("the three totals cover every exception amount exactly once", () => {
    const { totalAtRisk, totalOverReceived, totalUnverified } = result.summary
    const allAmounts = result.exceptions.reduce(
      (sum, e) => sum + e.amountAtRisk,
      0
    )
    assert.equal(totalAtRisk + totalOverReceived + totalUnverified, allAmounts)
  })

  test("the counts add up to the number of settlements", () => {
    assert.deepEqual(result.summary, {
      totalSettlements: 8,
      matchedCount: 5, // S2, S3, S4, S5, S7
      cleanMatchCount: 1, // S7
      pendingCount: 1, // S8
      exceptionCount: 7,
      totalAtRisk: 5100,
      totalOverReceived: 2250,
      totalUnverified: 1150,
    })
  })

  test("totalOverReceived is gross: a shortfall is not netted off", () => {
    // ₹10,000 owed, ₹9,000 credited twice on the same UTR.
    const gross = run(
      ["SETL1,2026-11-10,10000,UTR123"],
      ["TXN001,2026-11-11,,UTR123,CR,9000", "TXN002,2026-11-11,,UTR123,CR,9000"]
    )
    // The shortfall on the first credit and the whole second credit are
    // reported separately. The net overpayment (18,000 received less 10,000
    // owed = 8,000) is not a field, and the totals are not netted to make it.
    assert.equal(gross.summary.totalAtRisk, 1000)
    assert.equal(gross.summary.totalOverReceived, 9000)
    assert.equal(gross.summary.totalUnverified, 0)
    assert.notEqual(gross.summary.totalOverReceived, 8000)
  })

  test("totals stay exact with paise", () => {
    const paise = run(
      ["S1,2026-11-10,1000.10,UTR1", "S2,2026-11-10,2000.20,UTR2"],
      ["B1,2026-11-11,,UTR1,CR,900.00"]
    )
    // 100.10 short + 2000.20 missing. In floating point this is 2100.2999...
    assert.equal(paise.summary.totalAtRisk, 2100.3)
  })
})

// --- debits -----------------------------------------------------------------

describe("debit transactions", () => {
  test("explicit debits are left out, whatever their amount", () => {
    const rows = [
      "B1,2026-11-11,VENDOR PAYMENT,,DR,500.00",
      "B2,2026-11-11,VENDOR PAYMENT,,DR,-500.00",
      "B3,2026-11-11,BANK CHARGES,,DR,0",
      "B4,2026-11-11,BANK CHARGES,,dr,",
      'B5,2026-11-11,REFUND TO CUSTOMER,,DR,"(1,250.00)"',
    ]
    const parsed = parseBankCsv([BANK_HEADER, ...rows].join("\n"))
    assert.deepEqual(parsed.issues, [])
    assert.deepEqual(parsed.records, [])

    const result = run([], rows)
    assert.deepEqual(shape(result), [])
    assert.equal(result.summary.totalUnverified, 0)
  })

  test("a negative debit does not stop the credits being reconciled", () => {
    const result = run(
      ["S1,2026-11-10,1000.00,UTR1"],
      ["B1,2026-11-11,,,DR,-250.00", "B2,2026-11-11,,UTR1,CR,1000.00"]
    )
    assert.deepEqual(shape(result), [])
    assert.equal(result.summary.cleanMatchCount, 1)
  })

  test("a debit carrying a settlement's UTR is not a match", () => {
    const result = run(
      ["S1,2026-11-10,1000.00,UTR1"],
      ["B1,2026-11-11,,UTR1,DR,1000.00"]
    )
    assert.deepEqual(shape(result), ["missing_credit:S1:null:1000"])
  })

  test("a debit still needs a transaction ID, a unique ID and a valid date", () => {
    const issues = issuesOf(() =>
      run(
        [],
        [
          "B1,2026-11-11,,,CR,100",
          "B1,2026-11-11,,,DR,-5",
          ",2026-11-11,,,DR,-5",
          "B4,31/02/2026,,,DR,-5",
        ]
      )
    )
    assert.deepEqual(
      issues.map((i) => `${i.source}:${i.row}:${i.column}`),
      ["bankCsv:3:txn_id", "bankCsv:4:txn_id", "bankCsv:5:txn_date"]
    )
  })

  test("a negative or zero amount on a credit is still an error", () => {
    const issues = issuesOf(() =>
      run([], ["B1,2026-11-11,,,CR,-500", "B2,2026-11-11,,,,0"])
    )
    assert.deepEqual(
      issues.map((i) => `${i.source}:${i.row}:${i.column}`),
      ["bankCsv:2:amount", "bankCsv:3:amount"]
    )
  })

  test("a debit row with the wrong number of columns is still an error", () => {
    const issues = issuesOf(() =>
      run([], ["B1,2026-11-11,RENT, NOVEMBER,,DR,-5"])
    )
    assert.equal(issues.length, 1)
    assert.match(issues[0].message, /Expected 6 columns but found 7/)
  })

  test("an unknown type is rejected, never treated as a credit", () => {
    const rows = ["B1,2026-11-11,,,XX,500.00", "B2,2026-11-11,,,DEBIT,-500.00"]
    const parsed = parseBankCsv([BANK_HEADER, ...rows].join("\n"))
    assert.deepEqual(parsed.records, [])
    assert.deepEqual(
      parsed.issues.map((i) => `${i.row}:${i.column}`),
      ["2:type", "3:type", "3:amount"]
    )
  })
})

// --- CSV parsing ------------------------------------------------------------

describe("CSV parsing", () => {
  test("quoted fields, commas in quotes and escaped quotes", () => {
    assert.deepEqual(splitCsv('a,"b, c","say ""hi""",\n'), [
      ["a", "b, c", 'say "hi"', ""],
    ])
  })

  test("CRLF line endings, a BOM and line breaks inside quotes", () => {
    assert.deepEqual(splitCsv('\uFEFFa,b\r\n"line 1\nline 2",d'), [
      ["a", "b"],
      ["line 1\nline 2", "d"],
    ])
  })

  test("dates: ISO and Indian formats, real calendar dates only", () => {
    assert.equal(parseDate("2026-11-05"), "2026-11-05")
    assert.equal(parseDate("05/11/2026"), "2026-11-05")
    assert.equal(parseDate("05-11-2026"), "2026-11-05")
    assert.equal(parseDate("29/02/2028"), "2028-02-29") // leap year
    assert.equal(parseDate("29/02/2026"), null)
    assert.equal(parseDate("2026-13-01"), null)
    assert.equal(parseDate("5 Nov 2026"), null)
  })

  test("amounts: Indian commas, rupee sign, at most two decimals", () => {
    assert.equal(parseAmountToPaise("1,24,500.00"), 12450000)
    assert.equal(parseAmountToPaise("₹ 999"), 99900)
    assert.equal(parseAmountToPaise("48250.5"), 4825050)
    assert.equal(parseAmountToPaise("-500"), null)
    assert.equal(parseAmountToPaise("12.345"), null)
    assert.equal(parseAmountToPaise("abc"), null)
  })

  test("headers are case-insensitive and extra columns are ignored", () => {
    const { records, issues } = parseSettlementCsv(
      "Settlement_ID, Amount ,STATUS,settlement_date,UTR\nS1,100,processed,2026-11-10,\n"
    )
    assert.deepEqual(issues, [])
    assert.deepEqual(records, [
      {
        settlementId: "S1",
        utr: null,
        settlementDate: "2026-11-10",
        amountPaise: 10000,
      },
    ])
  })

  test("optional bank columns can be left out entirely", () => {
    const { records, issues } = parseBankCsv(
      'txn_id,txn_date,amount\nB1,11/11/2026,"1,000.00"\n'
    )
    assert.deepEqual(issues, [])
    assert.deepEqual(records, [
      {
        bankRef: "B1",
        utr: null,
        date: "2026-11-11",
        narration: "",
        amountPaise: 100000,
      },
    ])
  })

  test("blank lines are skipped and row numbers stay correct", () => {
    const { issues } = parseSettlementCsv(
      `${SETTLEMENT_HEADER}\n\nS1,2026-11-10,oops,\n`
    )
    assert.equal(issues.length, 1)
    assert.equal(issues[0].row, 3)
    assert.equal(issues[0].column, "amount")
  })
})

describe("validation errors", () => {
  test("every bad cell is reported with its row and column", () => {
    const issues = issuesOf(() =>
      run(
        [
          "S1,31/02/2026,1000.00,UTR1",
          "S2,2026-11-10,,UTR2",
          ",2026-11-10,0,UTR3",
        ],
        ["B1,2026-11-11,,UTR1,XX,-5"]
      )
    )
    assert.deepEqual(
      issues.map((i) => `${i.source}:${i.row}:${i.column}`),
      [
        "settlementCsv:2:settlement_date",
        "settlementCsv:3:amount",
        "settlementCsv:4:settlement_id",
        "settlementCsv:4:amount",
        "bankCsv:2:type",
        "bankCsv:2:amount",
      ]
    )
  })

  test("a missing required column", () => {
    const issues = issuesOf(() =>
      reconcile({
        settlementCsv: "settlement_id,amount\nS1,100\n",
        bankCsv: BANK_HEADER,
        statementEndDate: "2026-11-30",
        language: "en",
      })
    )
    assert.equal(issues.length, 1)
    assert.match(
      issues[0].message,
      /Missing required column\(s\): settlement_date/
    )
  })

  test("an unquoted comma gives a column-count error", () => {
    const issues = issuesOf(() =>
      run([], ["B1,2026-11-11,NEFT, BATCH 1,UTR1,CR,100.00"])
    )
    assert.match(issues[0].message, /Expected 6 columns but found 7/)
  })

  test("duplicate IDs and duplicate settlement UTRs", () => {
    const issues = issuesOf(() =>
      run(
        [
          "S1,2026-11-10,100,UTR1",
          "S1,2026-11-10,100,UTR2",
          "S3,2026-11-10,100,UTR1",
        ],
        ["B1,2026-11-11,,,CR,100", "B1,2026-11-11,,,CR,100"]
      )
    )
    assert.deepEqual(
      issues.map((i) => `${i.source}:${i.row}:${i.column}`),
      [
        "settlementCsv:3:settlement_id",
        "settlementCsv:4:utr",
        "bankCsv:3:txn_id",
      ]
    )
  })

  test("an unclosed quote, an empty file and a bad statement end date", () => {
    const issues = issuesOf(() =>
      reconcile({
        settlementCsv: `${SETTLEMENT_HEADER}\nS1,2026-11-10,"100,UTR1\n`,
        bankCsv: "",
        statementEndDate: "yesterday",
        language: "en",
      })
    )
    assert.deepEqual(
      issues.map((i) => i.source),
      ["settlementCsv", "bankCsv", "statementEndDate"]
    )
    assert.match(issues[0].message, /never closed/)
    assert.match(issues[1].message, /empty/)
  })
})
