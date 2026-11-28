"use client"

import {
  ExceptionsTable,
  type ExceptionRow,
} from "@/components/results/exceptions-table"
import {
  categoryLabel,
  moneyCategory,
  type MoneyCategory,
} from "@/components/results/money"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

type Filter = "all" | MoneyCategory

const filters: { value: Filter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "not_received", label: categoryLabel.not_received },
  { value: "received_extra", label: categoryLabel.received_extra },
  { value: "unverified", label: categoryLabel.unverified },
  { value: "late", label: "Late" },
]

// Every type maps to exactly one category (see money.ts), so each exception
// is in exactly one group and the four groups add up to "All".
// filter() keeps the original order, so each group stays largest first.
function rowsFor(rows: ExceptionRow[], filter: Filter) {
  if (filter === "all") return rows
  return rows.filter((row) => moneyCategory(row.exception) === filter)
}

export function ExceptionsPanel({ rows }: { rows: ExceptionRow[] }) {
  return (
    <Tabs defaultValue="all">
      {/* Fits on desktop. On phones the row scrolls sideways. The bottom
          padding keeps the active underline inside the scroll area. */}
      <TabsList
        variant="line"
        className="h-auto w-full max-w-full justify-start gap-1 overflow-x-auto border-b pb-2"
      >
        {filters.map(({ value, label }) => (
          <TabsTrigger
            key={value}
            value={value}
            className="group/tab flex-none px-3 py-1.5"
          >
            {label}
            <span className="rounded-full bg-muted px-1.5 text-xs text-foreground/70 tabular-nums group-data-active/tab:bg-primary/10 group-data-active/tab:text-emerald-800 dark:group-data-active/tab:text-emerald-200">
              {rowsFor(rows, value).length}
            </span>
          </TabsTrigger>
        ))}
      </TabsList>

      {/* Only the active panel is mounted, so switching tabs gives a fresh
          table that starts again at its first 200 rows. The outgoing panel
          stays for one frame while it unmounts (data-ending-style); hiding it
          stops two tables flashing on screen together. */}
      {filters.map(({ value }) => {
        const groupRows = rowsFor(rows, value)
        return (
          <TabsContent
            key={value}
            value={value}
            className="pt-4 data-ending-style:hidden"
          >
            {groupRows.length > 0 ? (
              <ExceptionsTable rows={groupRows} />
            ) : (
              <p className="py-10 text-center text-muted-foreground">
                No exceptions in this group.
              </p>
            )}
          </TabsContent>
        )
      })}
    </Tabs>
  )
}
