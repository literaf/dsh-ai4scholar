import { describe, expect, it, vi } from 'vitest'
import type { CredentialRecord } from '@deepseek-ai/dsh-credentials'
import { AccountAuth, applyAccountAuthRoute, authorizationOrigin } from '../src/account-auth.js'
import type { Context } from '@deepseek-ai/cordis'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { ACCOUNT_AUTH_ROUTE } from '../src/shared/account-auth.js'
import { accountRequest } from '../src/client/account-controller.js'

const access = (n = 'a') => `ai4s_at_${n.repeat(64)}`
const refresh = (n = 'b') => `ai4s_rt_${n.repeat(64)}`
function harness() {
  let saved: CredentialRecord | undefined
  let now = 100_000
  let lock: Promise<unknown> = Promise.resolve()
  const store = {
    readRecord: vi.fn(async () => saved), deleteRecord: vi.fn(async () => { saved = undefined }),
    modifyRecord: vi.fn((_key: unknown, mutate: (record: CredentialRecord | undefined) => Promise<CredentialRecord | undefined>) => {
      const run = lock.then(async () => { const next = await mutate(saved); if (next) saved = next; return saved })
      lock = run.catch(() => undefined); return run
    }),
  }
  const fetcher = vi.fn<typeof fetch>()
  const auth = new AccountAuth(() => store, 'https://ai4scholar.net', fetcher, () => now)
  const tokenBody = (a = 'a', r = 'b') => ({ access_token: access(a), refresh_token: refresh(r), expires_in: 900, account: { id: 'user-1', email: 'reader@test.invalid' } })
  const device = () => Response.json({ device_code: 'd'.repeat(64), user_code: 'ABCDE-FGHJK', verification_uri_complete: 'https://ai4scholar.net/connect/dsh?user_code=ABCDE-FGHJK', expires_in: 600, interval: 5 })
  const signIn = async () => {
    fetcher.mockResolvedValueOnce(device())
    const view = await auth.start(); now += 5000
    fetcher.mockResolvedValueOnce(Response.json(tokenBody()))
    await auth.poll(view.pending!.id)
  }
  return { auth, store, fetcher, signIn, tokenBody, device, saved: () => saved, advance: (n: number) => { now += n }, now: () => now }
}
describe('website account authorization', () => {
  it('accepts HTTPS and loopback only, with no embedded credentials or path', () => {
    expect(authorizationOrigin('http://127.0.0.1:3101')).toBe('http://127.0.0.1:3101')
    for (const url of ['http://example.com','https://u:p@example.com','https://example.com/api','file:///tmp']) expect(() => authorizationOrigin(url)).toThrow()
  })
  it('keeps device secrets and tokens out of browser state and uses a host grant record', async () => {
    const h = harness(); await h.signIn()
    const publicState = JSON.stringify(await h.auth.view())
    expect(publicState).toContain('reader@test.invalid')
    expect(publicState).not.toContain(access())
    expect(publicState).not.toContain(refresh())
    expect(publicState).not.toContain('d'.repeat(64))
    expect(await h.auth.accessToken()).toBe(access())
    expect(h.saved()?.kind).toBe('grant')
    expect(h.fetcher.mock.calls.every(([, options]) => options?.redirect === 'error')).toBe(true)
  })
  it('restores a saved login and serializes concurrent token rotation', async () => {
    const h = harness(); await h.signIn(); h.advance(850_000)
    h.fetcher.mockResolvedValueOnce(Response.json(h.tokenBody('c', 'd')))
    const restarted = new AccountAuth(() => h.store, 'https://ai4scholar.net', h.fetcher, h.now)
    const [a, b] = await Promise.all([h.auth.accessToken(), restarted.accessToken()])
    expect([a,b]).toEqual([access('c'),access('c')])
    expect(h.fetcher).toHaveBeenCalledTimes(3)
  })
  it('refreshes before long uploads while ordinary reads can still use the current token', async () => {
    const h = harness(); await h.signIn(); h.advance(600_000)
    expect(await h.auth.accessToken()).toBe(access())
    expect(h.fetcher).toHaveBeenCalledTimes(2)
    h.fetcher.mockResolvedValueOnce(Response.json(h.tokenBody('c', 'd')))
    const peer = new AccountAuth(() => h.store, 'https://ai4scholar.net', h.fetcher, h.now)
    expect(await Promise.all([h.auth.accessToken(420_000), peer.accessToken(420_000)]))
      .toEqual([access('c'), access('c')])
    expect(h.fetcher).toHaveBeenCalledTimes(3)
    // A caller cannot force repeated refreshes by requesting more than a token's lifetime.
    expect(await peer.accessToken(86_400_000)).toBe(access('c'))
    expect(h.fetcher).toHaveBeenCalledTimes(3)
  })
  it('retains the grant after a temporary network error, marks invalid refresh as expired', async () => {
    const h = harness(); await h.signIn(); h.advance(850_000)
    h.fetcher.mockRejectedValueOnce(new Error('provider secret must never leak'))
    await expect(h.auth.accessToken()).rejects.toThrow('CONNECTION_FAILED')
    expect((await h.auth.view()).status).toBe('signed_in')
    h.fetcher.mockResolvedValueOnce(Response.json({ error: 'invalid_grant' }, { status: 400 }))
    await expect(h.auth.accessToken()).rejects.toThrow('LOGIN_EXPIRED')
    expect((await h.auth.view()).status).toBe('expired')
    expect(JSON.stringify(h.saved())).not.toContain(refresh())
  })
  it('revokes before signing out and retains credentials when revocation is unavailable', async () => {
    const h = harness(); await h.signIn()
    h.fetcher.mockRejectedValueOnce(new Error('offline'))
    await expect(h.auth.logout()).rejects.toThrow('CONNECTION_FAILED')
    expect((await h.auth.view()).status).toBe('signed_in')
    h.fetcher.mockResolvedValueOnce(Response.json({ ok: true }))
    expect((await h.auth.logout()).status).toBe('signed_out')
    expect(await h.auth.accessToken()).toBeUndefined()
  })
  it('does not poll early, honors slow_down, and ends on denial', async () => {
    const h = harness(); h.fetcher.mockResolvedValueOnce(h.device())
    const view = await h.auth.start(); const id = view.pending!.id
    await h.auth.poll(id); expect(h.fetcher).toHaveBeenCalledTimes(1)
    h.advance(5000); h.fetcher.mockResolvedValueOnce(Response.json({ error: 'slow_down' }, { status: 429 }))
    expect((await h.auth.poll(id)).pending?.interval).toBe(10)
    h.advance(5000); await h.auth.poll(id); expect(h.fetcher).toHaveBeenCalledTimes(2)
    h.advance(5000); h.fetcher.mockResolvedValueOnce(Response.json({ error: 'access_denied' }, { status: 400 }))
    await expect(h.auth.poll(id)).rejects.toThrow('access_denied')
    expect((await h.auth.view()).status).toBe('signed_out')
  })
  it('cancelling during token exchange revokes the result instead of saving it', async () => {
    const h = harness(); h.fetcher.mockResolvedValueOnce(h.device())
    const view = await h.auth.start(); h.advance(5000)
    let resolve!: (r: Response) => void
    h.fetcher.mockImplementationOnce(() => new Promise(r => { resolve = r }))
    const polling = h.auth.poll(view.pending!.id)
    await vi.waitFor(() => expect(resolve).toBeTypeOf('function'))
    const cancelled = h.auth.cancel(view.pending!.id)
    h.fetcher.mockResolvedValueOnce(Response.json({ ok: true }))
    resolve(Response.json(h.tokenBody()))
    await Promise.all([polling,cancelled])
    expect(h.store.modifyRecord).not.toHaveBeenCalled()
    expect((await h.auth.view()).status).toBe('signed_out')
    expect(h.fetcher.mock.calls.at(-1)?.[0]).toContain('/revoke')
  })
  it('rejects a verification link on another origin', async () => {
    const h = harness(); const body = await h.device().json()
    h.fetcher.mockResolvedValueOnce(Response.json({ ...body, verification_uri_complete: 'https://evil.invalid/connect/dsh?user_code=ABCDE-FGHJK' }))
    await expect(h.auth.start()).rejects.toThrow('UNAVAILABLE')
    expect((await h.auth.view()).status).toBe('signed_out')
  })
  it('cancelling while the host commits credentials clears and revokes the saved grant', async () => {
    const h = harness(); h.fetcher.mockResolvedValueOnce(h.device())
    const view = await h.auth.start(); h.advance(5000)
    const modify = h.store.modifyRecord.getMockImplementation()!
    let release!: () => void
    h.store.modifyRecord.mockImplementationOnce(async (key, mutate) => {
      const value = await modify(key, mutate)
      await new Promise<void>(resolve => { release = resolve })
      return value
    })
    h.fetcher.mockResolvedValueOnce(Response.json(h.tokenBody()))
    const polling = h.auth.poll(view.pending!.id)
    await vi.waitFor(() => expect(release).toBeTypeOf('function'))
    const cancelled = h.auth.cancel(view.pending!.id)
    h.fetcher.mockResolvedValueOnce(Response.json({ ok: true }))
    release()
    await Promise.all([polling, cancelled])
    expect(await h.auth.accessToken()).toBeUndefined()
    expect((await h.auth.view()).status).toBe('signed_out')
    expect(h.fetcher.mock.calls.at(-1)?.[0]).toContain('/revoke')
  })
  it('does not expire a new grant when a concurrent status check rejects the old access token', async () => {
    const h = harness(); await h.signIn()
    let respond!: (response: Response) => void
    h.fetcher.mockImplementationOnce(() => new Promise(resolve => { respond = resolve }))
    const checking = h.auth.status()
    await vi.waitFor(() => expect(respond).toBeTypeOf('function'))
    h.advance(850_000)
    h.fetcher.mockResolvedValueOnce(Response.json(h.tokenBody('c', 'd')))
    expect(await h.auth.accessToken()).toBe(access('c'))
    respond(Response.json({ error: 'invalid_token' }, { status: 401 }))
    expect((await checking).status).toBe('signed_in')
    expect(await h.auth.accessToken()).toBe(access('c'))
  })
  it('does not share grants across deployment origins and degrades on older hosts', async () => {
    const h = harness(); await h.signIn()
    const other = new AccountAuth(() => h.store, 'https://example.com')
    expect(await other.accessToken()).toBeUndefined()
    const older = new AccountAuth(() => undefined, 'https://ai4scholar.net')
    expect(await older.view()).toEqual({ available: false, status: 'signed_out' })
    expect(await older.accessToken()).toBeUndefined()
  })
  it('registers exclusively on authenticated connection transport and rejects malformed actions', async () => {
    const h = harness(); let handler!: (request: Request) => Promise<Response>
    const register = vi.fn((route: { fetch: typeof handler }) => { handler = route.fetch })
    const child = { get: () => ({ fetch: { register } }) }
    const ctx = { inject: (_: string[], cb: (c: unknown) => void) => cb(child), effect: vi.fn() } as unknown as Context
    applyAccountAuthRoute(ctx,h.auth)
    expect(register).toHaveBeenCalledOnce()
    expect(register.mock.calls[0]?.[0]).toMatchObject({ path: '/api/ai4scholar/account', methods: ['GET', 'POST'] })
    const response = await handler(new Request(`https://host${ACCOUNT_AUTH_ROUTE}`, { method: 'POST', body: JSON.stringify({ action: 'start' }) }))
    expect(response.status).toBe(400)
    expect(h.fetcher).not.toHaveBeenCalled()
  })
})

const compatRoot = process.env.DSH_COMPAT_ROOT
describe.skipIf(!compatRoot)('account login through the installed host', () => {
  it('registers and dispatches the real client request under the authenticated /api channel', async () => {
    const sdk = createRequire(resolve(compatRoot!, 'package.json'))
    const { Context } = sdk('@deepseek-ai/cordis')
    const { HostConnectionService } = sdk('@deepseek-ai/dsh-client-connection')
    const ctx = new Context()
    let authenticated = false
    const connection = new HostConnectionService(ctx, [], {
      isAuthenticated: () => authenticated, authenticateApi: () => undefined,
    })
    const h = harness()
    const fiber = await ctx.plugin({ apply: (child: Context) => applyAccountAuthRoute(child, h.auth) }, {})
    const handler = connection.createSharedFetchHandler('/api')
    try {
      const headers = { host: 'localhost', origin: 'http://localhost' }
      expect(connection.admit({ headers })).toEqual({ rejection: 401 })
      authenticated = true
      expect(connection.admit({ headers: { ...headers, origin: 'https://untrusted.example' } })).toEqual({ rejection: 403 })
      const { peer } = connection.admit({ headers })
      const request = () => new Request(`http://localhost${ACCOUNT_AUTH_ROUTE}`)
      expect((await handler.fetch(request(), { principal: { kind: 'guest' } })).status).toBe(403)
      vi.stubGlobal('fetch', (input: string, init: RequestInit) => handler.fetch(new Request(new URL(input, 'http://localhost'), init), peer))
      expect(await accountRequest()).toMatchObject({ available: true, status: 'signed_out' })
      h.fetcher.mockResolvedValueOnce(h.device())
      const started = await accountRequest('start')
      expect(started.status).toBe('pending')
      expect(JSON.stringify(started)).not.toContain('d'.repeat(64))
      expect(await accountRequest('cancel', started.pending!.id)).toMatchObject({ status: 'signed_out' })
      await fiber.dispose()
      expect((await handler.fetch(request(), peer)).status).toBe(404)
    } finally {
      vi.unstubAllGlobals()
      await fiber.dispose()
      await connection.browserPeer.dispose()
    }
  })
})
