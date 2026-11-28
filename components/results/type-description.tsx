import { cookies } from "next/headers"
import { Suspense } from "react"

import { LANGUAGE_COOKIE, parseLanguage } from "@/components/language-cookie"
import { ExplanationSkeleton } from "@/components/results/explanation-skeleton"
import { describeType } from "@/components/results/type-descriptions"
import type { ExceptionType } from "@/lib/types"

// Server component. Reading the language cookie needs a request, so this
// streams in behind a skeleton; it is fast because nothing is fetched.
export function TypeDescription({ type }: { type: ExceptionType }) {
  return (
    <Suspense fallback={<ExplanationSkeleton />}>
      <LocalizedDescription type={type} />
    </Suspense>
  )
}

async function LocalizedDescription({ type }: { type: ExceptionType }) {
  const cookieStore = await cookies()
  const language = parseLanguage(cookieStore.get(LANGUAGE_COOKIE)?.value)
  return describeType(type, language)
}
