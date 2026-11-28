// DEV ROUTE: shows the results screen with mock data until the backend exists.

import type { Metadata } from "next"

import { getSampleResult } from "@/app/_mock/sample-result"
import { StreamedExplanation } from "@/app/results/mock/explanation"
import { ResultsHeading } from "@/app/results/mock/results-heading"
import { ResultsShell } from "@/components/results/results-header"
import { ResultsView } from "@/components/results/results-view"
import { TypeDescription } from "@/components/results/type-description"

export const metadata: Metadata = { title: "Results (mock) · SettleCheck" }

export default async function Page() {
  // Cached, so the summary and table are part of the prerendered page.
  const result = await getSampleResult()

  // The engine already ranks the exceptions (by money category, then the
  // largest amount), so we keep its order.
  const rows = result.exceptions.map((exception) => ({
    exception,
    description: <TypeDescription type={exception.type} />,
    // Use the explanation if the result already has one, otherwise stream a
    // mock one, to preview the explanation phase. A real page would pass
    // `exception.explanation` as is, and null shows the type description.
    explanation: exception.explanation ?? (
      <StreamedExplanation exception={exception} />
    ),
  }))

  return (
    <ResultsShell header={<ResultsHeading />}>
      <ResultsView summary={result.summary} rows={rows} />
    </ResultsShell>
  )
}
