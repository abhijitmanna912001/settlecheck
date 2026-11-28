// DEV ROUTE: the results screen when nothing needs attention.

import type { Metadata } from "next"

import { getEmptyResult } from "@/app/_mock/sample-result"
import { ResultsHeading } from "@/app/results/mock/results-heading"
import { ResultsShell } from "@/components/results/results-header"
import { ResultsView } from "@/components/results/results-view"

export const metadata: Metadata = {
  title: "Results (mock, empty) · SettleCheck",
}

export default async function Page() {
  const result = await getEmptyResult()

  return (
    <ResultsShell header={<ResultsHeading />}>
      <ResultsView summary={result.summary} rows={[]} />
    </ResultsShell>
  )
}
