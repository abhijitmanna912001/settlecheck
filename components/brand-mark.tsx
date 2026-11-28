import { cn } from "@/lib/utils"

// The SettleCheck mark: two ledgers (the settlement report and the bank
// statement) with the seam node between them, where they are matched. The
// same picture as the match diagram, the upload workbench and the details
// drawer, so the brand and the product say the same thing.
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden
      className={cn("size-6 text-primary", className)}
    >
      <rect x="2.5" y="3" width="6" height="18" rx="1.5" fill="currentColor" />
      <rect x="15.5" y="3" width="6" height="18" rx="1.5" fill="currentColor" />
      <circle cx="12" cy="12" r="2" fill="currentColor" />
    </svg>
  )
}
