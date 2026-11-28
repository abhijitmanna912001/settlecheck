"use client"

import { format, startOfDay } from "date-fns"
import { CalendarIcon } from "lucide-react"
import { useRef, useState } from "react"

import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"

// Today is allowed: its midnight is not after the current time.
// This is a function so the current time is read only when the calendar is open,
// not while the page is prerendered (Cache Components rejects that).
function isFutureDay(day: Date) {
  return startOfDay(day) > new Date()
}

export function StatementDatePicker({
  value,
  onChange,
}: {
  value: Date | undefined
  onChange: (date: Date) => void
}) {
  const [open, setOpen] = useState(false)
  const popupRef = useRef<HTMLDivElement>(null)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            variant="outline"
            size="lg"
            className="w-full justify-start"
          />
        }
      >
        <CalendarIcon aria-hidden />
        <span className="sr-only">Statement end date: </span>
        {value ? format(value, "d MMMM yyyy") : "Pick a date"}
      </PopoverTrigger>
      {/* By default the popover focuses the "previous month" button. Focus a day
          instead: the calendar gives exactly one day button tabindex="0". */}
      <PopoverContent
        ref={popupRef}
        className="w-auto p-0"
        aria-label="Statement end date"
        initialFocus={() =>
          popupRef.current?.querySelector<HTMLElement>(
            'td button[tabindex="0"]'
          ) ?? true
        }
      >
        <Calendar
          mode="single"
          required
          selected={value}
          defaultMonth={value}
          disabled={isFutureDay}
          onSelect={(date) => {
            onChange(date)
            setOpen(false)
          }}
        />
      </PopoverContent>
    </Popover>
  )
}
