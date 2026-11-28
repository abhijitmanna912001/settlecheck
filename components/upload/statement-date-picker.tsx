"use client"

import { format, startOfDay } from "date-fns"
import { CalendarIcon } from "lucide-react"
import { useState } from "react"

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
      <PopoverContent className="w-auto p-0" aria-label="Statement end date">
        <Calendar
          mode="single"
          required
          autoFocus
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
