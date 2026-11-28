"use client"

import {
  CircleAlert,
  CircleCheck,
  FileSpreadsheet,
  Upload,
  X,
} from "lucide-react"
import { useRef, useState } from "react"
import { flushSync } from "react-dom"

import { Button } from "@/components/ui/button"
import { MAX_CSV_BYTES } from "@/components/upload/limits"
import { cn } from "@/lib/utils"

export type CsvFile = {
  name: string
  size: number
  text: string
}

// Returns a friendly message, or null if the file is acceptable.
// We check the extension because the MIME type for CSV differs between systems.
function getFileError(file: File) {
  if (!file.name.toLowerCase().endsWith(".csv")) {
    return "That isn't a CSV file. Choose a file ending in .csv."
  }
  if (file.size > MAX_CSV_BYTES) {
    return "That file is larger than 500 KB. Try a shorter date range."
  }
  if (file.size === 0) {
    return "That file is empty. Download it again and retry."
  }
  return null
}

// A quick count for the filled tray, so the merchant can tell at a glance
// whether this is the file they meant. Lines after the header, ignoring blank
// ones. This is a hint only: the real reading of the CSV happens on the
// server, and a quoted value with a line break in it could make it a little
// high.
function lineCount(text: string) {
  const lines = text.split(/\r?\n/).filter((line) => line.trim() !== "")
  const rows = Math.max(0, lines.length - 1)
  return `${rows.toLocaleString("en-IN")} ${rows === 1 ? "row" : "rows"}`
}

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function CsvDropZone({
  label,
  value,
  onChange,
  hasIssues = false,
}: {
  label: string
  value: CsvFile | null
  onChange: (file: CsvFile | null) => void
  // True when the last check found a problem in this file. The file row then
  // turns red instead of green, so it doesn't look ready while errors are
  // listed under it.
  hasIssues?: boolean
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const browseRef = useRef<HTMLButtonElement>(null)
  const removeRef = useRef<HTMLButtonElement>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [isReading, setIsReading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function selectFiles(files: FileList, moveFocus: boolean) {
    // Ignore new files until the current one has been read.
    if (isReading || files.length === 0) return

    if (files.length > 1) {
      setError("Add one file at a time.")
      return
    }

    const file = files[0]
    const fileError = getFileError(file)
    // A rejected file leaves any earlier choice in place.
    setError(fileError)
    if (fileError) return

    setIsReading(true)
    try {
      const text = await file.text()
      // flushSync renders the file row now, so we can move focus to it.
      flushSync(() => {
        onChange({ name: file.name, size: file.size, text })
        setIsReading(false)
      })
      if (moveFocus) removeRef.current?.focus()
    } catch {
      setError("We couldn't read that file. Please choose it again.")
      setIsReading(false)
    }
  }

  function removeFile() {
    flushSync(() => {
      onChange(null)
      setError(null)
    })
    // The remove button is gone, so keep keyboard users in the same place.
    browseRef.current?.focus()
  }

  function handleDragOver(event: React.DragEvent) {
    // Ignore dragged text or links.
    if (!event.dataTransfer.types.includes("Files")) return
    // Without preventDefault the browser does not allow a drop here.
    event.preventDefault()
    event.dataTransfer.dropEffect = "copy"
    setIsDragging(true)
  }

  function handleDragLeave(event: React.DragEvent) {
    // dragleave also fires when moving onto a child. Ignore that to avoid flicker.
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) return
    setIsDragging(false)
  }

  function handleDrop(event: React.DragEvent) {
    if (!event.dataTransfer.types.includes("Files")) return
    event.preventDefault()
    setIsDragging(false)
    selectFiles(event.dataTransfer.files, false)
  }

  return (
    <div
      className="flex flex-1 flex-col gap-2"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <input
        ref={inputRef}
        type="file"
        accept=".csv"
        hidden
        onChange={(event) => {
          if (event.target.files) selectFiles(event.target.files, true)
          // Reset so that choosing the same file again still fires onChange.
          event.target.value = ""
        }}
      />

      {/* A tray the file is placed in. The empty and the filled tray have
          the same footprint (flex-1, min-h-44), so nothing moves when a file
          is added.
          Empty: a dashed outline, the usual sign for "drop something here".
          Filled: solid, green, with the file as a document. If the check
          found a problem in the file, the same tray is red instead. */}
      {value ? (
        <div
          className={cn(
            "relative flex min-h-44 flex-1 flex-col justify-between gap-4 rounded-lg border p-4 transition-colors",
            hasIssues
              ? "border-danger/40 bg-danger-soft"
              : "border-success/40 bg-success-soft",
            isDragging && "border-primary ring-3 ring-primary/20"
          )}
        >
          <div className="flex items-start justify-between gap-3">
            <FileSpreadsheet
              className={cn(
                "size-8 shrink-0",
                hasIssues ? "text-danger" : "text-success"
              )}
              strokeWidth={1.5}
              aria-hidden
            />
            <Button
              ref={removeRef}
              variant="ghost"
              size="sm"
              aria-label={`Remove ${value.name}`}
              onClick={removeFile}
              className="-mt-1 -mr-1 text-foreground/70 hover:text-foreground"
            >
              <X data-icon="inline-start" aria-hidden />
              Remove
            </Button>
          </div>
          <div className="flex min-w-0 flex-col gap-1">
            <p className="truncate font-medium">{value.name}</p>
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 type-small text-foreground/70">
              <span
                className={cn(
                  "flex items-center gap-1 font-medium",
                  hasIssues ? "text-danger" : "text-success"
                )}
              >
                {hasIssues ? (
                  <CircleAlert className="size-3.5 shrink-0" aria-hidden />
                ) : (
                  <CircleCheck className="size-3.5 shrink-0" aria-hidden />
                )}
                {hasIssues ? "Needs attention" : "Ready"}
              </span>
              <span className="tabular-nums">{lineCount(value.text)}</span>
              <span className="tabular-nums">{formatSize(value.size)}</span>
            </p>
          </div>
        </div>
      ) : (
        <Button
          ref={browseRef}
          variant="outline"
          className={cn(
            "group/drop h-auto min-h-44 w-full flex-1 flex-col gap-3 border-dashed border-foreground/20 bg-muted/40 px-6 py-6 text-center whitespace-normal hover:border-primary/60 hover:bg-primary/5 dark:bg-muted/30 dark:hover:bg-primary/10",
            // While a file is held over it: solid border, tint and a ring.
            isDragging &&
              "border-solid border-primary bg-primary/5 ring-3 ring-primary/20"
          )}
          onClick={() => inputRef.current?.click()}
        >
          <Upload
            className="size-6 text-muted-foreground transition-colors group-hover/drop:text-primary"
            strokeWidth={1.75}
            aria-hidden
          />
          <span className="flex flex-col gap-1">
            <span className="font-medium">
              {isReading
                ? "Reading file…"
                : isDragging
                  ? `Release to add your ${label}`
                  : `Drop your ${label} here`}
            </span>
            {/* Darker than muted-foreground so it keeps 4.5:1 on the hover and
                drag tints. */}
            <span className="type-caption font-normal text-foreground/70">
              or choose a file. CSV, up to 500 KB.
            </span>
          </span>
        </Button>
      )}

      {error && (
        <p
          role="alert"
          className="flex items-start gap-2 type-small text-danger"
        >
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          {error}
        </p>
      )}
    </div>
  )
}
