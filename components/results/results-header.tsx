import { ArrowLeftRight, FileSpreadsheet } from "lucide-react"
import type { ReactNode, Ref } from "react"

// What was checked: the two file names, or a note for sample and mock data.
export type ResultsSource =
  | { kind: "files"; settlement: string; bank: string }
  | { kind: "note"; text: string }

function FileName({ name }: { name: string }) {
  return (
    <span className="flex min-w-0 items-center gap-1.5 rounded-md border bg-card px-2 py-1 type-small">
      <FileSpreadsheet
        className="size-3.5 shrink-0 text-muted-foreground"
        aria-hidden
      />
      {/* wrap-anywhere breaks a long file name only where it must. */}
      <span className="min-w-0 font-mono text-xs wrap-anywhere">{name}</span>
    </span>
  )
}

// The top of every results page: a real h1, what was checked, and the
// page-level actions. Shared by a run on the upload page and the mock
// routes, so they can't drift apart.
export function ResultsHeader({
  source,
  actions,
  headingRef,
}: {
  source: ResultsSource
  actions?: ReactNode
  // Lets the upload page move focus here when the results replace the form.
  headingRef?: Ref<HTMLHeadingElement>
}) {
  return (
    <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex min-w-0 flex-col gap-3">
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="type-title outline-none sm:type-headline"
        >
          Reconciliation results
        </h1>
        {source.kind === "files" ? (
          // The two files on either side of the seam, as in the workbench.
          <p className="flex flex-wrap items-center gap-2">
            <span className="sr-only">Compared </span>
            <FileName name={source.settlement} />
            <ArrowLeftRight
              className="size-4 shrink-0 text-muted-foreground"
              aria-hidden
            />
            <span className="sr-only"> with </span>
            <FileName name={source.bank} />
          </p>
        ) : (
          <p className="type-small text-muted-foreground">{source.text}</p>
        )}
      </div>
      {actions && <div className="flex shrink-0 gap-2">{actions}</div>}
    </header>
  )
}

// The page frame: the header on the page background, then the workspace on
// the muted surface, running edge to edge down to the footer. The change of
// surface separates "what you checked" from "what you work through".
export function ResultsShell({
  header,
  children,
}: {
  header: ReactNode
  children: ReactNode
}) {
  return (
    <div className="flex flex-1 flex-col">
      <div className="page-shell py-8 sm:py-10">{header}</div>
      <div className="flex-1 border-t bg-muted/40">
        <div className="page-shell py-6 sm:py-8">{children}</div>
      </div>
    </div>
  )
}
