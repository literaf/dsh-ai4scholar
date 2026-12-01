import { afterEach, describe, expect, it, vi } from 'vitest'
import { validateJsonSchemaValue, type ObjectJsonSchema } from '@deepseek-ai/dsh-tools'
import { mount, runContext } from './helpers.js'

afterEach(() => vi.unstubAllGlobals())

function fixture(fulltext = true, note = '<p>Memory result</p>') {
  const fetcher = vi.fn(async (input: RequestInfo | URL) => {
    const url = new URL(String(input))
    if (url.pathname.endsWith('/collections')) return Response.json([{ key: 'COLL0001', data: { name: 'Memory' } }])
    if (url.pathname.endsWith('/items/top')) return Response.json([{ key: 'PAPER001', links: { attachment: { attachmentType: 'application/pdf' } }, data: { title: 'Memory', itemType: 'journalArticle' } }], { headers: { 'total-results': '40' } })
    if (url.pathname.endsWith('/PAPER001')) return Response.json({ key: 'PAPER001', data: { title: 'Memory', itemType: 'journalArticle', abstractNote: 'A memory experiment' } })
    if (url.pathname.endsWith('/MISSING1')) return new Response('Not found', { status: 404 })
    if (url.pathname.endsWith('/PAPER001/children')) return Response.json([
      { key: 'PDF00001', data: { itemType: 'attachment', contentType: 'application/pdf' } },
      { key: 'NOTE0001', data: { itemType: 'note', note } },
    ])
    if (url.pathname.endsWith('/PDF00001/children')) return Response.json([{ key: 'ANNOT001', data: { itemType: 'annotation', annotationText: 'Memory result', annotationComment: 'Memory interpretation', annotationPageLabel: 'iv', annotationType: 'highlight' } }])
    if (url.pathname.endsWith('/PDF00001/fulltext')) return fulltext ? Response.json({ content: 'Memory test data. '.repeat(300) }) : new Response('No index', { status: 404 })
    throw new Error(`Unexpected ${url.pathname}`)
  })
  vi.stubGlobal('fetch', fetcher)
  const host = mount({}, { apiKey: undefined })
  const run = async (name: string, args: Record<string, unknown>) => {
    const tool = host.tools.get(`ai4s_zotero_${name}`)!
    const value = await tool.execute(args, runContext())
    expect(validateJsonSchemaValue(tool.output!.schema as ObjectJsonSchema, value, '')).toEqual([])
    return value as Record<string, any>
  }
  return { run, fetcher }
}

describe('native local Zotero tools', () => {
  it('browses and searches without an account or per-item attachment requests', async () => {
    const { run, fetcher } = fixture()
    expect((await run('browse', {})).collections[0].name).toBe('Memory')
    fetcher.mockClear()
    const value = await run('search', { query: 'memory', collection: 'COLL0001', limit: 10 })
    expect(value.items[0]).toMatchObject({ key: 'PAPER001', hasPdf: true })
    expect(fetcher).toHaveBeenCalledTimes(1)
    expect(new URL(String(fetcher.mock.calls[0]![0])).pathname).toContain('/collections/COLL0001/items/top')
    expect(new URL(String(fetcher.mock.calls.at(-1)![0])).searchParams.get('qmode')).toBe('titleCreatorYear')
    expect(fetcher.mock.calls.filter(([url]) => String(url).includes('/children'))).toHaveLength(0)
  })
  it('reports per-item failures without losing available notes and annotations', async () => {
    const { run } = fixture()
    const result = await run('get_items', { keys: ['PAPER001', 'MISSING1'] })
    expect(result.items[0].notes[0].text).toBe('Memory result')
    expect(result.items[0].annotations[0].pageLabel).toBe('iv')
    expect(result.items[1].error).toContain('404')
    expect(result.items[0]).not.toHaveProperty('fulltext')
  })
  it('returns bounded text with continuation and rejects foreign attachments', async () => {
    const { run } = fixture()
    const first = await run('read', { key: 'PAPER001', max_chars: 1200 })
    const second = await run('read', { key: 'PAPER001', max_chars: 1200, offset: first.nextOffset })
    expect(first.text).toHaveLength(1200)
    expect(second.offset).toBe(1200)
    await expect(run('read', { key: 'PAPER001', attachment_key: 'FOREIGN1' })).rejects.toThrow('does not belong')
    await expect(run('search', { limit: -1 })).rejects.toThrow('integer')
    await expect(run('get_items', { keys: ['../items'] })).rejects.toThrow('valid')
  })
  it('bounds metadata evidence and explicitly marks truncated notes', async () => {
    const { run } = fixture(true, `<p>${'a'.repeat(20000)}</p>`)
    const result = await run('get_items', { keys: ['PAPER001'] })
    expect(result.items[0].truncated).toBe(true)
    expect(result.items[0].abstract.length + result.items[0].notes[0].text.length).toBe(6000)
  })
  it('keeps annotation evidence usable when no PDF index is available', async () => {
    const { run } = fixture(false)
    const result = await run('read', { key: 'PAPER001', query: 'memory' })
    expect(result.mode).toBe('evidence')
    expect(result.warnings.join(' ')).toContain('Full text unavailable')
    expect(result.passages.find((row: any) => row.kind === 'annotation')).toMatchObject({ sourceKey: 'ANNOT001', attachmentKey: 'PDF00001', pageLabel: 'iv' })
    expect(result.passages.filter((row: any) => row.kind === 'annotation').map((row: any) => row.field)).toEqual(['text', 'comment'])
    expect(result.passages.filter((row: any) => row.kind !== 'annotation').every((row: any) => row.pageLabel === undefined)).toBe(true)
    expect((await run('read', { key: 'PAPER001' })).mode).toBe('unavailable')
  })
  it('does not mask cancelled reads as partial successes', async () => {
    fixture()
    const controller = new AbortController(); controller.abort()
    vi.stubGlobal('fetch', vi.fn(async () => { controller.signal.throwIfAborted() }))
    const tool = mount().tools.get('ai4s_zotero_get_items')!
    await expect(tool.execute({ keys: ['PAPER001'] }, runContext(controller.signal))).rejects.toThrow()
  })
})
