// Shared Ai4Scholar account module. AGPL-3.0-only.
// Canonical source: dsh-ai4scholar/src/account; sync with scripts/sync-account-module.mjs.
import { createHash, randomUUID } from 'node:crypto'
import { credentialKey } from '@deepseek-ai/dsh-credentials'
import type { CredentialProvider, CredentialRecord } from '@deepseek-ai/dsh-credentials'
import type { Context } from '@deepseek-ai/cordis'
import type { WalletSource } from './wallet-links.js'
import { noticePaths } from './wallet-notice.js'
import { ACCOUNT_AUTH_ROUTE } from './types.js'
import { accountDeviceName } from './device-name.js'
import type { AccountAuthView } from './types.js'

const CLIENT = 'dsh-ai4scholar'
const DEVICE_GRANT = 'urn:ietf:params:oauth:grant-type:device_code'
type Store = Pick<CredentialProvider, 'readRecord' | 'modifyRecord' | 'deleteRecord'>
type Grant = { origin: string; accessToken: string; refreshToken: string; expiresAt: number; account: { id: string; email: string }; expired?: boolean }
type Pending = NonNullable<AccountAuthView['pending']> & { deviceCode: string; nextPoll: number }
type Json = Record<string, unknown>
const object = (v: unknown): v is Json => !!v && typeof v === 'object' && !Array.isArray(v)
class AuthError extends Error { constructor(readonly code: string) { super(code) } }

/** Separate grant records per API origin; HTTPS in production, loopback HTTP for local development. */
export function authorizationOrigin(value: string): string {
  const u = new URL(value)
  if (u.username || u.password || u.search || u.hash || u.pathname !== '/' ||
    (u.protocol !== 'https:' && !(u.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname))))
    throw new AuthError('UNSUPPORTED_ORIGIN')
  return u.origin
}
function grant(record: CredentialRecord | undefined, origin: string): Grant | undefined {
  const p = record?.kind === 'grant' ? record.payload : undefined
  if (!object(p) || p.origin !== origin || typeof p.accessToken !== 'string' || typeof p.refreshToken !== 'string'
    || typeof p.expiresAt !== 'number' || !object(p.account) || typeof p.account.id !== 'string' || typeof p.account.email !== 'string') return undefined
  return p as Grant
}
const record = (g: Grant): CredentialRecord => ({ kind: 'grant', payload: g })

export class AccountAuth {
  private pending: Pending | undefined
  private queue: Promise<unknown> = Promise.resolve()
  private disposed = false
  private verified: { token: string; at: number } | undefined
  private balance: { token: string; value: number } | undefined
  private statusRequest: Promise<AccountAuthView> | undefined
  private creditsRequest: Promise<AccountAuthView> | undefined
  readonly origin: string
  readonly key: ReturnType<typeof credentialKey>
  constructor(private readonly source: () => Store | undefined, origin: string, private readonly fetcher: typeof fetch = fetch, private readonly now = Date.now) {
    this.origin = authorizationOrigin(origin)
    this.key = credentialKey('ai4scholar', `account-${createHash('sha256').update(this.origin).digest('hex').slice(0, 20)}`)
  }
  private store(): Store {
    const store = this.source()
    if (!store || typeof store.readRecord !== 'function' || typeof store.modifyRecord !== 'function' || typeof store.deleteRecord !== 'function') throw new AuthError('UNSUPPORTED_HOST')
    return store
  }
  private serial<T>(run: () => Promise<T>): Promise<T> {
    const next = this.queue.then(run, run)
    this.queue = next.catch(() => undefined)
    return next
  }
  private async request(action: string, body?: Json, token?: string): Promise<Json> {
    return this.requestPath(`/api/plugin-auth/${action}`, body, token)
  }
  private async requestPath(path: string, body?: Json, token?: string): Promise<Json> {
    let response: Response
    try {
      response = await this.fetcher(`${this.origin}${path}`, {
        method: body ? 'POST' : 'GET', redirect: 'error', cache: 'no-store',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(15_000),
      })
    } catch { throw new AuthError('CONNECTION_FAILED') }
    let data: unknown
    try { data = await response.json() } catch { throw new AuthError('UNAVAILABLE') }
    if (!object(data)) throw new AuthError('UNAVAILABLE')
    if (!response.ok || data.error) {
      const allowed = ['authorization_pending', 'slow_down', 'access_denied', 'expired_token', 'invalid_grant', 'invalid_token', 'temporarily_unavailable']
      throw new AuthError(typeof data.error === 'string' && allowed.includes(data.error) ? data.error : 'UNAVAILABLE')
    }
    return data
  }
  private parseTokens(data: Json): Grant {
    if (typeof data.access_token !== 'string' || !/^ai4s_at_[a-f0-9]{64}$/.test(data.access_token)
      || typeof data.refresh_token !== 'string' || !/^ai4s_rt_[a-f0-9]{64}$/.test(data.refresh_token)
      || typeof data.expires_in !== 'number' || data.expires_in <= 0 || data.expires_in > 900
      || !object(data.account) || typeof data.account.id !== 'string' || typeof data.account.email !== 'string') throw new AuthError('UNAVAILABLE')
    return { origin: this.origin, accessToken: data.access_token, refreshToken: data.refresh_token,
      expiresAt: this.now() + data.expires_in * 1000, account: { id: data.account.id, email: data.account.email } }
  }
  async view(): Promise<AccountAuthView> {
    let store: Store
    try { store = this.store() } catch { return { available: false, status: 'signed_out' } }
    const current = grant(await store.readRecord(this.key), this.origin)
    if (this.pending && this.pending.expiresAt <= this.now()) this.pending = undefined
    const { pending } = this
    return { available: true, status: pending ? 'pending' : current ? current.expired ? 'expired' : 'signed_in' : 'signed_out',
      ...(current ? { account: current.account } : {}),
      ...(current && !current.expired && this.balance?.token === current.accessToken ? { credits: this.balance.value } : {}),
      ...(pending ? { pending: { id: pending.id, userCode: pending.userCode, verificationUrl: pending.verificationUrl, expiresAt: pending.expiresAt, interval: pending.interval } } : {}),
      manageUrl: `${this.origin}/connect/devices` }
  }
  /** Atomic read/refresh/write is delegated to the host store (including process exclusion). */
  async accessToken(minValidityMs = 60_000): Promise<string | undefined> {
    // Large image uploads may be buffered before the gateway checks authorization.
    // Refresh before sending, not by replaying a potentially billable request.
    const validity = Number.isFinite(minValidityMs) ? Math.min(720_000, Math.max(60_000, minValidityMs)) : 60_000
    let store: Store
    try { store = this.store() } catch { return undefined }
    const first = grant(await store.readRecord(this.key), this.origin)
    if (!first) return undefined
    if (first.expired) throw new AuthError('LOGIN_EXPIRED')
    if (first.expiresAt > this.now() + validity) return first.accessToken
    const saved = await store.modifyRecord(this.key, async current => {
      const g = grant(current, this.origin)
      if (!g || g.expired || g.expiresAt > this.now() + validity) return undefined
      try { return record(this.parseTokens(await this.request('token', { client_id: CLIENT, grant_type: 'refresh_token', refresh_token: g.refreshToken }))) }
      catch (error) {
        if (error instanceof AuthError && error.code === 'invalid_grant') return record({ ...g, accessToken: '', refreshToken: '', expired: true })
        throw error
      }
    })
    const next = grant(saved, this.origin)
    if (next?.expired) throw new AuthError('LOGIN_EXPIRED')
    return next?.accessToken
  }
  status(): Promise<AccountAuthView> {
    return this.statusRequest ??= this.checkStatus().finally(() => { this.statusRequest = undefined })
  }
  private async checkStatus(): Promise<AccountAuthView> {
    const view = await this.view()
    if (view.status !== 'signed_in') return view
    let token: string | undefined
    try {
      token = await this.accessToken()
      if (token && (this.verified?.token !== token || this.now() - this.verified.at >= 30_000)) {
        await this.request('session', undefined, token)
        this.verified = { token, at: this.now() }
      }
    } catch (error) {
      if (error instanceof AuthError && ['invalid_token', 'LOGIN_EXPIRED'].includes(error.code)) {
        await this.store().modifyRecord(this.key, async value => {
          const g = grant(value, this.origin)
          // A concurrent refresh/login may already have replaced the rejected token.
          return g && g.accessToken === token ? record({ ...g, accessToken: '', refreshToken: '', expired: true }) : undefined
        })
      } else throw error
    }
    return this.view()
  }
  start(): Promise<AccountAuthView> {
    return this.serial(async () => {
      this.store()
      const existing = await this.view()
      if (existing.status === 'signed_in' || existing.status === 'pending') return existing
      const data = await this.request('device', { client_id: CLIENT, scope: 'research:api', device_name: accountDeviceName() })
      if (typeof data.device_code !== 'string' || !/^[a-f0-9]{64}$/.test(data.device_code)
        || typeof data.user_code !== 'string' || !/^[A-HJ-NP-Z2-9]{5}-[A-HJ-NP-Z2-9]{5}$/.test(data.user_code)
        || typeof data.verification_uri_complete !== 'string' || typeof data.expires_in !== 'number'
        || data.expires_in <= 0 || data.expires_in > 600 || typeof data.interval !== 'number' || data.interval < 5 || data.interval > 60) throw new AuthError('UNAVAILABLE')
      const url = new URL(data.verification_uri_complete)
      if (url.origin !== this.origin || url.pathname !== '/connect/dsh' || url.username || url.password || url.hash
        || url.searchParams.get('user_code') !== data.user_code || [...url.searchParams].length !== 1) throw new AuthError('UNAVAILABLE')
      this.pending = { id: randomUUID(), deviceCode: data.device_code, userCode: data.user_code, verificationUrl: url.href,
        expiresAt: this.now() + data.expires_in * 1000, interval: data.interval, nextPoll: this.now() + data.interval * 1000 }
      return this.view()
    })
  }
  credits(): Promise<AccountAuthView> {
    return this.creditsRequest ??= (async () => {
      const token = await this.accessToken()
      if (!token) return this.view()
      const data = await this.requestPath('/api/credits', undefined, token)
      const value = object(data.credits) ? data.credits.total_available : undefined
      if (typeof value !== 'number' || !Number.isFinite(value)) throw new AuthError('UNAVAILABLE')
      if (grant(await this.store().readRecord(this.key), this.origin)?.accessToken === token) this.balance = { token, value }
      return this.view()
    })().finally(() => { this.creditsRequest = undefined })
  }
  async switchAccount(): Promise<AccountAuthView> { await this.logout(); return this.start() }
  poll(id: string): Promise<AccountAuthView> {
    return this.serial(async () => {
      const p = this.pending
      if (!p || p.id !== id || p.expiresAt <= this.now()) { if (p?.expiresAt && p.expiresAt <= this.now()) this.pending = undefined; return this.view() }
      if (p.nextPoll > this.now()) return this.view()
      p.nextPoll = this.now() + p.interval * 1000
      let saved: Grant
      try { saved = this.parseTokens(await this.request('token', { client_id: CLIENT, grant_type: DEVICE_GRANT, device_code: p.deviceCode })) }
      catch (error) {
        if (error instanceof AuthError && ['authorization_pending', 'slow_down'].includes(error.code)) {
          if (error.code === 'slow_down') { p.interval += 5; p.nextPoll = this.now() + p.interval * 1000 }
          return this.view()
        }
        if (error instanceof AuthError && ['access_denied', 'expired_token', 'invalid_grant'].includes(error.code)) this.pending = undefined
        throw error
      }
      if (this.disposed || this.pending !== p) {
        await this.request('revoke', { token: saved.refreshToken })
        return this.view()
      }
      try { await this.store().modifyRecord(this.key, async () => record(saved)) }
      catch { await this.request('revoke', { token: saved.refreshToken }); throw new AuthError('SAVE_FAILED') }
      if (this.disposed || this.pending !== p) {
        await this.store().modifyRecord(this.key, async current => {
          const g = grant(current, this.origin)
          if (g?.refreshToken !== saved.refreshToken) return undefined
          await this.request('revoke', { token: g.refreshToken })
          return { kind: 'grant', payload: { origin: this.origin, signedOut: true } }
        })
      }
      this.pending = undefined
      return this.view()
    })
  }
  cancel(id: string): Promise<AccountAuthView> {
    // Clear immediately so a token response already in flight cannot persist.
    if (this.pending?.id === id) this.pending = undefined
    return this.serial(() => this.view())
  }
  logout(): Promise<AccountAuthView> {
    this.pending = undefined
    return this.serial(async () => {
      // Use the same store lock as refresh; revoke the latest token before removing it.
      await this.store().modifyRecord(this.key, async value => {
        const g = grant(value, this.origin)
        if (g?.refreshToken) await this.request('revoke', { token: g.refreshToken })
        return { kind: 'grant', payload: { origin: this.origin, signedOut: true } }
      })
      return this.view()
    })
  }
  dispose(): void { this.disposed = true; this.pending = undefined }
}

/** Only the host's authenticated owner transport may control authorization. */
export function applyAccountAuthRoute(ctx: Context, auth: AccountAuth, path = ACCOUNT_AUTH_ROUTE): void {
  ctx.inject(['connection'], child => {
    const connection = child.get('connection') as { fetch?: { register(route: { path: string; methods: string[]; requestBody: 'buffered'; fetch(request: Request): Promise<Response> }): unknown } } | undefined
    connection?.fetch?.register({ path, methods: ['GET', 'POST'], requestBody: 'buffered', async fetch(request) {
      const answer = (data: unknown, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store', Pragma: 'no-cache', 'X-Content-Type-Options': 'nosniff' } })
      try {
        if (request.method === 'GET') return answer({ ok: true, value: await auth.status() })
        if (request.method !== 'POST') return answer({ ok: false, code: 'METHOD_NOT_ALLOWED' }, 405)
        if (request.headers.get('x-ai4s-account') !== '1') return answer({ ok: false, code: 'INVALID_REQUEST' }, 400)
        const text = await request.text()
        if (text.length > 512) return answer({ ok: false, code: 'INVALID_REQUEST' }, 400)
        const input: unknown = JSON.parse(text)
        if (!object(input)) return answer({ ok: false, code: 'INVALID_REQUEST' }, 400)
        let value: AccountAuthView
        if (input.action === 'start') value = await auth.start()
        else if (input.action === 'logout') value = await auth.logout()
        else if (input.action === 'switch') value = await auth.switchAccount()
        else if (input.action === 'credits') value = await auth.credits()
        else if (input.action === 'poll' && typeof input.id === 'string') value = await auth.poll(input.id)
        else if (input.action === 'cancel' && typeof input.id === 'string') value = await auth.cancel(input.id)
        else return answer({ ok: false, code: 'INVALID_REQUEST' }, 400)
        return answer({ ok: true, value })
      } catch (error) {
        return answer({ ok: false, code: error instanceof AuthError ? error.code : 'UNAVAILABLE' }, 503)
      }
    } })
  })
}

type SharedAccount = { auth: AccountAuth; users: number }
const REGISTRY = Symbol.for('ai4scholar.dsh-account.v1')
function registry(): WeakMap<object, Map<string, SharedAccount>> {
  const root = globalThis as unknown as Record<symbol, WeakMap<object, Map<string, SharedAccount>>>
  return root[REGISTRY] ??= new WeakMap()
}
/** `ctx.root` is experimental and some hosts treat it as an uninjected service.
 * Follow the public fiber ancestry instead, retaining one registry per host even
 * when the plugin that first opened a shared login is unloaded. */
function accountHost(ctx: Context): Context {
  let host = ctx
  while ('fiber' in host && host.fiber?.runtime) host = host.fiber.parent
  return host
}
/** Each independently installed plugin owns a route, while the host owns the grant and pending login. */
export function installAccount(ctx: Context, origin: string, path = ACCOUNT_AUTH_ROUTE): AccountAuth {
  const host = accountHost(ctx)
  const normalized = authorizationOrigin(origin)
  const roots = registry()
  let accounts = roots.get(host)
  if (!accounts) { accounts = new Map(); roots.set(host, accounts) }
  let entry = accounts.get(normalized)
  if (!entry) { entry = { auth: new AccountAuth(() => host.get('credentials'), normalized), users: 0 }; accounts.set(normalized, entry) }
  const retained = entry
  retained.users++
  ctx.effect(() => () => {
    if (--retained.users === 0) { retained.auth.dispose(); accounts!.delete(normalized) }
  }, 'ai4scholar: shared account reference')
  applyAccountAuthRoute(ctx, retained.auth, path)
  return retained.auth
}

/** An expired shared login must not silently fall back to a different billed account. */
export async function resolveAccountToken(auth: AccountAuth | undefined, legacy: () => Promise<string | undefined>, minValidityMs?: number): Promise<string | undefined> {
  return await auth?.accessToken(minValidityMs) ?? await legacy()
}

/** Read the active manual credential on the owner transport only. Never put its balance into the shared grant cache. */
export function registerKeyBalance(ctx: Context, origin: string, path: string, resolve: () => Promise<{
  source: string; value: string | undefined
}>): void {
  const url = authorizationOrigin(origin) + '/api/credits'
  ctx.inject(['connection'], child => {
    const connection = child.get('connection') as { fetch?: { register(route: { path: string; methods: string[]; requestBody: 'buffered'; fetch(request: Request): Promise<Response> }): unknown } } | undefined
    connection?.fetch?.register({ path: path + '/key-balance', methods: ['POST'], requestBody: 'buffered', async fetch(request) {
      const answer = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
      if (request.method !== 'POST' || request.headers.get('x-ai4s-account') !== '1') return answer({}, 400)
      try {
        const { source, value } = await resolve()
        if (!value || (source !== 'own' && source !== 'shared')) return answer({}, 409)
        const response = await fetch(url, { headers: { Authorization: 'Bearer ' + value }, redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(15_000) })
        const data: unknown = response.ok ? await response.json() : null
        const credits = object(data) && object(data.credits) ? data.credits.total_available : undefined
        if (typeof credits === 'number' && Number.isFinite(credits)) return answer({ source, credits })
      } catch { /* Never expose transport errors or credential details to the UI. */ }
      return answer({}, 503)
    } })
  })
}

/** Verify the displayed identity in the host. Only fixed event fields leave it.
 * With an independent Fulltext key the shared grant is never used for analytics. */
export function registerWalletNotice(ctx: Context, auth: AccountAuth, source: WalletSource,
  manual: () => Promise<{ source: string; value: string | undefined }>): void {
  if (auth.origin !== 'https://ai4scholar.net' && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(auth.origin)) return
  ctx.inject(['connection'], child => {
    const connection = child.get('connection') as { fetch?: { register(route: { path: string; methods: string[]; requestBody: 'buffered'; fetch(request: Request): Promise<Response> }): unknown } } | undefined
    connection?.fetch?.register({ path: noticePaths[source], methods: ['POST'], requestBody: 'buffered', async fetch(request) {
      const reply = (status: number) => new Response(null, { status, headers: { 'Cache-Control': 'no-store' } })
      if (request.method !== 'POST' || request.headers.get('x-ai4s-account') !== '1') return reply(400)
      try {
        const raw = await request.text()
        if (raw.length > 256) return reply(400)
        const input: unknown = JSON.parse(raw)
        if (!object(input) || typeof input.id !== 'string' || !/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(input.id) ||
          !['shown', 'purchase', 'redeem'].includes(String(input.event)) || typeof input.event !== 'string' ||
          Object.keys(input).some(k => !['id','kind','account','event'].includes(k))) return reply(400)
        const key = await manual()
        let token: string | undefined
        if (input.kind === 'account') {
          if (key.source === 'own' || typeof input.account !== 'string') return reply(409)
          const current = await auth.view()
          if (current.status !== 'signed_in' || current.account?.id !== input.account) return reply(409)
          token = await auth.accessToken()
          if ((await auth.view()).account?.id !== input.account) return reply(409)
        } else if ((input.kind === 'shared' || input.kind === 'own') && input.kind === key.source && !('account' in input)) {
          if (input.kind === 'shared' && (await auth.view()).status !== 'signed_out') return reply(409)
          token = key.value
        }
        if (!token) return reply(409)
        const response = await fetch(auth.origin + '/api/credits/plugin-notice', {
          method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Ai4s-Wallet': '1', Authorization: 'Bearer ' + token },
          redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(5000),
          body: JSON.stringify({ id: input.id, event: input.event, source: 'dsh_' + source }),
        })
        return reply(response.ok ? 204 : 503)
      } catch { return reply(503) }
    } })
  })
}
