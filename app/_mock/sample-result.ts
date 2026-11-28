// MOCK DATA for building the results screen before the backend exists.

import { cacheLife } from "next/cache"

import { formatRupees } from "@/components/results/format"
import type {
  Exception,
  ExceptionType,
  Language,
  ReconcileResult,
} from "@/lib/types"

// Shaped like the engine's output: ids are `${type}:${ref}` (the bank ref for
// duplicate and orphan credits), and the list is already ranked the way the
// engine ranks it: money category first (not received, received extra, needs
// a check, late), then the largest amount.
const exceptions: Exception[] = [
  {
    id: "missing_credit:setl_NX81kQ2",
    type: "missing_credit",
    amountAtRisk: 18450,
    settlementRef: "setl_NX81kQ2",
    bankRef: null,
    settlementDate: "2026-11-03",
    explanation: null,
  },
  {
    id: "short_credit:setl_NX93hT7",
    type: "short_credit",
    amountAtRisk: 1249.5,
    settlementRef: "setl_NX93hT7",
    bankRef: "UTR2026110412345",
    settlementDate: "2026-11-04",
    bankDate: "2026-11-05",
    explanation: null,
  },
  {
    id: "missing_credit:setl_NY51eF3",
    type: "missing_credit",
    amountAtRisk: 649,
    settlementRef: "setl_NY51eF3",
    bankRef: null,
    settlementDate: "2026-11-18",
    explanation: null,
  },
  {
    id: "duplicate_credit:UTR2026110855502",
    type: "duplicate_credit",
    amountAtRisk: 7999,
    settlementRef: "setl_NY15rW9",
    bankRef: "UTR2026110855502",
    settlementDate: "2026-11-08",
    bankDate: "2026-11-09",
    explanation: null,
  },
  {
    id: "excess_credit:setl_NY02pL4",
    type: "excess_credit",
    amountAtRisk: 3200,
    settlementRef: "setl_NY02pL4",
    bankRef: "UTR2026110698765",
    settlementDate: "2026-11-06",
    bankDate: "2026-11-07",
    explanation: null,
  },
  {
    id: "orphan_credit:NEFT-HDFC-N3261126007784512-ACME-TRADERS-PVT-LTD-REFUND",
    type: "orphan_credit",
    amountAtRisk: 22000,
    settlementRef: null,
    bankRef: "NEFT-HDFC-N3261126007784512-ACME-TRADERS-PVT-LTD-REFUND",
    bankDate: "2026-11-14",
    explanation: null,
  },
  {
    // Its explanation fails on purpose, to show the fallback.
    id: "ambiguous_match:setl_NY38cD6",
    type: "ambiguous_match",
    amountAtRisk: 5000,
    settlementRef: "setl_NY38cD6",
    bankRef: null,
    candidateBankRefs: ["UTR2026111200417", "UTR2026111300952"],
    settlementDate: "2026-11-12",
    explanation: null,
  },
  {
    // Late settlements always have 0: the money arrived in full.
    id: "late_settlement:setl_NY27aB1",
    type: "late_settlement",
    amountAtRisk: 0,
    settlementRef: "setl_NY27aB1",
    bankRef: "UTR2026111677001",
    settlementDate: "2026-11-10",
    bankDate: "2026-11-16",
    explanation: null,
  },
]

function totalOf(types: ExceptionType[]) {
  return exceptions
    .filter((e) => types.includes(e.type))
    .reduce((sum, e) => sum + e.amountAtRisk, 0)
}

// "use cache" + cacheLife("max"): the result never changes, so Next.js builds
// it into the static HTML and the summary and table appear instantly.
export async function getSampleResult(): Promise<ReconcileResult> {
  "use cache"
  cacheLife("max")

  return {
    exceptions,
    summary: {
      totalSettlements: 214,
      matchedCount: 206,
      // 206 paired minus 4 pairs with an issue: duplicate, excess, short, late.
      cleanMatchCount: 202,
      pendingCount: 2,
      exceptionCount: exceptions.length,
      // Three separate kinds of money, grouped the same way as the engine.
      totalAtRisk: totalOf(["missing_credit", "short_credit"]),
      totalOverReceived: totalOf(["duplicate_credit", "excess_credit"]),
      totalUnverified: totalOf(["ambiguous_match", "orphan_credit"]),
    },
  }
}

export async function getEmptyResult(): Promise<ReconcileResult> {
  "use cache"
  cacheLife("max")

  return {
    exceptions: [],
    summary: {
      totalSettlements: 214,
      matchedCount: 214,
      cleanMatchCount: 214,
      pendingCount: 0,
      exceptionCount: 0,
      totalAtRisk: 0,
      totalOverReceived: 0,
      totalUnverified: 0,
    },
  }
}

function referenceOf(e: Exception) {
  return e.settlementRef ?? e.bankRef ?? "this transaction"
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

// Stands in for the Claude call. The language is an argument, so it is part
// of the cache key: English and Hinglish are cached separately, and switching
// back to a language you have already seen is instant.
export async function getMockExplanation(
  exception: Exception,
  language: Language
): Promise<string> {
  "use cache"
  cacheLife("hours")

  // Different delays per row, so you can watch them arrive one by one.
  const position = exceptions.findIndex((e) => e.id === exception.id)
  await sleep(700 + position * 300)

  if (exception.type === "ambiguous_match") {
    // Errors are not cached, so this fails on every request.
    throw new Error("Mock: the Claude API timed out")
  }

  return explanationText(exception, language)
}

function explanationText(e: Exception, language: Language) {
  const amount = formatRupees(e.amountAtRisk)
  const ref = referenceOf(e)
  const hinglish = language === "hinglish"

  switch (e.type) {
    case "missing_credit":
      return hinglish
        ? `Gateway ke hisaab se ${ref} ka ${amount} ${e.settlementDate} ko settle hua, lekin aapke bank statement mein yeh credit nahi dikh raha. Gateway se UTR number maangiye aur bank se confirm kijiye.`
        : `The gateway says it settled ${amount} for ${ref} on ${e.settlementDate}, but no matching credit appears in your bank statement. Ask the gateway for the UTR number and check with your bank.`
    case "short_credit":
      return hinglish
        ? `${ref} ke liye bank mein gateway se kam paisa aaya. ${amount} kam hai, jo aksar koi chhupi hui fee ya partial refund hota hai. Is payout ka fee breakdown gateway dashboard mein check kijiye.`
        : `Your bank received less than the gateway settled for ${ref}. ${amount} is missing, which is often an undisclosed fee or a partial refund. Check the gateway's fee breakdown for this payout.`
    case "excess_credit":
      return hinglish
        ? `${ref} ke liye bank mein ${amount} zyada aaya. Yeh refund reversal ya galti ho sakti hai jo gateway baad mein wapas le sakta hai. Confirm hone tak yeh paisa alag rakhiye.`
        : `Your bank received ${amount} more than the gateway reported for ${ref}. This can be a refund reversal or a mistake that the gateway may take back later. Keep this money aside until the gateway confirms it.`
    case "duplicate_credit":
      return hinglish
        ? `Payout ${ref} do baar credit hua lagta hai. Extra ${amount} bank ya gateway reverse kar sakta hai, isliye confirm hone tak ise kharch mat kijiye.`
        : `Payout ${ref} seems to have been credited twice. The extra ${amount} may be reversed by the bank or the gateway, so don't spend it until it's confirmed.`
    case "late_settlement":
      return hinglish
        ? `${ref} ${e.settlementDate} ko settle hua lekin bank mein ${e.bankDate} ko aaya, jo normal se late hai. Paisa poora aaya hai, par baar baar delay ho to gateway se baat kijiye.`
        : `${ref} settled on ${e.settlementDate} but reached your bank on ${e.bankDate}, later than usual. The full amount arrived, but raise it with the gateway if delays keep happening.`
    case "orphan_credit":
      return hinglish
        ? `Bank mein ${amount} ka credit (${ref}) aaya jo settlement report mein kisi se match nahi karta. Yeh kisi doosre gateway ya direct transfer se ho sakta hai. Pata kijiye kisne bheja.`
        : `Your bank shows a credit of ${amount} (${ref}) that matches nothing in the settlement report. It may come from another gateway or a direct transfer. Find out who sent it.`
    case "ambiguous_match":
      return hinglish
        ? `${ref} ka ${amount} ek se zyada bank credits se match ho sakta hai, isliye hum pakka jod nahi paaye. Bank references khud check kijiye.`
        : `${amount} for ${ref} could match more than one bank credit, so we couldn't pair it with certainty. Check the bank references by hand.`
  }
}

// Deterministic fallback for when the explanation call fails.
export function fallbackExplanation(e: Exception, language: Language) {
  const amount = formatRupees(e.amountAtRisk)
  const ref = referenceOf(e)
  if (e.type === "late_settlement") {
    return language === "hinglish"
      ? `${ref} ka paisa poora aaya, lekin late aaya.`
      : `The money for ${ref} arrived in full, but late.`
  }
  return language === "hinglish"
    ? `${ref} ke liye ${amount} risk par hai. Detailed explanation abhi available nahi hai, isliye gateway dashboard mein yeh transaction check kijiye.`
    : `${amount} is at risk for ${ref}. A detailed explanation isn't available right now, so check this transaction in your gateway dashboard.`
}
