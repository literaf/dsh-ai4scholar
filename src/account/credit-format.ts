// Shared Ai4Scholar account module. AGPL-3.0-only.
// Canonical source: dsh-ai4scholar/src/account; sync with scripts/sync-account-module.mjs.

/** Display only. Keep the original precision in account state and usage records. */
export const formatCreditBalance = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
}).format

/** This is an invitation to top up, not a prediction that a task will fail. */
export function lowBalance(value: number | undefined): boolean {
  return value !== undefined && Number.isFinite(value) && value < 10
}
