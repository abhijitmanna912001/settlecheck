import { Calculator, Languages, ShieldCheck, Store } from "lucide-react"

import { ExceptionBadge } from "@/components/results/exception-badge"
import { formatRupees } from "@/components/results/format"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"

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
      <h1 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl lg:text-5xl">
        Find the payments that never reached your bank.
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
  { icon: Languages, text: "Explained in English or Hinglish" },
]

export function TrustPoints() {
  return (
    <ul className="flex flex-col gap-3">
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

// Made-up numbers to show what a result looks like. Labelled "Example" so
// nobody mistakes it for their own data, and hidden from screen readers
// because it is decoration, not content.
export function ExamplePreview() {
  return (
    <Card
      aria-hidden
      className="gap-4 p-5 shadow-xl shadow-primary/5 ring-foreground/10"
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
          Example result
        </span>
        <ExceptionBadge type="missing_credit" />
      </div>
      <div>
        <p className="text-3xl font-semibold tabular-nums">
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
          <div key={type} className="flex items-center justify-between p-3">
            <ExceptionBadge type={type} />
            <span className="font-medium tabular-nums">
              {formatRupees(amount)}
            </span>
          </div>
        ))}
      </div>
    </Card>
  )
}
