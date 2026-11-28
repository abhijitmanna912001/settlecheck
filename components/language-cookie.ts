// Shared by the client hook (writes the cookie) and server components (read it).
// No "use client" here: a server file importing from a client module gets a
// client reference instead of these plain values.

// TODO: import Language from "@/lib/types" once that file exists.
export type Language = "en" | "hinglish"

export const LANGUAGE_COOKIE = "settlecheck-language"

// Anything unknown (missing, edited by hand) falls back to English.
export function parseLanguage(value: string | undefined): Language {
  return value === "hinglish" ? "hinglish" : "en"
}
