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
    <div className="flex flex-col gap-5">
      <Badge
        variant="outline"
        className="h-auto gap-1.5 bg-background/70 px-3 py-1 text-primary backdrop-blur dark:text-emerald-300"
      >
        <Store aria-hidden />
        For online sellers
      </Badge>
      {/* Grows with the column (40px at 1024, 48px at 1280, 60px at 1536),
          so the green part always fits on one line beside the form. */}
      <h1 className="text-3xl font-semibold tracking-tighter text-balance sm:text-4xl lg:text-[2.5rem] lg:leading-[1.1] xl:text-5xl 2xl:text-6xl">
        Find the payments that{" "}
        <span className="text-emerald-700 dark:text-emerald-300">
          never reached your bank.
        </span>
      </h1>
      {/* max-w-xl: a wide column would otherwise make the lines too long to
          read comfortably. */}
      <p className="max-w-xl text-lg text-pretty text-muted-foreground">
        Compare your payment gateway&apos;s settlement report with your bank
        statement in seconds.
      </p>
    </div>
  )
}

const trustPoints = [
  {
    icon: ShieldCheck,
    text: "We don't store your uploaded files. Only check results are saved.",
  },
  { icon: Calculator, text: "Numbers are calculated, not guessed by AI" },
  { icon: Banknote, text: "Understands UTRs, NEFT and IMPS credits" },
  { icon: Languages, text: "Explained in English or Hinglish" },
]

export function TrustPoints() {
  return (
    // Two columns from 640px. One column on phones.
    <ul className="grid gap-3 sm:grid-cols-2 sm:gap-x-6 sm:gap-y-4">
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

// Made-up numbers to show what a result looks like. Labelled "Example
// result" so nobody mistakes it for their own data, and hidden from screen
// readers because it is decoration, not content. It uses the same card, badge
// and money styles as the real results, so it reads as a preview of them.
export function ExamplePreview({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        "pointer-events-none overflow-hidden rounded-2xl border bg-card shadow-lg shadow-black/5 dark:shadow-black/30",
        className
      )}
    >
      <div className="flex items-center justify-between gap-3 border-b bg-muted/50 px-5 py-2.5 text-xs">
        <span className="font-medium tracking-wide text-foreground/75 uppercase">
          Example result
        </span>
        <span className="text-foreground/70">Sample data</span>
      </div>
      {/* Stacked while the column is narrow. From 1280px the total sits
          beside the breakdown. */}
      <div className="grid gap-5 p-5 xl:grid-cols-[auto_minmax(0,1fr)] xl:items-center xl:gap-8">
        <div className="flex flex-col gap-1">
          <p className="text-3xl font-semibold tracking-tight tabular-nums xl:text-4xl">
            {formatRupees(113728)}
          </p>
          <p className="text-sm text-muted-foreground">
            hasn&apos;t reached your bank
          </p>
        </div>
        <div className="flex flex-col divide-y rounded-xl border text-sm">
          {[
            { type: "missing_credit" as const, amount: 112000 },
            { type: "short_credit" as const, amount: 1728 },
          ].map(({ type, amount }) => (
            <div
              key={type}
              className="flex items-center justify-between gap-3 px-3 py-2.5"
            >
              <ExceptionBadge type={type} />
              <span className="font-semibold tabular-nums">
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
      <h2
        id="how-it-works"
        className="text-xl font-semibold tracking-tight sm:text-2xl"
      >
        How it works
      </h2>
      <ol className="grid gap-4 sm:grid-cols-3">
        {howItWorks.map(({ icon: Icon, title, text }, index) => (
          <li
            key={title}
            className="flex flex-col gap-3 rounded-2xl border bg-card/60 p-5 sm:p-6"
          >
            <div className="flex items-center gap-3">
              <span className="flex size-9 items-center justify-center rounded-full bg-primary/10 text-primary dark:text-emerald-300">
                <Icon className="size-4" aria-hidden />
              </span>
              <span className="text-xs font-medium text-foreground/70">
                Step {index + 1}
              </span>
            </div>
            <h3 className="text-base font-medium">{title}</h3>
            <p className="text-sm text-muted-foreground">{text}</p>
          </li>
        ))}
      </ol>
    </section>
  )
}
