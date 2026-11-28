"use server"

// A thin layer between the upload form and the engine: validate the input, call
// reconcile(), and turn errors into a ReconcileOutcome. A successful upload is
// also saved to the database. The sample run is not: it is the same every time.

import { cookies } from "next/headers"

import type { ReconcileOutcome } from "@/app/actions/outcome"
import { getSampleRun } from "@/app/actions/sample-data"
import { LANGUAGE_COOKIE, parseLanguage } from "@/components/language-cookie"
import { MAX_CSV_BYTES } from "@/components/upload/limits"
import { InputValidationError } from "@/lib/csv"
import { reconcile } from "@/lib/reconciliation"
import { trySaveRun } from "@/lib/run-store"

export async function reconcileSample(): Promise<ReconcileOutcome> {
  try {
    // Explain the sample in the language the visitor has chosen. The header
    // switcher stores it in a cookie, so the form does not need to send it.
    const cookieStore = await cookies()
    const language = parseLanguage(cookieStore.get(LANGUAGE_COOKIE)?.value)
    return { status: "ok", result: await getSampleRun(language) }
  } catch (error) {
    // A broken sample file is our bug, so there is nothing for the user to fix.
    console.error("reconcileSample failed", error)
    return { status: "error" }
  }
}

// The CSVs arrive as blobs inside FormData, not as string arguments. Blobs are
// sent as raw bytes, while strings are escaped (every newline and quote grows),
// which could push two 500 KB files over the 1 MB body limit.
export async function reconcileUpload(
  formData: FormData
): Promise<ReconcileOutcome> {
  try {
    // Anyone can call a server action directly, so check what actually arrived.
    const settlement = formData.get("settlementCsv")
    const bank = formData.get("bankCsv")
    const statementEndDate = formData.get("statementEndDate")
    const language = formData.get("language")
    if (
      !(settlement instanceof Blob) ||
      !(bank instanceof Blob) ||
      typeof statementEndDate !== "string" ||
      typeof language !== "string" ||
      settlement.size > MAX_CSV_BYTES ||
      bank.size > MAX_CSV_BYTES
    ) {
      return { status: "error" }
    }

    const runLanguage = parseLanguage(language)
    const result = reconcile({
      settlementCsv: await settlement.text(),
      bankCsv: await bank.text(),
      statementEndDate,
      language: runLanguage,
    })

    // Reached only when reconcile() succeeded: a refused upload throws above
    // and is never saved. Saving is best-effort. trySaveRun never throws and
    // gives up after a few seconds, so a database problem is logged on the
    // server and the merchant still gets this result, unchanged.
    await trySaveRun(result, { statementEndDate, language: runLanguage })

    return { status: "ok", result }
  } catch (error) {
    if (error instanceof InputValidationError) {
      return { status: "invalid", issues: error.issues }
    }
    // The details stay in the server log. The browser gets a generic message.
    console.error("reconcileUpload failed", error)
    return { status: "error" }
  }
}
