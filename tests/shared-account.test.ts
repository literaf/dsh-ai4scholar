import { afterEach, describe, expect, it, vi } from 'vitest'
import { createRequire } from 'node:module'
import { createHostConnection } from './host-connection.js'
import { resolve } from 'node:path'
import { existsSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import type { CredentialRecord } from '@deepseek-ai/dsh-credentials'
import { installAccount, registerWalletNotice, resolveAccountToken } from '../src/account/host.js'
const siblings = ['dsh-plotfig', 'dsh-fulltext'].map(name => resolve('..', name, 'lib/account/host.js'))
const compatRoot = process.env.DSH_COMPAT_ROOT
const origin = 'https://ai4scholar.net'
const routes = ['/api/ai4scholar/account', '/api/seedream/account', '/api/fulltext/account']
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals() })
describe.skipIf(!compatRoot || !siblings.every(existsSync))('three independent plugin modules on the installed DSH host', () => {
  it('shares login, renewal and logout, survives unloading the initiating plugin, and keeps every route owner-only', async () => {
    const [plotfig, fulltext] = await Promise.all(siblings.map(path => import(pathToFileURL(path).href)))
    const installPlotFig: typeof installAccount = plotfig.installAccount, installFulltext: typeof installAccount = fulltext.installAccount
    const sdk = createRequire(resolve(compatRoot!, 'package.json'))
    const { Context, Service } = sdk('@deepseek-ai/cordis')
    const ctx = new Context()
    let saved: CredentialRecord | undefined, lock: Promise<unknown> = Promise.resolve(), now = 100_000
    vi.spyOn(Date, 'now').mockImplementation(() => now)
    class Credentials extends Service {
      constructor(c: unknown) { super(c, 'credentials') }
      async readRecord() { return saved }
      async deleteRecord() { saved = undefined }
      modifyRecord(_key: unknown, mutate: (v: CredentialRecord | undefined) => Promise<CredentialRecord | undefined>) {
        const next = lock.then(async () => { saved = await mutate(saved) ?? saved; return saved })
        lock = next.catch(() => undefined); return next
      }
    }
    const credentials = await ctx.plugin(Credentials, {})
    const connection = createHostConnection(sdk, ctx, () => true)
    const network = vi.fn<typeof fetch>()
    vi.stubGlobal('fetch', network)
    const tokens = (n: string, id = 'one') => ({ access_token: `ai4s_at_${n.repeat(64)}`, refresh_token: `ai4s_rt_${n.repeat(64)}`, expires_in: 900, account: { id, email: `${id}@test.invalid` } })
    const device = () => Response.json({ device_code: 'd'.repeat(64), user_code: 'ABCDE-FGHJK', verification_uri_complete: `${origin}/connect/dsh?user_code=ABCDE-FGHJK`, expires_in: 600, interval: 5 })
    const auth: ReturnType<typeof installAccount>[] = [], fibers = []
    const sources = ['ai4scholar','plotfig','fulltext'] as const
    for (const [i, install] of [installAccount, installPlotFig, installFulltext].entries()) {
      fibers.push(await ctx.plugin({ apply: (child: never) => {
        const account = install(child, origin, routes[i])
        auth[i] = account
        registerWalletNotice(child, account, sources[i]!, async () => ({ source: 'account', value: undefined }))
      } }, {}))
    }
    const handler = connection.createSharedFetchHandler('/api')
    const { peer } = connection.admit({ headers: { host: 'localhost', origin: 'http://localhost' } })
    const request = (index: number, action?: string, id?: string) => new Request(`http://localhost${routes[index]}`, action ? { method: 'POST', headers: { 'X-Ai4s-Account': '1' }, body: JSON.stringify({ action, id }) } : undefined)
    const notice = (index: number) => new Request('http://localhost' + routes[index]!.replace('/account','/wallet-notice'), {
      method: 'POST', headers: { 'X-Ai4s-Account':'1', 'Content-Type':'application/json' },
      body: JSON.stringify({ id: '903e0c3c-36d9-420d-af0d-35c00571313e', event: 'shown', kind: 'account', account: 'two' }),
    })
    const call = async (index: number, action?: string, id?: string) => {
      const response = await handler.fetch(request(index, action, id), peer)
      expect(response.status).toBe(200)
      return (await response.json()).value
    }
    try {
      expect(auth[0]).toBe(auth[1]); expect(auth[1]).toBe(auth[2])
      for (let i = 0; i < 3; i++) {
        const guest = { principal: { kind: 'guest' } }
        expect((await handler.fetch(request(i), guest)).status).toBe(403)
        expect((await handler.fetch(notice(i), guest)).status).toBe(403)
      }
      network.mockResolvedValueOnce(device())
      const [a,b,c] = await Promise.all([call(0,'start'),call(1,'start'),call(2,'start')])
      expect(a.pending.id).toBe(b.pending.id); expect(b.pending.id).toBe(c.pending.id)
      expect(network).toHaveBeenCalledTimes(1)
      await fibers[0].dispose()
      expect((await handler.fetch(request(0), peer)).status).toBe(404)
      now += 5000; network.mockResolvedValueOnce(Response.json(tokens('a')))
      expect((await call(1,'poll',a.pending.id)).status).toBe('signed_in')
      network.mockResolvedValueOnce(Response.json({ ok: true }))
      const states = await Promise.all([call(1),call(2)])
      expect(states.every(s => s.account.id === 'one')).toBe(true)
      expect(network).toHaveBeenCalledTimes(3) // device, exchange, one coalesced session check
      expect(JSON.stringify(states)).not.toContain('ai4s_at_')
      now += 850_000; network.mockResolvedValueOnce(Response.json(tokens('b')))
      expect(await Promise.all([auth[1]!.accessToken(), auth[2]!.accessToken()])).toEqual([tokens('b').access_token,tokens('b').access_token])
      expect(network).toHaveBeenCalledTimes(4)
      network.mockResolvedValueOnce(Response.json({ ok: true })).mockResolvedValueOnce(device())
      const switched = await call(2,'switch')
      expect(switched.status).toBe('pending'); expect(await auth[1]!.accessToken()).toBeUndefined()
      now += 5000; network.mockResolvedValueOnce(Response.json(tokens('c','two')))
      await call(1,'poll',switched.pending.id)
      expect((await auth[2]!.view()).account?.id).toBe('two')
      await fibers[1].dispose() // Fulltext remains independently usable
      network.mockResolvedValueOnce(Response.json({ credits: { total_available: 42 } }))
      expect((await call(2,'credits')).credits).toBe(42)
      network.mockResolvedValueOnce(new Response(null, { status: 204 }))
      expect((await handler.fetch(notice(2), peer)).status).toBe(204)
      expect(network.mock.calls.at(-1)?.[0]).toBe(origin + '/api/credits/plugin-notice')
      network.mockResolvedValueOnce(Response.json({ ok: true }))
      expect((await call(2,'logout')).status).toBe('signed_out')
      expect(await auth[2]!.accessToken()).toBeUndefined()
      expect(JSON.stringify(saved)).not.toContain('ai4s_')
      network.mockResolvedValueOnce(device())
      expect((await call(2,'start')).status).toBe('pending')
    } finally { for (const fiber of fibers) await fiber.dispose(); await connection.browserPeer.dispose(); await credentials.dispose() }
  })
})
it('never falls back to a differently billed legacy key after shared login expires', async () => {
  const legacy = vi.fn(async () => 'sk-user-legacy')
  const expired = { accessToken: async () => { throw new Error('LOGIN_EXPIRED') } }
  await expect(resolveAccountToken(expired as never, legacy)).rejects.toThrow('LOGIN_EXPIRED')
  expect(legacy).not.toHaveBeenCalled()
  expect(await resolveAccountToken(undefined,legacy)).toBe('sk-user-legacy')
})
