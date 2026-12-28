// Shared Ai4Scholar account module. AGPL-3.0-only.
// Canonical source: dsh-ai4scholar/src/account; sync with scripts/sync-account-module.mjs.
import { ACCOUNT_AUTH_ROUTE } from './types.js'
import type { AccountAuthView } from './types.js'
export type AccountUI = { view?: AccountAuthView; busy: boolean; error?: string; recovering?: boolean }
export type AccountRequest = (action?: string, id?: string) => Promise<AccountAuthView>
export function createAccountRequest(path: string): AccountRequest {
  return async (action, id) => {
    let response: Response
    try {
      response = await fetch(path, { method: action ? 'POST' : 'GET', credentials: 'same-origin', cache: 'no-store',
        headers: { 'Content-Type': 'application/json', 'X-Ai4s-Account': '1' },
        ...(action ? { body: JSON.stringify({ action, ...(id ? { id } : {}) }) } : {}), signal: AbortSignal.timeout(20_000) })
    } catch { throw new Error('CONNECTION_FAILED') }
    let data: { ok: boolean; value: AccountAuthView; code?: string }
    try { data = await response.json() as typeof data } catch { throw new Error('UNAVAILABLE') }
    if (!response.ok || !data.ok) throw new Error(data.code || 'UNAVAILABLE')
    return data.value
  }
}
export const accountRequest = createAccountRequest(ACCOUNT_AUTH_ROUTE)
const EVENT = 'ai4scholar:account-changed'
// A desktop restart can leave the Host route unavailable for a few seconds.
// Retry only the initial read so a real signed-out response still wins immediately.
const RECOVERY_RETRY_DELAYS_MS = [500, 1000, 2000, 4000, 8000] as const
const identity = (v?: AccountAuthView) => `${v?.status ?? ''}:${v?.account?.id ?? ''}:${v?.pending?.id ?? ''}`
/** One polling chain per view; the host coalesces polling and token refresh across plugins. */
export class AccountController {
  private revision = 0
  private timer: ReturnType<typeof setTimeout> | undefined
  private view: AccountAuthView | undefined
  private disposed = false
  private busy = false
  private refreshing: Promise<void> | undefined
  private unwatch: (() => void) | undefined
  private recoveryTimer: ReturnType<typeof setTimeout> | undefined
  private recoveryAttempts = 0
  private recovering = false
  constructor(private readonly update: (state: AccountUI) => void, private readonly request: AccountRequest = accountRequest,
    private readonly changed: (view: AccountAuthView) => void = () => {}) {}
  private clear(): void { if (this.timer) clearTimeout(this.timer); this.timer = undefined }
  private clearRecovery(): void {
    if (this.recoveryTimer) clearTimeout(this.recoveryTimer)
    this.recoveryTimer = undefined
  }
  private accept(view: AccountAuthView): void {
    if (this.disposed) return
    const previous = this.view
    this.clearRecovery(); this.recoveryAttempts = 0; this.recovering = false
    this.view = view; this.busy = false
    this.update({ view, busy: false, recovering: false })
    if (identity(previous) !== identity(view)) {
      this.changed(view)
      if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(EVENT, { detail: this }))
    }
    this.schedule()
  }
  private fail(error: string): void {
    this.busy = false; this.recovering = false
    this.update({ ...(this.view ? { view: this.view } : {}), busy: false, error, recovering: false })
    this.schedule()
  }
  private retryInitialRead(value?: AccountAuthView, failure = 'UNAVAILABLE'): void {
    const delay = RECOVERY_RETRY_DELAYS_MS[this.recoveryAttempts]
    if (delay === undefined) {
      this.clearRecovery(); this.recoveryAttempts = 0; this.recovering = false
      if (value !== undefined) this.accept(value)
      else this.fail(failure)
      return
    }
    this.recoveryAttempts++
    this.recovering = true
    this.update({ ...(this.view ? { view: this.view } : {}), busy: false, recovering: true })
    this.clearRecovery()
    const revision = this.revision
    this.recoveryTimer = setTimeout(() => {
      this.recoveryTimer = undefined
      if (revision === this.revision && !this.disposed) void this.refresh()
    }, delay)
  }
  private schedule(): void {
    this.clear()
    const pending = this.view?.pending
    if (!pending || this.disposed) return
    if (pending.expiresAt <= Date.now()) { this.view = { available: true, status: 'signed_out' }; this.update({ view: this.view, busy: false, error: 'expired_token' }); return }
    const revision = this.revision
    this.timer = setTimeout(async () => {
      try { const value = await this.request('poll', pending.id); if (revision === this.revision) this.accept(value) }
      catch (error) {
        if (revision !== this.revision || this.disposed) return
        const code = error instanceof Error ? error.message : 'CONNECTION_FAILED'
        if (['access_denied', 'expired_token', 'invalid_grant'].includes(code)) this.view = { available: true, status: 'signed_out' }
        this.fail(code)
      }
    }, Math.min(Math.max(pending.interval, 5) * 1000, pending.expiresAt - Date.now()))
  }
  refresh(): Promise<void> {
    if (this.disposed || this.busy) return Promise.resolve()
    return this.refreshing ??= this.read().finally(() => { this.refreshing = undefined })
  }
  private async read(): Promise<void> {
    const revision = this.revision
    try {
      const value = await this.request()
      if (revision !== this.revision) return
      if (!value.available && this.view === undefined) this.retryInitialRead(value)
      else if (!value.available) this.fail('UNAVAILABLE')
      else this.accept(value)
    }
    catch (error) { if (revision === this.revision && !this.disposed) {
      const failure = error instanceof Error ? error.message : 'CONNECTION_FAILED'
      if (this.view === undefined) this.retryInitialRead(undefined, failure)
      else this.fail(failure)
    } }
  }
  /** Passive sync also notices changes in other windows and after enabling another plugin. */
  watch(): void {
    if (this.unwatch || this.disposed) return
    if (this.view === undefined) {
      this.recovering = true
      this.update({ busy: this.busy, recovering: true })
    }
    const refresh = () => { if (!this.view?.pending) void this.refresh() }
    const event = (e: Event) => { if ((e as CustomEvent).detail !== this) void this.refresh() }
    const timer = setInterval(refresh, 10_000)
    if (typeof window !== 'undefined') { window.addEventListener(EVENT, event); window.addEventListener('focus', refresh) }
    this.unwatch = () => { clearInterval(timer); if (typeof window !== 'undefined') { window.removeEventListener(EVENT, event); window.removeEventListener('focus', refresh) } }
    void this.refresh()
  }
  async start(open: (url?: string) => void, action: 'start' | 'switch' = 'start'): Promise<void> {
    if (this.disposed || this.busy) { open(); return }
    const revision = ++this.revision
    this.clear(); this.clearRecovery(); this.recoveryAttempts = 0; this.recovering = false
    this.busy = true; this.update({ ...(this.view ? { view: this.view } : {}), busy: true, recovering: false })
    try {
      const view = await this.request(action)
      if (revision !== this.revision) { if (view.pending) await this.request('cancel', view.pending.id); open(); return }
      this.accept(view); open(view.pending?.verificationUrl)
    } catch (error) {
      open()
      if (revision === this.revision && !this.disposed) this.fail(error instanceof Error ? error.message : 'UNAVAILABLE')
    }
  }
  /** Call from a user gesture so the browser does not block the authorization window. */
  login(switchAccount = false): void {
    const popup = window.open('about:blank', '_blank')
    void this.start(url => { if (url) { if (popup) { popup.opener = null; popup.location.href = url } else window.open(url, '_blank', 'noopener,noreferrer') } else popup?.close() }, switchAccount ? 'switch' : 'start')
  }
  private async action(action: string, id?: string): Promise<void> {
    if (this.disposed) return
    const revision = ++this.revision
    this.clear(); this.clearRecovery(); this.recoveryAttempts = 0; this.recovering = false
    this.busy = true; this.update({ ...(this.view ? { view: this.view } : {}), busy: true, recovering: false })
    try { const view = await this.request(action, id); if (revision === this.revision) this.accept(view) }
    catch (error) { if (revision === this.revision && !this.disposed) this.fail(action === 'logout' ? 'LOGOUT_FAILED' : error instanceof Error ? error.message : 'CONNECTION_FAILED') }
  }
  async cancel(): Promise<void> { const id = this.view?.pending?.id; if (id) await this.action('cancel', id); else { ++this.revision; this.clear() } }
  logout(): Promise<void> { return this.action('logout') }
  credits(): Promise<void> { return this.action('credits') }
  dispose(): void { this.disposed = true; ++this.revision; this.clear(); this.clearRecovery(); this.unwatch?.() }
}
