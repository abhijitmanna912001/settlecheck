const wholeRupees = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
})
const withPaise = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

// Paise only when there are any: 113728 -> "₹1,13,728", 1249.5 -> "₹1,249.50".
// Checked in paise so a float like 1728.0000001 still counts as whole.
export function formatRupees(amount: number) {
  const isWhole = Math.round(amount * 100) % 100 === 0
  return isWhole ? wholeRupees.format(amount) : withPaise.format(amount)
}
