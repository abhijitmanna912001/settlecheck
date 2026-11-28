const rupees = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
})

// 124950.5 -> "₹1,24,950.50"
export function formatRupees(amount: number) {
  return rupees.format(amount)
}
