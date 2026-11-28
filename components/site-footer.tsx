import { ArrowUp } from "lucide-react"
import Link from "next/link"

import { BrandMark } from "@/components/brand-mark"

// The page's closing line. The brand once more with what it is for, one
// way back to the work (the workbench on the home page), then a quiet
// bottom row. On every page, so the link goes to /#check rather than #check.
export function SiteFooter() {
  return (
    <footer className="border-t">
      <div className="page-shell flex flex-col gap-8 py-10 sm:py-12">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex max-w-md flex-col gap-3">
            <Link
              href="/"
              className="flex w-fit items-center gap-2 rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              <BrandMark />
              <span className="text-[1.0625rem] font-semibold tracking-tight">
                SettleCheck
              </span>
            </Link>
            <p className="type-small text-pretty text-muted-foreground">
              Matches your payment gateway&apos;s settlements against your bank
              statement, and tells you what never arrived.
            </p>
          </div>
          <Link
            href="/#check"
            className="flex w-fit items-center gap-1.5 rounded-md type-small font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            Check your files
            <ArrowUp className="size-4" aria-hidden />
          </Link>
        </div>

        <div className="flex flex-col gap-1 border-t pt-6 type-caption text-muted-foreground sm:flex-row sm:justify-between">
          <span>Made for small online sellers in India.</span>
          <span>Built at Build n Yap</span>
        </div>
      </div>
    </footer>
  )
}
