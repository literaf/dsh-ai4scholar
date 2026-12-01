import { afterEach, describe, expect, it, vi } from 'vitest'
import { applyZoteroRoute } from '../src/zotero-route.js'
import { mkdtemp, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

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
  it('continues a collection listing when the server caps the page below the requested limit', async () => {
    const { route } = routeFixture()
    const fetch = vi.fn(async (input: RequestInfo | URL) => {
      const start = new URL(String(input)).searchParams.get('start')
      return Response.json(start === '0'
        ? [{ key: 'ROOT0001', data: { name: 'First' } }, { key: 'ROOT0002', data: { name: 'Second' } }]
        : [{ key: 'ROOT0003', data: { name: 'Third' } }], { headers: { 'total-results': '3' } })
    })
    vi.stubGlobal('fetch', fetch)
    const response = await route.fetch(new Request('http://dsh.local/api/ai4scholar/zotero?action=collections'))
    const result = await response.json()
    expect(result.value).toHaveLength(3)
    expect(fetch).toHaveBeenCalledTimes(2)
    expect(new URL(String(fetch.mock.calls[1]![0])).searchParams.get('start')).toBe('2')
  })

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

  it('returns normalized items with best-attachment information in one request', async () => {
    const { route } = routeFixture()
    const fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.includes('/children')) {
        return new Response(JSON.stringify([{ key: 'PDF00001', data: { itemType: 'attachment', filename: 'paper.pdf', contentType: 'application/pdf' } }]), { headers: { 'total-results': '1' } })
      }
      return new Response(JSON.stringify([{ key: 'ITEM0001', links: { attachment: { attachmentType: 'application/pdf' } }, meta: { numChildren: 1, parsedDate: '2024-03-01' }, data: {
        itemType: 'journalArticle', title: 'A local paper', creators: [{ firstName: 'Ada', lastName: 'Lovelace' }], publicationTitle: 'Journal', DOI: '10.1000/example', tags: [{ tag: 'to-read' }],
      } }]), { headers: { 'total-results': '1' } })
    })
    vi.stubGlobal('fetch', fetch)

    const response = await route.fetch(new Request('http://dsh.local/api/ai4scholar/zotero?action=items&limit=40&offset=0'))
    await expect(response.json()).resolves.toMatchObject({
      ok: true,
      value: { total: 1, items: [{ key: 'ITEM0001', title: 'A local paper', year: '2024', hasPdf: true, tags: ['to-read'] }] },
    })
    expect(fetch).toHaveBeenCalledTimes(1)
    // Zotero's negative itemType scope can re-include children even on /top.
    const listUrl = new URL(String(fetch.mock.calls[0]?.[0]))
    expect(listUrl.pathname).toBe('/api/users/0/items/top')
    expect(listUrl.searchParams.has('itemType')).toBe(false)
  })

  it('reports a disconnected Zotero instance without exposing a stack', async () => {
    const { route } = routeFixture()
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('connection refused') }))

    const response = await route.fetch(new Request('http://dsh.local/api/ai4scholar/zotero?action=status'))
    await expect(response.json()).resolves.toMatchObject({ ok: true, value: { connected: false, message: 'connection refused' } })
  })

  it('returns notes, PDF annotations and extracted full text for an item', async () => {
    const { route } = routeFixture()
    const fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.endsWith('/items/ITEM0001')) return new Response(JSON.stringify({
        key: 'ITEM0001', version: 7, meta: { parsedDate: '2024-03-01', numChildren: 2 }, data: {
          itemType: 'journalArticle', title: 'A local paper', creators: [{ name: 'Ada Lovelace' }], collections: ['ROOT0001'],
        },
      }), { headers: { 'content-type': 'application/json' } })
      if (url.includes('/items/ITEM0001/children')) return new Response(JSON.stringify([
        { key: 'PDF00001', version: 8, data: { itemType: 'attachment', filename: 'paper.pdf', contentType: 'application/pdf' } },
        { key: 'NOTE0001', version: 9, data: { itemType: 'note', parentItem: 'ITEM0001', note: '<p>Read this result.</p>' } },
      ]), { headers: { 'content-type': 'application/json' } })
      if (url.includes('/items/PDF00001/children')) return new Response(JSON.stringify([
        { key: 'ANN00001', version: 10, data: { itemType: 'annotation', annotationType: 'highlight', annotationText: 'Important result', annotationPageLabel: '4', annotationSortIndex: '00004|000000|00000' } },
      ]), { headers: { 'content-type': 'application/json' } })
      if (url.includes('/items/PDF00001/fulltext')) return new Response(JSON.stringify({ content: 'Extracted paper text', indexedPages: 5, indexedChars: 20 }), { headers: { 'content-type': 'application/json' } })
      throw new Error(`unexpected URL ${url}`)
    })
    vi.stubGlobal('fetch', fetch)

    const response = await route.fetch(new Request('http://dsh.local/api/ai4scholar/zotero?action=item&key=ITEM0001'))
    await expect(response.json()).resolves.toMatchObject({
      ok: true,
      value: {
        notes: [{ key: 'NOTE0001', note: '<p>Read this result.</p>', parentItem: 'ITEM0001' }],
        annotations: [{ key: 'ANN00001', text: 'Important result', pageLabel: '4', attachmentKey: 'PDF00001' }],
        fulltext: { attachmentKey: 'PDF00001', content: 'Extracted paper text', indexedPages: 5 },
      },
    })
  })

  it('reuses a remembered grant and sends Zotero optimistic-concurrency headers', async () => {
    const { route } = routeFixture()
    const requests: Request[] = []
    const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const request = new Request(input, init)
      requests.push(request)
      const url = request.url
      if (url.includes('/local/authorize')) return new Response(JSON.stringify({ key: 'write-key', remember: true }), { headers: { 'content-type': 'application/json' } })
      if (url.includes('/users/0/items?limit=1')) return new Response('[]', { headers: { 'zotero-server-id': 'server-1', 'content-type': 'application/json' } })
      if (request.method === 'POST' && url.endsWith('/users/0/items')) return new Response(JSON.stringify({ successful: { '0': { key: 'NOTE0001' } } }), { headers: { 'last-modified-version': '11', 'content-type': 'application/json' } })
      if (request.method === 'PATCH') return new Response(null, { status: 204, headers: { 'last-modified-version': '12' } })
      throw new Error(`unexpected request ${request.method} ${url}`)
    })
    vi.stubGlobal('fetch', fetch)

    const auth = await route.fetch(new Request('http://dsh.local/api/ai4scholar/zotero?action=authorize', { method: 'POST', body: '{}' }))
    await expect(auth.json()).resolves.toMatchObject({ ok: true, value: { authorized: true, remember: true } })
    const create = await route.fetch(new Request('http://dsh.local/api/ai4scholar/zotero?action=create-note', { method: 'POST', body: JSON.stringify({ parentItem: 'ITEM0001', note: 'A note' }) }))
    await expect(create.json()).resolves.toMatchObject({ ok: true, value: { committed: true } })
    const update = await route.fetch(new Request('http://dsh.local/api/ai4scholar/zotero?action=update-tags', { method: 'PATCH', body: JSON.stringify({ key: 'ITEM0001', version: 7, tags: ['keep', 'review'] }) }))
    await expect(update.json()).resolves.toMatchObject({ ok: true, value: { committed: true, key: 'ITEM0001', tags: ['keep', 'review'] } })
    const patchRequest = requests.find((request) => request.method === 'PATCH')
    expect(patchRequest?.headers.get('Zotero-Server-ID')).toBe('server-1')
    expect(patchRequest?.headers.get('Zotero-API-Key')).toBe('write-key')
    expect(patchRequest?.headers.get('If-Unmodified-Since-Version')).toBe('7')
    await expect(patchRequest?.json()).resolves.toEqual({ tags: [{ tag: 'keep' }, { tag: 'review' }] })
    const createRequest = requests.find((request) => request.method === 'POST' && request.url.endsWith('/users/0/items'))
    expect(createRequest?.headers.get('Zotero-Write-Token')).toMatch(/^[A-Za-z0-9]{5,32}$/u)
    await expect(createRequest?.json()).resolves.toEqual([{ itemType: 'note', parentItem: 'ITEM0001', note: 'A note' }])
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

  it.each([204, 412])('consumes a one-time grant after a write returns %s', async (status) => {
    const { route } = routeFixture()
    const upstream = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input).includes('/local/authorize')) return Response.json({ key: 'one-time', remember: false })
      if (init?.method === 'PATCH') return new Response(null, { status })
      return new Response('[]', { headers: { 'zotero-server-id': 'server-1' } })
    })
    vi.stubGlobal('fetch', upstream)
    await route.fetch(new Request('http://dsh.local/?action=authorize', { method: 'POST' }))
    const update = () => route.fetch(new Request('http://dsh.local/?action=update-tags', { method: 'PATCH', body: JSON.stringify({ key: 'ITEM0001', version: 1, tags: [] }) }))
    expect((await update()).status).toBe(status === 204 ? 200 : 409)
    const state = await route.fetch(new Request('http://dsh.local/?action=status'))
    await expect(state.json()).resolves.toMatchObject({ value: { writeAuthorized: false } })
    expect((await update()).status).toBe(403)
    expect(upstream.mock.calls.filter(([, init]) => init?.method === 'PATCH')).toHaveLength(1)
  })

  it('does not claim a batch write succeeded when Zotero returns HTTP 200 with a failed item', async () => {
    const { route } = routeFixture()
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input).includes('/local/authorize')) return Response.json({ key: 'one-time', remember: false })
      if (init?.method === 'POST') return Response.json({ successful: {}, failed: { '0': { code: 400, message: 'Invalid parent' } } })
      return new Response('[]', { headers: { 'zotero-server-id': 'server-1' } })
    }))
    await route.fetch(new Request('http://dsh.local/?action=authorize', { method: 'POST' }))
    const result = await route.fetch(new Request('http://dsh.local/?action=create-note', { method: 'POST', body: JSON.stringify({ parentItem: 'ITEM0001', note: 'test' }) }))
    await expect(result.json()).resolves.toMatchObject({ ok: false, code: 'ZOTERO_WRITE_FAILED' })
  })

  it('reserves a one-time grant for only one concurrent mutation', async () => {
    const { route } = routeFixture()
    const upstream = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input).includes('/local/authorize')) return Response.json({ key: 'one-time', remember: false })
      if (init?.method === 'PATCH') return new Response(null, { status: 204 })
      return new Response('[]', { headers: { 'zotero-server-id': 'server-1' } })
    })
    vi.stubGlobal('fetch', upstream)
    await route.fetch(new Request('http://dsh.local/?action=authorize', { method: 'POST' }))
    const update = () => route.fetch(new Request('http://dsh.local/?action=update-tags', { method: 'PATCH', body: JSON.stringify({ key: 'ITEM0001', version: 1, tags: [] }) }))
    const responses = await Promise.all([update(), update()])
    expect(responses.map(response => response.status).sort()).toEqual([200, 403])
    expect(upstream.mock.calls.filter(([, init]) => init?.method === 'PATCH')).toHaveLength(1)
  })

  it.each(['stored', 'linked'])('reads a %s PDF returned as a local file redirect', async (kind) => {
    const directory = await mkdtemp(join(tmpdir(), 'ai4s-pdf-'))
    try {
      const path = join(directory, 'paper with spaces.pdf')
      await writeFile(path, '%PDF-1.7\nfixture')
      const location = pathToFileURL(path).href
      const { route } = routeFixture()
      vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => String(input).endsWith('/file')
        ? new Response(null, { status: 302, headers: { location } })
        : Response.json({ key: 'PDF00001', data: { itemType: 'attachment', contentType: 'application/pdf', ...(kind === 'stored' ? { filename: 'paper with spaces.pdf' } : { path }) } })))
      const response = await route.fetch(new Request('http://dsh.local/?action=file&key=PDF00001'))
      expect(response.status).toBe(200)
      expect(response.headers.get('content-type')).toBe('application/pdf')
      expect(await response.text()).toBe('%PDF-1.7\nfixture')
    } finally { await rm(directory, { recursive: true, force: true }) }
  })

  it.each(['https://example.com/paper.pdf', 'file://remote/paper.pdf', 'file:///tmp/wrong.pdf'])('rejects an unbound PDF location %s', async (location) => {
    const { route } = routeFixture()
    const upstream = vi.fn(async (input: RequestInfo | URL) => String(input).endsWith('/file')
      ? new Response(null, { status: 302, headers: { location } })
      : Response.json({ key: 'PDF00001', data: { itemType: 'attachment', contentType: 'application/pdf', filename: 'paper.pdf' } }))
    vi.stubGlobal('fetch', upstream)
    expect((await route.fetch(new Request('http://dsh.local/?action=file&key=PDF00001'))).status).toBe(502)
    expect(upstream).toHaveBeenCalledTimes(2)
  })
})
