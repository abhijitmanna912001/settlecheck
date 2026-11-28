"use client"

import { format } from "date-fns"
import { CircleAlert } from "lucide-react"
import { useEffect, useState } from "react"

import type { ReconcileOutcome } from "@/app/actions/outcome"
import { reconcileUpload } from "@/app/actions/reconcile"
import { ResultsSkeleton } from "@/components/results/results-skeleton"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { CsvDropZone, type CsvFile } from "@/components/upload/csv-drop-zone"
import { handleTrySample } from "@/components/upload/handlers"
import { RunResults } from "@/components/upload/run-results"
import { StatementDatePicker } from "@/components/upload/statement-date-picker"
import { StepCard } from "@/components/upload/step-card"
import { useLanguage } from "@/components/use-language"
import type { ReconcileResult } from "@/lib/types"

export function UploadForm() {
  const [settlement, setSettlement] = useState<CsvFile | null>(null)
  const [bank, setBank] = useState<CsvFile | null>(null)
  const [endDate, setEndDate] = useState<Date>()
  const [language] = useLanguage()
  const [isRunning, setIsRunning] = useState(false)
  const [problem, setProblem] = useState<ReconcileOutcome | null>(null)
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

  // Shared by every way of starting a run.
  async function start(
    action: () => Promise<ReconcileOutcome>,
    source: string
  ) {
    setIsRunning(true)
    setProblem(null)
    let outcome: ReconcileOutcome
    try {
      outcome = await action()
    } catch {
      // Network failure, or the request was rejected before reaching the action.
      outcome = { status: "error" }
    }
    if (outcome.status === "ok") {
      setRun({ result: outcome.result, source })
    } else {
      setProblem(outcome)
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

  function checkAnother() {
    setSettlement(null)
    setBank(null)
    setEndDate(undefined)
    setProblem(null)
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
      <div
        hidden={isRunning}
        className="mx-auto flex w-full max-w-2xl flex-col gap-4"
      >
        <div className="mb-2 flex flex-col gap-2">
          <h1 className="text-2xl font-semibold">Check your settlements</h1>
          <p className="text-muted-foreground">
            Add two CSV files and a date to find payments that don&apos;t match.
          </p>
        </div>
        <StepCard
          step={1}
          title="Settlement report"
          description="The CSV from your payment gateway."
          isDone={steps[0].isDone}
          isCurrent={currentIndex === 0}
        >
          <CsvDropZone
            label="settlement report"
            value={settlement}
            onChange={setSettlement}
          />
        </StepCard>

        <StepCard
          step={2}
          title="Bank statement"
          description="The CSV from your bank for the same period."
          isDone={steps[1].isDone}
          isCurrent={currentIndex === 1}
        >
          <CsvDropZone label="bank statement" value={bank} onChange={setBank} />
        </StepCard>

        <StepCard
          step={3}
          title="Statement end date"
          description="The last day your bank statement covers."
          isDone={steps[2].isDone}
          isCurrent={currentIndex === 2}
        >
          <StatementDatePicker value={endDate} onChange={setEndDate} />
        </StepCard>

        {problem && (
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
          <Button size="lg" variant="secondary" onClick={handleTrySample}>
            Try with sample data
          </Button>
        </div>
        <p aria-live="polite" className="text-sm text-muted-foreground">
          {missing.length > 0
            ? `Still needed: ${missing.join(", ")}.`
            : "Ready to reconcile."}
        </p>
      </div>
    </>
  )
}
