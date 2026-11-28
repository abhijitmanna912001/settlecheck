"use client"

import { format, isValid, parseISO } from "date-fns"
import { useRef, useState, type ReactNode } from "react"
import { flushSync } from "react-dom"

import { ExceptionBadge } from "@/components/results/exception-badge"
import { formatRupees } from "@/components/results/format"
import {
  amountHeadline,
  categoryLabel,
  daysLate,
  moneyCategory,
} from "@/components/results/money"
import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import type { Exception } from "@/lib/types"
import { cn } from "@/lib/utils"

export type ExceptionRow = {
  exception: Exception
  // A ReactNode, not a string: either plain text (explanation already in the
  // result) or a <Suspense> node that streams in from the server.
  // null until the explanation phase exists.
  explanation: ReactNode | null
  // What this type of exception means in general, in the reader's language.
  description: ReactNode
}

function referenceOf(exception: Exception) {
  return exception.settlementRef ?? exception.bankRef ?? "No reference"
}

// "2026-11-03" -> "3 Nov 2026". Shows the raw text if it isn't an ISO date.
function formatDate(value: string) {
  const date = parseISO(value)
  return isValid(date) ? format(date, "d MMM yyyy") : value
}

// Rendering thousands of rows at once freezes the page, so show them in steps.
const PAGE_SIZE = 200
const count = new Intl.NumberFormat("en-IN")

export function ExceptionsTable({ rows }: { rows: ExceptionRow[] }) {
  // Kept separate from `open` so the drawer keeps its content while it
  // animates closed.
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [open, setOpen] = useState(false)
  const selected = rows.find((row) => row.exception.id === selectedId)

  const [limit, setLimit] = useState(PAGE_SIZE)
  // A slice from the start keeps the order the rows arrived in.
  const visibleRows = rows.slice(0, limit)
  const statusRef = useRef<HTMLParagraphElement>(null)

  function showMore() {
    const next = limit + PAGE_SIZE
    flushSync(() => setLimit(next))
    // The button disappears after the last step. Don't let keyboard focus
    // fall back to the top of the page.
    if (next >= rows.length) statusRef.current?.focus()
  }

  function openRow(id: string) {
    setSelectedId(id)
    setOpen(true)
  }

  return (
    <>
      <Table>
        <TableCaption className="sr-only">
          Exceptions, largest amount first. Choose a reference to see full
          details.
        </TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead>Type</TableHead>
            <TableHead className="hidden sm:table-cell">Reference</TableHead>
            <TableHead className="text-right">Amount</TableHead>
            <TableHead className="hidden sm:table-cell">Explanation</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {visibleRows.map(({ exception, explanation, description }) => (
            // The whole row is clickable for mouse users. Keyboard users use
            // the reference button, because a <tr> can't take focus.
            <TableRow
              key={exception.id}
              // A light tint: muted text must keep 4.5:1 on it.
              className="cursor-pointer hover:bg-primary/[0.03] has-focus-visible:bg-primary/[0.03] [&>td]:py-4"
              onClick={() => openRow(exception.id)}
            >
              {/* On phones the reference sits under the badge, so the amount
                  still fits. Only one of the two buttons is ever displayed;
                  the hidden one can't be focused or read out. */}
              <TableCell>
                <div className="flex flex-col items-start gap-1.5">
                  <ExceptionBadge type={exception.type} />
                  <ReferenceButton
                    className="sm:hidden"
                    exception={exception}
                    onClick={() => openRow(exception.id)}
                  />
                </div>
              </TableCell>
              <TableCell className="hidden sm:table-cell">
                <ReferenceButton
                  exception={exception}
                  onClick={() => openRow(exception.id)}
                />
              </TableCell>
              <TableCell className="text-right">
                <AmountCell exception={exception} />
              </TableCell>
              <TableCell className="hidden w-full min-w-64 whitespace-normal text-muted-foreground sm:table-cell">
                <div className="line-clamp-2">{explanation ?? description}</div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      {rows.length > PAGE_SIZE && (
        <div className="mt-4 flex flex-col items-center gap-3">
          <p
            ref={statusRef}
            tabIndex={-1}
            aria-live="polite"
            className="text-sm text-muted-foreground"
          >
            Showing {count.format(visibleRows.length)} of{" "}
            {count.format(rows.length)}
          </p>
          {visibleRows.length < rows.length && (
            <Button variant="outline" onClick={showMore}>
              Show more
            </Button>
          )}
        </div>
      )}

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent className="data-[side=right]:w-full data-[side=right]:sm:max-w-md">
          {selected && (
            <ExceptionDetails
              exception={selected.exception}
              explanation={selected.explanation}
              description={selected.description}
            />
          )}
        </SheetContent>
      </Sheet>
    </>
  )
}

// The label under the amount says what kind of money it is. Late rows have
// an amount of 0 by contract, so they show a label instead of "₹0.00".
function AmountCell({ exception }: { exception: Exception }) {
  const category = moneyCategory(exception)
  if (category === "late") {
    return (
      <span className="text-xs text-muted-foreground">
        {categoryLabel.late}
      </span>
    )
  }
  return (
    <div className="flex flex-col items-end gap-0.5">
      <span className="font-semibold tabular-nums">
        {formatRupees(exception.amountAtRisk)}
      </span>
      <span className="text-xs text-muted-foreground">
        {categoryLabel[category]}
      </span>
    </div>
  )
}

function ReferenceButton({
  exception,
  onClick,
  className,
}: {
  exception: Exception
  onClick: () => void
  className?: string
}) {
  return (
    <Button
      variant="link"
      className={cn(
        "h-auto max-w-36 justify-start p-0 sm:max-w-48 dark:text-emerald-300",
        className
      )}
      onClick={onClick}
    >
      <span className="sr-only">View details for </span>
      <span className="truncate font-mono text-xs">
        {referenceOf(exception)}
      </span>
    </Button>
  )
}

function ExceptionDetails({
  exception,
  explanation,
  description,
}: ExceptionRow) {
  const details = [
    { label: "Settlement reference", value: exception.settlementRef },
    {
      label: "Settlement date",
      value: exception.settlementDate && formatDate(exception.settlementDate),
    },
    {
      label: "Bank date",
      value: exception.bankDate && formatDate(exception.bankDate),
    },
  ]
  // Ambiguous matches have no single bank reference (bankRef stays null), so
  // the candidates get their own list below instead of "Not found".
  const candidates = exception.candidateBankRefs ?? []
  if (candidates.length === 0) {
    details.splice(2, 0, { label: "Bank reference", value: exception.bankRef })
  }
  const delay =
    exception.type === "late_settlement" ? daysLate(exception) : null
  if (delay !== null) {
    details.push({
      label: "Delay",
      value: `${delay} ${delay === 1 ? "day" : "days"} after settlement`,
    })
  }

  return (
    <>
      <SheetHeader className="gap-3">
        <ExceptionBadge type={exception.type} />
        <SheetTitle className="text-xl tabular-nums">
          {amountHeadline(exception)}
        </SheetTitle>
        <SheetDescription>{referenceOf(exception)}</SheetDescription>
      </SheetHeader>

      <div className="flex flex-col gap-6 overflow-y-auto px-6 pb-6">
        <section className="flex flex-col gap-2">
          <h3 className="font-medium">What this means</h3>
          <div className="leading-relaxed">{description}</div>
        </section>

        {explanation !== null && (
          <section className="flex flex-col gap-2">
            <h3 className="font-medium">Explanation</h3>
            <div className="leading-relaxed">{explanation}</div>
          </section>
        )}

        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
          {details.map(({ label, value }) => (
            <div key={label} className="contents">
              <dt className="text-muted-foreground">{label}</dt>
              {/* break-all: bank references can be very long with no spaces */}
              <dd className="font-mono text-xs break-all">
                {value ?? "Not found"}
              </dd>
            </div>
          ))}
        </dl>

        {candidates.length > 0 && (
          <section className="flex flex-col gap-2">
            <h3 className="font-medium">
              Possible bank credits ({candidates.length})
            </h3>
            <p className="text-muted-foreground">
              Any one of these could be this settlement. Check them in your bank
              app.
            </p>
            {/* Earliest first, in the order the engine gives them. */}
            <ol className="flex flex-col gap-1">
              {candidates.map((ref) => (
                <li key={ref} className="font-mono text-xs break-all">
                  {ref}
                </li>
              ))}
            </ol>
          </section>
        )}
      </div>
    </>
  )
}
