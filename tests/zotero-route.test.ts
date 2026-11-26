import { afterEach, describe, expect, it, vi } from 'vitest'
import { applyZoteroRoute } from '../src/zotero-route.js'

type Route = { fetch(request: Request): Promise<Response> }

function routeFixture() {
  let route: Route | undefined
  const register = vi.fn((definition: Route) => {
    route = definition
    return async () => {}
  })
  const ctx = {
    inject(_names: string[], callback: (child: unknown) => void) {
      callback({ get: (name: string) => name === 'connection' ? { fetch: { register } } : undefined })
    },
  }
  applyZoteroRoute(ctx as never)
  if (!route) throw new Error('route was not registered')
  return { route, register }
}

afterEach(() => vi.unstubAllGlobals())

describe('standalone Zotero route', () => {
  it('normalizes collections and keeps the parent relationship', async () => {
    const { route } = routeFixture()
    const fetch = vi.fn(async () => new Response(JSON.stringify([
      { key: 'ROOT0001', meta: { numItems: 4 }, data: { name: 'Reviews', parentCollection: false } },
      { key: 'CHILD001', meta: { numItems: 2 }, data: { name: 'Methods', parentCollection: 'ROOT0001' } },
    ]), { headers: { 'content-type': 'application/json' } }))
    vi.stubGlobal('fetch', fetch)

    const response = await route.fetch(new Request('http://dsh.local/api/ai4scholar/zotero?action=collections'))
    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toMatchObject({
      ok: true,
      value: [
      { key: 'ROOT0001', name: 'Reviews', itemCount: 4 },
        { key: 'CHILD001', name: 'Methods', parentKey: 'ROOT0001', itemCount: 2 },
      ],
    })
    expect(fetch).toHaveBeenCalledWith(expect.stringContaining('/api/users/0/collections?'), expect.objectContaining({ headers: expect.any(Object) }))
  })

  it('returns normalized items with child PDF information', async () => {
    const { route } = routeFixture()
    const fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.includes('/children')) {
        return new Response(JSON.stringify([{ key: 'PDF00001', data: { itemType: 'attachment', filename: 'paper.pdf', contentType: 'application/pdf' } }]), { headers: { 'total-results': '1' } })
      }
      return new Response(JSON.stringify([{ key: 'ITEM0001', meta: { numChildren: 1, parsedDate: '2024-03-01' }, data: {
        itemType: 'journalArticle', title: 'A local paper', creators: [{ firstName: 'Ada', lastName: 'Lovelace' }], publicationTitle: 'Journal', DOI: '10.1000/example', tags: [{ tag: 'to-read' }],
      } }]), { headers: { 'total-results': '1' } })
    })
    vi.stubGlobal('fetch', fetch)

    const response = await route.fetch(new Request('http://dsh.local/api/ai4scholar/zotero?action=items&limit=40&offset=0'))
    await expect(response.json()).resolves.toMatchObject({
      ok: true,
      value: { total: 1, items: [{ key: 'ITEM0001', title: 'A local paper', year: '2024', hasPdf: true, tags: ['to-read'] }] },
    })
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('reports a disconnected Zotero instance without exposing a stack', async () => {
    const { route } = routeFixture()
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('connection refused') }))

    const response = await route.fetch(new Request('http://dsh.local/api/ai4scholar/zotero?action=status'))
    await expect(response.json()).resolves.toMatchObject({ ok: true, value: { connected: false, message: 'connection refused' } })
  })

  it('streams an attachment through the authenticated host route', async () => {
    const { route } = routeFixture()
    const fetch = vi.fn(async () => new Response('pdf-bytes', {
      headers: { 'content-type': 'application/pdf', 'content-length': '9' },
    }))
    vi.stubGlobal('fetch', fetch)

    const response = await route.fetch(new Request('http://dsh.local/api/ai4scholar/zotero?action=file&key=PDF00001'))

    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toBe('application/pdf')
    await expect(response.text()).resolves.toBe('pdf-bytes')
    expect(fetch).toHaveBeenCalledWith(expect.stringContaining('/api/users/0/items/PDF00001/file'), expect.objectContaining({ headers: expect.any(Object) }))
  })
})
