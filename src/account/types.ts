// Shared Ai4Scholar account module. AGPL-3.0-only.
// Canonical source: dsh-ai4scholar/src/account; sync with scripts/sync-account-module.mjs.
/** Public account state. Tokens and device secrets never cross the owner route. */
// Connection's owner-authenticated Fetch registry only accepts /api endpoints.
export const ACCOUNT_AUTH_ROUTE = '/api/ai4scholar/account'
export interface AccountAuthView {
  available: boolean
  status: 'signed_out' | 'pending' | 'signed_in' | 'expired'
  account?: { id: string; email: string }
  pending?: { id: string; userCode: string; verificationUrl: string; expiresAt: number; interval: number }
  manageUrl?: string
  credits?: number
}
export const isAccountAccessToken = (value: string): boolean => /^ai4s_at_[a-f0-9]{64}$/.test(value)
