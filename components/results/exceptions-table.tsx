"use client"

import { format, isValid, parseISO } from "date-fns"
import { ChevronRight } from "lucide-react"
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
import { categoryStyle } from "@/components/results/category-style"
import { CopyButton } from "@/components/results/copy-button"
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

export function ExceptionsTable({
  rows,
  maxAmount,
  alwaysShowCount = false,
}: {
  rows: ExceptionRow[]
  // Largest amount in the whole tab (not just the search matches), so the
  // bars keep their size while someone types.
  maxAmount: number
  // While searching, "Showing X of Y" counts the matches even when short.
  alwaysShowCount?: boolean
}) {
  // Kept separate from `open` so the drawer keeps its content while it
  // animates closed.
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [open, setOpen] = useState(false)
  const selected = rows.find((row) => row.exception.id === selectedId)
  // Read out by screen readers after a copy.
  const [announcement, setAnnouncement] = useState("")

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

  // Small uppercase labels on a solid background with square corners, so
  // rows don't show through while it sticks under the 64px site header.
  // Below 1024px the table keeps its sideways scroll as a safety net, and
  // sticky can't work inside a scroll area, so it only sticks from 1024px up.
  const head =
    "h-11 bg-muted px-2 text-xs font-medium tracking-wide text-foreground/75 uppercase sm:px-3 lg:sticky lg:top-16 lg:z-10 xl:px-4"

  // Which columns show at which width, so the table always fits its card:
  //   below 768px   Type (reference under the badge), Amount
  //   from 768px    + Explanation
  //   from 1024px   + Reference as its own column, and the amount bars

  return (
    <>
      <Table containerClassName="lg:overflow-visible">
        <TableCaption className="sr-only">
          Exceptions, money not received first, then extra received, then needs
          a check, then late. Use the View button on a row to see
          full details.
        </TableCaption>
        <TableHeader className="[&_tr]:border-b-0">
          <TableRow className="hover:bg-transparent">
            <TableHead className={head}>Type</TableHead>
            <TableHead className={cn(head, "hidden lg:table-cell")}>
              Reference
            </TableHead>
            <TableHead className={cn(head, "text-right")}>Amount</TableHead>
            <TableHead className={cn(head, "hidden md:table-cell")}>
              Explanation
            </TableHead>
            <TableHead className={head}>
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {visibleRows.map(({ exception, explanation, description }) => {
            const reference = referenceOf(exception)
            return (
              // The whole row is clickable for mouse users. Keyboard users
              // use the View button, because a <tr> can't take focus.
              <TableRow
                key={exception.id}
                // A light tint: muted text must keep 4.5:1 on it. Wider cell
                // padding from 1280px, where there is room to spare.
                className="group/row cursor-pointer hover:bg-primary/[0.05] has-focus-visible:bg-primary/[0.05] [&>td]:px-2 [&>td]:py-4 sm:[&>td]:px-3 xl:[&>td]:px-4 [&>td:last-child]:px-1 sm:[&>td:last-child]:pr-2"
                onClick={() => openRow(exception.id)}
              >
                {/* The 3px edge in the category colour is a shadow on the
                    first cell. The badge says the same in text. */}
                <TableCell
                  className={categoryStyle[moneyCategory(exception)].rowEdge}
                >
                  <div className="flex flex-col items-start gap-1.5 pl-1">
                    <ExceptionBadge type={exception.type} />
                    {/* Phones and tablets: the reference sits under the
                        badge. */}
                    <ReferenceChip
                      reference={reference}
                      className="lg:hidden"
                    />
                  </div>
                </TableCell>
                <TableCell className="hidden lg:table-cell">
                  <div className="flex items-center gap-1">
                    <ReferenceChip reference={reference} />
                    {/* With a mouse: shown on row hover and on keyboard
                        focus. On touch screens, which have no hover, it is
                        always shown. */}
                    <CopyButton
                      value={reference}
                      onResult={setAnnouncement}
                      className="pointer-fine:opacity-0 pointer-fine:group-hover/row:opacity-100 pointer-fine:focus-visible:opacity-100"
                    />
                  </div>
                </TableCell>
                <TableCell className="text-right">
                  <AmountCell exception={exception} maxAmount={maxAmount} />
                </TableCell>
                {/* w-full: this column takes every pixel the others don't
                    need, so it is the one that grows on a wide screen. Two
                    lines at most here; the drawer shows the full text. */}
                <TableCell className="hidden w-full min-w-56 whitespace-normal text-muted-foreground md:table-cell">
                  <div className="line-clamp-2 max-w-4xl leading-relaxed">
                    {explanation ?? description}
                  </div>
                </TableCell>
                <TableCell className="w-10 text-right">
                  {/* Always visible on touch screens, which have no hover. */}
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`View details for ${reference}`}
                    className="pointer-fine:opacity-0 pointer-fine:group-hover/row:opacity-100 pointer-fine:focus-visible:opacity-100"
                    onClick={(event) => {
                      event.stopPropagation()
                      openRow(exception.id)
                    }}
                  >
                    <ChevronRight aria-hidden />
                  </Button>
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>

      <p role="status" className="sr-only">
        {announcement}
      </p>

      {(alwaysShowCount || rows.length > PAGE_SIZE) && (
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

// Late rows have an amount of 0 by contract, so they show a label instead of
// "₹0". Other rows get a thin bar sized against the largest amount in the
// tab. The bar is decoration: the amount and label carry the meaning.
function AmountCell({
  exception,
  maxAmount,
}: {
  exception: Exception
  maxAmount: number
}) {
  const category = moneyCategory(exception)
  if (category === "late") {
    return (
      <span className="text-xs text-muted-foreground">
        {categoryLabel.late}
      </span>
    )
  }
  // At least 3%, so a tiny amount still shows a sliver.
  const width =
    maxAmount > 0 ? Math.max(3, (exception.amountAtRisk / maxAmount) * 100) : 0
  return (
    <div className="flex items-center justify-end gap-3">
      <span
        aria-hidden
        className="hidden h-1.5 w-16 overflow-hidden rounded-full bg-muted lg:block xl:w-24"
      >
        <span
          className={cn(
            "block h-full rounded-full",
            categoryStyle[category].edge
          )}
          style={{ width: `${width}%` }}
        />
      </span>
      <div className="flex flex-col items-end gap-0.5">
        <span className="font-semibold tabular-nums">
          {formatRupees(exception.amountAtRisk)}
        </span>
        <span className="text-xs text-muted-foreground">
          {categoryLabel[category]}
        </span>
      </div>
    </div>
  )
}

function ReferenceChip({
  reference,
  className,
}: {
  reference: string
  className?: string
}) {
  return (
    <span
      className={cn(
        // Long bank references are cut with "…" here. The limit grows with
        // the screen, and the drawer always shows the whole reference.
        "max-w-32 truncate rounded-md border bg-muted/60 px-2 py-1 font-mono text-xs text-foreground/85 sm:max-w-44 xl:max-w-60",
        className
      )}
    >
      {reference}
    </span>
  )
}

function ExceptionDetails({
  exception,
  explanation,
  description,
}: ExceptionRow) {
  // The drawer is modal, so screen readers can't hear the table's status
  // line while it is open. It announces copies itself.
  const [announcement, onCopied] = useState("")
  const details: { label: string; value?: string | null; copy?: boolean }[] = [
    {
      label: "Settlement reference",
      value: exception.settlementRef,
      copy: true,
    },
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
    details.splice(2, 0, {
      label: "Bank reference",
      value: exception.bankRef,
      copy: true,
    })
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
          {details.map(({ label, value, copy }) => (
            <div key={label} className="contents">
              <dt className="text-muted-foreground">{label}</dt>
              {/* break-all: bank references can be very long with no spaces */}
              <dd className="flex items-start gap-1 font-mono text-xs break-all">
                {value ?? "Not found"}
                {copy && value && (
                  <CopyButton value={value} onResult={onCopied} />
                )}
              </dd>
            </div>
          ))}
        </dl>

        <p role="status" className="sr-only">
          {announcement}
        </p>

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
                <li
                  key={ref}
                  className="flex items-start gap-1 font-mono text-xs break-all"
                >
                  {ref}
                  <CopyButton value={ref} onResult={onCopied} />
                </li>
              ))}
            </ol>
          </section>
        )}
      </div>
    </>
  )
}
