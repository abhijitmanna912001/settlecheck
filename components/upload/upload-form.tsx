"use client"

import { format } from "date-fns"
import { ArrowRight, CircleAlert } from "lucide-react"
import { useEffect, useState } from "react"

import type { ReconcileOutcome } from "@/app/actions/outcome"
import { reconcileSample, reconcileUpload } from "@/app/actions/reconcile"
import { fadeIn } from "@/components/results/fade-in"
import { ResultsSkeleton } from "@/components/results/results-skeleton"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { CsvDropZone, type CsvFile } from "@/components/upload/csv-drop-zone"
import {
  ExamplePreview,
  HeroIntro,
  HowItWorks,
  TrustPoints,
} from "@/components/upload/hero"
import { IssueList } from "@/components/upload/issue-list"
import { RunResults } from "@/components/upload/run-results"
import { StatementDatePicker } from "@/components/upload/statement-date-picker"
import {
  Stepper,
  StepperItem,
  type StepStatus,
} from "@/components/upload/stepper"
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
    source: string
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
    source: string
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
    start(
      () => reconcileUpload(formData),
      `${settlement.name} and ${bank.name}`
    )
  }

  function trySample() {
    start(
      reconcileSample,
      "Sample data. Every name, reference and amount is made up."
    )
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

  const sampleButton = (className: string) => (
    <Button
      size="lg"
      variant="secondary"
      className={className}
      onClick={trySample}
    >
      Try with sample data
      <ArrowRight data-icon="inline-end" aria-hidden />
    </Button>
  )

  return (
    <>
      {isRunning && <ResultsSkeleton />}
      {/* Hidden, not removed, while running: files can't be changed mid-run
          and nothing is lost if the run fails. */}
      <div hidden={isRunning} className="relative isolate">
        {/* Decoration only: a faint grid fading out from the top left, and a
            soft emerald glow behind the headline. */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 -top-8 -z-10 h-[36rem] bg-[linear-gradient(to_right,var(--color-border)_1px,transparent_1px),linear-gradient(to_bottom,var(--color-border)_1px,transparent_1px)] [mask-image:radial-gradient(ellipse_at_top_left,black,transparent_70%)] bg-[size:40px_40px] opacity-60"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -top-8 -left-24 -z-10 size-72 rounded-full bg-primary/15 blur-3xl lg:size-[28rem] dark:bg-primary/20"
        />

        {/* Phones and tablets: one column (intro, form, trust points), kept
            to a readable 672px. From 1024px: the hero on the left and the
            form on the right. The hero column is slightly wider so the
            headline stays on two lines. */}
        <div className="mx-auto flex w-full max-w-2xl flex-col gap-8 lg:grid lg:max-w-none lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:items-start lg:gap-12 lg:pt-4 xl:gap-20">
          <div className={cn("flex flex-col gap-8", fadeIn(0))}>
            <HeroIntro />
            {/* Desktop copies. Only one copy of each is ever displayed, so
                keyboard and screen reader users meet it once, in the order
                they see it. */}
            <div className="hidden flex-col gap-8 lg:flex">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                {sampleButton("")}
                <span className="text-sm text-muted-foreground">
                  No files yet? Try a sample reconciliation.
                </span>
              </div>
              <TrustPoints />
              <ExamplePreview />
            </div>
          </div>

          <Card
            className={cn(
              "gap-0 p-6 shadow-lg shadow-black/5 sm:p-8 dark:shadow-black/30",
              fadeIn(1)
            )}
          >
            <Stepper>
              <StepperItem
                step={1}
                total={3}
                title="Settlement report"
                description="The CSV from your payment gateway."
                status={statusOf(0)}
                isLast={false}
              >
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
              </StepperItem>

              <StepperItem
                step={2}
                total={3}
                title="Bank statement"
                description="The CSV from your bank for the same period."
                status={statusOf(1)}
                isLast={false}
              >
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
              </StepperItem>

              <StepperItem
                step={3}
                total={3}
                title="Statement end date"
                description="The last day your bank statement covers."
                status={statusOf(2)}
                isLast
              >
                <StatementDatePicker
                  value={endDate}
                  onChange={(date) => {
                    setEndDate(date)
                    clearIssues("statementEndDate")
                  }}
                />
                <IssueList issues={issuesFor("statementEndDate")} />
              </StepperItem>
            </Stepper>

            <div className="mt-8 flex flex-col gap-3 border-t pt-6">
              {issues.length > 0 && (
                <p className="text-sm text-destructive">
                  We couldn&apos;t reconcile yet. Fix the steps marked above.
                </p>
              )}

              {hasFailed && (
                <Alert variant="destructive">
                  <CircleAlert aria-hidden />
                  <AlertTitle>Something went wrong</AlertTitle>
                  <AlertDescription>
                    Your files are still here, please try again.
                  </AlertDescription>
                </Alert>
              )}

              {/* Disabled is grey rather than a faded green, so it can't be
                  mistaken for a button that is ready to press. */}
              <Button
                size="lg"
                className="h-12 w-full text-base shadow-sm shadow-primary/25 disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100 disabled:shadow-none"
                disabled={missing.length > 0}
                onClick={reconcile}
              >
                Reconcile
                <ArrowRight data-icon="inline-end" aria-hidden />
              </Button>
              {sampleButton("h-11 w-full lg:hidden")}
              <p
                aria-live="polite"
                className="text-center text-sm text-muted-foreground"
              >
                {missing.length > 0
                  ? `Still needed: ${missing.join(", ")}.`
                  : issues.length === 0 && "Ready to reconcile."}
              </p>
            </div>
          </Card>

          <div className="lg:hidden">
            <TrustPoints />
          </div>
        </div>

        <div
          className={cn(
            "mx-auto mt-16 w-full max-w-2xl lg:mt-24 lg:max-w-none",
            fadeIn(2)
          )}
        >
          <HowItWorks />
        </div>
      </div>
    </>
  )
}
