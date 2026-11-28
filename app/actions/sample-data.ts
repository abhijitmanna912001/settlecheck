// Server only: reads the sample files in /data and reconciles them.

import { readFile } from "node:fs/promises"
import path from "node:path"
import { cacheLife } from "next/cache"

import { reconcile } from "@/lib/reconciliation"
import type { Language, ReconcileResult } from "@/lib/types"

// Each path is written out in full on purpose. At build time Next.js traces
// which files the server code reads, so it can ship them to Vercel. A path
// assembled from variables could be missed.
const settlementsPath = path.join(process.cwd(), "data", "settlements.csv")
const bankPath = path.join(process.cwd(), "data", "bank-statement.csv")
const metadataPath = path.join(process.cwd(), "data", "sample-metadata.json")

// Same files and a deterministic engine, so the result never changes. It is
// cached once per language, because the language is part of the cache key.
export async function getSampleRun(
  language: Language
): Promise<ReconcileResult> {
  "use cache"
  cacheLife("max")

  const [settlementCsv, bankCsv, metadata] = await Promise.all([
    readFile(settlementsPath, "utf8"),
    readFile(bankPath, "utf8"),
    readFile(metadataPath, "utf8"),
  ])
  const { statementEndDate } = JSON.parse(metadata) as {
    statementEndDate: string
  }

  // The language only changes the explanation text, never the numbers.
  return reconcile({ settlementCsv, bankCsv, statementEndDate, language })
}
