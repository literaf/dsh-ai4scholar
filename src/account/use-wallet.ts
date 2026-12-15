// Shared Ai4Scholar account module. AGPL-3.0-only.
// Canonical source: dsh-ai4scholar/src/account; sync with scripts/sync-account-module.mjs.
import { useEffect, useRef } from 'react'
import { lowBalance } from './credit-format.js'
import { walletEvent } from './wallet-links.js'
import type { WalletSource } from './wallet-links.js'
import { sendNotice } from './wallet-notice.js'
import type { NoticeEvent, WalletIdentity } from './wallet-notice.js'

const leaving = 'ai4scholar:wallet-link'
export function followWalletLink() {
  window.dispatchEvent(new Event(leaving))
}

/** Only an actual visible header (or a click on it) counts. Re-use one
 * short-lived notice through re-renders, busy states and in-flight refreshes. */
export function useWalletNotice(source: WalletSource, identity: WalletIdentity | undefined, balance: number | undefined, busy: boolean) {
  const status = useRef<HTMLSpanElement>(null)
  const notice = useRef<{ id: string; until: number } | undefined>(undefined)
  const low = lowBalance(balance)
  const kind = identity?.kind
  const account = identity?.kind === 'account' ? identity.account : undefined
  useEffect(() => { notice.current = undefined }, [source, kind, account])
  useEffect(() => {
    if (balance !== undefined && Number.isFinite(balance) && !low) notice.current = undefined
  }, [balance, low])

  function record(event: NoticeEvent) {
    if (!low || !identity || document.visibilityState !== 'visible' || (event === 'shown' && busy)) return
    try {
      const now = Date.now()
      const existing = notice.current
      if (!existing || now >= existing.until) {
        // The site groups visits by calendar day in Asia/Shanghai.
        const midnight = now + 86_400_000 - ((now + 28_800_000) % 86_400_000)
        notice.current = { id: crypto.randomUUID(), until: Math.min(now + 1_800_000, midnight) }
      } else if (event === 'shown') return
      sendNotice(source, identity, notice.current!.id, event)
    } catch { /* The links remain usable without crypto or event reporting. */ }
  }

  useEffect(() => {
    const el = status.current
    if (!el || !low || busy || !kind || typeof IntersectionObserver === 'undefined') return
    let visible = false
    const show = () => {
      if (visible && el.isConnected && el.getClientRects().length &&
        getComputedStyle(el).visibility === 'visible') record('shown')
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = !!entry?.isIntersecting && entry.intersectionRatio >= 0.5
      show()
    }, { threshold: 0.5 })
    observer.observe(el)
    document.addEventListener('visibilitychange', show)
    window.addEventListener('focus', show)
    return () => {
      observer.disconnect()
      document.removeEventListener('visibilitychange', show)
      window.removeEventListener('focus', show)
    }
  }, [low, busy, source, kind, account])

  return { status, follow: (event: 'purchase' | 'redeem') => {
    record(event)
    followWalletLink()
  } }
}

/** Only invalidate balances. A return from the store must never replay work.
 * Other open plugins receive no account data and read their own credential. */
export function useWalletRefresh(source: WalletSource, busy: boolean, refresh: () => void) {
  const root = useRef<HTMLSpanElement>(null)
  const current = useRef({ busy, refresh })
  const flush = useRef<(() => void) | undefined>(undefined)
  useEffect(() => {
    current.current = { busy, refresh }
    if (!busy) flush.current?.()
  }, [busy, refresh])
  useEffect(() => {
    let scheduled: ReturnType<typeof setTimeout> | undefined
    let dirty = false, returning = false, visible = typeof IntersectionObserver === 'undefined'
    let last = Date.now()
    const ready = () => visible && document.visibilityState === 'visible' && !current.current.busy
    const run = () => {
      if (!dirty || !ready() || scheduled !== undefined) return
      scheduled = setTimeout(() => {
        scheduled = undefined
        if (!ready()) return
        dirty = false
        last = Date.now()
        current.current.refresh()
      }, 300)
    }
    flush.current = run
    const update = () => { dirty = true; run() }
    const follow = () => { returning = true }
    const resume = () => {
      if (document.visibilityState !== 'visible') return
      if (returning || Date.now() - last >= 60_000) dirty = true
      returning = false
      run()
    }
    const observer = typeof IntersectionObserver === 'undefined' ? undefined : new IntersectionObserver(([entry]) => {
      visible = !!entry?.isIntersecting
      if (visible) resume()
    })
    if (root.current) observer?.observe(root.current)
    window.addEventListener(walletEvent(source), update)
    window.addEventListener(leaving, follow)
    window.addEventListener('focus', resume)
    document.addEventListener('visibilitychange', resume)
    return () => {
      observer?.disconnect()
      flush.current = undefined
      clearTimeout(scheduled)
      window.removeEventListener(walletEvent(source), update)
      window.removeEventListener(leaving, follow)
      window.removeEventListener('focus', resume)
      document.removeEventListener('visibilitychange', resume)
    }
  }, [source])
  return root
}
