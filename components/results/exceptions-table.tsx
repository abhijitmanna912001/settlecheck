"use client"

import { format, isValid, parseISO } from "date-fns"
import { useState, type ReactNode } from "react"

import type { Exception } from "@/app/_mock/types"
import { ExceptionBadge } from "@/components/results/exception-badge"
import { formatRupees } from "@/components/results/format"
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
import { cn } from "@/lib/utils"

export type ExceptionRow = {
  exception: Exception
  // A ReactNode, not a string: either plain text (explanation already in the
  // result) or a <Suspense> node that streams in from the server.
  explanation: ReactNode
}

function referenceOf(exception: Exception) {
  return exception.settlementRef ?? exception.bankRef ?? "No reference"
}

// "2026-11-03" -> "3 Nov 2026". Shows the raw text if it isn't an ISO date.
function formatDate(value: string) {
  const date = parseISO(value)
  return isValid(date) ? format(date, "d MMM yyyy") : value
}

export function ExceptionsTable({ rows }: { rows: ExceptionRow[] }) {
  // Kept separate from `open` so the drawer keeps its content while it
  // animates closed.
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [open, setOpen] = useState(false)
  const selected = rows.find((row) => row.exception.id === selectedId)

  function openRow(id: string) {
    setSelectedId(id)
    setOpen(true)
  }

  return (
    <>
      <Table>
        <TableCaption className="sr-only">
          Exceptions, sorted by amount at risk, highest first. Choose a
          reference to see full details.
        </TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead>Type</TableHead>
            <TableHead className="hidden sm:table-cell">Reference</TableHead>
            <TableHead className="text-right">At risk</TableHead>
            <TableHead className="hidden sm:table-cell">Explanation</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map(({ exception, explanation }) => (
            // The whole row is clickable for mouse users. Keyboard users use
            // the reference button, because a <tr> can't take focus.
            <TableRow
              key={exception.id}
              className="cursor-pointer"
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
              <TableCell className="text-right tabular-nums">
                {formatRupees(exception.amountAtRisk)}
              </TableCell>
              <TableCell className="hidden w-full min-w-64 whitespace-normal text-muted-foreground sm:table-cell">
                <div className="line-clamp-2">{explanation}</div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent className="data-[side=right]:w-full data-[side=right]:sm:max-w-md">
          {selected && (
            <ExceptionDetails
              exception={selected.exception}
              explanation={selected.explanation}
            />
          )}
        </SheetContent>
      </Sheet>
    </>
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
      className={cn("h-auto max-w-40 justify-start p-0 sm:max-w-48", className)}
      onClick={onClick}
    >
      <span className="sr-only">View details for </span>
      <span className="truncate font-mono text-xs">
        {referenceOf(exception)}
      </span>
    </Button>
  )
}

function ExceptionDetails({ exception, explanation }: ExceptionRow) {
  const details = [
    { label: "Settlement reference", value: exception.settlementRef },
    {
      label: "Settlement date",
      value: exception.settlementDate && formatDate(exception.settlementDate),
    },
    { label: "Bank reference", value: exception.bankRef },
    {
      label: "Bank date",
      value: exception.bankDate && formatDate(exception.bankDate),
    },
  ]

  return (
    <>
      <SheetHeader className="gap-3">
        <ExceptionBadge type={exception.type} />
        <SheetTitle className="text-xl tabular-nums">
          {formatRupees(exception.amountAtRisk)} at risk
        </SheetTitle>
        <SheetDescription>{referenceOf(exception)}</SheetDescription>
      </SheetHeader>

      <div className="flex flex-col gap-6 overflow-y-auto px-6 pb-6">
        <section className="flex flex-col gap-2">
          <h3 className="font-medium">Explanation</h3>
          <div className="leading-relaxed">{explanation}</div>
        </section>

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
      </div>
    </>
  )
}
