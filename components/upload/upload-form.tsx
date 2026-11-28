"use client"

import { format } from "date-fns"
import { CircleAlert } from "lucide-react"
import { useEffect, useState } from "react"

import type { ReconcileOutcome } from "@/app/actions/outcome"
import { reconcileSample, reconcileUpload } from "@/app/actions/reconcile"
import { ResultsSkeleton } from "@/components/results/results-skeleton"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { CsvDropZone, type CsvFile } from "@/components/upload/csv-drop-zone"
import { IssueList } from "@/components/upload/issue-list"
import { RunResults } from "@/components/upload/run-results"
import { StatementDatePicker } from "@/components/upload/statement-date-picker"
import { StepCard } from "@/components/upload/step-card"
import { useLanguage } from "@/components/use-language"
import type { InputIssue, ReconcileResult } from "@/lib/types"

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

  return (
    <>
      {isRunning && <ResultsSkeleton />}
      {/* Hidden, not removed, while running: files can't be changed mid-run
          and nothing is lost if the run fails. */}
      {/* Phones: one column, as before. From 1024px: an intro column on the
          left that stays in view, and the steps on the right. */}
      <div
        hidden={isRunning}
        className="mx-auto flex w-full max-w-2xl flex-col gap-6 lg:grid lg:max-w-5xl lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:items-start lg:gap-12"
      >
        <div className="flex flex-col gap-2 lg:sticky lg:top-8 lg:gap-4">
          <h1 className="text-2xl font-semibold lg:text-3xl">
            Check your settlements
          </h1>
          <p className="text-muted-foreground">
            Add two CSV files and a date to find payments that don&apos;t match.
          </p>
          <p className="hidden text-muted-foreground lg:block">
            We pair every payout in your gateway report with a credit in your
            bank statement, then list the ones that are missing, short, extra or
            late, largest first.
          </p>
          {/* Desktop copy of the button. Only one of the two is ever
              displayed, so keyboard users meet it once. */}
          <div className="hidden flex-col items-start gap-2 lg:flex">
            <p className="text-sm text-muted-foreground">
              No files to hand? See it work on made-up data.
            </p>
            <Button size="lg" variant="secondary" onClick={trySample}>
              Try with sample data
            </Button>
          </div>
        </div>

        <div className="flex flex-col gap-4">
          <StepCard
            step={1}
            title="Settlement report"
            description="The CSV from your payment gateway."
            isDone={steps[0].isDone}
            isCurrent={currentIndex === 0}
            hasError={issuesFor("settlementCsv").length > 0}
          >
            <CsvDropZone
              label="settlement report"
              value={settlement}
              onChange={(file) => {
                setSettlement(file)
                clearIssues("settlementCsv")
              }}
            />
            <IssueList issues={issuesFor("settlementCsv")} />
          </StepCard>

          <StepCard
            step={2}
            title="Bank statement"
            description="The CSV from your bank for the same period."
            isDone={steps[1].isDone}
            isCurrent={currentIndex === 1}
            hasError={issuesFor("bankCsv").length > 0}
          >
            <CsvDropZone
              label="bank statement"
              value={bank}
              onChange={(file) => {
                setBank(file)
                clearIssues("bankCsv")
              }}
            />
            <IssueList issues={issuesFor("bankCsv")} />
          </StepCard>

          <StepCard
            step={3}
            title="Statement end date"
            description="The last day your bank statement covers."
            isDone={steps[2].isDone}
            isCurrent={currentIndex === 2}
            hasError={issuesFor("statementEndDate").length > 0}
          >
            <StatementDatePicker
              value={endDate}
              onChange={(date) => {
                setEndDate(date)
                clearIssues("statementEndDate")
              }}
            />
            <IssueList issues={issuesFor("statementEndDate")} />
          </StepCard>

          {issues.length > 0 && (
            <p className="text-sm text-destructive">
              We couldn&apos;t reconcile yet. Fix the problems in the steps
              marked above.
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

          <div className="flex flex-col gap-3 sm:flex-row">
            <Button size="lg" disabled={missing.length > 0} onClick={reconcile}>
              Reconcile
            </Button>
            <Button
              size="lg"
              variant="secondary"
              className="lg:hidden"
              onClick={trySample}
            >
              Try with sample data
            </Button>
          </div>
          <p aria-live="polite" className="text-sm text-muted-foreground">
            {missing.length > 0
              ? `Still needed: ${missing.join(", ")}.`
              : issues.length === 0 && "Ready to reconcile."}
          </p>
        </div>
      </div>
    </>
  )
}
