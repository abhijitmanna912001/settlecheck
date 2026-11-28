import { ReceiptText } from "lucide-react"
import Link from "next/link"

import { LanguageSwitcher } from "@/components/language-switcher"
import { ThemeToggle } from "@/components/theme-toggle"

export function SiteHeader() {
  return (
    // Sticky, translucent with a blur. h-16 includes the border, so content
    // that sticks under it (the results table header) can use top-16.
    <header className="sticky top-0 z-40 h-16 border-b bg-background/80 backdrop-blur-md">
      <div className="page-shell flex h-full items-center justify-between gap-4">
        <Link
          href="/"
          className="flex items-center gap-2.5 rounded-lg text-base font-semibold tracking-tight outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <ReceiptText className="size-4" aria-hidden />
          </span>
          SettleCheck
        </Link>
        <div className="flex items-center gap-2">
          <LanguageSwitcher />
          <ThemeToggle />
        </div>
      </div>
    </header>
  )
}
