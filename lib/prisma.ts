// Server only: the single Prisma Client the app uses to talk to Neon.
//
// The import below makes the build fail if this file is ever pulled into a
// Client Component, so the connection string cannot leak to the browser.
import "server-only"

import { PrismaNeon } from "@prisma/adapter-neon"

import { PrismaClient } from "./generated/prisma/client"

// The client is kept on globalThis, not in a module variable. In development
// Next.js re-runs this module on every edit; a module variable would be reset
// each time and leave the previous client's connections open until Neon runs
// out. globalThis survives a reload, so there is only ever one client.
const globalForPrisma = globalThis as typeof globalThis & {
  prisma?: PrismaClient
}

function createClient(): PrismaClient {
  // The pooled connection string. Next.js loads it from .env.local.
  // (Migrations use DIRECT_URL instead: see prisma.config.ts.)
  const connectionString = process.env.DATABASE_URL
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL is not set. Copy .env.example to .env.local and fill it in."
    )
  }

  // Prisma 7 has no built-in database driver: it needs an adapter. This one
  // talks to Neon over WebSockets, using the WebSocket built into Node 22+.
  const adapter = new PrismaNeon({ connectionString })
  return new PrismaClient({ adapter })
}

/**
 * Returns the shared Prisma Client, creating it on first use.
 *
 * A function, not an exported constant, on purpose: importing this file then
 * has no side effects. A missing DATABASE_URL only fails the code that
 * actually needs the database, not every page that imports it, and
 * `next build` does not need database access.
 */
export function getPrisma(): PrismaClient {
  globalForPrisma.prisma ??= createClient()
  return globalForPrisma.prisma
}
