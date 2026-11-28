import { Check, CircleX, TrendingDown, X } from "lucide-react"
import type { CSSProperties } from "react"

import { BrandMark } from "@/components/brand-mark"
import { Amount } from "@/components/results/amount"
import { toneStyle } from "@/components/results/status"
import { cn } from "@/lib/utils"

// The landing page's showcase: the product doing its one job. Two documents
// lie on a desk (the muted stage): the gateway's settlement report and the
// bank statement. Between them runs the seam, headed by the SettleCheck
// mark, where every row gets a verdict. The seam then feeds a single line
// down into the verdict card, which looks like the results page.
//
// Matched rows stay quiet; the two problem rows are tinted on both
// documents, so the eye goes straight to them. Made-up numbers, labelled as
// an example. Screen readers get one image with a sentence that says what
// it shows.

type Line = { date: string; ref: string; amount: number }
type Verdict = "matched" | "missing" | "short"
type Row = { settlement: Line; bank: Line | null; verdict: Verdict }

const rows: Row[] = [
  {
    settlement: { date: "03 Nov", ref: "setl_8KfP2", amount: 48200 },
    bank: { date: "03 Nov", ref: "NEFT N3071", amount: 48200 },
    verdict: "matched",
  },
  {
    settlement: { date: "04 Nov", ref: "setl_Q7xT9", amount: 112000 },
    bank: null,
    verdict: "missing",
  },
  {
    settlement: { date: "05 Nov", ref: "setl_Lm42K", amount: 26750 },
    bank: { date: "06 Nov", ref: "IMPS 55120", amount: 25022 },
    verdict: "short",
  },
  {
    settlement: { date: "06 Nov", ref: "setl_Zt81P", amount: 9450 },
    bank: { date: "06 Nov", ref: "NEFT N3388", amount: 9450 },
    verdict: "matched",
  },
  {
    settlement: { date: "07 Nov", ref: "setl_Hx09D", amount: 31600 },
    bank: { date: "07 Nov", ref: "NEFT N3412", amount: 31600 },
    verdict: "matched",
  },
]

const MISSING = 112000
const SHORT = 26750 - 25022
const NOT_RECEIVED = MISSING + SHORT // ₹1,13,728

const description =
  "Example: five settlements from a payment gateway compared with the bank statement. Three match. A payout of ₹1,12,000 never reached the bank, and one arrived ₹1,728 short. In total ₹1,13,728 hasn't reached the bank, and 3 of 5 settlements matched cleanly."

// Fixed heights shared by both documents and the seam keep the rows lined
// up across the seam without one shared table.
const TITLE = "h-12"
const COLUMNS = "h-8"
const ROW = "h-14"

// Each row's line starts a little after the one above it; the verdict card
// arrives once the last line is drawn.
function delay(ms: number): CSSProperties {
  return { animationDelay: `${ms}ms` }
}
const rowDelay = (index: number) => 400 + index * 160
const VERDICT_DELAY = rowDelay(rows.length - 1) + 600

// Date, reference and amount from 640px; date and amount on phones.
const ROW_GRID =
  "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 sm:grid-cols-[3.25rem_minmax(0,1fr)_auto]"

function Document({
  title,
  shortTitle,
  file,
  side,
}: {
  title: string
  shortTitle: string
  file: string
  side: "settlement" | "bank"
}) {
  return (
    <div className="min-w-0 flex-1 overflow-hidden rounded-xl border bg-card shadow-md shadow-black/[0.04]">
      <div
        className={cn(
          TITLE,
          "flex items-center justify-between gap-3 border-b px-3 sm:px-4"
        )}
      >
        <span className="truncate type-small font-semibold">
          {/* A short title where the document is narrow. */}
          <span className="sm:hidden">{shortTitle}</span>
          <span className="hidden sm:inline">{title}</span>
        </span>
        <span className="hidden truncate font-mono type-caption text-muted-foreground lg:inline">
          {file}
        </span>
      </div>
      <div
        className={cn(
          COLUMNS,
          ROW_GRID,
          "border-b bg-muted/50 px-3 type-caption text-muted-foreground sm:px-4"
        )}
      >
        <span>Date</span>
        <span className="hidden sm:block">Reference</span>
        <span className="text-right">Amount</span>
      </div>
      {rows.map((row) => {
        const line = side === "settlement" ? row.settlement : row.bank
        const isProblem = row.verdict !== "matched"
        return (
          <div
            key={row.settlement.ref}
            className={cn(
              ROW,
              "flex items-center border-b px-3 last:border-b-0 sm:px-4",
              isProblem && "bg-danger-soft/50"
            )}
          >
            {line === null ? (
              // The gap in the bank statement: an empty, dashed line where
              // the credit should be.
              <span className="flex h-9 w-full items-center rounded-md border border-dashed border-danger/50 px-2.5 type-caption font-medium text-danger">
                No credit found
              </span>
            ) : (
              <div className={cn(ROW_GRID, "w-full")}>
                <span className="font-mono type-caption whitespace-nowrap text-muted-foreground tabular-nums">
                  {line.date}
                </span>
                <span className="hidden truncate font-mono type-caption text-foreground/75 sm:block">
                  {line.ref}
                </span>
                <span className="flex flex-col items-end">
                  <Amount
                    value={line.amount}
                    className="type-small font-semibold"
                  />
                  {/* Below 1024px the seam is too narrow for its label, so
                      the shortfall is written under the amount instead. */}
                  {side === "bank" && row.verdict === "short" && (
                    <span className="type-caption font-medium text-danger lg:hidden">
                      <Amount value={SHORT} /> short
                    </span>
                  )}
                </span>
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

// One row's connector: a line across the seam with a node at each end and
// a labelled verdict in the middle. Shape, colour and words, never colour
// alone. The missing credit's line stops halfway: there is nothing on the
// bank side to reach.
function Connector({ verdict, index }: { verdict: Verdict; index: number }) {
  const isMatch = verdict === "matched"
  const Icon = isMatch ? Check : verdict === "missing" ? X : TrendingDown
  const lineTone = isMatch ? "bg-success" : "bg-danger"
  const label = isMatch ? (
    "Matched"
  ) : verdict === "missing" ? (
    "Missing"
  ) : (
    <>
      <Amount value={SHORT} /> short
    </>
  )

  return (
    <div className={cn(ROW, "relative")}>
      <span
        className={cn(
          "absolute top-1/2 left-0 h-0.5 origin-left -translate-y-1/2 rounded-full motion-safe:animate-connector",
          lineTone,
          verdict === "missing" ? "w-1/2" : "w-full"
        )}
        style={delay(rowDelay(index))}
      />
      <span
        className={cn(
          "absolute top-1/2 -left-1 size-2 -translate-y-1/2 rounded-full",
          lineTone
        )}
      />
      {verdict !== "missing" && (
        <span
          className={cn(
            "absolute top-1/2 -right-1 size-2 -translate-y-1/2 rounded-full",
            lineTone
          )}
        />
      )}
      <span
        className={cn(
          "absolute top-1/2 left-1/2 flex h-6 -translate-x-1/2 -translate-y-1/2 items-center gap-1 rounded-md border px-1.5 type-caption font-medium whitespace-nowrap motion-safe:animate-verdict",
          isMatch
            ? "border-success/25 bg-success-soft text-success"
            : toneStyle.danger.badge
        )}
        style={delay(rowDelay(index) + 450)}
      >
        <Icon className="size-3.5 shrink-0" strokeWidth={2.75} />
        {/* Words only where the seam is wide enough for them. */}
        <span className="hidden lg:inline">{label}</span>
      </span>
    </div>
  )
}

// The result of the comparison, in the language and look of the results
// page: the money not received first, then how much matched.
function VerdictCard() {
  return (
    <div
      className="grid gap-4 rounded-xl border bg-card p-4 shadow-md shadow-black/[0.04] motion-safe:animate-rise sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-8 sm:p-5"
      style={delay(VERDICT_DELAY)}
    >
      <div className="flex flex-col gap-1">
        <span className="flex items-center gap-1.5 type-small font-medium text-danger">
          <CircleX className="size-4" />
          Not received
        </span>
        <Amount value={NOT_RECEIVED} className="type-title sm:type-headline" />
        <span className="type-small text-muted-foreground">
          2 of 5 payouts were settled but didn&apos;t reach the bank in full.
        </span>
      </div>
      <div className="flex flex-col gap-2 sm:w-56">
        <span className="type-small">
          <span className="font-semibold tabular-nums">3 of 5</span>{" "}
          <span className="text-muted-foreground">matched cleanly</span>
        </span>
        {/* One segment per settlement, in the colours of the seam above. */}
        <span className="flex h-2 gap-0.5">
          {rows.map((row) => (
            <span
              key={row.settlement.ref}
              className={cn(
                "flex-1 rounded-sm",
                row.verdict === "matched" ? "bg-success" : "bg-danger"
              )}
            />
          ))}
        </span>
      </div>
    </div>
  )
}

export function MatchDiagram({ className }: { className?: string }) {
  return (
    <figure
      role="img"
      aria-label={description}
      className={cn(
        "flex flex-col rounded-2xl border bg-muted/60 p-3 sm:p-6 lg:p-8 dark:bg-muted/30",
        className
      )}
    >
      <div className="mb-3 flex items-baseline justify-between gap-4 px-1 sm:mb-5">
        <span className="type-small font-medium">
          An example check, November
        </span>
        <span className="type-caption text-muted-foreground">
          Made-up numbers
        </span>
      </div>

      <div className="flex items-start">
        <Document
          title="Gateway settlement report"
          shortTitle="Gateway"
          file="settlements_nov.csv"
          side="settlement"
        />

        {/* The seam. The SettleCheck mark heads it, level with the document
            titles; the spacer below matches the column labels, so each
            connector sits on its row's centre. */}
        <div className="w-10 shrink-0 sm:w-24 lg:w-40" aria-hidden>
          <div className={cn(TITLE, "mt-px flex items-center justify-center")}>
            <BrandMark className="size-5" />
          </div>
          <div className={COLUMNS} />
          {rows.map((row, index) => (
            <Connector
              key={row.settlement.ref}
              verdict={row.verdict}
              index={index}
            />
          ))}
        </div>

        <Document
          title="Bank statement"
          shortTitle="Bank"
          file="statement_nov.csv"
          side="bank"
        />
      </div>

      {/* The seam's output: one line down from its centre into the
          verdict. */}
      <span
        aria-hidden
        className="mx-auto h-6 w-0.5 rounded-full bg-danger/60 motion-safe:animate-rise sm:h-8"
        style={delay(VERDICT_DELAY - 150)}
      />
      <VerdictCard />
    </figure>
  )
}
