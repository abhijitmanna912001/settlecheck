import Link from "next/link"

import { BrandMark } from "@/components/brand-mark"
import { LanguageSwitcher } from "@/components/language-switcher"
import { ThemeToggle } from "@/components/theme-toggle"

export function SiteHeader() {
  return (
    // Sticky, translucent with a blur. h-16 includes the border, so content
    // that sticks under it (the results table header) can use top-16.
    <header className="sticky top-0 z-40 h-16 border-b bg-background/85 backdrop-blur-md">
      <div className="page-shell flex h-full items-center justify-between gap-4">
        <Link
          href="/"
          className="flex items-center gap-2 rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <BrandMark />
          <span className="text-[1.0625rem] font-semibold tracking-tight">
            SettleCheck
          </span>
        </Link>
        <div className="flex items-center gap-2">
          <LanguageSwitcher />
          <ThemeToggle />
        </div>
      </div>
    </header>
  )
}
