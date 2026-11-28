import { Check, CircleAlert } from "lucide-react"

import { cn } from "@/lib/utils"

export type StepStatus = "todo" | "current" | "done" | "error"

// What a screen reader hears after the step title. The marker shows the same
// thing with a shape (number, tick or alert), so colour is never the only cue.
export const stepStatusText: Record<StepStatus, string> = {
  todo: "",
  current: ", current step",
  done: ", done",
  error: ", needs attention",
}

export function StepMarker({
  step,
  status,
}: {
  step: number
  status: StepStatus
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-7 shrink-0 items-center justify-center rounded-full font-mono type-caption font-semibold tabular-nums transition-colors",
        status === "todo" && "border text-muted-foreground",
        status === "current" && "border-2 border-primary text-primary",
        status === "done" && "bg-success text-success-foreground",
        status === "error" &&
          "border-2 border-danger bg-danger-soft text-danger"
      )}
    >
      {status === "done" ? (
        <Check className="size-3.5" strokeWidth={3} />
      ) : status === "error" ? (
        <CircleAlert className="size-3.5" />
      ) : (
        step
      )}
    </span>
  )
}

// The title block of one step: marker, heading and a line of help. The
// heading carries "Step n of 3" and the status for screen readers.
export function StepHeading({
  step,
  title,
  description,
  status,
}: {
  step: number
  title: string
  description: string
  status: StepStatus
}) {
  return (
    <div
      aria-current={status === "current" ? "step" : undefined}
      className="flex items-start gap-3"
    >
      <StepMarker step={step} status={status} />
      <div className="flex min-w-0 flex-col">
        <h3 className="flex min-h-7 items-center font-medium">
          <span className="sr-only">Step {step} of 3: </span>
          {title}
          <span className="sr-only">{stepStatusText[status]}</span>
        </h3>
        <p className="type-small text-muted-foreground">{description}</p>
      </div>
    </div>
  )
}
