<div align="center">

# SettleCheck

**Find the payments that never reached your bank.**

Upload your payment gateway's settlement report and your bank statement. SettleCheck pairs every payout with a bank credit and lists what is missing, short, extra or unexplained, in plain English or Hinglish.

[**Live demo**](https://settlecheck-pink.vercel.app) · Built at the *Build n Yap* session (AI Learn Circle x Juspay, 28 Nov 2026)

![SettleCheck home page](docs/screenshots/01-home.jpg)

</div>

## The problem

Small online sellers get paid by a payment gateway, and the money is supposed to land in their bank account. When a payout is late, short, duplicated or simply missing, most sellers only find out weeks later, if at all. Checking by hand means lining up two CSV files row by row.

SettleCheck does that comparison in seconds and ranks the problems by how much money is involved.

## How it works

1. **Upload** the settlement report from your gateway and the bank statement for the same period (CSV, up to 500 KB each).
2. **Pick the statement end date**, the last day your bank statement covers.
3. **Read the result.** Every exception is ranked, with a plain explanation of what happened and what to check next.

![Upload form with both files added and the end date picked](docs/screenshots/02-upload.jpg)

### What you get

![Results page showing the match bar and the row of outcome tiles](docs/screenshots/03-results.jpg)

A bar at the top shows how many settlements matched cleanly, matched with a problem, are still pending or did not match at all. Below it, a row of tiles gives the total for each outcome. Exceptions fall into three kinds of money, which are never added together because they mean different things, plus a Paid in full, late outcome for credits that arrived after the window:

| Category | Meaning | Exception types |
| --- | --- | --- |
| **Not received** | Settled by the gateway, not in your bank | Missing credit, Short credit |
| **Received extra** | May have to be returned | Excess credit, Duplicate credit |
| **Needs a check** | Could not be tied either way | Orphan credit, Ambiguous match |
| **Paid in full, late** | Credit arrived after the settlement window | Late settlement |

Each tile is also a filter: choose one to see only those exceptions. The table groups exceptions in that order: money not received first, then extra received, then needs a check, then late. Within a group the largest amount comes first.

![Exceptions table grouped by outcome, with references and explanations](docs/screenshots/04-exceptions.jpg)

Choose a row to open the full details: the gateway settlement and the bank credit side by side, the full explanation, and copy buttons for the references. For an ambiguous match the panel lists every possible bank credit.

![Details drawer for a missing credit](docs/screenshots/05-details.jpg)

### English or Hinglish

Switch the explanation language at any time from the header. The table and the details panel change instantly in the browser, without running the reconciliation again.

![Exceptions table with explanations in Hinglish](docs/screenshots/06-hinglish.jpg)

### Also

- Outcome tiles that double as filters (All exceptions, Not received, Received extra, Needs a check, Paid in full, late) and search by reference or amount
- Export CSV of exactly what is on screen (the chosen tile and search), in the chosen language
- Copy buttons next to every reference
- A "What SettleCheck flags" guide on the home page, with an example check and what to do for each outcome
- Light and dark mode, keyboard friendly, respects reduced motion
- A **Try with sample data** button, so you can see a result without any files

<details>
<summary>Dark mode</summary>

![Results page in dark mode](docs/screenshots/07-dark-mode.jpg)

</details>

## How matching works

The reconciliation engine is deterministic. The same two files always give the same result.

- A settlement is paired with a bank credit by **UTR**, then by amount and date when a UTR is missing.
- Amounts within **₹1** of each other count as equal (`AMOUNT_TOLERANCE_PAISE`).
- A credit is on time if it lands within **2 calendar days** (`SETTLEMENT_WINDOW_DAYS`). Settlements still inside that window at the statement end date are reported as pending, not as missing.
- Amounts are handled in paise internally, so there are no floating point surprises.
- A **period guard** refuses files whose transactions are more than a month apart, since they are probably different reporting periods.
- A single run returns at most **2,000 exceptions**. Above that it is refused with a clear message instead of silently cutting the list.

All of these numbers live in one file, [`lib/config.ts`](lib/config.ts).

The explanations are **fixed templates, not AI**. They only format what the engine already decided, never do arithmetic on money, and never claim fraud. An exception is something to check, not a verdict.

## Privacy

- Your uploaded CSV files are **not stored**.
- Only the result of a run (its summary and its exceptions) is saved to the database. File names, bank narrations and cleanly matched rows are never saved.
- Sample runs are not saved.
- If the database is unavailable, the result is still shown. Saving is best effort and never blocks the page.

## Tech stack

| Area | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router, server actions), React 19, TypeScript |
| UI | Tailwind CSS 4, shadcn/ui on Base UI, Geist, Lucide icons |
| Database | Neon Postgres with Prisma 7 (`@prisma/adapter-neon`) |
| Hosting | Vercel |
| Tests | Node's built-in test runner |

## Project structure

```
app/                Pages and server actions (reconcile, sample data)
components/         Upload flow and results UI
lib/                Reconciliation engine, CSV parser, period guard,
                    explanations, config, run storage
prisma/             Schema and migrations
data/               Sample files and test cases with expected results
```

## Run it locally

Requirements: Node.js 20 or newer and npm.

```bash
git clone https://github.com/abhijitmanna912001/settlecheck.git
cd settlecheck
npm install
npm run dev
```

Open <http://localhost:3000>. The app works without a database, and the **Try with sample data** button needs none.

### Optional: save runs to a database

Copy `.env.example` to `.env.local` and fill in two Neon connection strings. Use a development branch for local work and never commit real values.

| Variable | Used for |
| --- | --- |
| `DATABASE_URL` | Pooled connection (host contains `-pooler`). Used by the running app. |
| `DIRECT_URL` | Direct connection. Used only by the Prisma CLI for migrations. |

```bash
npm run db:generate   # generate the Prisma client
npm run db:migrate    # apply migrations to your development branch
npm run db:status     # check migration status
```

### Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` | Production build |
| `npm run lint` | Lint |
| `npm run typecheck` | Type check |
| `npm run format` | Format with Prettier |

## Tests

Test cases live in `data/test-cases/`. Each has a settlement CSV, a bank CSV and an `expected.json`. They cover clean runs, missing, short, excess and duplicate credits, ambiguous matches, orphan credits, late settlements, a mixed case and a Hinglish demo case.

The commands below are the ones from the header of `lib/reconciliation.test.ts`:

```bash
npx tsc lib/reconciliation.test.ts lib/demo-readiness.test.ts \
  --outDir /tmp/settlecheck-tests --module commonjs --target es2022 \
  --moduleResolution node10 --esModuleInterop --skipLibCheck --types node
node --test /tmp/settlecheck-tests/reconciliation.test.js \
            /tmp/settlecheck-tests/demo-readiness.test.js
```

To try the app by hand, upload any pair from `data/test-cases/`. For example, `09-mixed` with end date **27 Nov 2026** gives ₹2,00,249.76 not received, ₹66,300.50 received extra, ₹1,16,049 needing a check, and 45 of 62 settlements matched cleanly.

## Deployment

The project is connected to Vercel through Git. A push to `main` deploys to production, and other branches get preview deployments. Production and Preview use separate Neon branches, each with its own `DATABASE_URL` and `DIRECT_URL`.

## Team

Built by **Abhijit Manna** (interface) and **Garvit Mathur** (reconciliation engine, backend and data) in a 4-hour build session.
