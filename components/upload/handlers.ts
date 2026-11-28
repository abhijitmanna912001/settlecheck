// PLACEHOLDERS: no backend is called yet. Replace the bodies when wiring up.

import { toast } from "sonner"

import type { Language } from "@/components/use-language"

export type ReconcileInput = {
  settlementCsv: string
  bankCsv: string
  statementEndDate: string // "yyyy-MM-dd", the date the user picked
  language: Language
}

export function handleReconcile(input: ReconcileInput) {
  // TODO(backend): call reconcile(input) here.
  console.log("handleReconcile (placeholder)", input)
  toast.info("Reconcile is not connected yet.")
}

export function handleTrySample() {
  // TODO(backend): load and reconcile the sample dataset here.
  console.log("handleTrySample (placeholder)")
  toast.info("Sample data is not connected yet.")
}
