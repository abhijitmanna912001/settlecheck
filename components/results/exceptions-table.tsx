"use client"

import { format, isValid, parseISO } from "date-fns"
import {
  ChevronRight,
  CircleQuestionMark,
  CircleX,
  Clock,
  TrendingUp,
  type LucideIcon,
} from "lucide-react"
import { Fragment, useRef, useState, type ReactNode } from "react"
import { flushSync } from "react-dom"

import { ExceptionBadge } from "@/components/results/exception-badge"
import { Amount } from "@/components/results/amount"
import { CopyButton } from "@/components/results/copy-button"
import {
  amountHeadline,
  categoryLabel,
  daysLate,
  moneyCategory,
  type MoneyCategory,
} from "@/components/results/money"
import { Reference } from "@/components/results/reference"
import { categoryTone, toneStyle } from "@/components/results/status"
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
  alwaysShowCount = false,
}: {
  rows: ExceptionRow[]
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

  // Sentence-case labels on a solid background, so rows don't show through
  // while it sticks under the 64px site header. Below 1024px the table keeps
  // its sideways scroll as a safety net, and sticky can't work inside a
  // scroll area, so it only sticks from 1024px up.
  const head =
    "type-caption h-10 bg-muted px-2 font-medium text-muted-foreground first:pl-4 sm:px-3 sm:first:pl-5 lg:sticky lg:top-16 lg:z-10 xl:px-4"

  // How many rows each group has in this view (all pages, not just the ones
  // on screen), for the group headings.
  const groupSize = new Map<MoneyCategory, number>()
  for (const { exception } of rows) {
    const category = moneyCategory(exception)
    groupSize.set(category, (groupSize.get(category) ?? 0) + 1)
  }

  // The engine sorts by group, so a group starts wherever the category
  // changes. Shared by the table and the phone list.
  function startsGroup(index: number) {
    return (
      index === 0 ||
      moneyCategory(visibleRows[index - 1].exception) !==
        moneyCategory(visibleRows[index].exception)
    )
  }

  // Two presentations of the same rows:
  //   below 768px   a transaction list: one tappable row per exception,
  //                 badge and amount on top, reference and date below
  //   from 768px    a statement table: Exception, Explanation, Amount
  //   from 1024px   + Reference as its own column, and the date moves
  //                 under the badge
  // Amounts always sit at the right edge, where a statement keeps them.
  // Only one is displayed; the other is display:none, so screen readers
  // and keyboards meet each row once.

  return (
    <>
      <ul className="md:hidden">
        {visibleRows.map(({ exception }, index) => {
          const reference = referenceOf(exception)
          const date = dateOf(exception)
          const category = moneyCategory(exception)
          return (
            <Fragment key={exception.id}>
              {startsGroup(index) && (
                <li className="border-b bg-muted/40 px-4 py-2">
                  <h3>
                    <GroupLabel
                      category={category}
                      size={groupSize.get(category) ?? 0}
                    />
                  </h3>
                </li>
              )}
              <li className="border-b last:border-b-0">
                {/* The whole row is one button, so it is obvious that it
                    opens. Copying lives in the details panel here: a copy
                    button inside a button isn't allowed. */}
                <button
                  type="button"
                  onClick={() => openRow(exception.id)}
                  className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 px-4 py-3.5 text-left transition-colors outline-none hover:bg-muted/40 focus-visible:bg-muted/40 focus-visible:shadow-[inset_3px_0_0_var(--color-primary)] active:bg-muted/60"
                >
                  <span className="flex min-w-0 flex-col gap-2">
                    <span className="flex items-center justify-between gap-3">
                      <ExceptionBadge type={exception.type} />
                      <AmountCell exception={exception} />
                    </span>
                    <span className="flex items-center justify-between gap-3">
                      <Reference value={reference} className="max-w-[60%]" />
                      {date && (
                        <span className="shrink-0 type-caption text-muted-foreground tabular-nums">
                          {formatDate(date)}
                        </span>
                      )}
                    </span>
                  </span>
                  <ChevronRight
                    className="size-4 text-muted-foreground"
                    aria-hidden
                  />
                  <span className="sr-only">View details</span>
                </button>
              </li>
            </Fragment>
          )
        })}
      </ul>

      <div className="hidden md:block">
        <Table
          containerClassName="lg:overflow-visible"
          className="lg:table-fixed"
        >
          <TableCaption className="sr-only">
            Exceptions in groups: money not received first, then extra received,
            then needs a check, then late. Use the View button on a row to see
            full details.
          </TableCaption>
          {/* Fixed widths from 1024px for everything but the explanation,
              so badges, references and amounts line up in every group and
              the explanation takes only what is left. */}
          <TableHeader className="[&_tr]:border-b-0">
            <TableRow className="hover:bg-transparent">
              <TableHead className={cn(head, "lg:w-52")}>Exception</TableHead>
              <TableHead className={cn(head, "hidden lg:table-cell lg:w-60")}>
                Reference
              </TableHead>
              <TableHead className={head}>Explanation</TableHead>
              <TableHead className={cn(head, "text-right lg:w-36")}>
                Amount
              </TableHead>
              <TableHead className={cn(head, "w-12")}>
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {visibleRows.map(
              ({ exception, explanation, description }, index) => {
                const reference = referenceOf(exception)
                const date = dateOf(exception)
                const category = moneyCategory(exception)
                return (
                  <Fragment key={exception.id}>
                    {startsGroup(index) && (
                      <TableRow className="hover:bg-transparent">
                        <TableHead
                          colSpan={5}
                          scope="rowgroup"
                          className="h-9 bg-muted/40 pl-4 sm:pl-5"
                        >
                          <GroupLabel
                            category={category}
                            size={groupSize.get(category) ?? 0}
                          />
                        </TableHead>
                      </TableRow>
                    )}
                    {/* The whole row is clickable for mouse users; keyboard
                      users use the View button, because a <tr> can't take
                      focus. On hover or focus a green bar appears at the
                      row's left edge and the chevron darkens, so it is
                      clear the row opens. */}
                    <TableRow
                      className="group/row cursor-pointer transition-colors hover:bg-muted/40 has-focus-visible:bg-muted/40 [&>td]:px-2 [&>td]:py-4 sm:[&>td]:px-3 xl:[&>td]:px-4 [&>td:first-child]:pl-4 sm:[&>td:first-child]:pl-5 [&>td:last-child]:pr-2 sm:[&>td:last-child]:pr-3"
                      onClick={() => openRow(exception.id)}
                    >
                      <TableCell className="transition-shadow group-hover/row:shadow-[inset_3px_0_0_var(--color-primary)] group-has-focus-visible/row:shadow-[inset_3px_0_0_var(--color-primary)]">
                        <div className="flex flex-col items-start gap-1.5">
                          <ExceptionBadge type={exception.type} />
                          {/* 768 to 1023px: no Reference column yet, so the
                            reference sits here. From 1024px: the date. */}
                          <Reference value={reference} className="lg:hidden" />
                          {date && (
                            <span className="hidden type-caption text-muted-foreground tabular-nums lg:block">
                              {formatDate(date)}
                            </span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="hidden lg:table-cell">
                        <div className="flex min-w-0 items-center gap-1">
                          <Reference value={reference} className="max-w-48" />
                          {/* Always visible, in a quiet grey that darkens on
                            hover, so copying can be found without hunting. */}
                          <CopyButton
                            value={reference}
                            onResult={setAnnouncement}
                            className="text-muted-foreground hover:text-foreground"
                          />
                        </div>
                      </TableCell>
                      {/* A preview: at most two lines and about 60 characters
                        wide, so it reads easily and never outweighs the
                        figures. The details panel has the whole text. */}
                      <TableCell className="min-w-56 whitespace-normal">
                        <p className="line-clamp-2 max-w-[60ch] type-small text-muted-foreground">
                          {explanation ?? description}
                        </p>
                      </TableCell>
                      <TableCell className="text-right">
                        <AmountCell exception={exception} />
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`View details for ${reference}`}
                          className="text-muted-foreground group-hover/row:text-foreground"
                          onClick={(event) => {
                            event.stopPropagation()
                            openRow(exception.id)
                          }}
                        >
                          <ChevronRight aria-hidden />
                        </Button>
                      </TableCell>
                    </TableRow>
                  </Fragment>
                )
              }
            )}
          </TableBody>
        </Table>
      </div>

      <p role="status" className="sr-only">
        {announcement}
      </p>

      {(alwaysShowCount || rows.length > PAGE_SIZE) && (
        <div className="flex flex-col items-center gap-3 border-t px-4 py-5">
          <p
            ref={statusRef}
            tabIndex={-1}
            aria-live="polite"
            className="type-small text-muted-foreground"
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
        <SheetContent className="data-[side=right]:w-full data-[side=right]:sm:max-w-lg">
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

// The settlement date, or the bank date for exceptions that only exist on
// the bank side.
function dateOf(exception: Exception) {
  return exception.settlementDate ?? exception.bankDate
}

// A group's heading, like the section heads of a statement: the outcome's
// icon in its colour, the name in ink, and how many rows it has. Quiet
// enough not to compete with the rows, distinct enough to split them.
function GroupLabel({
  category,
  size,
}: {
  category: MoneyCategory
  size: number
}) {
  const Icon = groupIcon[category]
  return (
    <span className="flex items-center gap-2 type-caption font-semibold text-foreground">
      <Icon
        className={cn(
          "size-3.5 shrink-0",
          toneStyle[categoryTone[category]].text
        )}
        aria-hidden
      />
      {categoryLabel[category]}
      <span className="rounded-sm bg-background px-1.5 py-px font-medium text-muted-foreground tabular-nums">
        {count.format(size)}
      </span>
    </span>
  )
}

const groupIcon: Record<MoneyCategory, LucideIcon> = {
  not_received: CircleX,
  received_extra: TrendingUp,
  unverified: CircleQuestionMark,
  late: Clock,
}

// Late rows have an amount of 0 by contract, so they show a label instead of
// "₹0". Amounts are in ink, not in the category colour: the badge and the
// group heading already say the category, and black figures read best.
function AmountCell({ exception }: { exception: Exception }) {
  if (moneyCategory(exception) === "late") {
    return (
      <span className="type-small whitespace-nowrap text-muted-foreground">
        Paid in full
      </span>
    )
  }
  return (
    <Amount
      value={exception.amountAtRisk}
      className="text-[0.9375rem] font-semibold whitespace-nowrap"
    />
  )
}

// One side of the comparison in the drawer: what the gateway's report says,
// or what the bank statement shows. An absent side is drawn as an empty,
// dashed document, the same as "No credit found" on the landing page.
function Side({
  title,
  reference,
  date,
  absentText,
  onCopied,
}: {
  title: string
  reference: string | null
  date: string | undefined
  absentText: string
  onCopied: (message: string) => void
}) {
  const isAbsent = reference === null && !date
  return (
    <div
      className={cn(
        "flex min-w-0 flex-col gap-2 rounded-lg border p-3",
        isAbsent && "border-dashed border-danger/40 bg-danger-soft/60"
      )}
    >
      <span className="type-caption font-medium text-muted-foreground">
        {title}
      </span>
      {isAbsent ? (
        <span className="type-small font-medium text-danger">{absentText}</span>
      ) : (
        <>
          {/* break-all: bank references can be very long with no spaces. */}
          <span className="flex items-start gap-1 font-mono text-xs leading-6 break-all">
            {reference ?? "No reference"}
            {reference && <CopyButton value={reference} onResult={onCopied} />}
          </span>
          <span className="type-small tabular-nums">
            {date ? formatDate(date) : "No date"}
          </span>
        </>
      )}
    </div>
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
  // Ambiguous matches have no single bank reference (bankRef stays null);
  // the candidates get their own list below.
  const candidates = exception.candidateBankRefs ?? []
  const delay =
    exception.type === "late_settlement" ? daysLate(exception) : null
  const category = moneyCategory(exception)
  const tone = categoryTone[category]
  const settlementAbsent = !exception.settlementRef && !exception.settlementDate
  const bankAbsent = !exception.bankRef && !exception.bankDate

  return (
    <>
      <SheetHeader className="gap-3 border-b">
        <ExceptionBadge type={exception.type} />
        {/* Built-in size classes, not type-title: SheetTitle sets text-base
            itself, and cn() can only replace a size it recognises. */}
        <SheetTitle className="text-2xl/tight font-semibold tracking-tight tabular-nums">
          {amountHeadline(exception)}
        </SheetTitle>
        <SheetDescription className="text-sm/relaxed">
          {description}
        </SheetDescription>
      </SheetHeader>

      <div className="flex flex-col gap-6 overflow-y-auto p-6">
        {/* The two documents side by side with the seam between them, the
            same picture as the landing page. The seam is broken when one
            side has nothing to join. */}
        <section
          aria-labelledby="compare-heading"
          className="flex flex-col gap-3"
        >
          <h3 id="compare-heading" className="type-small font-medium">
            Settlement and bank, side by side
          </h3>
          <div className="grid grid-cols-[minmax(0,1fr)_1.5rem_minmax(0,1fr)] items-center">
            <Side
              title="Gateway settlement"
              reference={exception.settlementRef}
              date={exception.settlementDate}
              absentText="Not in the settlement report"
              onCopied={onCopied}
            />
            <span
              aria-hidden
              className={cn(
                "mx-0.5",
                settlementAbsent || bankAbsent
                  ? "border-t-2 border-dashed border-foreground/25"
                  : cn(
                      "h-0.5 rounded-full",
                      tone === "neutral"
                        ? "bg-foreground/30"
                        : `bg-current ${toneStyle[tone].text}`
                    )
              )}
            />
            <Side
              title="Bank credit"
              reference={exception.bankRef}
              date={exception.bankDate}
              absentText={
                candidates.length > 0
                  ? `${candidates.length} possible credits, listed below`
                  : "Not in the bank statement"
              }
              onCopied={onCopied}
            />
          </div>
          {delay !== null && (
            <p className="type-small text-muted-foreground">
              Credited {delay} {delay === 1 ? "day" : "days"} after settlement.
            </p>
          )}
        </section>

        {explanation !== null && (
          <section className="flex flex-col gap-1.5">
            <h3 className="type-small font-medium">Explanation</h3>
            <div className="type-body text-foreground/85">{explanation}</div>
          </section>
        )}

        <p role="status" className="sr-only">
          {announcement}
        </p>

        {candidates.length > 0 && (
          <section className="flex flex-col gap-2">
            <h3 className="type-small font-medium">
              Possible bank credits ({candidates.length})
            </h3>
            <p className="type-small text-muted-foreground">
              Any one of these could be this settlement. Check them in your bank
              app.
            </p>
            {/* Earliest first, in the order the engine gives them. */}
            <ol className="flex flex-col divide-y rounded-lg border">
              {candidates.map((ref) => (
                <li
                  key={ref}
                  className="flex items-start gap-1 px-3 py-2 font-mono text-xs leading-6 break-all"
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
