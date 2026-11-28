@AGENTS.md

# SettleCheck

Web app for small online merchants: upload a payment gateway settlement CSV and a bank statement CSV, get a ranked list of reconciliation exceptions explained in plain English or Hinglish.

## Stack
Next.js 16 (App Router), React 19, TypeScript, shadcn/ui on Base UI (not Radix), Tailwind, Geist font, Lucide icons. React Compiler and Cache Components are enabled in next.config.ts. Database later: Neon Postgres with Prisma. Claude API for explanations only. Package manager: npm only.

## Check current docs before using any API
Next.js: follow AGENTS.md and read the relevant guide in node_modules/next/dist/docs/ before writing code. shadcn: run `npx shadcn@latest docs <component>` before using a component. This project uses Base UI, not Radix, so older shadcn examples may not apply.

## Ownership (two people, one repo)
- Abhijit owns: /app pages and layouts, /components, styling, all UI.
- Garvit owns: /lib, /app/api and server actions, /prisma, /data.
Do not edit files in the other person's area without asking. Mock data for the UI lives in /app/_mock.

## The contract
lib/types.ts defines ExceptionType (missing_credit, short_credit, excess_credit, duplicate_credit, late_settlement, orphan_credit, ambiguous_match), Language (en, hinglish), Exception, and ReconcileResult. The matching engine is fully deterministic and never depends on Claude. Claude only writes explanations, with deterministic fallback templates. Never change types.ts without telling both of us.

## Design rules
- Light mode first, dark mode must also work.
- One primary action per screen. A big upload drop zone with a "Try with sample data" button.
- Summary row first: total at risk in rupees, exception count, matched percentage.
- Format money with Intl.NumberFormat('en-IN') in rupees.
- Every exception badge uses colour plus an icon plus a label, never colour alone.
- Always provide loading skeletons, empty states and error states.
- Use shadcn components from the registry instead of hand-rolled ones.

## Next.js rules
With Cache Components, uncached data access (database, cookies, searchParams) must sit inside Suspense or use cache. Use `use cache` with cacheLife for deterministic results such as the sample dataset. Do not use useMemo/useCallback by hand (React Compiler).

## Git
Small commits on main. Run `git pull --rebase` before `git push`. Run `npm run build` before pushing a block of work. Never commit secrets (the repo is public); use .env.local and keep .env.example up to date.

## How to work with Abhijit
Abhijit must be able to explain every decision in interviews. Before making a change, state the plan in a few lines and the main tradeoff. Make small changes, one concern at a time. After each change, say what changed and why, and what to check in the browser. Prefer simple code over clever code.