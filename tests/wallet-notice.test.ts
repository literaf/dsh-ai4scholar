import { afterEach, expect, it, vi } from 'vitest'
import { AccountAuth, registerWalletNotice } from '../src/account/host.js'
import { noticePaths } from '../src/account/wallet-notice.js'
import type { WalletSource } from '../src/account/wallet-links.js'

afterEach(() => vi.unstubAllGlobals())
const id = '903e0c3c-36d9-420d-af0d-35c00571313e'
function fixture(source: WalletSource, origin = 'https://ai4scholar.net') {
  let handler: ((request: Request) => Promise<Response>) | undefined
  const connection = { fetch: { register: (route: {path: string; fetch: typeof handler}) => {
    expect(route.path).toBe(noticePaths[source])
    handler = route.fetch
  } } }
  const ctx = { inject: (_deps: string[], setup: (child: unknown) => void) => setup({ get: () => connection }) }
  const auth = new AccountAuth(() => undefined, origin)
  const view = vi.spyOn(auth, 'view').mockResolvedValue({ available: true, status: 'signed_in', account: { id: 'active', email: 'hidden@test.invalid' } })
  const token = vi.spyOn(auth, 'accessToken').mockResolvedValue('auth-secret')
  const manual = vi.fn(async () => ({ source: 'shared', value: 'manual-secret' }))
  const network = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 204 }))
  vi.stubGlobal('fetch', network)
  registerWalletNotice(ctx as never, auth, source, manual)
  const send = (data: object, header = '1') => handler!(new Request('http://localhost' + noticePaths[source], {
    method: 'POST', headers: { 'X-Ai4s-Account': header }, body: JSON.stringify({ event: 'shown', id, ...data }),
  }))
  return { handler, view, token, manual, network, send }
}

it.each(['ai4scholar','plotfig','fulltext'] as const)('keeps %s notice identity host-side and fails closed on account change', async source => {
  const { network, send, token } = fixture(source)
  const viewer = { kind: 'account', account: 'active' }
  expect((await send(viewer, '0')).status).toBe(400)
  expect((await send({ ...viewer, source: 'other' })).status).toBe(400)
  expect((await send({ ...viewer, event: 'unknown' })).status).toBe(400)
  expect((await send({ ...viewer, account: 'previous' })).status).toBe(409)
  expect((await send({ kind: 'shared' })).status).toBe(409)
  expect(token).not.toHaveBeenCalled()
  expect(network).not.toHaveBeenCalled()
  expect((await send(viewer)).status).toBe(204)
  const [url, init] = network.mock.calls[0]!
  expect(url).toBe('https://ai4scholar.net/api/credits/plugin-notice')
  expect(init?.redirect).toBe('error')
  expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer auth-secret')
  expect(JSON.parse(String(init?.body))).toEqual({ source: 'dsh_'+source, event: 'shown', id })
  network.mockRejectedValueOnce(new Error('offline'))
  const failed = await send({ ...viewer, event: 'redeem' })
  expect(failed.status).toBe(503)
  expect(await failed.text()).toBe('')
  expect(network).toHaveBeenCalledTimes(2)
})
it('respects independent and legacy keys, and never redirects credentials from a custom deployment', async () => {
  expect(fixture('fulltext','https://custom.example').handler).toBeUndefined()
  const { send, view, network, token, manual } = fixture('fulltext')
  manual.mockResolvedValue({ source: 'own', value: 'own-secret' })
  expect((await send({kind:'account',account:'active'})).status).toBe(409)
  expect((await send({kind:'own'})).status).toBe(204)
  expect(new Headers(network.mock.calls[0]?.[1]?.headers).get('Authorization')).toBe('Bearer own-secret')
  view.mockResolvedValue({ available: true, status: 'signed_out' })
  manual.mockResolvedValue({ source: 'shared', value: 'legacy' })
  expect((await send({kind:'own'})).status).toBe(409)
  expect((await send({kind:'shared'})).status).toBe(204)
  expect(new Headers(network.mock.calls[1]?.[1]?.headers).get('Authorization')).toBe('Bearer legacy')
  expect(token).not.toHaveBeenCalled()
})
