// Tests for lib/run-store.ts: turning a result into a database record, saving
// it, and failing safely when the database does not cooperate.
//
// The database is always a fake here (the `write` option), so these tests
// need no connection string and never touch Neon.
//
// Run together with the other tests, from the project root in PowerShell:
//   npx tsc lib/reconciliation.test.ts lib/demo-readiness.test.ts lib/run-store.test.ts --outDir $env:TEMP\settlecheck-tests --module commonjs --target es2022 --moduleResolution node10 --esModuleInterop --skipLibCheck --types node
//   node --test $env:TEMP\settlecheck-tests\reconciliation.test.js $env:TEMP\settlecheck-tests\demo-readiness.test.js $env:TEMP\settlecheck-tests\run-store.test.js

import assert from "node:assert/strict"
import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, test } from "node:test"

import { reconcile } from "./reconciliation"
import {
  describeSaveError,
  saveRun,
  toRunRecord,
  trySaveRun,
  type RunRecord,
  type RunWriter,
} from "./run-store"
import type { Exception, Language, ReconcileResult } from "./types"

// --- helpers ----------------------------------------------------------------

const DATA_DIR = join(process.cwd(), "data", "test-cases")

interface Dataset {
  name: string
  statementEndDate: string
  settlementCsv: string
  bankCsv: string
}

/** The ten datasets in data/test-cases. */
const DATASETS: Dataset[] = readdirSync(DATA_DIR)
  .filter((file) => file.endsWith(".expected.json"))
  .sort()
  .map((file) => {
    const expected = JSON.parse(readFileSync(join(DATA_DIR, file), "utf8")) as {
      settlementFile: string
      bankFile: string
      statementEndDate: string
    }
    return {
      name: file.replace(".expected.json", ""),
      statementEndDate: expected.statementEndDate,
      settlementCsv: readFileSync(
        join(DATA_DIR, expected.settlementFile),
        "utf8"
      ),
      bankCsv: readFileSync(join(DATA_DIR, expected.bankFile), "utf8"),
    }
  })

function runDataset(name: string, language: Language = "en") {
  const dataset = DATASETS.find((d) => d.name === name)
  assert.ok(dataset, `dataset ${name} not found`)
  const result = reconcile({ ...dataset, language })
  return {
    result,
    input: { statementEndDate: dataset.statementEndDate, language },
  }
}

/** A realistic month with every exception type. Used by most tests. */
const mixed = () => runDataset("09-mixed")

/** A fake database that remembers what it was asked to write. */
function fakeDatabase() {
  const written: RunRecord[] = []
  const write: RunWriter = async (record) => {
    written.push(record)
  }
  return { written, write }
}

/** A fake database that always fails with the given error. */
function brokenDatabase(error: unknown) {
  let calls = 0
  const write: RunWriter = async () => {
    calls++
    throw error
  }
  return { write, calls: () => calls }
}

const isoDate = (date: Date) => date.toISOString().slice(0, 10)
const rupees = (paise: bigint) => Number(paise) / 100

/**
 * Reads a record back the way a results page would. If this gives the
 * engine's result again, nothing was lost or changed on the way in.
 */
function readBack(record: RunRecord): ReconcileResult {
  const rows = [...record.exceptions.createMany.data].sort(
    (a, b) => a.position - b.position
  )
  return {
    exceptions: rows.map((row) => {
      const exception: Exception = {
        id: row.exceptionId,
        type: row.type,
        amountAtRisk: rupees(row.amountAtRiskPaise),
        settlementRef: row.settlementRef,
        bankRef: row.bankRef,
        explanation: row.explanation,
      }
      if (row.candidateBankRefs.length > 0) {
        exception.candidateBankRefs = row.candidateBankRefs
      }
      if (row.settlementDate)
        exception.settlementDate = isoDate(row.settlementDate)
      if (row.bankDate) exception.bankDate = isoDate(row.bankDate)
      return exception
    }),
    summary: {
      totalSettlements: record.totalSettlements,
      matchedCount: record.matchedCount,
      cleanMatchCount: record.cleanMatchCount,
      pendingCount: record.pendingCount,
      exceptionCount: record.exceptionCount,
      totalAtRisk: rupees(record.totalAtRiskPaise),
      totalOverReceived: rupees(record.totalOverReceivedPaise),
      totalUnverified: rupees(record.totalUnverifiedPaise),
    },
  }
}

// --- the run and its summary ------------------------------------------------

describe("saving a run: the summary", () => {
  test("a successful save writes the run once, with its summary", async () => {
    const { result, input } = mixed()
    const database = fakeDatabase()

    await saveRun(result, input, { write: database.write })

    assert.equal(database.written.length, 1)
    const record = database.written[0]
    assert.equal(record.totalSettlements, 62)
    assert.equal(record.matchedCount, 54)
    assert.equal(record.cleanMatchCount, 45)
    assert.equal(record.pendingCount, 2)
    assert.equal(record.exceptionCount, 19)
    assert.equal(record.language, "en")
  })

  test("the three money totals are saved separately, in whole paise", () => {
    const { result, input } = mixed()
    const record = toRunRecord(result, input)

    // ₹2,00,249.76 not received, ₹66,300.50 received extra, ₹1,16,049 unverified.
    assert.equal(record.totalAtRiskPaise, BigInt(20024976))
    assert.equal(record.totalOverReceivedPaise, BigInt(6630050))
    assert.equal(record.totalUnverifiedPaise, BigInt(11604900))
  })

  test("the statement end date is saved as that calendar day", () => {
    const { result, input } = mixed()
    const record = toRunRecord(result, input)

    assert.equal(
      record.statementEndDate.toISOString(),
      "2026-11-27T00:00:00.000Z"
    )
  })

  test("a DD/MM/YYYY end date is saved as the same day", () => {
    const { result } = mixed()
    const record = toRunRecord(result, {
      statementEndDate: "27/11/2026",
      language: "en",
    })

    assert.equal(isoDate(record.statementEndDate), "2026-11-27")
  })

  test("the language of the explanations is saved", () => {
    const { result, input } = runDataset("10-hinglish-demo", "hinglish")

    assert.equal(toRunRecord(result, input).language, "hinglish")
  })

  test("an end date that is not a date is refused", () => {
    const { result } = mixed()

    assert.throws(
      () => toRunRecord(result, { statementEndDate: "soon", language: "en" }),
      /statement end date is not valid/
    )
  })
})

// --- the exceptions ---------------------------------------------------------

describe("saving a run: the exceptions", () => {
  test("every exception is in the same write as its run", async () => {
    const { result, input } = mixed()
    const database = fakeDatabase()

    await saveRun(result, input, { write: database.write })

    // One write, holding the run and all 19 exceptions: all or nothing.
    assert.equal(database.written.length, 1)
    const rows = database.written[0].exceptions.createMany.data
    assert.equal(rows.length, 19)
    assert.equal(rows.length, result.exceptions.length)
  })

  test("the ranking is kept: position follows the engine's order", () => {
    const { result, input } = mixed()
    const rows = toRunRecord(result, input).exceptions.createMany.data

    assert.deepEqual(
      rows.map((row) => row.position),
      result.exceptions.map((_, index) => index)
    )
    assert.deepEqual(
      rows.map((row) => row.exceptionId),
      result.exceptions.map((exception) => exception.id)
    )
  })

  test("amounts are kept exactly, in paise", () => {
    const { result, input } = mixed()
    const rows = toRunRecord(result, input).exceptions.createMany.data

    for (const [index, row] of rows.entries()) {
      const exception = result.exceptions[index]
      assert.equal(rupees(row.amountAtRiskPaise), exception.amountAtRisk)
      assert.equal(row.type, exception.type)
    }
    // The largest missing credit comes first: ₹1,12,000.
    assert.equal(rows[0].type, "missing_credit")
    assert.equal(rows[0].amountAtRiskPaise, BigInt(11200000))
  })

  test("a late settlement is saved with an amount of zero", () => {
    const { result, input } = runDataset("08-late-settlement")
    const rows = toRunRecord(result, input).exceptions.createMany.data
    const late = rows.filter((row) => row.type === "late_settlement")

    assert.ok(late.length > 0)
    for (const row of late) assert.equal(row.amountAtRiskPaise, BigInt(0))
  })

  test("only an ambiguous match has candidate bank refs", () => {
    const { result, input } = mixed()
    const rows = toRunRecord(result, input).exceptions.createMany.data

    for (const [index, row] of rows.entries()) {
      const exception = result.exceptions[index]
      if (row.type === "ambiguous_match") {
        assert.ok(row.candidateBankRefs.length > 0)
        assert.deepEqual(row.candidateBankRefs, exception.candidateBankRefs)
        assert.equal(row.bankRef, null)
      } else {
        assert.deepEqual(row.candidateBankRefs, [])
      }
    }
  })

  test("references, dates and explanations are copied as they are", () => {
    const { result, input } = mixed()
    const rows = toRunRecord(result, input).exceptions.createMany.data

    for (const [index, row] of rows.entries()) {
      const exception = result.exceptions[index]
      assert.equal(row.settlementRef, exception.settlementRef)
      assert.equal(row.bankRef, exception.bankRef)
      assert.equal(row.explanation, exception.explanation)
      assert.equal(
        row.settlementDate ? isoDate(row.settlementDate) : undefined,
        exception.settlementDate
      )
      assert.equal(
        row.bankDate ? isoDate(row.bankDate) : undefined,
        exception.bankDate
      )
    }
  })

  test("a clean run is saved with no exceptions", () => {
    const { result, input } = runDataset("01-clean")
    const record = toRunRecord(result, input)

    assert.equal(record.exceptionCount, 0)
    assert.deepEqual(record.exceptions.createMany.data, [])
  })

  for (const dataset of DATASETS) {
    for (const language of ["en", "hinglish"] as const) {
      test(`${dataset.name} (${language}) reads back exactly as the engine returned it`, () => {
        const { result, input } = runDataset(dataset.name, language)

        assert.deepStrictEqual(readBack(toRunRecord(result, input)), result)
      })
    }
  }

  test("saving does not change the result it is given", async () => {
    const { result, input } = mixed()
    const before = structuredClone(result)

    await saveRun(result, input, { write: fakeDatabase().write })

    assert.deepStrictEqual(result, before)
  })

  test("the record does not share arrays with the result", () => {
    const { result, input } = runDataset("06-ambiguous-match")
    const rows = toRunRecord(result, input).exceptions.createMany.data
    const index = result.exceptions.findIndex((e) => e.candidateBankRefs)

    assert.ok(index >= 0)
    assert.notEqual(
      rows[index].candidateBankRefs,
      result.exceptions[index].candidateBankRefs
    )
  })

  for (const [label, amount] of [
    ["negative", -1],
    ["not a number", Number.NaN],
    ["infinite", Number.POSITIVE_INFINITY],
    ["too large to be exact", 1e17],
  ] as const) {
    test(`an amount that is ${label} is refused, and nothing is written`, async () => {
      const { result, input } = mixed()
      const broken = structuredClone(result)
      broken.exceptions[0].amountAtRisk = amount
      const database = fakeDatabase()

      await assert.rejects(
        saveRun(broken, input, { write: database.write }),
        /is not a valid amount/
      )
      assert.equal(database.written.length, 0)
    })
  }
})

// --- when the database fails ------------------------------------------------

describe("saving a run: when the database fails", () => {
  test("saveRun passes a database error on to its caller", async () => {
    const { result, input } = mixed()
    const database = brokenDatabase(new Error("connection refused"))

    await assert.rejects(
      saveRun(result, input, { write: database.write }),
      /connection refused/
    )
    assert.equal(database.calls(), 1)
  })

  test("trySaveRun returns true when the run is saved, and logs nothing", async (t) => {
    const log = t.mock.method(console, "error", () => {})
    const { result, input } = mixed()
    const database = fakeDatabase()

    const saved = await trySaveRun(result, input, { write: database.write })

    assert.equal(saved, true)
    assert.equal(database.written.length, 1)
    assert.equal(log.mock.callCount(), 0)
  })

  test("a database failure does not throw, and the result is untouched", async (t) => {
    const log = t.mock.method(console, "error", () => {})
    const { result, input } = mixed()
    const before = structuredClone(result)
    const database = brokenDatabase(new Error("connection refused"))

    // This is the upload action's flow: reconcile first, then try to save,
    // then return the result whatever happened.
    const saved = await trySaveRun(result, input, { write: database.write })
    const outcome = { status: "ok" as const, result }

    assert.equal(saved, false)
    assert.deepStrictEqual(outcome.result, before)
    assert.equal(outcome.result.summary.totalAtRisk, 200249.76)
    assert.equal(log.mock.callCount(), 1)
    assert.equal(database.calls(), 1) // no retry
  })

  test("a result that cannot be converted does not throw either", async (t) => {
    const log = t.mock.method(console, "error", () => {})
    const { result, input } = mixed()
    const database = fakeDatabase()

    const saved = await trySaveRun(
      result,
      { ...input, statementEndDate: "not a date" },
      { write: database.write }
    )

    assert.equal(saved, false)
    assert.equal(database.written.length, 0)
    assert.equal(log.mock.callCount(), 1)
  })

  test("a database that never answers is given up on after the timeout", async (t) => {
    const log = t.mock.method(console, "error", () => {})
    const { result, input } = mixed()
    const never: RunWriter = () => new Promise<void>(() => {})

    const started = Date.now()
    const saved = await trySaveRun(result, input, {
      write: never,
      timeoutMs: 25,
    })

    assert.equal(saved, false)
    assert.ok(Date.now() - started < 2000)
    assert.match(
      String(log.mock.calls[0].arguments[0]),
      /Timed out after 25 ms/
    )
  })

  test("something thrown that is not an Error is handled too", async (t) => {
    const log = t.mock.method(console, "error", () => {})
    const { result, input } = mixed()

    const saved = await trySaveRun(result, input, {
      write: brokenDatabase("boom").write,
    })

    assert.equal(saved, false)
    assert.equal(
      log.mock.calls[0].arguments[0],
      "Run was not saved: unknown error"
    )
  })
})

// --- what reaches the log ---------------------------------------------------

describe("saving a run: what is logged", () => {
  // Made-up values in the shape of real ones.
  const SECRET_URL =
    "postgresql://example_login:npg_S3cretPassw0rd@ep-fake-name-12345678-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require"

  test("only one string is logged, never the error object", async (t) => {
    const log = t.mock.method(console, "error", () => {})
    const { result, input } = mixed()
    // Driver errors can carry the connection settings as extra properties.
    const error = Object.assign(new Error("connection refused"), {
      config: { connectionString: SECRET_URL },
      cause: new Error(SECRET_URL),
    })

    await trySaveRun(result, input, { write: brokenDatabase(error).write })

    const args = log.mock.calls[0].arguments
    assert.equal(args.length, 1)
    assert.equal(args[0], "Run was not saved: Error: connection refused")
  })

  test("a connection string in the message is blanked out", () => {
    const text = describeSaveError(
      new Error(`Can't reach database at ${SECRET_URL}`)
    )

    assert.equal(text, "Error: Can't reach database at [redacted url]")
    assert.doesNotMatch(
      text,
      /npg_S3cretPassw0rd|example_login|neon\.tech|ep-fake/
    )
  })

  test("a bare host name and a login name are blanked out", () => {
    const host = "ep-fake-name-12345678-pooler.ap-southeast-1.aws.neon.tech"
    const text = describeSaveError(
      new Error(
        `password authentication failed for user "example_login" at ${host}:5432`
      )
    )

    assert.doesNotMatch(text, /example_login|neon\.tech|ep-fake/)
    assert.match(text, /password authentication failed for user \[redacted\]/)
  })

  test("a Prisma error keeps its code and last line, not the query", () => {
    // Prisma puts the failing query, with its data, in the message.
    const error = Object.assign(
      new Error(
        [
          "",
          "Invalid `prisma.reconciliationRun.create()` invocation:",
          "{ data: { exceptions: [{ bankRef: 'BANK-TXN-0042', amountAtRiskPaise: 11200000n }] } }",
          "",
          "Unique constraint failed on the fields: (`run_id`,`exception_id`)",
        ].join("\n")
      ),
      { name: "PrismaClientKnownRequestError", code: "P2002" }
    )

    assert.equal(
      describeSaveError(error),
      "PrismaClientKnownRequestError P2002: Unique constraint failed on the fields: (`run_id`,`exception_id`)"
    )
  })

  test("a very long message is cut short", () => {
    const text = describeSaveError(new Error("x".repeat(5000)))

    assert.ok(text.length <= "Error: ".length + 300)
  })
})
