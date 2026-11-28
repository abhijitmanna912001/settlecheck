import { ResultsHeader } from "@/components/results/results-header"

export function ResultsHeading() {
  return (
    <ResultsHeader
      source={{
        kind: "note",
        text: "Mock data for development. Nothing here comes from a real upload.",
      }}
    />
  )
}
