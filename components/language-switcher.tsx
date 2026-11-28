"use client"

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useLanguage } from "@/components/use-language"
import type { Language } from "@/lib/types"

// Base UI uses `items` to show the label (not the raw value) in the trigger.
const items: { value: Language; label: string }[] = [
  { value: "en", label: "English" },
  { value: "hinglish", label: "Hinglish" },
]

export function LanguageSwitcher() {
  const [language, setLanguage] = useLanguage()

  return (
    <Select
      items={items}
      value={language}
      onValueChange={(value) => value && setLanguage(value)}
    >
      <SelectTrigger aria-label="Explanation language" className="w-28">
        <SelectValue />
      </SelectTrigger>
      <SelectContent align="end" alignItemWithTrigger={false}>
        {items.map((item) => (
          <SelectItem key={item.value} value={item.value}>
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
