// Every tunable number in the engine, in one place.

/** A credit is on time if it lands within this many calendar days. */
export const SETTLEMENT_WINDOW_DAYS = 2

/** Amounts within ₹1 of each other are treated as equal. Stored in paise. */
export const AMOUNT_TOLERANCE_PAISE = 100

/**
 * The most exceptions one run may return. Above this the run is refused with
 * a clear error instead of returning a list nobody can review. Results are
 * never cut short to fit.
 */
export const MAX_EXCEPTIONS = 2000

/**
 * How far apart the two files' transactions may be before they count as
 * different reporting periods (used on top of the settlement window).
 *
 * A month, on purpose. The guard cannot be overridden by the user, so it
 * must only fire when it is sure. A bank statement has no "start date"
 * field, so a quiet account looks the same as a statement for the wrong
 * dates; a shorter gap (it was 7 days at first) would turn away a real
 * merchant whose payouts stopped and whose account saw little other
 * activity. Reports are normally a month or less, so files whose
 * transactions sit more than a month apart are different periods.
 */
export const PERIOD_GAP_TOLERANCE_DAYS = 31
