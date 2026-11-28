"use client"

import { useSyncExternalStore } from "react"

// TODO: import Language from "@/lib/types" once that file exists.
export type Language = "en" | "hinglish"

const STORAGE_KEY = "settlecheck-language"
const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  // "storage" fires when another tab changes the value.
  window.addEventListener("storage", listener)

  return () => {
    listeners.delete(listener)
    window.removeEventListener("storage", listener)
  }
}

function getSnapshot(): Language {
  try {
    return localStorage.getItem(STORAGE_KEY) === "hinglish" ? "hinglish" : "en"
  } catch {
    // Storage can be blocked by browser privacy settings.
    return "en"
  }
}

// The server has no localStorage, so it always renders the default.
function getServerSnapshot(): Language {
  return "en"
}

function setLanguage(language: Language) {
  try {
    localStorage.setItem(STORAGE_KEY, language)
  } catch {
    return
  }
  listeners.forEach((listener) => listener())
}

export function useLanguage() {
  const language = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot
  )

  return [language, setLanguage] as const
}
