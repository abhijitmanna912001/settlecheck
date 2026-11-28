// Tests for the demo-readiness work: the ten datasets in data/test-cases,
// the period guard, the exception limit, the dashboard ranking and the
// English and Hinglish explanations.
//
// Run together with the engine tests. See the header of
// lib/reconciliation.test.ts for the two commands.

import assert from "node:assert/strict"
import { readdirSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"
import { describe, test } from "node:test"

import { MAX_EXCEPTIONS } from "./config"
import { InputValidationError, parseBankCsv, parseSettlementCsv } from "./csv"
import { explainException } from "./explanations"
import { PERIOD_MISMATCH_MESSAGE } from "./period-guard"
import { CATEGORY_RANK, reconcile } from "./reconciliation"
import {
  EXCEPTION_TYPES,
  type Exception,
  type ExceptionType,
  type InputIssue,
  type Language,
  type ReconcileResult,
} from "./types"

// --- helpers ----------------------------------------------------------------

const SETTLEMENT_HEADER = "settlement_id,settlement_date,amount,utr"
const BANK_HEADER = "txn_id,txn_date,narration,utr,type,amount"
const MAX_CSV_BYTES = 500 * 1024 // the upload limit in the UI

function run(
  settlementRows: string[],
  bankRows: string[],
  statementEndDate = "2026-11-30",
  language: Language = "en"
): ReconcileResult {
  return reconcile({
    settlementCsv: [SETTLEMENT_HEADER, ...settlementRows].join("\n"),
    bankCsv: [BANK_HEADER, ...bankRows].join("\n"),
    statementEndDate,
    language,
  })
}

function issuesOf(action: () => unknown): InputIssue[] {
  try {
    action()
  } catch (error) {
    assert.ok(error instanceof InputValidationError)
    return error.issues
  }
  assert.fail("Expected an InputValidationError")
}

/** The fields the engine decides, without the explanation text. */
function facts(exception: Exception) {
  const { type, settlementRef, bankRef, amountAtRisk, candidateBankRefs } =
    exception
  return candidateBankRefs === undefined
    ? { type, settlementRef, bankRef, amountAtRisk }
    : { type, settlementRef, bankRef, amountAtRisk, candidateBankRefs }
}

// --- the ten datasets -------------------------------------------------------

interface ExpectedCase {
  name: string
  settlementFile: string
  bankFile: string
  statementEndDate: string
  settlementRows: number
  bankRows: number
  summary: ReconcileResult["summary"]
  countByType: Record<ExceptionType, number>
  exceptions: ReturnType<typeof facts>[]
}

const casesDir = join(process.cwd(), "data", "test-cases")
const caseFiles = readdirSync(casesDir)
  .filter((name) => name.endsWith(".expected.json"))
  .sort()
const cases = caseFiles.map((name) => {
  const expected = JSON.parse(
    readFileSync(join(casesDir, name), "utf8")
  ) as ExpectedCase
  return {
    slug: name.replace(".expected.json", ""),
    expected,
    settlementPath: join(casesDir, expected.settlementFile),
    bankPath: join(casesDir, expected.bankFile),
    settlementCsv: readFileSync(
      join(casesDir, expected.settlementFile),
      "utf8"
    ),
    bankCsv: readFileSync(join(casesDir, expected.bankFile), "utf8"),
  }
})
const caseBySlug = (slug: string) => {
  const found = cases.find((item) => item.slug === slug)
  assert.ok(found, `dataset ${slug} not found`)
  return found
}

describe("test datasets", () => {
  test("there are ten dataset pairs", () => {
    assert.deepEqual(
      cases.map((item) => item.slug),
      [
        "01-clean",
        "02-missing-credit",
        "03-short-credit",
        "04-excess-credit",
        "05-duplicate-credit",
        "06-ambiguous-match",
        "07-orphan-credit",
        "08-late-settlement",
        "09-mixed",
        "10-hinglish-demo",
      ]
    )
  })

  for (const item of cases) {
    const { expected } = item

    describe(item.slug, () => {
      test("both files are under 500 KB and use the exact headers", () => {
        assert.ok(statSync(item.settlementPath).size < MAX_CSV_BYTES)
        assert.ok(statSync(item.bankPath).size < MAX_CSV_BYTES)
        // Git on Windows may check the files out with CRLF line endings.
        assert.equal(item.settlementCsv.split(/\r?\n/)[0], SETTLEMENT_HEADER)
        assert.equal(item.bankCsv.split(/\r?\n/)[0], BANK_HEADER)
      })

      test("both files parse with no issues and no duplicate IDs", () => {
        const settlements = parseSettlementCsv(item.settlementCsv)
        const bank = parseBankCsv(item.bankCsv)
        // The parser reports a repeated ID or settlement UTR as an issue.
        assert.deepEqual(settlements.issues, [])
        assert.deepEqual(bank.issues, [])
        assert.equal(settlements.records.length, expected.settlementRows)
        // Data lines in the bank file, credits and debits together.
        const bankLines = item.bankCsv.trim().split(/\r?\n/).length - 1
        assert.equal(bankLines, expected.bankRows)
      })

      for (const language of ["en", "hinglish"] as const) {
        test(`engine output matches the expected result (${language})`, () => {
          const result = reconcile({
            settlementCsv: item.settlementCsv,
            bankCsv: item.bankCsv,
            statementEndDate: expected.statementEndDate,
            language,
          })
          assert.deepEqual(result.summary, expected.summary)
          assert.deepEqual(result.exceptions.map(facts), expected.exceptions)

          const actualCounts = Object.fromEntries(
            EXCEPTION_TYPES.map((type) => [
              type,
              result.exceptions.filter((e) => e.type === type).length,
            ])
          )
          assert.deepEqual(actualCounts, expected.countByType)

          for (const exception of result.exceptions) {
            assert.equal(typeof exception.explanation, "string")
            assert.ok((exception.explanation ?? "").length > 40)
          }
        })
      }
    })
  }

  test("each single-scenario dataset contains its exception type", () => {
    const scenarioType: Record<string, ExceptionType> = {
      "02-missing-credit": "missing_credit",
      "03-short-credit": "short_credit",
      "04-excess-credit": "excess_credit",
      "05-duplicate-credit": "duplicate_credit",
      "06-ambiguous-match": "ambiguous_match",
      "07-orphan-credit": "orphan_credit",
      "08-late-settlement": "late_settlement",
    }
    for (const [slug, type] of Object.entries(scenarioType)) {
      assert.ok(caseBySlug(slug).expected.countByType[type] > 0, slug)
    }
  })

  test("the clean dataset has no exceptions", () => {
    const { expected } = caseBySlug("01-clean")
    assert.equal(expected.summary.exceptionCount, 0)
    assert.equal(
      expected.summary.cleanMatchCount,
      expected.summary.totalSettlements
    )
  })

  test("the mixed dataset has 50 to 100 settlements and every exception type", () => {
    const { expected } = caseBySlug("09-mixed")
    assert.ok(expected.settlementRows >= 50 && expected.settlementRows <= 100)
    for (const type of EXCEPTION_TYPES) {
      assert.ok(expected.countByType[type] > 0, type)
    }
    assert.ok(expected.summary.pendingCount > 0)
  })

  test("the Hinglish demo gives clear Hinglish explanations", () => {
    const item = caseBySlug("10-hinglish-demo")
    const result = reconcile({
      settlementCsv: item.settlementCsv,
      bankCsv: item.bankCsv,
      statementEndDate: item.expected.statementEndDate,
      language: "hinglish",
    })
    assert.deepEqual(
      result.exceptions.map((e) => e.type),
      ["missing_credit", "short_credit", "duplicate_credit", "late_settlement"]
    )
    const [missing, short, duplicate, late] = result.exceptions
    assert.match(missing.explanation ?? "", /₹12,000\.00/)
    assert.match(missing.explanation ?? "", /bank statement mein nahi mila/)
    assert.match(short.explanation ?? "", /₹500\.00 kam hai/)
    assert.match(duplicate.explanation ?? "", /₹8,000\.00/)
    assert.match(duplicate.explanation ?? "", /Ek UTR sirf ek baar/)
    assert.match(late.explanation ?? "", /Koi paisa baaki nahi hai/)
  })
})

// --- period guard -----------------------------------------------------------

describe("period guard", () => {
  // Five November settlements, used by most of the tests below.
  const november = [
    "S1,2026-11-03,1000.00,UTR1",
    "S2,2026-11-08,2000.00,UTR2",
    "S3,2026-11-14,3000.00,UTR3",
    "S4,2026-11-20,4000.00,UTR4",
    "S5,2026-11-26,5000.00,UTR5",
  ]

  describe("rejects clearly different periods", () => {
    test("a bank statement from months earlier", () => {
      const issues = issuesOf(() =>
        run(
          november,
          [
            "B1,2026-03-02,,UTRA,CR,1000.00",
            "B2,2026-03-15,,UTRB,CR,2000.00",
            "B3,2026-03-28,RENT,,DR,9000.00",
          ],
          "2026-03-31"
        )
      )
      assert.equal(issues.length, 1)
      assert.equal(issues[0].source, "bankCsv")
      assert.equal(issues[0].row, null)
      assert.ok(issues[0].message.startsWith(PERIOD_MISMATCH_MESSAGE))
      assert.match(
        issues[0].message,
        /settlement report runs from 3 Nov 2026 to 26 Nov 2026, but the bank statement runs from 2 Mar 2026 to 31 Mar 2026/
      )
    })

    test("a bank statement from months later", () => {
      const issues = issuesOf(() =>
        run(
          november,
          ["B1,2027-02-02,,UTRA,CR,1000.00", "B2,2027-02-20,,UTRB,CR,2000.00"],
          "2027-02-28"
        )
      )
      assert.equal(issues.length, 1)
      assert.equal(issues[0].source, "bankCsv")
      assert.ok(issues[0].message.startsWith(PERIOD_MISMATCH_MESSAGE))
      assert.match(issues[0].message, /bank statement starts on 2 Feb 2027/)
    })

    test("an old statement uploaded with a recent end date", () => {
      // March transactions, but the user picked a November end date. The
      // end date alone would make the periods look as if they overlap.
      const issues = issuesOf(() =>
        run(
          november,
          ["B1,2026-03-02,,UTRA,CR,1000.00", "B2,2026-03-15,,UTRB,CR,2000.00"],
          "2026-11-28"
        )
      )
      assert.equal(issues.length, 1)
      assert.equal(issues[0].source, "bankCsv")
      assert.ok(issues[0].message.startsWith(PERIOD_MISMATCH_MESSAGE))
      assert.match(
        issues[0].message,
        /last transaction in the bank statement is on 15 Mar 2026/
      )
    })

    // The limit is 2 (window) + 31 (tolerance) = 33 days.
    test("a statement whose last row is 34 days before the first settlement", () => {
      // First settlement is 3 Nov; 34 days earlier is 30 Sep.
      const issues = issuesOf(() =>
        run(november, ["B1,2026-09-30,,UTRA,CR,1000.00"], "2026-11-30")
      )
      assert.ok(issues[0].message.startsWith(PERIOD_MISMATCH_MESSAGE))
    })

    test("a statement that starts 34 days after the last settlement", () => {
      // Last settlement is 26 Nov; 34 days later is 30 Dec.
      const issues = issuesOf(() =>
        run(november, ["B1,2026-12-30,,UTRA,CR,1000.00"], "2026-12-31")
      )
      assert.ok(issues[0].message.startsWith(PERIOD_MISMATCH_MESSAGE))
    })

    test("a statement of debits only still shows its period", () => {
      const issues = issuesOf(() =>
        run(november, ["B1,2026-03-10,RENT,,DR,9000.00"], "2026-03-31")
      )
      assert.equal(issues[0].source, "bankCsv")
      assert.ok(issues[0].message.startsWith(PERIOD_MISMATCH_MESSAGE))
    })

    test("an empty statement with an end date before every settlement", () => {
      const issues = issuesOf(() => run(november, [], "2026-10-31"))
      assert.equal(issues.length, 1)
      assert.equal(issues[0].source, "statementEndDate")
      assert.ok(issues[0].message.startsWith(PERIOD_MISMATCH_MESSAGE))
    })

    test("a statement end date earlier than the statement's own rows", () => {
      const issues = issuesOf(() =>
        run(
          november,
          ["B1,2026-11-04,,UTR1,CR,1000.00", "B2,2026-11-27,,UTR5,CR,5000.00"],
          "2026-11-15"
        )
      )
      assert.equal(issues.length, 1)
      assert.equal(issues[0].source, "statementEndDate")
      assert.match(
        issues[0].message,
        /transactions after this date \(the latest is 27 Nov 2026\)/
      )
    })
  })

  describe("accepts legitimate runs, however few settlements match", () => {
    test("nothing was paid: all missing, statement in the same period", () => {
      // The statement has only unrelated activity in November. Every
      // settlement is genuinely missing, and that must be reported.
      const result = run(
        november,
        ["B1,2026-11-05,RENT,,DR,9000.00", "B2,2026-11-18,,UTRX,CR,750.00"],
        "2026-11-30"
      )
      assert.equal(result.summary.matchedCount, 0)
      assert.equal(
        result.exceptions.filter((e) => e.type === "missing_credit").length,
        5
      )
    })

    test("an empty statement in the same period: all missing", () => {
      const result = run(november, [], "2026-11-30")
      assert.equal(result.summary.exceptionCount, 5)
      assert.equal(result.summary.totalAtRisk, 15000)
    })

    test("an empty statement that ends mid-period: missing and pending", () => {
      const result = run(november, [], "2026-11-21")
      // S4 (20 Nov) is inside its window. S5 (26 Nov) is dated after the
      // statement ends. Neither can be judged yet, so both are pending.
      assert.equal(result.summary.pendingCount, 2)
      assert.equal(result.summary.exceptionCount, 3)
    })

    test("a very late credit is kept, because its UTR links the files", () => {
      // The statement starts 40 days after the last settlement, but one
      // credit carries a settlement's UTR.
      const result = run(
        november,
        ["B1,2027-01-05,,UTR5,CR,5000.00"],
        "2027-01-31"
      )
      const late = result.exceptions.find((e) => e.type === "late_settlement")
      assert.equal(late?.settlementRef, "S5")
      assert.equal(result.summary.matchedCount, 1)
    })

    test("a statement whose last row is 33 days before the first settlement", () => {
      // Exactly at the limit (1 Oct to 3 Nov), so still accepted: the
      // account was quiet and nothing was paid.
      const result = run(
        november,
        ["B1,2026-10-01,,UTRA,CR,1000.00"],
        "2026-11-30"
      )
      assert.equal(result.summary.matchedCount, 0)
      assert.equal(
        result.exceptions.filter((e) => e.type === "missing_credit").length,
        5
      )
    })

    test("a statement that starts 33 days after the last settlement", () => {
      // Exactly at the limit (26 Nov to 29 Dec), so still accepted.
      const result = run(
        november,
        ["B1,2026-12-29,,UTRA,CR,1000.00"],
        "2026-12-31"
      )
      assert.equal(result.summary.matchedCount, 0)
    })

    test("a quiet account: payouts stopped and little else happened", () => {
      // A small merchant whose only income is the gateway. Ten settlements
      // early in the month were never paid, and the only bank transaction
      // all month is the rent on the 25th, 15 days after the last
      // settlement. This is a real result and must not be turned away.
      const unpaid = Array.from(
        { length: 10 },
        (_, index) =>
          `S${index + 1},2026-11-${String(index + 1).padStart(2, "0")},1000.00,UTR${index + 1}`
      )
      const result = run(
        unpaid,
        ["B1,2026-11-25,SHOP RENT,,DR,35000.00"],
        "2026-11-30"
      )
      assert.equal(result.summary.matchedCount, 0)
      assert.equal(result.summary.exceptionCount, 10)
      assert.equal(result.summary.totalAtRisk, 10000)
    })

    test("a quiet account the other way round: activity only before the settlements", () => {
      // The last bank transaction is 20 days before the first settlement.
      const result = run(
        ["S1,2026-11-21,1000.00,UTR1", "S2,2026-11-24,2000.00,UTR2"],
        ["B1,2026-11-01,SHOP RENT,,DR,35000.00"],
        "2026-11-30"
      )
      assert.equal(result.summary.exceptionCount, 2)
      assert.equal(result.summary.totalAtRisk, 3000)
    })

    test("a statement that starts mid-period, with no UTRs at all", () => {
      const result = run(
        ["S1,2026-11-03,1000.00,", "S2,2026-11-20,2000.00,"],
        ["B1,2026-11-21,,,CR,2000.00"],
        "2026-11-30"
      )
      assert.equal(result.summary.matchedCount, 1)
      assert.equal(result.summary.exceptionCount, 1) // S1 missing
    })

    test("an end date equal to the last bank row", () => {
      const result = run(
        ["S1,2026-11-03,1000.00,UTR1"],
        ["B1,2026-11-04,,UTR1,CR,1000.00"],
        "2026-11-04"
      )
      assert.equal(result.summary.cleanMatchCount, 1)
    })

    test("no settlements at all: only bank credits to report", () => {
      const result = run([], ["B1,2026-03-04,,UTR1,CR,1000.00"], "2026-03-31")
      assert.equal(result.summary.exceptionCount, 1)
    })

    test("every dataset in data/test-cases passes the guard", () => {
      for (const item of cases) {
        assert.doesNotThrow(() =>
          reconcile({
            settlementCsv: item.settlementCsv,
            bankCsv: item.bankCsv,
            statementEndDate: item.expected.statementEndDate,
            language: "en",
          })
        )
      }
    })
  })

  test("CSV problems are reported first, without a period issue on top", () => {
    const issues = issuesOf(() =>
      run(["S1,2026-11-03,oops,UTR1"], ["B1,2026-03-02,,UTRA,CR,1000.00"])
    )
    assert.deepEqual(
      issues.map((issue) => `${issue.source}:${issue.column}`),
      ["settlementCsv:amount"]
    )
  })
})

// --- exception limit --------------------------------------------------------

describe("exception limit", () => {
  const orphans = (count: number) =>
    Array.from(
      { length: count },
      (_, index) => `B${index},2026-11-10,,UTR${index},CR,${index + 1}.00`
    )

  test("the default limit is 2,000", () => {
    assert.equal(MAX_EXCEPTIONS, 2000)
  })

  test("exactly 2,000 exceptions are all returned", () => {
    const result = run([], orphans(2000))
    assert.equal(result.exceptions.length, 2000)
    assert.equal(result.summary.exceptionCount, 2000)
  })

  test("2,001 exceptions give a clear error, not a shortened list", () => {
    const issues = issuesOf(() => run([], orphans(2001)))
    assert.equal(issues.length, 1)
    assert.equal(issues[0].source, "settlementCsv")
    assert.equal(issues[0].row, null)
    assert.match(issues[0].message, /found 2,001 exceptions/)
    assert.match(issues[0].message, /more than the 2,000/)
    assert.match(issues[0].message, /Nothing was hidden or dropped/)
  })

  test("the limit can be changed, and never truncates", () => {
    const input = {
      settlementCsv: SETTLEMENT_HEADER,
      bankCsv: [BANK_HEADER, ...orphans(5)].join("\n"),
      statementEndDate: "2026-11-30",
      language: "en" as const,
    }
    assert.equal(reconcile(input, { maxExceptions: 5 }).exceptions.length, 5)
    const issues = issuesOf(() => reconcile(input, { maxExceptions: 4 }))
    assert.match(issues[0].message, /found 5 exceptions, more than the 4/)
  })
})

// --- ranking ----------------------------------------------------------------

describe("exception ranking", () => {
  // One of every type. Amounts are chosen so that sorting by amount alone
  // would give a different order from sorting by category.
  const settlements = [
    "S1,2026-11-10,300,UTR1", //   no credit          -> missing 300
    "S2,2026-11-10,1000,UTR2", //  credited 900       -> short 100
    "S3,2026-11-10,1000,UTR3", //  credited 6000      -> excess 5000
    "S4,2026-11-10,2000,UTR4", //  credited twice     -> duplicate 2000
    "S5,2026-11-10,9000,UTR5", //  credited late      -> late, amount 0
    "S6,2026-11-10,400,", //       two possible       -> ambiguous 400
  ]
  const bank = [
    "B2,2026-11-11,,UTR2,CR,900",
    "B3,2026-11-11,,UTR3,CR,6000",
    "B4,2026-11-11,,UTR4,CR,2000",
    "B4X,2026-11-12,,UTR4,CR,2000",
    "B5,2026-11-20,,UTR5,CR,9000",
    "B6A,2026-11-11,,,CR,400",
    "B6B,2026-11-12,,,CR,400",
    "B9,2026-11-11,,UTR9,CR,7500", // no settlement -> orphan 7500
  ]
  const result = run(settlements, bank)
  const order = (r: ReconcileResult) =>
    r.exceptions.map((e) => `${e.type}:${e.amountAtRisk}`)

  test("categories come in dashboard order, largest amount first inside", () => {
    assert.deepEqual(order(result), [
      // 1. not received
      "missing_credit:300",
      "short_credit:100",
      // 2. received extra
      "excess_credit:5000",
      "duplicate_credit:2000",
      // 3. unverified
      "orphan_credit:7500",
      "ambiguous_match:400",
      // 4. late
      "late_settlement:0",
    ])
  })

  test("the category rank is never out of order", () => {
    const ranks = result.exceptions.map((e) => CATEGORY_RANK[e.type])
    assert.deepEqual(
      ranks,
      [...ranks].sort((a, b) => a - b)
    )
    assert.deepEqual(ranks, [0, 0, 1, 1, 2, 2, 3])
  })

  test("ranking keeps every exception and every total", () => {
    assert.equal(result.exceptions.length, 7)
    assert.deepEqual(result.summary, {
      totalSettlements: 6,
      matchedCount: 4,
      cleanMatchCount: 0,
      pendingCount: 0,
      exceptionCount: 7,
      totalAtRisk: 400,
      totalOverReceived: 7000,
      totalUnverified: 7900,
    })
  })

  test("equal amounts in one category are ordered by id", () => {
    const tied = run(
      [
        "SB,2026-11-10,500,UTRB",
        "SA,2026-11-10,500,UTRA",
        "SC,2026-11-10,1500,UTRC",
      ],
      ["BC,2026-11-11,,UTRC,CR,1000"] // SC is short by 500 as well
    )
    assert.deepEqual(
      tied.exceptions.map((e) => e.id),
      ["missing_credit:SA", "missing_credit:SB", "short_credit:SC"]
    )
  })

  test("the order does not depend on the order of rows in the files", () => {
    const reversed = run([...settlements].reverse(), [...bank].reverse())
    // B4 and B4X swap places in the file but not in date, so the same
    // credit is still the duplicate.
    assert.deepEqual(reversed.exceptions, result.exceptions)
  })

  test("late settlements are last even when there are many", () => {
    const late = run(
      [
        "S1,2026-11-01,100,UTR1",
        "S2,2026-11-01,200,UTR2",
        "S3,2026-11-01,5,UTR3",
      ],
      [
        "B1,2026-11-20,,UTR1,CR,100",
        "B2,2026-11-20,,UTR2,CR,200",
        "B9,2026-11-20,,UTR9,CR,1",
      ]
    )
    assert.deepEqual(order(late), [
      "missing_credit:5",
      "orphan_credit:1",
      "late_settlement:0",
      "late_settlement:0",
    ])
    // Two late rows with the same amount: ordered by id.
    assert.deepEqual(
      late.exceptions.slice(2).map((e) => e.settlementRef),
      ["S1", "S2"]
    )
  })
})

// --- explanations -----------------------------------------------------------

describe("explanations", () => {
  // One exception of every type, from one run.
  const settlements = [
    "SETL_MISSING,2026-11-10,112000,UTR1",
    "SETL_SHORT,2026-11-10,86400,UTR2",
    "SETL_EXCESS,2026-11-10,22150,UTR3",
    "SETL_DUP,2026-11-10,54300,UTR4",
    "SETL_LATE,2026-11-10,39990,UTR5",
    "SETL_AMBIG,2026-11-10,4999,",
  ]
  const bank = [
    "TXN_SHORT,2026-11-11,,UTR2,CR,84672",
    "TXN_EXCESS,2026-11-11,,UTR3,CR,22650",
    "TXN_DUP1,2026-11-11,,UTR4,CR,54300",
    "TXN_DUP2,2026-11-12,,UTR4,CR,54300",
    "TXN_LATE,2026-11-18,,UTR5,CR,39990",
    "TXN_AMB1,2026-11-11,,,CR,4999",
    "TXN_AMB2,2026-11-12,,,CR,4999",
    "TXN_ORPHAN,2026-11-11,,UTR9,CR,18700",
  ]
  const english = run(settlements, bank, "2026-11-30", "en")
  const hinglish = run(settlements, bank, "2026-11-30", "hinglish")
  const text = (result: ReconcileResult, type: ExceptionType) => {
    const exception = result.exceptions.find((e) => e.type === type)
    assert.ok(exception, `no ${type} exception`)
    return exception.explanation ?? ""
  }

  test("the scenario covers all seven types", () => {
    assert.deepEqual(
      new Set(english.exceptions.map((e) => e.type)),
      new Set(EXCEPTION_TYPES)
    )
  })

  test("every type has an explanation in both languages", () => {
    for (const type of EXCEPTION_TYPES) {
      for (const result of [english, hinglish]) {
        const explanation = text(result, type)
        assert.ok(explanation.length > 60, `${type} is too short`)
        // Three sentences: what happened, why flagged, what to check.
        assert.ok(explanation.split(". ").length >= 3, `${type} is incomplete`)
        // No unfilled placeholders.
        assert.doesNotMatch(explanation, /undefined|null|NaN|\$\{/)
      }
    }
  })

  test("the two languages give different text for every type", () => {
    for (const type of EXCEPTION_TYPES) {
      assert.notEqual(text(english, type), text(hinglish, type))
    }
  })

  test("the language changes only the explanation, never the facts", () => {
    assert.deepEqual(english.summary, hinglish.summary)
    assert.deepEqual(
      english.exceptions.map((e) => ({ ...e, explanation: null })),
      hinglish.exceptions.map((e) => ({ ...e, explanation: null }))
    )
  })

  test("amounts, references and dates come from the engine output", () => {
    for (const result of [english, hinglish]) {
      assert.match(text(result, "missing_credit"), /SETL_MISSING/)
      assert.match(text(result, "missing_credit"), /₹1,12,000\.00/)
      assert.match(text(result, "missing_credit"), /10 Nov 2026/)

      assert.match(text(result, "short_credit"), /TXN_SHORT/)
      assert.match(text(result, "short_credit"), /SETL_SHORT/)
      assert.match(text(result, "short_credit"), /₹1,728\.00/)

      assert.match(text(result, "excess_credit"), /TXN_EXCESS/)
      assert.match(text(result, "excess_credit"), /₹500\.00/)

      assert.match(text(result, "duplicate_credit"), /TXN_DUP2/)
      assert.match(text(result, "duplicate_credit"), /SETL_DUP/)
      assert.match(text(result, "duplicate_credit"), /₹54,300\.00/)

      assert.match(text(result, "late_settlement"), /SETL_LATE/)
      assert.match(text(result, "late_settlement"), /TXN_LATE/)
      assert.match(text(result, "late_settlement"), /18 Nov 2026/)

      assert.match(text(result, "orphan_credit"), /TXN_ORPHAN/)
      assert.match(text(result, "orphan_credit"), /₹18,700\.00/)

      assert.match(text(result, "ambiguous_match"), /SETL_AMBIG/)
      assert.match(text(result, "ambiguous_match"), /TXN_AMB1, TXN_AMB2/)
    }
  })

  test("a late settlement never shows a rupee amount as outstanding", () => {
    assert.match(text(english, "late_settlement"), /No money is outstanding/)
    assert.doesNotMatch(text(english, "late_settlement"), /₹/)
    assert.doesNotMatch(text(hinglish, "late_settlement"), /₹/)
  })

  test("no explanation claims fraud or a confirmed loss", () => {
    const banned =
      /fraud|scam|stolen|theft|chori|dhokha|lost money|you have lost/i
    for (const result of [english, hinglish]) {
      for (const exception of result.exceptions) {
        assert.doesNotMatch(exception.explanation ?? "", banned)
      }
    }
  })

  test("explainException gives the same text as reconcile, in either language", () => {
    // The UI can use this to switch language without a new run.
    for (const exception of english.exceptions) {
      assert.equal(explainException(exception, "en"), exception.explanation)
    }
    for (const exception of english.exceptions) {
      const match = hinglish.exceptions.find((e) => e.id === exception.id)
      assert.equal(explainException(exception, "hinglish"), match?.explanation)
    }
  })

  test("explaining does not change the exception", () => {
    const exception = english.exceptions[0]
    const before = JSON.stringify(exception)
    explainException(exception, "hinglish")
    assert.equal(JSON.stringify(exception), before)
  })

  test("a duplicate with no settlement says so instead of naming one", () => {
    const result = run(
      [],
      ["B1,2026-11-11,,UTR7,CR,500.00", "B2,2026-11-12,,UTR7,CR,500.00"]
    )
    const duplicate = result.exceptions.find(
      (e) => e.type === "duplicate_credit"
    )
    assert.match(
      duplicate?.explanation ?? "",
      /no settlement in the report uses that UTR/
    )
    assert.doesNotMatch(duplicate?.explanation ?? "", /not available/)
  })

  test("two settlements competing for one credit are explained as such", () => {
    const result = run(
      ["S1,2026-11-10,1000.00,", "S2,2026-11-10,1000.00,"],
      ["B1,2026-11-11,,,CR,1000.00"]
    )
    assert.match(
      result.exceptions[0].explanation ?? "",
      /Bank credit B1 fits it by amount and date, but it also fits another settlement/
    )
  })
})
