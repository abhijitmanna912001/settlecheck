import type { ExceptionType, Language } from "@/lib/types"

// One fixed sentence per type: what this kind of exception means in general.
// Shown while `explanation` is null (before the explanation phase), and as
// "What this means" in the drawer.
const descriptions: Record<ExceptionType, Record<Language, string>> = {
  missing_credit: {
    en: "The gateway settled this, but no matching credit is in your bank statement.",
    hinglish:
      "Gateway ne yeh settle kiya, lekin bank statement mein iska credit nahi hai.",
  },
  short_credit: {
    en: "Your bank received less than the gateway settled.",
    hinglish: "Bank mein gateway ke settlement se kam paisa aaya.",
  },
  excess_credit: {
    en: "Your bank received more than the gateway settled. The extra may be taken back.",
    hinglish:
      "Bank mein settlement se zyada paisa aaya. Extra paisa wapas liya ja sakta hai.",
  },
  duplicate_credit: {
    en: "The same payout was credited to your bank more than once.",
    hinglish: "Ek hi payout bank mein ek se zyada baar credit hua.",
  },
  late_settlement: {
    en: "The full amount arrived, but later than the usual settlement window.",
    hinglish: "Poora paisa aaya, lekin normal settlement time se late.",
  },
  orphan_credit: {
    en: "This bank credit doesn't match anything in the settlement report.",
    hinglish:
      "Yeh bank credit settlement report mein kisi se match nahi karta.",
  },
  ambiguous_match: {
    en: "More than one bank credit could be this settlement, so it couldn't be confirmed.",
    hinglish:
      "Ek se zyada bank credits is settlement se match ho sakte hain, isliye pakka nahi hua.",
  },
}

export function describeType(type: ExceptionType, language: Language) {
  return descriptions[type][language]
}
