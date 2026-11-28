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

import {
  Attachment,
  AttachmentAction,
  AttachmentActions,
  AttachmentContent,
  AttachmentDescription,
  AttachmentMedia,
  AttachmentTitle,
} from "@/components/ui/attachment"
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
      className="flex flex-col gap-2"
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

      {/* The empty and the chosen state are the same height (min-h-18) with
          the same icon circle, so the card doesn't jump when a file is added.
          Chosen: a solid green border, a tint and a tick. If the check found
          a problem in the file, the same row is red with an alert icon. */}
      {value ? (
        <Attachment
          className={cn(
            "min-h-18 w-full gap-3 has-data-[slot=attachment-content]:px-4",
            hasIssues
              ? "border-destructive/40 bg-destructive/5"
              : "border-primary/40 bg-primary/5",
            isDragging && "border-primary ring-4 ring-primary/15"
          )}
        >
          <AttachmentMedia
            className={cn(
              "rounded-full [&_svg:not([class*='size-'])]:size-5",
              hasIssues
                ? "bg-destructive/10 text-destructive"
                : "bg-primary/10 text-primary dark:text-emerald-300"
            )}
          >
            <FileSpreadsheet aria-hidden />
          </AttachmentMedia>
          <AttachmentContent>
            <AttachmentTitle>{value.name}</AttachmentTitle>
            <AttachmentDescription className="flex items-center gap-1.5 text-foreground/70">
              {hasIssues ? (
                <CircleAlert
                  className="size-3.5 shrink-0 text-destructive"
                  aria-hidden
                />
              ) : (
                <CircleCheck
                  className="size-3.5 shrink-0 text-primary dark:text-emerald-300"
                  aria-hidden
                />
              )}
              {hasIssues ? "Needs attention" : "Added"} ·{" "}
              {formatSize(value.size)}
            </AttachmentDescription>
          </AttachmentContent>
          <AttachmentActions>
            <AttachmentAction
              ref={removeRef}
              size="icon-sm"
              aria-label={`Remove ${value.name}`}
              onClick={removeFile}
            >
              <X aria-hidden />
            </AttachmentAction>
          </AttachmentActions>
        </Attachment>
      ) : (
        <Button
          ref={browseRef}
          variant="outline"
          className={cn(
            "group/drop h-auto min-h-18 w-full justify-start gap-3 rounded-2xl border-2 border-dashed bg-transparent px-4 py-3 text-left whitespace-normal duration-200 hover:border-primary/50 hover:bg-primary/5",
            // While a file is held over it: solid border, stronger tint, a ring.
            isDragging &&
              "border-solid border-primary bg-primary/10 ring-4 ring-primary/15"
          )}
          onClick={() => inputRef.current?.click()}
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary transition-transform duration-200 group-hover/drop:-translate-y-0.5 motion-reduce:transition-none dark:text-emerald-300">
            <Upload className="size-5" aria-hidden />
          </span>
          <span className="flex min-w-0 flex-col gap-0.5">
            <span>
              {isReading
                ? "Reading file…"
                : isDragging
                  ? `Release to add your ${label}`
                  : `Drop your ${label} here`}
            </span>
            {/* Darker than muted-foreground so it keeps 4.5:1 on the hover and
                drag tints. */}
            <span className="text-xs font-normal text-foreground/70">
              or click to browse · CSV, up to 500 KB
            </span>
          </span>
        </Button>
      )}

      {error && (
        <p
          role="alert"
          className="flex items-start gap-2 text-sm text-destructive"
        >
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          {error}
        </p>
      )}
    </div>
  )
}
