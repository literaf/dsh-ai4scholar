// Shared Ai4Scholar account module. AGPL-3.0-only.
// Canonical source: dsh-ai4scholar/src/account; sync with scripts/sync-account-module.mjs.
export type WalletSource = 'ai4scholar' | 'plotfig' | 'fulltext'

// No balance or account data crosses plugin boundaries. Each visible wallet
// reads its own current source, including an independent manual key.
export const walletEvent = (source: WalletSource) => 'ai4scholar:balance-change:' + source
export function refreshWallet(source: WalletSource) {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(walletEvent(source)))
}

/** Fixed destinations. The website verifies its own session and reward eligibility. */
export function walletUrl(source: WalletSource, action: 'purchase' | 'redeem' | 'community'): string {
  const path = {
    purchase: '/pricing?',
    redeem: '/research?view=api&apiTab=redeem&',
    community: '/community?',
  }[action]
  return 'https://ai4scholar.net' + path + 'src=dsh_' + source
}

export function creditShortage(...messages: (string | undefined)[]): boolean {
  return messages.some(message => !!message && /积分(?:余额)?不足|余额不足|insufficient[ _-]+(?:ai4scholar[ _-]+)?(?:credits?|balance)|HTTP 402\b/i.test(message))
}
