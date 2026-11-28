# SettleCheck test datasets

Ten pairs of files for testing and demos. Everything here is synthetic: the merchant, the gateway (ZapPay), every reference number and every amount are made up.

Each dataset has three files:

- `NN-name.settlements.csv`: upload as the settlement report.
- `NN-name.bank.csv`: upload as the bank statement.
- `NN-name.expected.json`: the expected result, used by the tests.

When uploading, pick the **statement end date** shown for the dataset. Every date is in November 2026.

## How the expected results were established

The files are built by `generate.mjs` in this folder, which never calls the reconciliation engine. Each row is created for a named scenario, and the expected result is written down from that scenario and the business rules:

- A credit matches its settlement by UTR. Without a UTR, a match needs exactly one credit within ₹1 and within 2 calendar days.
- **Missing**: no credit, and the statement runs more than 2 days past the settlement date. **Pending**: no credit yet, but the statement ends inside those 2 days (not an exception).
- **Short / excess**: the credit differs from the settlement by more than ₹1. The amount is the difference.
- **Duplicate**: a UTR credited more than once. The earliest credit is the real one; each later copy is an exception for its full amount.
- **Late**: the full amount arrived more than 2 days after settlement. The amount is ₹0.
- **Ambiguous**: no UTR, and more than one pairing is possible. The amount is the settlement amount.
- **Orphan**: a bank credit that belongs to no settlement. The amount is the credit amount.
- **Total at risk** = missing + short. **Total over received** = duplicate + excess. **Total unverified** = ambiguous + orphan.
- Exceptions are listed in dashboard order: not received, received extra, unverified, late; largest amount first inside each group.

`lib/demo-readiness.test.ts` then runs the real parser and engine on every dataset and compares the output with these expectations.

To rebuild the files: `node data/test-cases/generate.mjs`. The output is identical on every run.

## Summary

| Dataset | End date | Settlements | Bank rows | Matched | Clean | Pending | Exceptions | At risk | Over received | Unverified |
|---|---|---|---|---|---|---|---|---|---|---|
| `01-clean` | 2026-11-20 | 12 | 14 | 12 | 12 | 0 | 0 | ₹0.00 | ₹0.00 | ₹0.00 |
| `02-missing-credit` | 2026-11-20 | 9 | 7 | 6 | 6 | 1 | 2 | ₹1,30,450.75 | ₹0.00 | ₹0.00 |
| `03-short-credit` | 2026-11-20 | 9 | 10 | 9 | 7 | 0 | 2 | ₹1,729.01 | ₹0.00 | ₹0.00 |
| `04-excess-credit` | 2026-11-20 | 8 | 9 | 8 | 6 | 0 | 2 | ₹0.00 | ₹3,000.50 | ₹0.00 |
| `05-duplicate-credit` | 2026-11-20 | 9 | 14 | 9 | 6 | 0 | 5 | ₹1,000.00 | ₹79,300.00 | ₹0.00 |
| `06-ambiguous-match` | 2026-11-20 | 9 | 10 | 6 | 6 | 0 | 3 | ₹0.00 | ₹0.00 | ₹19,999.00 |
| `07-orphan-credit` | 2026-11-20 | 6 | 10 | 6 | 6 | 0 | 2 | ₹0.00 | ₹0.00 | ₹21,050.00 |
| `08-late-settlement` | 2026-11-24 | 9 | 10 | 9 | 7 | 0 | 2 | ₹0.00 | ₹0.00 | ₹0.00 |
| `09-mixed` | 2026-11-27 | 62 | 68 | 54 | 45 | 2 | 19 | ₹2,00,249.76 | ₹66,300.50 | ₹1,16,049.00 |
| `10-hinglish-demo` | 2026-11-20 | 9 | 9 | 7 | 4 | 1 | 4 | ₹12,500.00 | ₹8,000.00 | ₹0.00 |

## 01-clean: Clean reconciliation

Every settlement has its bank credit. Shows the empty state, and that the edges of the rules still count as clean: a credit exactly 2 days later, a credit exactly ₹1 over, a credit 50 paise under, and one settlement matched without a UTR.

- Files: `01-clean.settlements.csv`, `01-clean.bank.csv`
- Statement end date: **2026-11-20**
- Settlement rows: 12
- Bank rows: 14 (12 credits, 2 debits)
- Matched: 12
- Clean matches: 12
- Pending: 0
- Exceptions: 0
- Total at risk: ₹0.00
- Total over received: ₹0.00
- Total unverified: ₹0.00

No exceptions are expected.

## 02-missing-credit: Missing credit

Two settlements never reach the bank, and one is still pending. Shows that a settlement inside its 2-day window is not reported as missing.

- Files: `02-missing-credit.settlements.csv`, `02-missing-credit.bank.csv`
- Statement end date: **2026-11-20**
- Settlement rows: 9
- Bank rows: 7 (6 credits, 1 debits)
- Matched: 6
- Clean matches: 6
- Pending: 1
- Exceptions: 2 (Missing credit 2)
- Total at risk: ₹1,30,450.75
- Total over received: ₹0.00
- Total unverified: ₹0.00

| # | Type | Settlement | Bank transaction | Amount |
|---|---|---|---|---|
| 1 | Missing credit | setl_PMKX9J2uKp8bfw | none | ₹1,12,000.00 |
| 2 | Missing credit | setl_DFabttLy8GJb4L | none | ₹18,450.75 |

## 03-short-credit: Short credit

Two settlements are credited for less than expected: one by a typical 2% fee, one by ₹1.01, just over the ₹1 tolerance. A third is exactly ₹1 short, which is still clean.

- Files: `03-short-credit.settlements.csv`, `03-short-credit.bank.csv`
- Statement end date: **2026-11-20**
- Settlement rows: 9
- Bank rows: 10 (9 credits, 1 debits)
- Matched: 9
- Clean matches: 7
- Pending: 0
- Exceptions: 2 (Short credit 2)
- Total at risk: ₹1,729.01
- Total over received: ₹0.00
- Total unverified: ₹0.00

| # | Type | Settlement | Bank transaction | Amount |
|---|---|---|---|---|
| 1 | Short credit | setl_y3Mp8vTDuxPCrN | S40401757 | ₹1,728.00 |
| 2 | Short credit | setl_uwBkjjRFMBSy8Z | S40403134 | ₹1.01 |

## 04-excess-credit: Excess credit

Two settlements are credited for more than expected. The extra is money that may have to go back, so it counts as over received, not at risk.

- Files: `04-excess-credit.settlements.csv`, `04-excess-credit.bank.csv`
- Statement end date: **2026-11-20**
- Settlement rows: 8
- Bank rows: 9 (8 credits, 1 debits)
- Matched: 8
- Clean matches: 6
- Pending: 0
- Exceptions: 2 (Excess credit 2)
- Total at risk: ₹0.00
- Total over received: ₹3,000.50
- Total unverified: ₹0.00

| # | Type | Settlement | Bank transaction | Amount |
|---|---|---|---|---|
| 1 | Excess credit | setl_43fd5Fj7JJJ59a | S40503401 | ₹2,500.50 |
| 2 | Excess credit | setl_mKs4g0vSqVVVND | S40502488 | ₹500.00 |

## 05-duplicate-credit: Duplicate credit

The same UTR is credited more than once: once doubled, once tripled, and once doubled where the first credit was also ₹1,000 short. The last one shows a short credit and a duplicate on one settlement.

- Files: `05-duplicate-credit.settlements.csv`, `05-duplicate-credit.bank.csv`
- Statement end date: **2026-11-20**
- Settlement rows: 9
- Bank rows: 14 (13 credits, 1 debits)
- Matched: 9
- Clean matches: 6
- Pending: 0
- Exceptions: 5 (Short credit 1, Duplicate credit 4)
- Total at risk: ₹1,000.00
- Total over received: ₹79,300.00
- Total unverified: ₹0.00

| # | Type | Settlement | Bank transaction | Amount |
|---|---|---|---|---|
| 1 | Short credit | setl_yYtdEf88LzSN9d | S40604581 | ₹1,000.00 |
| 2 | Duplicate credit | setl_MJZgX2vTAeg17n | S40601525 | ₹54,300.00 |
| 3 | Duplicate credit | setl_yYtdEf88LzSN9d | S40604971 | ₹9,000.00 |
| 4 | Duplicate credit | setl_ufbNGAabcBc5nU | S40603570 | ₹8,000.00 |
| 5 | Duplicate credit | setl_ufbNGAabcBc5nU | S40604363 | ₹8,000.00 |

## 06-ambiguous-match: Ambiguous match

Settlements without a UTR that cannot be pinned to one bank credit: one with two possible credits, and two settlements competing for a single credit. A fourth settlement without a UTR has exactly one possible credit and matches cleanly.

- Files: `06-ambiguous-match.settlements.csv`, `06-ambiguous-match.bank.csv`
- Statement end date: **2026-11-20**
- Settlement rows: 9
- Bank rows: 10 (9 credits, 1 debits)
- Matched: 6
- Clean matches: 6
- Pending: 0
- Exceptions: 3 (Ambiguous match 3)
- Total at risk: ₹0.00
- Total over received: ₹0.00
- Total unverified: ₹19,999.00

| # | Type | Settlement | Bank transaction | Amount |
|---|---|---|---|---|
| 1 | Ambiguous match | setl_VTFENG7eUPFRT3 | candidates: S40703056 | ₹7,500.00 |
| 2 | Ambiguous match | setl_sXGMmCNtPPUUzy | candidates: S40703056 | ₹7,500.00 |
| 3 | Ambiguous match | setl_Bg5bS8Gnvkg6ZY | candidates: S40701913, S40702635 | ₹4,999.00 |

## 07-orphan-credit: Orphan credit

Two bank credits that belong to no settlement: a NEFT from another business with its own UTR, and a UPI payment straight from a customer. Debits in the same statement are ignored.

- Files: `07-orphan-credit.settlements.csv`, `07-orphan-credit.bank.csv`
- Statement end date: **2026-11-20**
- Settlement rows: 6
- Bank rows: 10 (8 credits, 2 debits)
- Matched: 6
- Clean matches: 6
- Pending: 0
- Exceptions: 2 (Orphan credit 2)
- Total at risk: ₹0.00
- Total over received: ₹0.00
- Total unverified: ₹21,050.00

| # | Type | Settlement | Bank transaction | Amount |
|---|---|---|---|---|
| 1 | Orphan credit | none | S40802035 | ₹18,700.00 |
| 2 | Orphan credit | none | S40803781 | ₹2,350.00 |

## 08-late-settlement: Late settlement

Two settlements arrive in full but after the 2-day window: one on day 3, just late, and one 9 days later. A third arrives exactly on day 2 and is on time. Nothing is at risk.

- Files: `08-late-settlement.settlements.csv`, `08-late-settlement.bank.csv`
- Statement end date: **2026-11-24**
- Settlement rows: 9
- Bank rows: 10 (9 credits, 1 debits)
- Matched: 9
- Clean matches: 7
- Pending: 0
- Exceptions: 2 (Late settlement 2)
- Total at risk: ₹0.00
- Total over received: ₹0.00
- Total unverified: ₹0.00

| # | Type | Settlement | Bank transaction | Amount |
|---|---|---|---|---|
| 1 | Late settlement | setl_CTapBWj1p8vapN | S40901756 | ₹0.00 |
| 2 | Late settlement | setl_MZnfcGMaYRCaAt | S40903495 | ₹0.00 |

## 09-mixed: Mixed realistic month

A realistic month for a busy store: 62 settlements, mostly clean, with every exception type, pending settlements at the end of the period, and ordinary business debits in the statement.

- Files: `09-mixed.settlements.csv`, `09-mixed.bank.csv`
- Statement end date: **2026-11-27**
- Settlement rows: 62
- Bank rows: 68 (62 credits, 6 debits)
- Matched: 54
- Clean matches: 45
- Pending: 2
- Exceptions: 19 (Missing credit 3, Short credit 4, Duplicate credit 2, Excess credit 2, Ambiguous match 3, Orphan credit 3, Late settlement 2)
- Total at risk: ₹2,00,249.76
- Total over received: ₹66,300.50
- Total unverified: ₹1,16,049.00

| # | Type | Settlement | Bank transaction | Amount |
|---|---|---|---|---|
| 1 | Missing credit | setl_ZaDL7U8asayumn | none | ₹1,12,000.00 |
| 2 | Missing credit | setl_KtRpKfwWKgwpxG | none | ₹64,200.00 |
| 3 | Missing credit | setl_QeCMFqT14JcxZ2 | none | ₹18,450.75 |
| 4 | Short credit | setl_ZP6zr42aR65r6c | S41023021 | ₹2,870.00 |
| 5 | Short credit | setl_pMAQetvT5wPxQQ | S41005201 | ₹1,728.00 |
| 6 | Short credit | setl_cXQ5Ugtaz1gQpg | S41023558 | ₹1,000.00 |
| 7 | Short credit | setl_zkLwfDUtC66Mz9 | S41014159 | ₹1.01 |
| 8 | Duplicate credit | setl_rQgM9vUfveKQjV | S41012114 | ₹54,300.00 |
| 9 | Duplicate credit | setl_cXQ5Ugtaz1gQpg | S41024001 | ₹9,000.00 |
| 10 | Excess credit | setl_PKVZrcc9rSZMrP | S41018601 | ₹2,500.50 |
| 11 | Excess credit | setl_YPHNYkHBVVyZWt | S41009082 | ₹500.00 |
| 12 | Orphan credit | none | S41026575 | ₹75,000.00 |
| 13 | Orphan credit | none | S41010623 | ₹18,700.00 |
| 14 | Ambiguous match | setl_ba12hZCq1nCdty | candidates: S41026269 | ₹7,500.00 |
| 15 | Ambiguous match | setl_g6rG9EcZrw0UkL | candidates: S41026269 | ₹7,500.00 |
| 16 | Ambiguous match | setl_v114FCsRqs2CNq | candidates: S41017259, S41018845 | ₹4,999.00 |
| 17 | Orphan credit | none | S41019062 | ₹2,350.00 |
| 18 | Late settlement | setl_1KnTJkPbnTYZwh | S41009451 | ₹0.00 |
| 19 | Late settlement | setl_gpzaHfR23KGu77 | S41024615 | ₹0.00 |

## 10-hinglish-demo: Hinglish demonstration

A small, round-number dataset for explaining the product to a merchant in Hinglish: one payout that never came, one that came ₹500 short, one that came twice and one that came late.

- Files: `10-hinglish-demo.settlements.csv`, `10-hinglish-demo.bank.csv`
- Statement end date: **2026-11-20**
- Settlement rows: 9
- Bank rows: 9 (8 credits, 1 debits)
- Matched: 7
- Clean matches: 4
- Pending: 1
- Exceptions: 4 (Missing credit 1, Short credit 1, Duplicate credit 1, Late settlement 1)
- Total at risk: ₹12,500.00
- Total over received: ₹8,000.00
- Total unverified: ₹0.00

| # | Type | Settlement | Bank transaction | Amount |
|---|---|---|---|---|
| 1 | Missing credit | setl_Vz9zLmayKVrv4z | none | ₹12,000.00 |
| 2 | Short credit | setl_CkwEQ44keX6nbb | S41102904 | ₹500.00 |
| 3 | Duplicate credit | setl_jYcYdHwjvBsxhA | S41103648 | ₹8,000.00 |
| 4 | Late settlement | setl_119821Hc0NAr8J | S41102142 | ₹0.00 |
