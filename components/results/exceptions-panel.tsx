"use client"

import { Download, Inbox, Search, SearchX, X } from "lucide-react"
import { useDeferredValue, useRef, useState } from "react"

import {
  ExceptionsTable,
  type ExceptionRow,
} from "@/components/results/exceptions-table"
import { downloadCsv, exceptionsToCsv } from "@/components/results/export-csv"
import {
  categoryLabel,
  moneyCategory,
  type MoneyCategory,
} from "@/components/results/money"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useLanguage } from "@/components/use-language"

type Filter = "all" | MoneyCategory

const filters: { value: Filter; label: string; file: string }[] = [
  { value: "all", label: "All", file: "all" },
  {
    value: "not_received",
    label: categoryLabel.not_received,
    file: "not-received",
  },
  {
    value: "received_extra",
    label: categoryLabel.received_extra,
    file: "received-extra",
  },
  {
    value: "unverified",
    label: categoryLabel.unverified,
    file: "needs-a-check",
  },
  { value: "late", label: "Late", file: "late" },
]

// Every type maps to exactly one category (see money.ts), so each exception
// is in exactly one group and the four groups add up to "All".
// filter() keeps the engine's order, so each group stays largest first.
function rowsFor(rows: ExceptionRow[], filter: Filter) {
  if (filter === "all") return rows
  return rows.filter((row) => moneyCategory(row.exception) === filter)
}

// Matches any reference (including possible bank references) or the amount.
// "1728", "1,728" and "₹1,728" all find ₹1,728.
function matches(row: ExceptionRow, query: string) {
  const { exception } = row
  const text = query.toLowerCase()
  const refs = [
    exception.settlementRef,
    exception.bankRef,
    ...(exception.candidateBankRefs ?? []),
  ]
  if (refs.some((ref) => ref?.toLowerCase().includes(text))) return true

  const digits = query.replace(/[₹,\s]/g, "")
  if (!/^\d+(\.\d*)?$/.test(digits)) return false
  const amount = exception.amountAtRisk
  return String(amount).includes(digits) || amount.toFixed(2).includes(digits)
}

export function ExceptionsPanel({ rows }: { rows: ExceptionRow[] }) {
  const [tab, setTab] = useState<Filter>("all")
  const [query, setQuery] = useState("")
  // Typing updates the box at once; filtering thousands of rows can lag a
  // frame behind without blocking the keyboard.
  const search = useDeferredValue(query.trim())
  const searchRef = useRef<HTMLInputElement>(null)
  const [language] = useLanguage()

  // Only the active tab is filtered: the other panels aren't mounted.
  const groupRows = rowsFor(rows, tab)
  const shown = search
    ? groupRows.filter((row) => matches(row, search))
    : groupRows
  // Largest amount in the tab, ignoring the search, so bars keep their size
  // while someone types. A loop, because spreading 30,000 values into
  // Math.max can overflow the call stack.
  let maxAmount = 0
  for (const row of groupRows) {
    maxAmount = Math.max(maxAmount, row.exception.amountAtRisk)
  }

  // Exactly what is on screen: the active tab and the search.
  function exportCsv() {
    const { file } = filters.find((f) => f.value === tab)!
    const csv = exceptionsToCsv(
      shown.map((row) => row.exception),
      language
    )
    downloadCsv(csv, `settlecheck-exceptions-${file}.csv`)
  }

  function clearSearch() {
    setQuery("")
    searchRef.current?.focus()
  }

  return (
    <Tabs value={tab} onValueChange={(value) => setTab(value as Filter)}>
      <div className="flex flex-col gap-3 border-b pb-3 lg:flex-row lg:items-center lg:justify-between">
        {/* Fits on desktop. On phones the row scrolls sideways. The bottom
            padding keeps the active underline inside the scroll area. */}
        <TabsList
          variant="line"
          className="h-auto max-w-full justify-start gap-2 overflow-x-auto pb-2"
        >
          {filters.map(({ value, label }) => (
            // The active filter gets a green underline, full-strength text
            // and a green count, so it stands out three ways.
            <TabsTrigger
              key={value}
              value={value}
              className="group/tab flex-none px-3 py-2 data-active:after:bg-primary"
            >
              {label}
              {/* Totals for the group, not search matches. */}
              <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-foreground/70 tabular-nums transition-colors group-data-active/tab:bg-primary/10 group-data-active/tab:text-emerald-800 dark:group-data-active/tab:text-emerald-200">
                {rowsFor(rows, value).length}
              </span>
            </TabsTrigger>
          ))}
        </TabsList>

        {/* The search box and the export button are both 36px tall, so they
            line up on one row from 640px. */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative flex-1 lg:w-72 lg:flex-none xl:w-80">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              ref={searchRef}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Reference or amount"
              aria-label="Search by reference or amount"
              className="pl-9"
            />
          </div>
          <Button
            variant="outline"
            onClick={exportCsv}
            disabled={shown.length === 0}
          >
            <Download data-icon="inline-start" aria-hidden />
            Export CSV
          </Button>
        </div>
      </div>

      {/* Only the active panel is mounted, so switching tabs gives a fresh
          table that starts again at its first 200 rows. The outgoing panel
          stays for one frame while it unmounts (data-ending-style); hiding it
          stops two tables flashing on screen together. The quick fade runs
          when a panel mounts, so it plays on a filter change but not while
          someone types in the search box. */}
      {filters.map(({ value }) => (
        <TabsContent
          key={value}
          value={value}
          className="pt-4 data-ending-style:hidden motion-safe:animate-in motion-safe:duration-200 motion-safe:fade-in"
        >
          {value !== tab ? null : groupRows.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-12 text-center">
              <span className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
                <Inbox className="size-6" aria-hidden />
              </span>
              <p className="text-muted-foreground">
                No exceptions in this group.
              </p>
            </div>
          ) : shown.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-12 text-center">
              <span className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
                <SearchX className="size-6" aria-hidden />
              </span>
              <p className="text-muted-foreground">
                No exceptions match &ldquo;{search}&rdquo;.
              </p>
              <Button variant="outline" size="sm" onClick={clearSearch}>
                <X data-icon="inline-start" aria-hidden />
                Clear search
              </Button>
            </div>
          ) : (
            <ExceptionsTable
              // A new search starts again at the first 200 matches.
              key={search}
              rows={shown}
              maxAmount={maxAmount}
              alwaysShowCount={search !== ""}
            />
          )}
        </TabsContent>
      ))}
    </Tabs>
  )
}
