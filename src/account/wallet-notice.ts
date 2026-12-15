// Shared Ai4Scholar account module. AGPL-3.0-only.
// Canonical source: dsh-ai4scholar/src/account; sync with scripts/sync-account-module.mjs.
import type { WalletSource } from './wallet-links.js'

export const noticePaths: Record<WalletSource, string> = {
  ai4scholar: '/api/ai4scholar/wallet-notice',
  plotfig: '/api/seedream/wallet-notice',
  fulltext: '/api/fulltext/wallet-notice',
}
export type NoticeEvent = 'shown' | 'purchase' | 'redeem'
export type WalletIdentity = { kind: 'own' | 'shared' } | { kind: 'account'; account: string }

// The renderer calls only the local owner route. Nothing is added to the
// destination URL, and neither tracking failures nor latency delay navigation.
export function sendNotice(source: WalletSource, identity: WalletIdentity, id: string, event: NoticeEvent) {
  try {
    void fetch(noticePaths[source], {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Ai4s-Account': '1' },
      body: JSON.stringify({ id, event, ...identity }), credentials: 'same-origin',
      cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(8000),
    }).catch(() => {})
  } catch { /* Older hosts without the owner transport still open the links. */ }
}
