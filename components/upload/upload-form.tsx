"use client"

import { format } from "date-fns"
import {
  ArrowLeftRight,
  ArrowRight,
  Check,
  CircleAlert,
  CircleCheck,
} from "lucide-react"
import { useEffect, useState } from "react"

import type { ReconcileOutcome } from "@/app/actions/outcome"
import { reconcileSample, reconcileUpload } from "@/app/actions/reconcile"
import type { ResultsSource } from "@/components/results/results-header"
import { ResultsSkeleton } from "@/components/results/results-skeleton"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { CsvDropZone, type CsvFile } from "@/components/upload/csv-drop-zone"
import { Hero, WhatItFlags } from "@/components/upload/hero"
import { IssueList } from "@/components/upload/issue-list"
import { RunResults } from "@/components/upload/run-results"
import { StatementDatePicker } from "@/components/upload/statement-date-picker"
import { StepHeading, type StepStatus } from "@/components/upload/step-marker"
import { useLanguage } from "@/components/use-language"
import type { InputIssue, ReconcileResult } from "@/lib/types"
import { cn } from "@/lib/utils"

export function UploadForm() {
  const [settlement, setSettlement] = useState<CsvFile | null>(null)
  const [bank, setBank] = useState<CsvFile | null>(null)
  const [endDate, setEndDate] = useState<Date>()
  const [language] = useLanguage()
  const [isRunning, setIsRunning] = useState(false)
  const [issues, setIssues] = useState<InputIssue[]>([])
  const [hasFailed, setHasFailed] = useState(false)
  const [run, setRun] = useState<{
    result: ReconcileResult
    source: ResultsSource
  } | null>(null)

  // A file dropped outside a drop zone would make the browser open it and
  // lose everything chosen so far. Refuse those drops.
  useEffect(() => {
    function blockStrayDrop(event: DragEvent) {
      // A drop zone has already accepted this event.
      if (event.defaultPrevented) return
      if (!event.dataTransfer?.types.includes("Files")) return
      event.preventDefault()
      event.dataTransfer.dropEffect = "none"
    }
    window.addEventListener("dragover", blockStrayDrop)
    return () => window.removeEventListener("dragover", blockStrayDrop)
  }, [])

  const steps = [
    { name: "settlement report", isDone: settlement !== null },
    { name: "bank statement", isDone: bank !== null },
    { name: "end date", isDone: endDate !== undefined },
  ]
  // -1 once everything is done.
  const currentIndex = steps.findIndex((step) => !step.isDone)
  const missing = steps.filter((step) => !step.isDone).map((step) => step.name)

  const issuesFor = (source: InputIssue["source"]) =>
    issues.filter((issue) => issue.source === source)

  const sources: InputIssue["source"][] = [
    "settlementCsv",
    "bankCsv",
    "statementEndDate",
  ]
  function statusOf(index: number): StepStatus {
    if (issuesFor(sources[index]).length > 0) return "error"
    if (steps[index].isDone) return "done"
    return index === currentIndex ? "current" : "todo"
  }

  // Once an input changes, its old problems no longer apply.
  function clearIssues(source: InputIssue["source"]) {
    setIssues((current) => current.filter((issue) => issue.source !== source))
  }

  // Shared by every way of starting a run.
  async function start(
    action: () => Promise<ReconcileOutcome>,
    source: ResultsSource
  ) {
    setIsRunning(true)
    setIssues([])
    setHasFailed(false)
    let outcome: ReconcileOutcome
    try {
      outcome = await action()
    } catch {
      // Network failure, or the request was rejected before reaching the action.
      outcome = { status: "error" }
    }
    if (outcome.status === "ok") {
      setRun({ result: outcome.result, source })
    } else if (outcome.status === "invalid") {
      setIssues(outcome.issues)
    } else {
      setHasFailed(true)
    }
    setIsRunning(false)
  }

  function reconcile() {
    if (!settlement || !bank || !endDate) return
    const formData = new FormData()
    // Blobs, not strings: see the comment in app/actions/reconcile.ts.
    formData.set("settlementCsv", new Blob([settlement.text]))
    formData.set("bankCsv", new Blob([bank.text]))
    // format() uses local time. toISOString() would give the previous day in India.
    formData.set("statementEndDate", format(endDate, "yyyy-MM-dd"))
    formData.set("language", language)
    start(() => reconcileUpload(formData), {
      kind: "files",
      settlement: settlement.name,
      bank: bank.name,
    })
  }

  function trySample() {
    start(reconcileSample, {
      kind: "note",
      text: "Sample data. Every name, reference and amount is made up.",
    })
  }

  function checkAnother() {
    setSettlement(null)
    setBank(null)
    setEndDate(undefined)
    setIssues([])
    setHasFailed(false)
    setRun(null)
  }

  if (run) {
    return (
      <RunResults
        result={run.result}
        source={run.source}
        onCheckAnother={checkAnother}
      />
    )
  }

  const bothFiles = settlement !== null && bank !== null

  return (
    <>
      {isRunning && <ResultsSkeleton />}
      {/* Hidden, not removed, while running: files can't be changed mid-run
          and nothing is lost if the run fails. */}
      <div hidden={isRunning} className="flex flex-col">
        <Hero onTrySample={trySample} />

        {/* The workbench: a full-width band in the muted surface colour,
            so it reads as the place where work happens. The two files sit
            on either side of the same seam as the diagram above. */}
        <section
          id="check"
          aria-labelledby="check-heading"
          className="scroll-mt-16 border-y bg-muted/40"
        >
          <div className="page-shell flex flex-col gap-8 py-14 lg:py-20">
            <div className="flex max-w-2xl flex-col gap-2">
              <h2 id="check-heading" className="type-title sm:type-headline">
                Check your files
              </h2>
              <p className="type-body text-muted-foreground">
                Place each file on its side, then pick the date your statement
                ends. Nothing is checked until you press Reconcile.
              </p>
            </div>

            <div className="flex flex-col gap-4">
              <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_3.5rem_minmax(0,1fr)] md:gap-0 lg:grid-cols-[minmax(0,1fr)_6rem_minmax(0,1fr)]">
                <Slot>
                  <StepHeading
                    step={1}
                    title="Settlement report"
                    description="The CSV from your payment gateway."
                    status={statusOf(0)}
                  />
                  <CsvDropZone
                    label="settlement report"
                    hasIssues={issuesFor("settlementCsv").length > 0}
                    value={settlement}
                    onChange={(file) => {
                      setSettlement(file)
                      clearIssues("settlementCsv")
                    }}
                  />
                  <IssueList issues={issuesFor("settlementCsv")} />
                </Slot>

                <Seam isReady={bothFiles} />

                <Slot>
                  <StepHeading
                    step={2}
                    title="Bank statement"
                    description="The CSV from your bank for the same period."
                    status={statusOf(1)}
                  />
                  <CsvDropZone
                    label="bank statement"
                    hasIssues={issuesFor("bankCsv").length > 0}
                    value={bank}
                    onChange={(file) => {
                      setBank(file)
                      clearIssues("bankCsv")
                    }}
                  />
                  <IssueList issues={issuesFor("bankCsv")} />
                </Slot>
              </div>

              {/* The action bar: the last input and the one button, kept
                  together so the button sits next to what it needs. */}
              <div className="flex flex-col gap-4 rounded-xl border bg-card p-4 shadow-sm shadow-black/[0.03] sm:p-5">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:gap-8">
                  <div className="lg:w-72 lg:shrink-0">
                    <StepHeading
                      step={3}
                      title="Statement end date"
                      description="The last day your bank statement covers."
                      status={statusOf(2)}
                    />
                  </div>
                  {/* A date needs a field of normal width, not the whole
                      bar; Reconcile is pushed to the far right. */}
                  <div className="flex flex-col gap-2 lg:w-80">
                    <StatementDatePicker
                      value={endDate}
                      onChange={(date) => {
                        setEndDate(date)
                        clearIssues("statementEndDate")
                      }}
                    />
                    <IssueList issues={issuesFor("statementEndDate")} />
                  </div>
                  {/* Disabled is grey rather than a faded green, so it can't
                      be mistaken for a button that is ready to press. */}
                  <Button
                    size="lg"
                    className="h-11 w-full text-base disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100 lg:ml-auto lg:w-auto lg:px-8"
                    disabled={missing.length > 0}
                    onClick={reconcile}
                  >
                    Reconcile
                    <ArrowRight data-icon="inline-end" aria-hidden />
                  </Button>
                </div>

                {hasFailed && (
                  <Alert variant="destructive">
                    <CircleAlert aria-hidden />
                    <AlertTitle>Something went wrong</AlertTitle>
                    <AlertDescription>
                      Your files are still here, please try again.
                    </AlertDescription>
                  </Alert>
                )}

                {/* Says why the button is disabled, or that it is ready. */}
                <p
                  aria-live="polite"
                  className={cn(
                    "flex items-center gap-1.5 border-t pt-4 type-small",
                    issues.length > 0
                      ? "text-danger"
                      : missing.length > 0
                        ? "text-muted-foreground"
                        : "text-success"
                  )}
                >
                  {issues.length > 0 ? (
                    "We couldn't reconcile yet. Fix the steps marked above."
                  ) : missing.length > 0 ? (
                    `Still needed: ${missing.join(", ")}.`
                  ) : (
                    <>
                      <CircleCheck className="size-4" aria-hidden />
                      Ready to reconcile.
                    </>
                  )}
                </p>
              </div>
            </div>
          </div>
        </section>

        <div className="page-shell py-16 lg:py-24">
          <WhatItFlags />
        </div>
      </div>
    </>
  )
}

// One document slot on the workbench.
function Slot({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-4 rounded-xl border bg-card p-4 shadow-sm shadow-black/[0.03] sm:p-5">
      {children}
    </div>
  )
}

// The seam between the two slots, from 768px: a dashed line while a file is
// missing, a solid green one with a tick once both are in place. Drawing
// only; the status line under the action bar says the same in words.
function Seam({ isReady }: { isReady: boolean }) {
  return (
    <div aria-hidden className="relative hidden md:block">
      <span
        className={cn(
          "absolute inset-x-0 top-1/2 -translate-y-1/2 transition-colors",
          isReady
            ? "h-0.5 bg-success"
            : "border-t-2 border-dashed border-foreground/20"
        )}
      />
      <span
        className={cn(
          "absolute top-1/2 left-1/2 flex size-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 bg-background transition-colors",
          isReady
            ? "border-success text-success"
            : "border-foreground/20 text-muted-foreground"
        )}
      >
        {isReady ? (
          <Check className="size-4" strokeWidth={3} />
        ) : (
          <ArrowLeftRight className="size-4" />
        )}
      </span>
    </div>
  )
}
