"use client"

import {
  ArrowDown,
  ArrowRight,
  Check,
  CircleQuestionMark,
  CircleX,
  Clock,
  TrendingUp,
  type LucideIcon,
} from "lucide-react"

import { ExceptionBadge } from "@/components/results/exception-badge"
import { categoryLabel, type MoneyCategory } from "@/components/results/money"
import { categoryTone, toneStyle } from "@/components/results/status"
import { describeType } from "@/components/results/type-descriptions"
import { Button, buttonVariants } from "@/components/ui/button"
import { MatchDiagram } from "@/components/upload/match-diagram"
import { useLanguage } from "@/components/use-language"
import type { ExceptionType } from "@/lib/types"
import { cn } from "@/lib/utils"

const trustPoints = [
  "Your files aren't stored. Only the results are saved.",
  "Numbers are calculated, never guessed by AI.",
  "Reads UTR, NEFT and IMPS references.",
]

// The opening, read top to bottom: the promise, how to act on it, then the
// product keeping it. The headline gets the full width so it can be set big
// on two deliberate lines; the copy and the actions sit under it on the
// left, and the facts that build trust answer them on the right. The
// showcase below spans the whole page, so the two documents have room for
// real columns.
export function Hero({ onTrySample }: { onTrySample: () => void }) {
  return (
    <section
      aria-labelledby="hero-heading"
      className="page-shell flex flex-col gap-12 pt-12 pb-16 sm:pt-16 lg:gap-16 lg:pt-20 lg:pb-24"
    >
      <div className="flex flex-col gap-8 lg:gap-10">
        {/* Two lines from 1024px, broken where the sentence turns: what you
            are looking for, then the problem. Below that the browser
            balances the lines itself. No highlighted words: the showcase
            carries the colour. */}
        <h1 id="hero-heading" className="max-w-5xl type-hero">
          <span className="lg:block lg:whitespace-nowrap">
            Find the payments that{" "}
          </span>
          <span className="lg:block lg:whitespace-nowrap">
            never reached your bank.
          </span>
        </h1>

        <div className="grid gap-8 lg:grid-cols-12 lg:items-end">
          <div className="flex flex-col gap-7 lg:col-span-6">
            <p className="max-w-xl type-body text-pretty text-muted-foreground sm:text-lg">
              Put your payment gateway&apos;s settlement report next to your
              bank statement. SettleCheck pairs every payout with a bank credit
              and shows you what&apos;s missing, short, extra or late.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              {/* A link, because it moves you down the page rather than
                  doing something. Styled as the filled button because it
                  leads to the one real action: checking your own files. */}
              <a href="#check" className={buttonVariants({ size: "lg" })}>
                Check your files
                <ArrowDown data-icon="inline-end" aria-hidden />
              </a>
              <Button size="lg" variant="outline" onClick={onTrySample}>
                Try with sample data
              </Button>
            </div>
          </div>

          {/* Facts, not features: plain lines with a small tick, set under
              a rule so they read as a footnote to the promise. */}
          <ul className="flex flex-col gap-2 border-t pt-5 lg:col-span-5 lg:col-start-8">
            {trustPoints.map((text) => (
              <li key={text} className="flex items-start gap-2 type-small">
                <Check
                  className="mt-0.5 size-4 shrink-0 text-success"
                  strokeWidth={2.5}
                  aria-hidden
                />
                <span className="text-muted-foreground">{text}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <MatchDiagram />
    </section>
  )
}

// The four outcomes, most urgent first: the same order the results page
// uses. Each says what happened, what to do about it, and which exception
// types belong to it, with the exact badges from the results.
const outcomes: {
  category: MoneyCategory
  icon: LucideIcon
  summary: string
  urgency: string
  action: string
  types: ExceptionType[]
}[] = [
  {
    category: "not_received",
    icon: CircleX,
    summary: "Money your gateway settled that your bank never got in full.",
    urgency: "Act first",
    action: "Raise it with your payment gateway.",
    types: ["missing_credit", "short_credit"],
  },
  {
    category: "received_extra",
    icon: TrendingUp,
    summary: "Credits beyond what you were owed.",
    urgency: "Don't spend it yet",
    action: "Keep it aside. It may be taken back.",
    types: ["duplicate_credit", "excess_credit"],
  },
  {
    category: "unverified",
    icon: CircleQuestionMark,
    summary: "Credits that can't be tied to one settlement either way.",
    urgency: "Verify",
    action: "Look them up in your bank app.",
    types: ["ambiguous_match", "orphan_credit"],
  },
  {
    category: "late",
    icon: Clock,
    summary: "Paid in full, after the usual settlement window.",
    urgency: "No money at risk",
    action: "Note it, and watch for repeat delays.",
    types: ["late_settlement"],
  },
]

export function WhatItFlags() {
  // The type descriptions follow the language switch in the header, like
  // the explanations on the results page.
  const [language] = useLanguage()

  return (
    <section
      aria-labelledby="flags-heading"
      className="grid gap-10 lg:grid-cols-12 lg:gap-12"
    >
      {/* The introduction stays in view beside the ladder on wide screens,
          so the left third of the page is used, not left empty. */}
      <div className="flex flex-col gap-4 lg:sticky lg:top-24 lg:col-span-4 lg:self-start">
        <h2 id="flags-heading" className="type-title sm:type-headline">
          What SettleCheck flags
        </h2>
        <p className="type-body text-pretty text-muted-foreground">
          Four outcomes, ranked by what they mean for your money. Your results
          always list them in this order, most urgent first.
        </p>
        <p className="type-small text-muted-foreground">
          The descriptions follow the language you choose at the top of the
          page.
        </p>
      </div>

      {/* A priority ladder. Each outcome hangs off a numbered rail, and its
          content reads top to bottom: what it is, what it means, what to do,
          then the exception types it covers. Only the most urgent outcome
          sits on a tinted panel; the others use the same padding without
          one, so everything lines up and the first stands out by contrast,
          not by size. */}
      <ol className="flex flex-col lg:col-span-8">
        {outcomes.map(
          (
            { category, icon: Icon, summary, urgency, action, types },
            index
          ) => {
            const tone = categoryTone[category]
            const style = toneStyle[tone]
            const isFirst = index === 0
            const isLast = index === outcomes.length - 1
            return (
              <li
                key={category}
                className="grid grid-cols-[2.25rem_minmax(0,1fr)] gap-x-3 sm:grid-cols-[2.75rem_minmax(0,1fr)] sm:gap-x-5"
              >
                {/* The rail: the rank in the outcome's colour, filled for
                    the most urgent, joined to the next by a thin line. */}
                <div
                  aria-hidden
                  className="flex flex-col items-center pt-5 sm:pt-6"
                >
                  <span
                    className={cn(
                      "flex size-9 shrink-0 items-center justify-center rounded-full border-2 border-current font-mono type-small font-semibold tabular-nums sm:size-11 sm:type-heading",
                      style.text,
                      isFirst &&
                        "border-danger bg-danger text-danger-foreground"
                    )}
                  >
                    {index + 1}
                  </span>
                  {!isLast && <span className="my-2 w-px flex-1 bg-border" />}
                </div>

                <article
                  className={cn(
                    "mb-4 flex min-w-0 flex-col gap-4 rounded-xl border p-5 sm:p-6",
                    isFirst
                      ? "border-danger/25 bg-danger-soft/40"
                      : "border-transparent"
                  )}
                >
                  <header className="flex flex-col gap-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                      <h3 className="flex items-center gap-2 type-title">
                        <span className="sr-only">Priority {index + 1}: </span>
                        <Icon
                          className={cn("size-5 shrink-0", style.text)}
                          aria-hidden
                        />
                        {categoryLabel[category]}
                      </h3>
                      <span
                        className={cn(
                          "rounded-md border px-2 py-0.5 type-caption font-semibold",
                          style.badge
                        )}
                      >
                        {urgency}
                      </span>
                    </div>
                    <p className="type-body text-muted-foreground">{summary}</p>
                  </header>

                  {/* The action, set larger than the description: it is
                      the line a merchant acts on. */}
                  <p className="flex items-start gap-2 type-heading font-medium">
                    <ArrowRight
                      className={cn("mt-1 size-4 shrink-0", style.text)}
                      aria-hidden
                    />
                    <span>
                      <span className="sr-only">What to do: </span>
                      {action}
                    </span>
                  </p>

                  {/* The exception types, with the exact badges from the
                      results, side by side from 640px. */}
                  <ul className="grid gap-x-6 gap-y-4 border-t pt-4 sm:grid-cols-2">
                    {types.map((type) => (
                      <li
                        key={type}
                        className="flex flex-col items-start gap-2"
                      >
                        <ExceptionBadge type={type} />
                        <p className="type-small text-foreground/80">
                          {describeType(type, language)}
                        </p>
                      </li>
                    ))}
                  </ul>
                </article>
              </li>
            )
          }
        )}
      </ol>
    </section>
  )
}
