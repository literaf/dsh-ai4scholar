import { afterEach, describe, expect, it, vi } from 'vitest'
import { applyZoteroRoute } from '../src/zotero-route.js'
import { importPaper, samePaper } from '../src/zotero-import.js'

const paper = { kind: 'paper', source: 'semantic-scholar', id: 's2-id', title: 'Memory and learning', authors: ['Ada Lovelace'], year: 2024, doi: 'https://doi.org/10.1000/EXAMPLE', abstract: 'A finding' }
afterEach(() => vi.unstubAllGlobals())
function fixture(options: { existing?: boolean; fail?: boolean; remember?: boolean } = {}) {
  let route!: { fetch(request: Request): Promise<Response> }
  applyZoteroRoute({ inject: (_: unknown, fn: (ctx: unknown) => void) => fn({ get: () => ({ fetch: { register: (value: typeof route) => { route = value } } }) }) } as never)
  const writes: unknown[] = []
  let stored = options.existing ?? false
  vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input))
    if (url.pathname.endsWith('/local/authorize')) return Response.json({ key: 'test-grant', remember: options.remember ?? true })
    if (url.pathname.endsWith('/collections/COLL0001')) return Response.json({ key: 'COLL0001' })
    if (url.pathname.endsWith('/items/top')) return Response.json(stored ? [{ key: 'PAPER001', data: { itemType: 'journalArticle', title: paper.title, DOI: '10.1000/example' } }] : [])
    if (init?.method === 'POST' && url.pathname.endsWith('/items')) {
      writes.push(JSON.parse(String(init.body)))
      if (options.fail) return Response.json({ successful: {}, failed: { '0': { message: 'Invalid item' } } })
      stored = true
      return Response.json({ successful: { '0': { key: 'PAPER001' } } })
    }
    return new Response('[]', { headers: { 'zotero-server-id': 'test-server' } })
  }))
  const call = async (action: string, body: unknown = {}) => {
    const response = await route.fetch(new Request(`http://dsh.local/?action=${action}`, { method: 'POST', body: JSON.stringify(body) }))
    return { status: response.status, body: await response.json() as any }
  }
  return { call, writes }
}
describe('search result intake', () => {
  it('checks existing papers before any authorization or mutation', async () => {
    const { call, writes } = fixture({ existing: true })
    expect((await call('match-paper', { paper })).body.value.items).toEqual([{ key: 'PAPER001', title: paper.title }])
    expect(writes).toEqual([])
  })
  it('requires authorization, preserves metadata and saves to the selected collection', async () => {
    const { call, writes } = fixture()
    expect((await call('save-paper', { paper })).status).toBe(403)
    await call('authorize')
    expect((await call('save-paper', { paper, collection: 'COLL0001' })).body.value).toEqual({ kind: 'created', key: 'PAPER001' })
    expect(writes).toEqual([[expect.objectContaining({ title: paper.title, DOI: '10.1000/example', creators: [{ creatorType: 'author', name: 'Ada Lovelace' }], collections: ['COLL0001'], abstractNote: 'A finding' })]])
  })
  it('serializes duplicate checks with commits across concurrent saves', async () => {
    const { call, writes } = fixture()
    await call('authorize')
    const results = await Promise.all([call('save-paper', { paper }), call('save-paper', { paper })])
    expect(results.map(result => result.body.value.kind)).toEqual(['created', 'existing'])
    expect(writes).toHaveLength(1)
  })
  it('reports failed batch entries as errors and consumes one-time grants', async () => {
    const { call, writes } = fixture({ fail: true, remember: false })
    await call('authorize')
    expect((await call('save-paper', { paper })).status).toBe(502)
    expect((await call('save-paper', { paper })).status).toBe(403)
    expect(writes).toHaveLength(1)
  })
  it('rejects unsafe metadata and does not conflate different DOI editions', () => {
    expect(() => importPaper({ ...paper, url: 'javascript:alert(1)' })).toThrow('HTTP')
    expect(() => importPaper({ ...paper, kind: 'snippet' })).toThrow('complete paper')
    expect(samePaper({ key: 'PAPER001', data: { DOI: '10.1000/other', title: paper.title, date: '2024', creators: [{ name: paper.authors[0]! }] } }, importPaper(paper))).toBe(false)
    expect(samePaper({ key: 'PAPER001', data: { title: paper.title, date: '2024', creators: [{ firstName: 'Ada', lastName: 'Lovelace' }] } }, importPaper({ ...paper, doi: undefined }))).toBe(true)
  })
})
