import { UploadForm } from "@/components/upload/upload-form"

export default function Page() {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold">Check your settlements</h1>
        <p className="text-muted-foreground">
          Add two CSV files and a date to find payments that don&apos;t match.
        </p>
      </div>
      <UploadForm />
    </div>
  )
}
