import {
  Banknote,
  Calculator,
  FileUp,
  GitCompareArrows,
  Languages,
  ListChecks,
  ShieldCheck,
  Store,
} from "lucide-react"

import { ExceptionBadge } from "@/components/results/exception-badge"
import { formatRupees } from "@/components/results/format"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"

export function HeroIntro() {
  return (
    <div className="flex flex-col gap-4">
      <Badge
        variant="outline"
        className="h-auto gap-1.5 bg-background/70 px-3 py-1 text-primary backdrop-blur dark:text-emerald-300"
      >
        <Store aria-hidden />
        For online sellers
      </Badge>
      <h1 className="text-3xl font-semibold tracking-tighter text-balance sm:text-4xl lg:text-5xl">
        Find the payments that{" "}
        <span className="text-emerald-700 dark:text-emerald-300">
          never reached your bank.
        </span>
      </h1>
      <p className="text-lg text-pretty text-muted-foreground">
        Compare your payment gateway&apos;s settlement report with your bank
        statement in seconds.
      </p>
    </div>
  )
}

const trustPoints = [
  { icon: ShieldCheck, text: "Your files are only used for this check" },
  { icon: Calculator, text: "Numbers are calculated, not guessed by AI" },
  { icon: Banknote, text: "Understands UTRs, NEFT and IMPS credits" },
  { icon: Languages, text: "Explained in English or Hinglish" },
]

export function TrustPoints() {
  return (
    // Two columns on desktop, so the example card below fits on screen.
    <ul className="flex flex-col gap-3 lg:grid lg:grid-cols-2 lg:gap-x-6">
      {trustPoints.map(({ icon: Icon, text }) => (
        <li key={text} className="flex items-center gap-3">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary dark:text-emerald-300">
            <Icon className="size-4" aria-hidden />
          </span>
          <span className="text-sm">{text}</span>
        </li>
      ))}
    </ul>
  )
}

// Made-up numbers to show what a result looks like, styled as a small app
// window. Labelled "Example result" so nobody mistakes it for their own data,
// and hidden from screen readers because it is decoration, not content.
export function ExamplePreview({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        "pointer-events-none overflow-hidden rounded-2xl border bg-card shadow-2xl shadow-primary/10 dark:shadow-black/40",
        className
      )}
    >
      <div className="flex items-center gap-1.5 border-b bg-muted px-4 py-2.5">
        <span className="size-2.5 rounded-full bg-foreground/15" />
        <span className="size-2.5 rounded-full bg-foreground/15" />
        <span className="size-2.5 rounded-full bg-foreground/15" />
        <span className="flex-1 text-center text-xs font-medium text-foreground/75">
          Example result
        </span>
        {/* Same width as the three dots, so the title stays centred. */}
        <span className="w-[39px]" />
      </div>
      <div className="flex flex-col gap-4 p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-3xl font-semibold tracking-tight tabular-nums">
              {formatRupees(113728)}
            </p>
            <p className="text-sm text-muted-foreground">
              hasn&apos;t reached your bank
            </p>
          </div>
          <ExceptionBadge type="missing_credit" />
        </div>
        <div className="flex flex-col divide-y rounded-xl border text-sm">
          {[
            { type: "missing_credit" as const, amount: 112000 },
            { type: "short_credit" as const, amount: 1728 },
          ].map(({ type, amount }) => (
            <div key={type} className="flex items-center justify-between p-3">
              <ExceptionBadge type={type} />
              <span className="font-medium tabular-nums">
                {formatRupees(amount)}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

const howItWorks = [
  {
    icon: FileUp,
    title: "Upload",
    text: "Add your gateway's settlement report and your bank statement.",
  },
  {
    icon: GitCompareArrows,
    title: "We match",
    text: "Every payout is paired with a bank credit by UTR, amount and date.",
  },
  {
    icon: ListChecks,
    title: "You fix",
    text: "See what's missing first, then what came in extra, needs a check or was late.",
  },
]

export function HowItWorks() {
  return (
    <section aria-labelledby="how-it-works" className="flex flex-col gap-6">
      <h2 id="how-it-works" className="text-xl font-semibold tracking-tight">
        How it works
      </h2>
      <ol className="grid gap-4 sm:grid-cols-3">
        {howItWorks.map(({ icon: Icon, title, text }, index) => (
          <li
            key={title}
            className="flex flex-col gap-3 rounded-2xl border bg-card/60 p-5"
          >
            <div className="flex items-center gap-3">
              <span className="flex size-9 items-center justify-center rounded-full bg-primary/10 text-primary dark:text-emerald-300">
                <Icon className="size-4" aria-hidden />
              </span>
              <span className="text-xs font-medium text-foreground/70">
                Step {index + 1}
              </span>
            </div>
            <h3 className="font-medium">{title}</h3>
            <p className="text-sm text-muted-foreground">{text}</p>
          </li>
        ))}
      </ol>
    </section>
  )
}
