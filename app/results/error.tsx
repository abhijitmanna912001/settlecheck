"use client" // Error boundaries must be Client Components.

import { CircleAlert } from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"

export default function Error({
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  return (
    <div className="page-shell py-10">
      <Alert variant="destructive">
        <CircleAlert aria-hidden />
        <AlertTitle>We couldn&apos;t load these results</AlertTitle>
        <AlertDescription className="flex flex-col items-start gap-3">
          Your files are safe. Please try again.
          <Button variant="outline" size="sm" onClick={() => retry()}>
            Try again
          </Button>
        </AlertDescription>
      </Alert>
    </div>
  )
}
