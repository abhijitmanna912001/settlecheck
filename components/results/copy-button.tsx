"use client"

import { Check, Copy } from "lucide-react"
import { useState } from "react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

// Copies a reference. `onResult` gets a message for the screen reader
// announcement ("Copied …" or "Couldn't copy"), owned by the table.
export function CopyButton({
  value,
  onResult,
  className,
}: {
  value: string
  onResult: (message: string) => void
  className?: string
}) {
  const [copied, setCopied] = useState(false)

  async function copy(event: React.MouseEvent) {
    // Inside a clickable row: copying must not also open the drawer.
    event.stopPropagation()
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      onResult(`Copied ${value}`)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // The browser can refuse, for example outside https.
      onResult("Couldn't copy. Select the reference and copy it by hand.")
    }
  }

  return (
    <Button
      variant="ghost"
      size="icon-xs"
      aria-label={`Copy reference ${value}`}
      className={cn("shrink-0", className)}
      onClick={copy}
    >
      {copied ? (
        <Check className="text-emerald-700 dark:text-emerald-300" aria-hidden />
      ) : (
        <Copy aria-hidden />
      )}
    </Button>
  )
}
