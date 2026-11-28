"use client"

import { format } from "date-fns"
import { useEffect, useState } from "react"

import { Button } from "@/components/ui/button"
import { CsvDropZone, type CsvFile } from "@/components/upload/csv-drop-zone"
import { handleReconcile, handleTrySample } from "@/components/upload/handlers"
import { StatementDatePicker } from "@/components/upload/statement-date-picker"
import { StepCard } from "@/components/upload/step-card"
import { useLanguage } from "@/components/use-language"

export function UploadForm() {
  const [settlement, setSettlement] = useState<CsvFile | null>(null)
  const [bank, setBank] = useState<CsvFile | null>(null)
  const [endDate, setEndDate] = useState<Date>()
  const [language] = useLanguage()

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

  function reconcile() {
    if (!settlement || !bank || !endDate) return
    handleReconcile({
      settlementCsv: settlement.text,
      bankCsv: bank.text,
      // format() uses local time. toISOString() would give the previous day in India.
      statementEndDate: format(endDate, "yyyy-MM-dd"),
      language,
    })
  }

  return (
    <div className="flex flex-col gap-4">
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
  )
}
