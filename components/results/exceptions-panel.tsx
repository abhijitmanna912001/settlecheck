"use client"

import { Tabs as TabsPrimitive } from "@base-ui/react/tabs"
import {
  CircleQuestionMark,
  CircleX,
  Clock,
  Download,
  Inbox,
  Layers,
  Search,
  SearchX,
  TrendingUp,
  X,
  type LucideIcon,
} from "lucide-react"
import { useDeferredValue, useRef, useState } from "react"

import {
  ExceptionsTable,
  type ExceptionRow,
} from "@/components/results/exceptions-table"
import { Amount } from "@/components/results/amount"
import { downloadCsv, exceptionsToCsv } from "@/components/results/export-csv"
import {
  categoryLabel,
  moneyCategory,
  type MoneyCategory,
} from "@/components/results/money"
import { Button } from "@/components/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
} from "@/components/ui/empty"
import { Input } from "@/components/ui/input"
import { Tabs, TabsContent } from "@/components/ui/tabs"
import { categoryTone, toneStyle, type Tone } from "@/components/results/status"
import { useLanguage } from "@/components/use-language"
import type { ReconcileSummary } from "@/lib/types"
import { cn } from "@/lib/utils"

type Filter = "all" | MoneyCategory

const filters: { value: Filter; label: string; file: string }[] = [
  { value: "all", label: "All exceptions", file: "all" },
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
  { value: "late", label: categoryLabel.late, file: "late" },
]

const count = new Intl.NumberFormat("en-IN")

function plural(n: number, one: string, many: string) {
  return `${count.format(n)} ${n === 1 ? one : many}`
}

// The strip's layout. Phones and tablets: "All" as a slim row across the
// top, then the four outcomes in a compact two by two. From 1024px: one row,
// "All" narrow at the start and the four outcomes in equal columns, so their
// amounts line up and can be compared at a glance.
const tileSpan: Record<Filter, string> = {
  all: "col-span-2 lg:col-span-1",
  not_received: "",
  received_extra: "",
  unverified: "",
  late: "",
}

const tileIcon: Record<Filter, LucideIcon> = {
  all: Layers,
  not_received: CircleX,
  received_extra: TrendingUp,
  unverified: CircleQuestionMark,
  late: Clock,
}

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

export function ExceptionsPanel({
  rows,
  summary,
}: {
  rows: ExceptionRow[]
  summary: ReconcileSummary
}) {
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

  // What each tile shows. The money figures come from the engine's summary,
  // so they are exactly the totals it calculated; the counts come from the
  // rows. Late credits are counted, never summed: their amount is always 0.
  function tileFor(filter: Filter): {
    value: React.ReactNode
    note: string
    tone: Tone
  } {
    const n = rowsFor(rows, filter).length
    const exceptions = plural(n, "exception", "exceptions")
    switch (filter) {
      case "all":
        return {
          value: count.format(n),
          note: "Most urgent first",
          tone: "neutral",
        }
      case "not_received":
        return {
          value: <Amount value={summary.totalAtRisk} />,
          note: exceptions,
          tone: summary.totalAtRisk > 0 ? categoryTone.not_received : "neutral",
        }
      case "received_extra":
        return {
          value: <Amount value={summary.totalOverReceived} />,
          note: exceptions,
          tone:
            summary.totalOverReceived > 0
              ? categoryTone.received_extra
              : "neutral",
        }
      case "unverified":
        return {
          value: <Amount value={summary.totalUnverified} />,
          note: exceptions,
          tone:
            summary.totalUnverified > 0 ? categoryTone.unverified : "neutral",
        }
      case "late":
        return {
          value: plural(n, "credit", "credits"),
          note: "No money at risk",
          tone: "neutral",
        }
    }
  }

  const active = filters.find((f) => f.value === tab)!

  return (
    <Tabs
      value={tab}
      onValueChange={(value) => setTab(value as Filter)}
      className="gap-6"
    >
      {/* The summary is the filter. Each cell is a tab: it shows the total
          for one outcome, and choosing it shows those exceptions below. So
          every figure appears once and leads straight to the rows behind
          it. Base UI's Tab gives arrow-key movement and the tab semantics;
          the cells are only its styling.
          One connected strip, not five cards: hairlines (gap-px over the
          border colour) divide equal cells, and every amount is the same
          size so they compare directly. "Not received" stands out by its
          tint, not by a bigger number. */}
      <TabsPrimitive.List
        aria-label="Filter exceptions by outcome"
        className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border bg-border shadow-sm shadow-black/[0.03] lg:grid-cols-[minmax(9rem,auto)_repeat(4,minmax(0,1fr))]"
      >
        {filters.map(({ value, label }) => {
          const { value: figure, note, tone } = tileFor(value)
          const Icon = tileIcon[value]
          const isAll = value === "all"
          const isUrgent = value === "not_received" && tone === "danger"
          return (
            <TabsPrimitive.Tab
              key={value}
              value={value}
              className={cn(
                "flex min-w-0 flex-col gap-1 bg-card px-4 py-3.5 text-left transition-colors outline-none hover:bg-muted/50 focus-visible:relative focus-visible:z-10 focus-visible:ring-[3px] focus-visible:ring-ring/50 lg:px-5 lg:py-4",
                isUrgent && "bg-danger-soft/50 hover:bg-danger-soft/80",
                // Slim on small screens: label and count on one line.
                isAll &&
                  "flex-row items-center justify-between gap-3 py-2.5 lg:flex-col lg:items-start lg:justify-start lg:py-4",
                // Chosen: a 2px ink outline inside the cell, so it is told
                // apart by shape as well as colour.
                "data-active:shadow-[inset_0_0_0_2px_var(--color-foreground)]",
                tileSpan[value]
              )}
            >
              <span
                className={cn(
                  "flex items-center gap-1.5 type-small font-medium",
                  isAll ? "text-muted-foreground" : toneStyle[tone].text
                )}
              >
                <Icon className="size-4 shrink-0" aria-hidden />
                <span className="truncate">{label}</span>
              </span>
              <span
                className={cn(
                  "tabular-nums",
                  isAll ? "type-heading" : "type-heading sm:type-title"
                )}
              >
                {figure}
              </span>
              <span
                className={cn(
                  "type-caption text-muted-foreground",
                  isAll && "hidden lg:block"
                )}
              >
                {note}
              </span>
            </TabsPrimitive.Tab>
          )
        })}
      </TabsPrimitive.List>

      {/* The worksheet: what the chosen tile holds, with search and export.
          No overflow-hidden here: it would stop the table header sticking. */}
      <div className="rounded-xl border bg-card shadow-sm shadow-black/[0.03]">
        <div className="flex flex-col gap-3 border-b p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 flex-col gap-0.5">
            <h2 className="type-heading">{active.label}</h2>
            <p className="type-small text-muted-foreground">
              {tab === "all"
                ? "Money not received first, then extra received, then needs a check, then late."
                : "Largest amount first."}{" "}
              Open a row for the full details.
            </p>
          </div>

          {/* Both 36px tall, so they line up on one row from 640px. */}
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative flex-1 lg:w-72 lg:flex-none">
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
            {/* The one filled button on the page: the list of exceptions
                is what the merchant takes away and sends to their gateway. */}
            <Button onClick={exportCsv} disabled={shown.length === 0}>
              <Download data-icon="inline-start" aria-hidden />
              Export CSV
            </Button>
          </div>
        </div>

        {/* Only the active panel is mounted, so switching tiles gives a
            fresh table that starts again at its first 200 rows. The outgoing
            panel stays for one frame while it unmounts (data-ending-style);
            hiding it stops two tables flashing on screen together. */}
        {filters.map(({ value }) => (
          <TabsContent
            key={value}
            value={value}
            className="data-ending-style:hidden motion-safe:animate-in motion-safe:duration-200 motion-safe:fade-in"
          >
            {value !== tab ? null : groupRows.length === 0 ? (
              <Empty>
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <Inbox aria-hidden />
                  </EmptyMedia>
                  <EmptyDescription>
                    No exceptions in this group.
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : shown.length === 0 ? (
              <Empty>
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <SearchX aria-hidden />
                  </EmptyMedia>
                  <EmptyDescription>
                    No exceptions match &ldquo;{search}&rdquo;.
                  </EmptyDescription>
                </EmptyHeader>
                <EmptyContent>
                  <Button variant="outline" size="sm" onClick={clearSearch}>
                    <X data-icon="inline-start" aria-hidden />
                    Clear search
                  </Button>
                </EmptyContent>
              </Empty>
            ) : (
              <ExceptionsTable
                // A new search starts again at the first 200 matches.
                key={search}
                rows={shown}
                alwaysShowCount={search !== ""}
              />
            )}
          </TabsContent>
        ))}
      </div>
    </Tabs>
  )
}
