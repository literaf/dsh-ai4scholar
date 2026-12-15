// Shared Ai4Scholar account module. AGPL-3.0-only.
// Canonical source: dsh-ai4scholar/src/account; sync with scripts/sync-account-module.mjs.
import { useEffect, useState } from 'react'
import type { AccountController, AccountUI } from './client.js'
import { formatCreditBalance } from './credit-format.js'
import { creditShortage, walletUrl } from './wallet-links.js'
import type { WalletSource } from './wallet-links.js'

const zh = { purchase: '购买积分', redeem: '兑换积分', community: '用户福利群', unit: '积分', refresh: '刷新积分' }
type WalletProps = { source: WalletSource; labels?: typeof zh }
const row = { display: 'inline-flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', fontSize: 13, lineHeight: 1.6 } as const
const link = { color: 'inherit', fontWeight: 550, textDecoration: 'underline', textUnderlineOffset: 3, whiteSpace: 'nowrap' } as const

export function WalletLinks({ source, labels = zh, community = false }: WalletProps & { community?: boolean }) {
  return <span style={row}>
    <a style={link} target="_blank" rel="noopener noreferrer" href={walletUrl(source, 'purchase')}>{labels.purchase}</a>
    <a style={link} target="_blank" rel="noopener noreferrer" href={walletUrl(source, 'redeem')}>{labels.redeem}</a>
    {community && <a style={link} target="_blank" rel="noopener noreferrer" href={walletUrl(source, 'community')}>{labels.community} ↗</a>}
  </span>
}

export function CreditHelp({ error, ...props }: WalletProps & { error: string | undefined }) {
  return creditShortage(error) ? <WalletLinks {...props}/> : null
}

export function WalletHeader({ source, labels = zh, balance, refresh, busy, prefix = '' }: WalletProps & {
  balance: number | undefined; refresh(): void; busy: boolean; prefix?: string
}) {
  const amount = balance === undefined ? (busy ? '…' : '—') : formatCreditBalance(balance)
  return <span className="ai4s-wallet" style={{ ...row, gap: 6 }}>
    <button type="button" title={labels.refresh} aria-label={prefix + amount + ' ' + labels.unit + ' · ' + labels.refresh}
      style={{ font: 'inherit', color: 'inherit', whiteSpace: 'nowrap', border: 0, background: 'transparent', cursor: 'pointer', padding: '5px 2px', fontVariantNumeric: 'tabular-nums' }}
      disabled={busy} onClick={refresh}>{prefix}{amount} {labels.unit} ↻</button>
    <a href={walletUrl(source, 'purchase')} target="_blank" rel="noopener noreferrer"
      style={{ ...link, textDecoration: 'none', padding: '4px 10px', borderRadius: 16, background: 'color-mix(in srgb, currentColor 9%, transparent)' }}>{labels.purchase}</a>
  </span>
}

type KeySource = 'own' | 'shared' | 'account' | 'none'
// Manual credentials have a different balance from the shared login. Never use one as a fallback for the other.
function KeyWallet({ source, path, kind }: { source: WalletSource; path: string; kind: 'own' | 'shared' }) {
  const [revision, setRevision] = useState(0)
  const [balance, setBalance] = useState<number>()
  const [busy, setBusy] = useState(true)
  useEffect(() => {
    const abort = new AbortController()
    setBusy(true)
    void (async () => {
      try {
        const response = await fetch(path + '/key-balance', { method: 'POST', credentials: 'same-origin', cache: 'no-store',
          headers: { 'X-Ai4s-Account': '1' }, signal: AbortSignal.any([abort.signal, AbortSignal.timeout(20_000)]) })
        const value = response.ok ? await response.json() : null
        if (!abort.signal.aborted) setBalance(value?.source === kind && Number.isFinite(value.credits) ? value.credits : undefined)
      } catch { if (!abort.signal.aborted) setBalance(undefined) }
      finally { if (!abort.signal.aborted) setBusy(false) }
    })()
    return () => abort.abort()
  }, [path, kind, revision])
  return <WalletHeader source={source} balance={balance} refresh={() => setRevision(n => n + 1)} busy={busy} prefix={kind === 'own' ? '独立 Key · ' : ''}/>
}

export function AccountWallet({ source, path, kind, state, controller }: {
  source: WalletSource; path: string; kind: KeySource | undefined; state: AccountUI | undefined; controller: AccountController | undefined
}) {
  const view = state?.view
  const id = kind === 'account' && view?.status === 'signed_in' ? view.account?.id : undefined
  // Load once per active account. The 10-second status poll must not trigger additional credit reads.
  useEffect(() => { if (id) void controller?.credits() }, [controller, id])
  if (kind === 'own' || kind === 'shared') return <KeyWallet key={kind} source={source} path={path} kind={kind}/>
  if (!id) return null
  return <WalletHeader source={source} balance={view?.credits} refresh={() => void controller?.credits()} busy={!!state?.busy}/>
}
