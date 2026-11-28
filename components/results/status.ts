import type { MoneyCategory } from "@/components/results/money"

// Colour answers one question: what happened to the money? So it is chosen by
// money category, never by exception type. Types inside a category are told
// apart by their icon and label (see exception-badge.tsx).
//   danger   not received: money the merchant is missing
//   info     received extra: money that may have to go back
//   warning  needs a check: couldn't be tied either way
//   neutral  late: arrived in full, so nothing is at risk
export type Tone = "danger" | "info" | "warning" | "neutral"

export const categoryTone: Record<MoneyCategory, Tone> = {
  not_received: "danger",
  received_extra: "info",
  unverified: "warning",
  late: "neutral",
}

// Class names are written out in full so Tailwind can find them. The colours
// are semantic tokens from globals.css, so light and dark mode need no
// dark: overrides here.
export const toneStyle: Record<
  Tone,
  {
    // Text and icons on the page background.
    text: string
    // A quiet badge: soft fill, coloured text, faint border.
    badge: string
    // The 3px edge on the first cell of a table row.
    rowEdge: string
  }
> = {
  danger: {
    text: "text-danger",
    badge: "border-danger/20 bg-danger-soft text-danger",
    rowEdge: "shadow-[inset_3px_0_0_var(--color-danger)]",
  },
  info: {
    text: "text-info",
    badge: "border-info/20 bg-info-soft text-info",
    rowEdge: "shadow-[inset_3px_0_0_var(--color-info)]",
  },
  warning: {
    text: "text-warning",
    badge: "border-warning/25 bg-warning-soft text-warning",
    rowEdge: "shadow-[inset_3px_0_0_var(--color-warning)]",
  },
  neutral: {
    text: "text-muted-foreground",
    badge: "border-border bg-muted text-foreground/80",
    rowEdge: "shadow-[inset_3px_0_0_var(--color-border)]",
  },
}
