// Configuration for the Prisma CLI only (validate, generate, migrate).
// The running app never reads this file: it connects through lib/prisma.ts.

import { config } from "dotenv"
import { defineConfig } from "prisma/config"

// The Prisma CLI does not load .env files by itself, and our secrets live in
// .env.local (the file Next.js reads), not .env. Variables that are already
// set in the shell or on the build server win over the file.
config({ path: ".env.local", quiet: true })

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    // Migrations use the direct connection, not the pooled one: they need a
    // real session, which Neon's pooler (PgBouncer) does not give.
    //
    // Read with process.env on purpose, not Prisma's env() helper. env()
    // throws when the variable is missing, which would break
    // `prisma generate` on a machine that has no database access. Left
    // undefined, generate still works and migrate fails with a clear message.
    url: process.env.DIRECT_URL,
  },
})
