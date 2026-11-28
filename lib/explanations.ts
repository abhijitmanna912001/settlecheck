// Plain-language explanations for exceptions, in English and Hinglish.
//
// These are fixed templates, not AI. They are the dependable fallback the
// project rules ask for, and today they are the only explanation source.
//
// Rules this file keeps:
//   - It never decides anything. Type, amount, references and dates are read
//     from the exception the engine produced and only formatted for display.
//   - It does no arithmetic on money.
//   - It never claims fraud or a confirmed loss. An exception is something
//     to check, not a verdict.
//
// Each explanation says what happened, why it was flagged, and what to check
// next.
//
// explainException() is pure and has no server-only imports, so the UI can
// also call it in the browser to show an exception in the other language
// without running the reconciliation again.

import { AMOUNT_TOLERANCE_PAISE, SETTLEMENT_WINDOW_DAYS } from "./config"
import { formatDisplayDate } from "./csv"
import type { Exception, ExceptionType, Language } from "./types"

const rupees = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
})

/** The facts a template may use, already formatted as text. */
interface Facts {
  /** The exception's amount, for example "₹1,12,000.00". */
  amount: string
  /** Settlement ID, or a placeholder if the exception has none. */
  settlement: string
  /** Bank transaction ID, or a placeholder if the exception has none. */
  credit: string
  /** For example "18 Nov 2026". */
  settlementDate: string
  bankDate: string
  /** Candidate bank transaction IDs of an ambiguous match, comma-separated. */
  candidates: string
  candidateCount: number
  /** False for a duplicate whose UTR is not in the settlement report. */
  hasSettlement: boolean
  /** The settlement window, for example "2". */
  windowDays: string
  /** The amount tolerance, for example "₹1.00". */
  tolerance: string
}

function factsOf(exception: Exception, language: Language): Facts {
  const unknown = language === "en" ? "(not available)" : "(pata nahi)"
  const date = (iso: string | undefined) =>
    iso === undefined ? unknown : formatDisplayDate(iso)
  const candidates = exception.candidateBankRefs ?? []

  return {
    amount: rupees.format(exception.amountAtRisk),
    settlement: exception.settlementRef ?? unknown,
    credit: exception.bankRef ?? unknown,
    settlementDate: date(exception.settlementDate),
    bankDate: date(exception.bankDate),
    candidates: candidates.join(", "),
    candidateCount: candidates.length,
    hasSettlement: exception.settlementRef !== null,
    windowDays: String(SETTLEMENT_WINDOW_DAYS),
    tolerance: rupees.format(AMOUNT_TOLERANCE_PAISE / 100),
  }
}

type Template = (facts: Facts) => string

const templates: Record<ExceptionType, Record<Language, Template>> = {
  missing_credit: {
    en: (f) =>
      `Settlement ${f.settlement} for ${f.amount}, dated ${f.settlementDate}, has no matching credit in the bank statement. ` +
      `It is flagged because the statement covers more than the usual ${f.windowDays}-day settlement window after that date. ` +
      `Check the payout status with your payment gateway, and confirm the bank statement is complete for this period.`,
    hinglish: (f) =>
      `Settlement ${f.settlement} (${f.amount}, ${f.settlementDate}) ka koi matching credit bank statement mein nahi mila. ` +
      `Statement is date ke baad normal ${f.windowDays} din ke settlement time se zyada cover karta hai, isliye yeh flag hua hai. ` +
      `Payment gateway se payout status check karein, aur confirm karein ki bank statement is period ke liye poora hai.`,
  },

  short_credit: {
    en: (f) =>
      `Bank credit ${f.credit} on ${f.bankDate} is ${f.amount} less than settlement ${f.settlement}. ` +
      `Any difference above ${f.tolerance} is flagged. ` +
      `Check whether the gateway deducted fees, refunds or other adjustments, and ask them for a breakdown if the amounts still do not add up.`,
    hinglish: (f) =>
      `Bank credit ${f.credit} (${f.bankDate}) settlement ${f.settlement} se ${f.amount} kam hai. ` +
      `${f.tolerance} se zyada ka farq flag hota hai. ` +
      `Check karein ki gateway ne fees, refund ya koi adjustment kaata hai ya nahi; hisaab na mile toh gateway se breakdown maangein.`,
  },

  excess_credit: {
    en: (f) =>
      `Bank credit ${f.credit} on ${f.bankDate} is ${f.amount} more than settlement ${f.settlement}. ` +
      `Any difference above ${f.tolerance} is flagged. ` +
      `The gateway may adjust or recover the extra amount later, so confirm with them before treating it as income.`,
    hinglish: (f) =>
      `Bank credit ${f.credit} (${f.bankDate}) settlement ${f.settlement} se ${f.amount} zyada hai. ` +
      `${f.tolerance} se zyada ka farq flag hota hai. ` +
      `Gateway yeh extra amount baad mein adjust ya recover kar sakta hai, isliye ise income maanne se pehle gateway se confirm karein.`,
  },

  duplicate_credit: {
    en: (f) =>
      (f.hasSettlement
        ? `Bank credit ${f.credit} for ${f.amount} on ${f.bankDate} carries a UTR that was already credited for settlement ${f.settlement}. `
        : `Bank credit ${f.credit} for ${f.amount} on ${f.bankDate} repeats a UTR from an earlier credit in the statement, and no settlement in the report uses that UTR. `) +
      `A UTR should appear only once, so this extra credit is flagged. ` +
      `Ask your bank or payment gateway whether it will be reversed, and keep the amount aside until that is confirmed.`,
    hinglish: (f) =>
      (f.hasSettlement
        ? `Bank credit ${f.credit} (${f.amount}, ${f.bankDate}) mein wahi UTR hai jo settlement ${f.settlement} ke liye pehle hi credit ho chuka hai. `
        : `Bank credit ${f.credit} (${f.amount}, ${f.bankDate}) mein wahi UTR hai jo statement ke ek pehle wale credit mein bhi hai, aur report ka koi settlement yeh UTR use nahi karta. `) +
      `Ek UTR sirf ek baar aana chahiye, isliye yeh extra credit flag hua hai. ` +
      `Bank ya payment gateway se poochein ki yeh reverse hoga ya nahi, aur confirm hone tak yeh amount alag rakhein.`,
  },

  late_settlement: {
    en: (f) =>
      `Settlement ${f.settlement}, dated ${f.settlementDate}, was credited in full on ${f.bankDate} (bank credit ${f.credit}). ` +
      `That is later than the usual ${f.windowDays}-day settlement window, so it is flagged. ` +
      `No money is outstanding; if delays keep happening, raise it with your payment gateway.`,
    hinglish: (f) =>
      `Settlement ${f.settlement} (${f.settlementDate}) ka poora paisa ${f.bankDate} ko credit hua (bank credit ${f.credit}). ` +
      `Yeh normal ${f.windowDays} din ke settlement time se late hai, isliye flag hua hai. ` +
      `Koi paisa baaki nahi hai; agar aisa delay baar baar ho toh payment gateway se baat karein.`,
  },

  orphan_credit: {
    en: (f) =>
      `Bank credit ${f.credit} for ${f.amount} on ${f.bankDate} does not match any settlement in the report. ` +
      `It is flagged because the settlement file does not show where it came from. ` +
      `It may be a payment from another source or a payout from a different period; check the narration in your bank statement to identify it.`,
    hinglish: (f) =>
      `Bank credit ${f.credit} (${f.amount}, ${f.bankDate}) report ke kisi bhi settlement se match nahi hota. ` +
      `Settlement file se iska source pata nahi chalta, isliye yeh flag hua hai. ` +
      `Yeh kisi aur source ka payment ya kisi doosre period ka payout ho sakta hai; bank statement ka narration dekhkar ise pehchaanein.`,
  },

  ambiguous_match: {
    en: (f) =>
      `Settlement ${f.settlement} for ${f.amount}, dated ${f.settlementDate}, could not be matched by UTR. ` +
      (f.candidateCount > 1
        ? `${f.candidateCount} bank credits fit it by amount and date (${f.candidates}), so it cannot be confirmed which one belongs to it. `
        : `Bank credit ${f.candidates} fits it by amount and date, but it also fits another settlement, so the match cannot be confirmed. `) +
      `Compare the narrations in your bank statement, or ask the gateway for the UTR of this settlement.`,
    hinglish: (f) =>
      `Settlement ${f.settlement} (${f.amount}, ${f.settlementDate}) UTR se match nahi ho paya. ` +
      (f.candidateCount > 1
        ? `Amount aur date ke hisaab se ${f.candidateCount} bank credits fit hote hain (${f.candidates}), isliye pakka nahi ho sakta ki kaun sa iska hai. `
        : `Bank credit ${f.candidates} amount aur date se fit hota hai, lekin yeh ek aur settlement se bhi fit hota hai, isliye match pakka nahi ho sakta. `) +
      `Bank statement ke narration compare karein, ya gateway se is settlement ka UTR maangein.`,
  },
}

/**
 * Returns the explanation for one exception in the given language.
 * Deterministic: the same exception and language always give the same text.
 */
export function explainException(
  exception: Exception,
  language: Language
): string {
  return templates[exception.type][language](factsOf(exception, language))
}
