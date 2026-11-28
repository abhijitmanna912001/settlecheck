"use client"

import { useRouter } from "next/navigation"
import { useSyncExternalStore } from "react"

import {
  LANGUAGE_COOKIE,
  parseLanguage,
  type Language,
} from "@/components/language-cookie"

export type { Language }

// Stored in a cookie (not localStorage) so server components can read it
// and stream explanations in the right language.
const ONE_YEAR_IN_SECONDS = 60 * 60 * 24 * 365
const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function getSnapshot(): Language {
  const match = document.cookie
    .split("; ")
    .find((part) => part.startsWith(`${LANGUAGE_COOKIE}=`))
  return parseLanguage(match?.split("=")[1])
}

// The page is prerendered without a request, so the server always renders the
// default. The client switches to the cookie value right after hydration.
function getServerSnapshot(): Language {
  return "en"
}

function writeLanguage(language: Language) {
  document.cookie = `${LANGUAGE_COOKIE}=${language}; path=/; max-age=${ONE_YEAR_IN_SECONDS}; samesite=lax`
  listeners.forEach((listener) => listener())
}

export function useLanguage() {
  const router = useRouter()
  const language = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot
  )

  function setLanguage(next: Language) {
    writeLanguage(next)
    // Re-render server components so they read the new cookie.
    router.refresh()
  }

  return [language, setLanguage] as const
}
