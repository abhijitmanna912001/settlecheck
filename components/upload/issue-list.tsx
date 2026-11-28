import { CircleAlert } from "lucide-react"

import type { InputIssue } from "@/lib/types"

const MAX_SHOWN = 5

// "Row 5, amount: ..." Row and column are null for file-level problems.
function issueText({ row, column, message }: InputIssue) {
  const where = [row === null ? null : `Row ${row}`, column]
    .filter(Boolean)
    .join(", ")
  return where ? `${where}: ${message}` : message
}

export function IssueList({ issues }: { issues: InputIssue[] }) {
  if (issues.length === 0) return null
  const hidden = issues.length - MAX_SHOWN

  return (
    <div role="alert" className="flex items-start gap-2 type-small text-danger">
      <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
      <ul className="flex min-w-0 flex-col gap-1 break-words">
        {issues.slice(0, MAX_SHOWN).map((issue, index) => (
          <li key={index}>{issueText(issue)}</li>
        ))}
        {hidden > 0 && <li>and {hidden} more.</li>}
      </ul>
    </div>
  )
}
