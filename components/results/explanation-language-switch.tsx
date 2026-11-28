"use client"

import { useId } from "react"

import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { useLanguage } from "@/components/use-language"
import type { Language } from "@/lib/types"

// Same hook as the header switcher, so the two always agree: changing either
// one updates the cookie and every subscriber.
export function ExplanationLanguageSwitch() {
  const [language, setLanguage] = useLanguage()
  const labelId = useId()

  return (
    <div className="flex items-center gap-2 text-sm">
      <span id={labelId} className="text-muted-foreground">
        Explanations:
      </span>
      <ToggleGroup
        aria-labelledby={labelId}
        value={[language]}
        // Pressing the active option again would leave none selected; ignore it.
        onValueChange={(value) => {
          if (value[0]) setLanguage(value[0] as Language)
        }}
        variant="outline"
        size="sm"
        spacing={0}
      >
        <ToggleGroupItem
          value="en"
          className="aria-pressed:bg-primary/10 aria-pressed:text-emerald-800 dark:aria-pressed:text-emerald-200"
        >
          English
        </ToggleGroupItem>
        <ToggleGroupItem
          value="hinglish"
          className="aria-pressed:bg-primary/10 aria-pressed:text-emerald-800 dark:aria-pressed:text-emerald-200"
        >
          Hinglish
        </ToggleGroupItem>
      </ToggleGroup>
    </div>
  )
}
