import type { InputIssue, ReconcileResult } from "@/lib/types"

// What the reconcile actions return. Plain data, because a thrown error loses
// its details (like InputValidationError.issues) on the way to the browser.
export type ReconcileOutcome =
  | { status: "ok"; result: ReconcileResult }
  | { status: "invalid"; issues: InputIssue[] }
  | { status: "error" }
