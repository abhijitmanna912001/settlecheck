import { Check, CircleAlert } from "lucide-react"

import { cn } from "@/lib/utils"

export type StepStatus = "todo" | "current" | "done" | "error"

// What a screen reader hears after the step title. The circle shows the same
// thing with a shape (number, tick or alert), so colour is never the only cue.
const statusText: Record<StepStatus, string> = {
  todo: "",
  current: ", current step",
  done: ", done",
  error: ", needs attention",
}

export function Stepper({ children }: { children: React.ReactNode }) {
  return <ol className="flex flex-col">{children}</ol>
}

export function StepperItem({
  step,
  total,
  title,
  description,
  status,
  isLast,
  children,
}: {
  step: number
  total: number
  title: string
  description: string
  status: StepStatus
  isLast: boolean
  children: React.ReactNode
}) {
  return (
    <li
      aria-current={status === "current" ? "step" : undefined}
      className="grid grid-cols-[2rem_minmax(0,1fr)] gap-x-4"
    >
      {/* Left rail: the circle, then a line down to the next step. The line
          turns green once this step is done. */}
      <div className="flex flex-col items-center" aria-hidden>
        <span
          className={cn(
            "flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold transition-colors",
            status === "todo" && "border border-border text-muted-foreground",
            status === "current" &&
              "border-2 border-primary bg-primary/10 text-primary",
            status === "done" && "bg-primary text-primary-foreground",
            status === "error" &&
              "border-2 border-destructive bg-destructive/10 text-destructive"
          )}
        >
          {status === "done" ? (
            <Check className="size-4" strokeWidth={3} />
          ) : status === "error" ? (
            <CircleAlert className="size-4" />
          ) : (
            step
          )}
        </span>
        {!isLast && (
          <span
            className={cn(
              "my-2 w-0.5 flex-1 rounded-full transition-colors",
              status === "done" ? "bg-primary" : "bg-border"
            )}
          />
        )}
      </div>

      <div className={cn("flex flex-col gap-3", !isLast && "pb-8")}>
        <div className="flex min-h-8 flex-col justify-center">
          <h2 className="font-medium">
            <span className="sr-only">
              Step {step} of {total}:{" "}
            </span>
            {title}
            <span className="sr-only">{statusText[status]}</span>
          </h2>
          <p className="text-sm text-muted-foreground">{description}</p>
        </div>
        {children}
      </div>
    </li>
  )
}
