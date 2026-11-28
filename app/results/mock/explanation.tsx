import { cookies } from "next/headers"
import { Suspense } from "react"

import {
  fallbackExplanation,
  getMockExplanation,
} from "@/app/_mock/sample-result"
import type { Exception, Language } from "@/app/_mock/types"
import { LANGUAGE_COOKIE, parseLanguage } from "@/components/language-cookie"
import { ExplanationSkeleton } from "@/components/results/explanation-skeleton"

// Three layers, each with one job:
// 1. StreamedExplanation: outer Suspense. Reading cookies needs a request, so
//    the prerendered page ships this skeleton instead.
// 2. LanguageExplanation: NOT cached. Reads the cookie and passes the language
//    on as an argument. Cached code can't read cookies itself.
// 3. ExplanationText: calls the cached explanation with the language.
//    key={language} on its Suspense makes a language switch remount the
//    boundary, so the skeleton shows again instead of the old language.

export function StreamedExplanation({ exception }: { exception: Exception }) {
  return (
    <Suspense fallback={<ExplanationSkeleton />}>
      <LanguageExplanation exception={exception} />
    </Suspense>
  )
}

async function LanguageExplanation({ exception }: { exception: Exception }) {
  const cookieStore = await cookies()
  const language = parseLanguage(cookieStore.get(LANGUAGE_COOKIE)?.value)

  return (
    <Suspense key={language} fallback={<ExplanationSkeleton />}>
      <ExplanationText exception={exception} language={language} />
    </Suspense>
  )
}

async function ExplanationText({
  exception,
  language,
}: {
  exception: Exception
  language: Language
}) {
  try {
    return await getMockExplanation(exception, language)
  } catch {
    // The matching result is still correct; only the wording failed.
    return fallbackExplanation(exception, language)
  }
}
