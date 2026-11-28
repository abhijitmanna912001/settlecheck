import { categoryLabel, moneyCategory } from "@/components/results/money"
import { exceptionMeta } from "@/components/results/exception-badge"
import { describeType } from "@/components/results/type-descriptions"
import type { Exception, Language } from "@/lib/types"

// Excel runs a cell that starts with one of these as a formula. Prefixing a
// quote makes it plain text (CSV injection).
const FORMULA_START = /^[=+\-@\t\r]/

function textCell(value: string) {
  const safe = FORMULA_START.test(value) ? `'${value}` : value
  return `"${safe.replace(/"/g, '""')}"`
}

const headers = [
  "Type",
  "Category",
  "Settlement reference",
  "Bank reference",
  "Possible bank references",
  "Settlement date",
  "Bank date",
  "Amount (INR)",
  "Explanation",
]

export function exceptionsToCsv(
  exceptions: Exception[],
  language: Language
): string {
  const lines = exceptions.map((e) =>
    [
      textCell(exceptionMeta[e.type].label),
      textCell(categoryLabel[moneyCategory(e)]),
      textCell(e.settlementRef ?? ""),
      textCell(e.bankRef ?? ""),
      textCell((e.candidateBankRefs ?? []).join("; ")),
      textCell(e.settlementDate ?? ""),
      textCell(e.bankDate ?? ""),
      // A plain number, so spreadsheets can add it up.
      e.amountAtRisk.toFixed(2),
      // The real explanation once it exists, otherwise the type description.
      textCell(e.explanation ?? describeType(e.type, language)),
    ].join(",")
  )
  // The BOM tells Excel the file is UTF-8, so ₹ and Hinglish show correctly.
  return "﻿" + [headers.map(textCell).join(","), ...lines].join("\r\n")
}

export function downloadCsv(csv: string, filename: string) {
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }))
  const link = document.createElement("a")
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}
