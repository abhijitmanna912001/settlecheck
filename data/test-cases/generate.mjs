// Builds the ten test dataset pairs in this folder, their expected results
// and README.md.
//
//   node data/test-cases/generate.mjs
//
// This script never imports the reconciliation engine. Every row is created
// for a named scenario ("short", "missing", ...), and the expected result is
// written down from that scenario and the business rules restated below. The
// engine is then tested against these expectations in
// lib/demo-readiness.test.ts, so an engine bug cannot hide by agreeing with
// itself.
//
// Everything is synthetic: the merchant, the gateway (ZapPay), every
// reference number and every amount are made up. The output is the same on
// every run, because the random numbers come from a fixed seed.

import { writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const here = dirname(fileURLToPath(import.meta.url))

// --- Business rules, restated independently of the engine --------------------

/** A credit is on time up to this many calendar days after settlement. */
const WINDOW_DAYS = 2
/** Amounts within ₹1 (100 paise) count as equal. */
const TOLERANCE_PAISE = 100
/** Dashboard order: not received, received extra, unverified, late. */
const CATEGORY_RANK = {
  missing_credit: 0,
  short_credit: 0,
  duplicate_credit: 1,
  excess_credit: 1,
  ambiguous_match: 2,
  orphan_credit: 2,
  late_settlement: 3,
}
const TYPES = Object.keys(CATEGORY_RANK)

// --- Small helpers -----------------------------------------------------------

// All dates are in November 2026. 1 November is day 305 of the year, which
// is used inside NEFT-style UTRs.
const YEAR = 2026
const MONTH = 11
const DAYS_BEFORE_NOVEMBER = 304
const GATEWAY = "ZAPPAY PAYMENTS PVT LTD"

function check(condition, message) {
  if (!condition) throw new Error(`Bad fixture design: ${message}`)
}

/** A small seeded random number generator (mulberry32). */
function seededRandom(seed) {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const toPaise = (rupees) => Math.round(rupees * 100)
const pad = (number, width = 2) => String(number).padStart(width, "0")
const isoDate = (day) => `${YEAR}-${MONTH}-${pad(day)}`
const bankDate = (day) => `${pad(day)}/${MONTH}/${YEAR}`
const plainAmount = (paise) => (paise / 100).toFixed(2)
const indianNumber = new Intl.NumberFormat("en-IN", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})
const indianAmount = (paise) => indianNumber.format(paise / 100)
const rupeeText = (rupees) => `₹${indianNumber.format(rupees)}`
/** Wraps a CSV cell in quotes when it contains a comma or a quote. */
const csvCell = (text) =>
  /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text

// --- Building one dataset ----------------------------------------------------

function buildCase(spec) {
  const random = seededRandom(spec.seed)
  const digits = (count) =>
    Array.from({ length: count }, () => Math.floor(random() * 10)).join("")

  const usedUtrs = new Set()
  function newUtr(day, bankCode = "UTIB") {
    let utr
    do {
      utr = `${bankCode}N26${DAYS_BEFORE_NOVEMBER + day}${digits(6)}`
    } while (usedUtrs.has(utr))
    usedUtrs.add(utr)
    return utr
  }

  const ID_LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz0123456789"
  const usedIds = new Set()
  function newSettlementId() {
    let id
    do {
      id =
        "setl_" +
        Array.from(
          { length: 14 },
          () => ID_LETTERS[Math.floor(random() * ID_LETTERS.length)]
        ).join("")
    } while (usedIds.has(id))
    usedIds.add(id)
    return id
  }

  const settlements = []
  const bankRows = []
  const flagged = [] // { type, paise, settlement, credit, candidates }
  const counts = { matched: 0, clean: 0, pending: 0 }

  function addSettlement(day, rupees, withUtr = true) {
    check(day >= 1 && day <= spec.endDay, `settlement day ${day} out of range`)
    const settlement = {
      id: newSettlementId(),
      day,
      paise: toPaise(rupees),
      utr: withUtr ? newUtr(day) : null,
      // Set for settlements that are expected to reach the fallback rule.
      fallback: null,
    }
    settlements.push(settlement)
    return settlement
  }

  function addBankRow(day, paise, utr, type, narration) {
    // A statement cannot contain rows dated after its own end date.
    check(day >= 1 && day <= spec.endDay, `bank day ${day} is after the end`)
    const row = { day, paise, utr, type, narration, ref: null }
    bankRows.push(row)
    return row
  }

  /** A payout from the gateway: NEFT when it has a UTR, IMPS when it has not. */
  function gatewayCredit(day, paise, utr) {
    const narration =
      utr === null
        ? `IMPS-6${DAYS_BEFORE_NOVEMBER + day}${digits(8)}-${GATEWAY}-SETTLEMENT`
        : `NEFT CR-UTIB0000100-${GATEWAY}-${utr}`
    return addBankRow(day, paise, utr, "CR", narration)
  }

  function flag(type, paise, settlement, credit, candidates) {
    flagged.push({ type, paise, settlement, credit, candidates })
  }

  // One function per scenario. Each adds its rows and records what the
  // business rules say the outcome must be.
  const scenarios = {
    // Same UTR, on time, amount within ₹1: a clean match.
    clean({ day, amount, delay = 1, diffPaise = 0 }) {
      check(delay >= 0 && delay <= WINDOW_DAYS, "clean must be on time")
      check(Math.abs(diffPaise) <= TOLERANCE_PAISE, "clean must be within ₹1")
      const settlement = addSettlement(day, amount)
      gatewayCredit(day + delay, settlement.paise + diffPaise, settlement.utr)
      counts.matched++
      counts.clean++
    },

    // No UTR on either side, exactly one credit fits: a clean fallback match.
    cleanNoUtr({ day, amount, delay = 1 }) {
      check(delay >= 0 && delay <= WINDOW_DAYS, "fallback must be on time")
      const settlement = addSettlement(day, amount, false)
      const credit = gatewayCredit(day + delay, settlement.paise, null)
      settlement.fallback = { candidates: [credit], unique: true }
      counts.matched++
      counts.clean++
    },

    // No credit, and the statement runs past the window: missing.
    missing({ day, amount }) {
      check(day + WINDOW_DAYS < spec.endDay, "missing needs the window passed")
      const settlement = addSettlement(day, amount)
      settlement.fallback = { candidates: [], unique: false }
      flag("missing_credit", settlement.paise, settlement, null)
    },

    // No credit yet, but the statement ends inside the window: pending.
    pending({ day, amount }) {
      check(day + WINDOW_DAYS >= spec.endDay, "pending must be inside window")
      const settlement = addSettlement(day, amount)
      settlement.fallback = { candidates: [], unique: false }
      counts.pending++
    },

    // Same UTR, credited more than ₹1 less.
    short({ day, amount, shortBy, delay = 1 }) {
      const by = toPaise(shortBy)
      check(by > TOLERANCE_PAISE, "short must be more than ₹1")
      const settlement = addSettlement(day, amount)
      const credit = gatewayCredit(
        day + delay,
        settlement.paise - by,
        settlement.utr
      )
      counts.matched++
      flag("short_credit", by, settlement, credit)
    },

    // Same UTR, credited more than ₹1 extra.
    excess({ day, amount, extra, delay = 1 }) {
      const by = toPaise(extra)
      check(by > TOLERANCE_PAISE, "excess must be more than ₹1")
      const settlement = addSettlement(day, amount)
      const credit = gatewayCredit(
        day + delay,
        settlement.paise + by,
        settlement.utr
      )
      counts.matched++
      flag("excess_credit", by, settlement, credit)
    },

    // The same UTR credited more than once. The earliest credit is the real
    // one; each later copy is a duplicate for its full amount. If the first
    // credit is also short, that shortfall is reported as well.
    duplicate({ day, amount, delay = 1, copies = 1, firstShortBy = 0 }) {
      check(delay >= 0 && delay <= WINDOW_DAYS, "first credit must be on time")
      const settlement = addSettlement(day, amount)
      const shortBy = toPaise(firstShortBy)
      const creditPaise = settlement.paise - shortBy
      const first = gatewayCredit(day + delay, creditPaise, settlement.utr)
      counts.matched++
      if (shortBy > 0) {
        check(shortBy > TOLERANCE_PAISE, "short must be more than ₹1")
        flag("short_credit", shortBy, settlement, first)
      }
      for (let copy = 1; copy <= copies; copy++) {
        // Strictly later than the first, so "earliest" is never a tie.
        const extra = gatewayCredit(
          day + delay + copy,
          creditPaise,
          settlement.utr
        )
        flag("duplicate_credit", creditPaise, settlement, extra)
      }
    },

    // Same UTR, full amount, but after the window. Amount at risk is zero.
    late({ day, amount, delay }) {
      check(delay > WINDOW_DAYS, "late must be after the window")
      const settlement = addSettlement(day, amount)
      const credit = gatewayCredit(
        day + delay,
        settlement.paise,
        settlement.utr
      )
      counts.matched++
      flag("late_settlement", 0, settlement, credit)
    },

    // No UTR, and more than one credit fits by amount and date.
    ambiguous({ day, amount, delays, otherParty }) {
      check(delays.length > 1, "ambiguous needs at least two candidates")
      const settlement = addSettlement(day, amount, false)
      const candidates = delays.map((delay, index) => {
        check(delay >= 0 && delay <= WINDOW_DAYS, "candidate must be in window")
        return index === 0
          ? gatewayCredit(day + delay, settlement.paise, null)
          : addBankRow(
              day + delay,
              settlement.paise,
              null,
              "CR",
              `IMPS-6${DAYS_BEFORE_NOVEMBER + day + delay}${digits(8)}-${otherParty}`
            )
      })
      settlement.fallback = { candidates, unique: false }
      flag("ambiguous_match", settlement.paise, settlement, null, candidates)
    },

    // Two settlements without a UTR and of the same amount, but one credit.
    // Neither can be confirmed, so both are ambiguous.
    ambiguousPair({ day, amount, delay = 1 }) {
      const first = addSettlement(day, amount, false)
      const second = addSettlement(day, amount, false)
      const credit = gatewayCredit(day + delay, first.paise, null)
      for (const settlement of [first, second]) {
        settlement.fallback = { candidates: [credit], unique: false }
        flag("ambiguous_match", settlement.paise, settlement, null, [credit])
      }
    },

    // A bank credit that belongs to no settlement.
    orphan({ day, amount, party, bankCode, note }) {
      const paise = toPaise(amount)
      const credit = bankCode
        ? (() => {
            const utr = newUtr(day, bankCode)
            return addBankRow(
              day,
              paise,
              utr,
              "CR",
              `NEFT CR-${bankCode}0000042-${party}-${utr}`
            )
          })()
        : addBankRow(
            day,
            paise,
            null,
            "CR",
            `UPI/CR/${digits(12)}/${party}/${note}`
          )
      flag("orphan_credit", paise, null, credit)
    },

    // Money going out. Never part of reconciliation.
    debit({ day, amount, narration }) {
      addBankRow(day, toPaise(amount), null, "DR", narration)
    },
  }

  for (const item of spec.items) {
    check(scenarios[item.kind], `unknown scenario ${item.kind}`)
    scenarios[item.kind](item)
  }

  // Files are in date order, like real exports. Array.sort is stable, so
  // rows on the same day keep the order they were created in.
  settlements.sort((a, b) => a.day - b.day)
  bankRows.sort((a, b) => a.day - b.day)
  let nextRef = 40100000 + spec.number * 100000
  for (const row of bankRows) {
    nextRef += 1 + Math.floor(random() * 800)
    row.ref = `S${nextRef}`
  }

  // --- Design check: the fallback rule, applied by hand -----------------------
  // A settlement reaches the fallback rule when no bank credit carries its
  // UTR. Its candidates are the credits that no UTR match has claimed, where
  // not both sides have a UTR, the amount is within ₹1 and the credit lands
  // inside the window. This confirms each fixture produces the scenario it
  // was built for, and no accidental extra candidates.
  const credits = bankRows.filter((row) => row.type === "CR")
  const settlementUtrs = new Set(settlements.map((s) => s.utr).filter(Boolean))
  const creditUtrs = new Set(credits.map((c) => c.utr).filter(Boolean))
  const seenUnknownUtrs = new Set()
  const freeCredits = credits.filter((credit) => {
    if (credit.utr === null) return true
    if (settlementUtrs.has(credit.utr)) return false
    // Later copies of a repeated unknown UTR are duplicates, not candidates.
    if (seenUnknownUtrs.has(credit.utr)) return false
    seenUnknownUtrs.add(credit.utr)
    return true
  })
  const claims = new Map()
  for (const settlement of settlements) {
    const reachesFallback =
      settlement.utr === null || !creditUtrs.has(settlement.utr)
    check(
      reachesFallback === (settlement.fallback !== null),
      `${settlement.id} fallback design mismatch`
    )
    if (!reachesFallback) continue

    const found = freeCredits.filter((credit) => {
      const bothHaveUtr = settlement.utr !== null && credit.utr !== null
      const days = credit.day - settlement.day
      return (
        !bothHaveUtr &&
        Math.abs(credit.paise - settlement.paise) <= TOLERANCE_PAISE &&
        days >= 0 &&
        days <= WINDOW_DAYS
      )
    })
    const designed = settlement.fallback.candidates
    check(
      found.length === designed.length &&
        found.every((credit) => designed.includes(credit)),
      `${settlement.id} has unplanned fallback candidates`
    )
    for (const credit of found) {
      claims.set(credit, (claims.get(credit) ?? 0) + 1)
    }
  }
  for (const settlement of settlements) {
    if (settlement.fallback?.unique) {
      check(
        claims.get(settlement.fallback.candidates[0]) === 1,
        `${settlement.id} fallback credit is wanted by another settlement`
      )
    }
  }

  // --- Expected result ---------------------------------------------------------
  const expectedExceptions = flagged
    .map((item) => {
      const isBankKeyed =
        item.type === "duplicate_credit" || item.type === "orphan_credit"
      const exception = {
        type: item.type,
        settlementRef: item.settlement?.id ?? null,
        bankRef: item.credit?.ref ?? null,
        amountAtRisk: item.paise / 100,
      }
      if (item.candidates) {
        // Earliest first; same-day candidates keep file order.
        exception.candidateBankRefs = [...item.candidates]
          .sort((a, b) => bankRows.indexOf(a) - bankRows.indexOf(b))
          .map((credit) => credit.ref)
      }
      const id = `${item.type}:${isBankKeyed ? item.credit.ref : item.settlement.id}`
      return { exception, id }
    })
    .sort(
      (a, b) =>
        CATEGORY_RANK[a.exception.type] - CATEGORY_RANK[b.exception.type] ||
        b.exception.amountAtRisk - a.exception.amountAtRisk ||
        (a.id < b.id ? -1 : 1)
    )
    .map((item) => item.exception)

  const totalOf = (types) =>
    flagged
      .filter((item) => types.includes(item.type))
      .reduce((sum, item) => sum + item.paise, 0) / 100
  const countByType = Object.fromEntries(
    TYPES.map((type) => [
      type,
      flagged.filter((item) => item.type === type).length,
    ])
  )

  const expected = {
    name: spec.name,
    purpose: spec.purpose,
    settlementFile: `${spec.slug}.settlements.csv`,
    bankFile: `${spec.slug}.bank.csv`,
    statementEndDate: isoDate(spec.endDay),
    settlementRows: settlements.length,
    bankRows: bankRows.length,
    bankCredits: credits.length,
    bankDebits: bankRows.length - credits.length,
    summary: {
      totalSettlements: settlements.length,
      matchedCount: counts.matched,
      cleanMatchCount: counts.clean,
      pendingCount: counts.pending,
      exceptionCount: flagged.length,
      totalAtRisk: totalOf(["missing_credit", "short_credit"]),
      totalOverReceived: totalOf(["duplicate_credit", "excess_credit"]),
      totalUnverified: totalOf(["ambiguous_match", "orphan_credit"]),
    },
    countByType,
    exceptions: expectedExceptions,
  }

  // Every settlement is exactly one of matched, pending, missing, ambiguous.
  check(
    counts.matched +
      counts.pending +
      countByType.missing_credit +
      countByType.ambiguous_match ===
      settlements.length,
    "settlement counts do not add up"
  )
  check(
    new Set(bankRows.map((row) => row.ref)).size === bankRows.length,
    "bank transaction IDs must be unique"
  )

  // --- CSV text ----------------------------------------------------------------
  const settlementCsv =
    [
      "settlement_id,settlement_date,amount,utr",
      ...settlements.map((s) =>
        [s.id, isoDate(s.day), plainAmount(s.paise), s.utr ?? ""].join(",")
      ),
    ].join("\n") + "\n"

  const bankCsv =
    [
      "txn_id,txn_date,narration,utr,type,amount",
      ...bankRows.map((row) => {
        // Some banks export amounts with Indian commas, which must be quoted.
        const amount =
          random() < 0.2 ? indianAmount(row.paise) : plainAmount(row.paise)
        return [
          row.ref,
          bankDate(row.day),
          csvCell(row.narration),
          row.utr ?? "",
          row.type,
          csvCell(amount),
        ].join(",")
      }),
    ].join("\n") + "\n"

  return { spec, expected, settlementCsv, bankCsv }
}

// --- The ten datasets --------------------------------------------------------

/** Six ordinary clean settlements, reused by the single-scenario datasets. */
const sixClean = [
  { kind: "clean", day: 2, amount: 48250, delay: 1 },
  { kind: "clean", day: 3, amount: 124500, delay: 1 },
  { kind: "clean", day: 4, amount: 9875.5, delay: 0 },
  { kind: "clean", day: 9, amount: 205000, delay: 1 },
  { kind: "clean", day: 16, amount: 7450.25, delay: 2 },
  { kind: "clean", day: 17, amount: 33410, delay: 1 },
]
const rentDebit = {
  kind: "debit",
  day: 5,
  amount: 35000,
  narration: "NEFT DR-HDFC0000240-GREEN PARK ESTATES-SHOP RENT, NOV",
}
const packagingDebit = {
  kind: "debit",
  day: 10,
  amount: 12500,
  narration: "UPI/DR/631412345678/SHREE PACKAGING/BOXES AND TAPE",
}

/** The mixed dataset: mostly clean, with a realistic sprinkle of everything. */
function mixedItems() {
  const random = seededRandom(909)
  const items = []
  for (let i = 0; i < 42; i++) {
    const rupees = Math.round(1500 + random() * 178500)
    const paise = random() < 0.3 ? Math.floor(random() * 100) / 100 : 0
    items.push({
      kind: "clean",
      day: 1 + Math.floor(random() * 24),
      amount: rupees + paise,
      delay: Math.floor(random() * 3),
      // About one in seven clean credits is off by up to ₹1 (rounding).
      diffPaise: random() < 0.15 ? Math.floor(random() * 201) - 100 : 0,
    })
  }
  return [
    ...items,
    { kind: "cleanNoUtr", day: 3, amount: 33410 },
    { kind: "cleanNoUtr", day: 11, amount: 12875 },
    { kind: "cleanNoUtr", day: 18, amount: 46090 },
    { kind: "missing", day: 5, amount: 112000 },
    { kind: "missing", day: 14, amount: 18450.75 },
    { kind: "missing", day: 21, amount: 64200 },
    { kind: "short", day: 6, amount: 86400, shortBy: 1728 },
    { kind: "short", day: 12, amount: 25000, shortBy: 1.01 },
    { kind: "short", day: 19, amount: 143500, shortBy: 2870 },
    { kind: "excess", day: 8, amount: 22150, extra: 500 },
    { kind: "excess", day: 16, amount: 40000, extra: 2500.5 },
    { kind: "duplicate", day: 9, amount: 54300 },
    { kind: "duplicate", day: 20, amount: 10000, firstShortBy: 1000 },
    { kind: "late", day: 4, amount: 39990, delay: 5 },
    { kind: "late", day: 13, amount: 150000, delay: 9 },
    {
      kind: "ambiguous",
      day: 15,
      amount: 4999,
      delays: [1, 2],
      otherParty: "ROHIT ENTERPRISES-INV 0417",
    },
    { kind: "ambiguousPair", day: 22, amount: 7500 },
    { kind: "pending", day: 25, amount: 61275 },
    { kind: "pending", day: 26, amount: 9980 },
    {
      kind: "orphan",
      day: 10,
      amount: 18700,
      party: "MEHTA TRADERS",
      bankCode: "ICIC",
    },
    {
      kind: "orphan",
      day: 17,
      amount: 2350,
      party: "RAHUL SHARMA",
      note: "ORDER 1182",
    },
    {
      kind: "orphan",
      day: 23,
      amount: 75000,
      party: "KAVERI WHOLESALE LLP",
      bankCode: "SBIN",
    },
    rentDebit,
    packagingDebit,
    {
      kind: "debit",
      day: 7,
      amount: 4720,
      narration: "ACH D-BESCOM ELECTRICITY-BILL 1107",
    },
    {
      kind: "debit",
      day: 15,
      amount: 86300,
      narration: "NEFT DR-ICIC0000042-SALARY NOV, STAFF BATCH 1",
    },
    {
      kind: "debit",
      day: 20,
      amount: 17.7,
      narration: "SMS ALERT CHARGES OCT-2026 INCL GST",
    },
    {
      kind: "debit",
      day: 24,
      amount: 21500,
      narration: "GST PAYMENT-CPIN 26112400018842",
    },
  ]
}

const specs = [
  {
    slug: "01-clean",
    name: "Clean reconciliation",
    purpose:
      "Every settlement has its bank credit. Shows the empty state, and that the edges of the rules still count as clean: a credit exactly 2 days later, a credit exactly ₹1 over, a credit 50 paise under, and one settlement matched without a UTR.",
    endDay: 20,
    items: [
      ...sixClean,
      { kind: "clean", day: 5, amount: 67320, delay: 2 },
      { kind: "clean", day: 6, amount: 15999, delay: 1, diffPaise: -50 },
      { kind: "cleanNoUtr", day: 10, amount: 28640 },
      { kind: "clean", day: 11, amount: 86400, delay: 1, diffPaise: 100 },
      { kind: "clean", day: 12, amount: 22150, delay: 1 },
      { kind: "clean", day: 13, amount: 54300, delay: 2 },
      rentDebit,
      packagingDebit,
    ],
  },
  {
    slug: "02-missing-credit",
    name: "Missing credit",
    purpose:
      "Two settlements never reach the bank, and one is still pending. Shows that a settlement inside its 2-day window is not reported as missing.",
    endDay: 20,
    items: [
      ...sixClean,
      { kind: "missing", day: 5, amount: 112000 },
      { kind: "missing", day: 12, amount: 18450.75 },
      { kind: "pending", day: 19, amount: 61275 },
      rentDebit,
    ],
  },
  {
    slug: "03-short-credit",
    name: "Short credit",
    purpose:
      "Two settlements are credited for less than expected: one by a typical 2% fee, one by ₹1.01, just over the ₹1 tolerance. A third is exactly ₹1 short, which is still clean.",
    endDay: 20,
    items: [
      ...sixClean,
      { kind: "short", day: 6, amount: 86400, shortBy: 1728 },
      { kind: "short", day: 13, amount: 25000, shortBy: 1.01 },
      { kind: "clean", day: 11, amount: 15999, delay: 1, diffPaise: -100 },
      packagingDebit,
    ],
  },
  {
    slug: "04-excess-credit",
    name: "Excess credit",
    purpose:
      "Two settlements are credited for more than expected. The extra is money that may have to go back, so it counts as over received, not at risk.",
    endDay: 20,
    items: [
      ...sixClean,
      { kind: "excess", day: 6, amount: 22150, extra: 500 },
      { kind: "excess", day: 13, amount: 40000, extra: 2500.5 },
      rentDebit,
    ],
  },
  {
    slug: "05-duplicate-credit",
    name: "Duplicate credit",
    purpose:
      "The same UTR is credited more than once: once doubled, once tripled, and once doubled where the first credit was also ₹1,000 short. The last one shows a short credit and a duplicate on one settlement.",
    endDay: 20,
    items: [
      ...sixClean,
      { kind: "duplicate", day: 5, amount: 54300 },
      { kind: "duplicate", day: 11, amount: 8000, copies: 2 },
      { kind: "duplicate", day: 14, amount: 10000, firstShortBy: 1000 },
      packagingDebit,
    ],
  },
  {
    slug: "06-ambiguous-match",
    name: "Ambiguous match",
    purpose:
      "Settlements without a UTR that cannot be pinned to one bank credit: one with two possible credits, and two settlements competing for a single credit. A fourth settlement without a UTR has exactly one possible credit and matches cleanly.",
    endDay: 20,
    items: [
      ...sixClean.slice(0, 5),
      {
        kind: "ambiguous",
        day: 8,
        amount: 4999,
        delays: [1, 2],
        otherParty: "ROHIT ENTERPRISES-INV 0417",
      },
      { kind: "ambiguousPair", day: 12, amount: 7500 },
      { kind: "cleanNoUtr", day: 14, amount: 28640 },
      rentDebit,
    ],
  },
  {
    slug: "07-orphan-credit",
    name: "Orphan credit",
    purpose:
      "Two bank credits that belong to no settlement: a NEFT from another business with its own UTR, and a UPI payment straight from a customer. Debits in the same statement are ignored.",
    endDay: 20,
    items: [
      ...sixClean,
      {
        kind: "orphan",
        day: 9,
        amount: 18700,
        party: "MEHTA TRADERS",
        bankCode: "ICIC",
      },
      {
        kind: "orphan",
        day: 14,
        amount: 2350,
        party: "RAHUL SHARMA",
        note: "ORDER 1182",
      },
      rentDebit,
      packagingDebit,
    ],
  },
  {
    slug: "08-late-settlement",
    name: "Late settlement",
    purpose:
      "Two settlements arrive in full but after the 2-day window: one on day 3, just late, and one 9 days later. A third arrives exactly on day 2 and is on time. Nothing is at risk.",
    endDay: 24,
    items: [
      ...sixClean,
      { kind: "late", day: 6, amount: 39990, delay: 3 },
      { kind: "late", day: 10, amount: 150000, delay: 9 },
      { kind: "clean", day: 12, amount: 67320, delay: 2 },
      rentDebit,
    ],
  },
  {
    slug: "09-mixed",
    name: "Mixed realistic month",
    purpose:
      "A realistic month for a busy store: 62 settlements, mostly clean, with every exception type, pending settlements at the end of the period, and ordinary business debits in the statement.",
    endDay: 27,
    items: mixedItems(),
  },
  {
    slug: "10-hinglish-demo",
    name: "Hinglish demonstration",
    purpose:
      "A small, round-number dataset for explaining the product to a merchant in Hinglish: one payout that never came, one that came ₹500 short, one that came twice and one that came late.",
    endDay: 20,
    items: [
      { kind: "clean", day: 2, amount: 15000 },
      { kind: "clean", day: 3, amount: 22000 },
      { kind: "late", day: 4, amount: 20000, delay: 6 },
      { kind: "clean", day: 5, amount: 18500 },
      { kind: "missing", day: 6, amount: 12000 },
      { kind: "clean", day: 9, amount: 30000 },
      { kind: "short", day: 10, amount: 25000, shortBy: 500 },
      { kind: "duplicate", day: 12, amount: 8000 },
      { kind: "pending", day: 19, amount: 16000 },
      {
        kind: "debit",
        day: 7,
        amount: 9000,
        narration: "UPI/DR/631118822004/LAXMI TEXTILES/SAREE STOCK",
      },
    ],
  },
].map((spec, index) => ({
  ...spec,
  number: index + 1,
  seed: 1000 + index * 77,
}))

// --- README ------------------------------------------------------------------

const TYPE_LABELS = {
  missing_credit: "Missing credit",
  short_credit: "Short credit",
  duplicate_credit: "Duplicate credit",
  excess_credit: "Excess credit",
  ambiguous_match: "Ambiguous match",
  orphan_credit: "Orphan credit",
  late_settlement: "Late settlement",
}

function readme(cases) {
  const lines = [
    "# SettleCheck test datasets",
    "",
    "Ten pairs of files for testing and demos. Everything here is synthetic: the merchant, the gateway (ZapPay), every reference number and every amount are made up.",
    "",
    "Each dataset has three files:",
    "",
    "- `NN-name.settlements.csv`: upload as the settlement report.",
    "- `NN-name.bank.csv`: upload as the bank statement.",
    "- `NN-name.expected.json`: the expected result, used by the tests.",
    "",
    "When uploading, pick the **statement end date** shown for the dataset. Every date is in November 2026.",
    "",
    "## How the expected results were established",
    "",
    "The files are built by `generate.mjs` in this folder, which never calls the reconciliation engine. Each row is created for a named scenario, and the expected result is written down from that scenario and the business rules:",
    "",
    "- A credit matches its settlement by UTR. Without a UTR, a match needs exactly one credit within ₹1 and within 2 calendar days.",
    "- **Missing**: no credit, and the statement runs more than 2 days past the settlement date. **Pending**: no credit yet, but the statement ends inside those 2 days (not an exception).",
    "- **Short / excess**: the credit differs from the settlement by more than ₹1. The amount is the difference.",
    "- **Duplicate**: a UTR credited more than once. The earliest credit is the real one; each later copy is an exception for its full amount.",
    "- **Late**: the full amount arrived more than 2 days after settlement. The amount is ₹0.",
    "- **Ambiguous**: no UTR, and more than one pairing is possible. The amount is the settlement amount.",
    "- **Orphan**: a bank credit that belongs to no settlement. The amount is the credit amount.",
    "- **Total at risk** = missing + short. **Total over received** = duplicate + excess. **Total unverified** = ambiguous + orphan.",
    "- Exceptions are listed in dashboard order: not received, received extra, unverified, late; largest amount first inside each group.",
    "",
    "`lib/demo-readiness.test.ts` then runs the real parser and engine on every dataset and compares the output with these expectations.",
    "",
    "To rebuild the files: `node data/test-cases/generate.mjs`. The output is identical on every run.",
    "",
    "## Summary",
    "",
    "| Dataset | End date | Settlements | Bank rows | Matched | Clean | Pending | Exceptions | At risk | Over received | Unverified |",
    "|---|---|---|---|---|---|---|---|---|---|---|",
    ...cases.map(({ spec, expected: e }) =>
      [
        "",
        `\`${spec.slug}\``,
        e.statementEndDate,
        e.settlementRows,
        e.bankRows,
        e.summary.matchedCount,
        e.summary.cleanMatchCount,
        e.summary.pendingCount,
        e.summary.exceptionCount,
        rupeeText(e.summary.totalAtRisk),
        rupeeText(e.summary.totalOverReceived),
        rupeeText(e.summary.totalUnverified),
        "",
      ]
        .join(" | ")
        .trim()
    ),
    "",
  ]

  for (const { spec, expected: e } of cases) {
    const byType = TYPES.filter((type) => e.countByType[type] > 0)
      .map((type) => `${TYPE_LABELS[type]} ${e.countByType[type]}`)
      .join(", ")
    lines.push(
      `## ${spec.slug}: ${spec.name}`,
      "",
      spec.purpose,
      "",
      `- Files: \`${e.settlementFile}\`, \`${e.bankFile}\``,
      `- Statement end date: **${e.statementEndDate}**`,
      `- Settlement rows: ${e.settlementRows}`,
      `- Bank rows: ${e.bankRows} (${e.bankCredits} credits, ${e.bankDebits} debits)`,
      `- Matched: ${e.summary.matchedCount}`,
      `- Clean matches: ${e.summary.cleanMatchCount}`,
      `- Pending: ${e.summary.pendingCount}`,
      `- Exceptions: ${e.summary.exceptionCount}${byType ? ` (${byType})` : ""}`,
      `- Total at risk: ${rupeeText(e.summary.totalAtRisk)}`,
      `- Total over received: ${rupeeText(e.summary.totalOverReceived)}`,
      `- Total unverified: ${rupeeText(e.summary.totalUnverified)}`,
      ""
    )
    if (e.exceptions.length > 0) {
      lines.push(
        "| # | Type | Settlement | Bank transaction | Amount |",
        "|---|---|---|---|---|",
        ...e.exceptions.map((x, index) => {
          const bank =
            x.bankRef ??
            (x.candidateBankRefs
              ? `candidates: ${x.candidateBankRefs.join(", ")}`
              : "none")
          return `| ${index + 1} | ${TYPE_LABELS[x.type]} | ${x.settlementRef ?? "none"} | ${bank} | ${rupeeText(x.amountAtRisk)} |`
        }),
        ""
      )
    } else {
      lines.push("No exceptions are expected.", "")
    }
  }
  return lines.join("\n")
}

// --- Write everything --------------------------------------------------------

const cases = specs.map(buildCase)
for (const { expected, settlementCsv, bankCsv } of cases) {
  writeFileSync(join(here, expected.settlementFile), settlementCsv)
  writeFileSync(join(here, expected.bankFile), bankCsv)
  writeFileSync(
    join(
      here,
      expected.settlementFile.replace(".settlements.csv", ".expected.json")
    ),
    JSON.stringify(expected, null, 2) + "\n"
  )
}
writeFileSync(join(here, "README.md"), readme(cases))

for (const { spec, expected } of cases) {
  const s = expected.summary
  console.log(
    `${spec.slug.padEnd(22)} settlements ${String(s.totalSettlements).padStart(2)}  bank rows ${String(expected.bankRows).padStart(2)}  matched ${String(s.matchedCount).padStart(2)}  clean ${String(s.cleanMatchCount).padStart(2)}  pending ${s.pendingCount}  exceptions ${String(s.exceptionCount).padStart(2)}`
  )
}
