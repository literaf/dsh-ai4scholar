import { afterEach, describe, expect, it, vi } from 'vitest'
import { ZoteroLibraryController } from '../src/client/zotero-controller.js'
import type { ZoteroItemDetail, ZoteroItemSummary, ZoteroItemsResult } from '../src/shared/zotero.js'
type Fetcher = ConstructorParameters<typeof ZoteroLibraryController>[0]
afterEach(() => vi.unstubAllGlobals())

const detail: ZoteroItemDetail = {
  key: 'ITEM0001',
  title: 'A local paper',
  creators: ['Ada Lovelace'],
  year: '2024',
  itemType: 'journalArticle',
  venue: 'Journal',
  doi: '10.1000/example',
  tags: ['to-read'],
  childCount: 1,
  hasPdf: true,
  collections: ['ROOT0001'],
  attachments: [{ key: 'PDF00001', title: 'paper.pdf', filename: 'paper.pdf', contentType: 'application/pdf', isPdf: true }],
  notes: [],
  annotations: [],
}

describe('Zotero library controller', () => {
  it('stops at the classified status while Zotero is closed and reloads once it answers', async () => {
    const calls: string[] = []
    let running = false
    const fetcher: Fetcher = async <T>(action: string): Promise<T> => {
      calls.push(action)
      if (action === 'status') return (running ? { connected: true } : { connected: false, reason: 'not-running', message: 'fetch failed' }) as T
      if (action === 'collections') return [] as T
      if (action === 'items') return { items: [detail], total: 1, offset: 0, limit: 40 } as T
      return detail as T
    }
    const controller = new ZoteroLibraryController(fetcher)
    await controller.attach()
    // The raw "fetch failed" is replaced by the reason; no library calls repeat it.
    expect(controller.store.getSnapshot()).toMatchObject({ status: 'error', error: '', connection: { reason: 'not-running' } })
    expect(calls).toEqual(['status'])
    await controller.reconnect()
    expect(calls).toEqual(['status', 'status'])
    running = true
    await controller.reconnect()
    expect(controller.store.getSnapshot()).toMatchObject({ status: 'ready', total: 1, connection: { connected: true } })
    // Once connected, the probe is a no-op.
    const before = calls.length
    await controller.reconnect()
    expect(calls).toHaveLength(before)
  })

  it.each([true, false])('refreshes write authorization after a mutation (success=%s)', async (success) => {
    let consumed = false
    const fetcher: Fetcher = async <T>(action: string): Promise<T> => {
      if (action === 'status') return { connected: true, writeAuthorized: !consumed } as T
      if (action === 'collections') return [] as T
      if (action === 'items') return { items: [detail], total: 1, offset: 0, limit: 40 } as T
      return detail as T
    }
    vi.stubGlobal('fetch', vi.fn(async () => {
      consumed = true
      return Response.json(success ? { ok: true, value: { committed: true } } : { ok: false, error: 'Refresh before retrying' })
    }))
    const controller = new ZoteroLibraryController(fetcher)
    await controller.attach()
    expect(controller.store.getSnapshot().connection.writeAuthorized).toBe(true)
    const write = controller.updateTags(detail.key, 1, [])
    if (success) await write
    else await expect(write).rejects.toThrow('Refresh before retrying')
    expect(controller.store.getSnapshot().connection.writeAuthorized).toBe(false)
  })
  it('loads without opening details and refreshes only an explicitly selected paper', async () => {
    const calls: string[] = []
    const fetcher: Fetcher = async <T>(action: string): Promise<T> => {
      calls.push(action)
      if (action === 'status') return { connected: true } as T
      if (action === 'collections') return [{ key: 'ROOT0001', name: 'Reviews', itemCount: 1 }] as T
      if (action === 'items') return { items: [{ ...detail, abstract: 'Evidence' }], total: 1, offset: 0, limit: 40 } as ZoteroItemsResult as T
      return detail as T
    }
    const controller = new ZoteroLibraryController(fetcher)

    await controller.attach()

    expect(controller.store.getSnapshot()).toMatchObject({ status: 'ready', connection: { connected: true }, collections: [{ key: 'ROOT0001' }], selectedKey: '', detail: undefined })
    expect(calls).toEqual(['status', 'collections', 'items'])
    await controller.selectItem(detail.key, true)
    expect(controller.store.getSnapshot()).toMatchObject({ selectedKey: detail.key, detail, recentItems: [detail] })
    expect(calls).toEqual(['status', 'collections', 'items', 'item'])
    await controller.refresh()
    expect(controller.store.getSnapshot().selectedKey).toBe(detail.key)
    controller.clearSelection()
    calls.length = 0
    await controller.refresh()
    expect(calls).toEqual(['status', 'collections', 'items'])
    expect(controller.store.getSnapshot()).toMatchObject({ selectedKey: '', detail: undefined, detailLoading: false })
  })

  it('does not reopen details when a closed request finishes late', async () => {
    let resolveDetail!: (value: ZoteroItemDetail) => void
    let signal: AbortSignal | undefined
    const pending = new Promise<ZoteroItemDetail>(resolve => { resolveDetail = resolve })
    const controller = new ZoteroLibraryController(async <T>(_action: string, _query: unknown, requestSignal: AbortSignal): Promise<T> => {
      signal = requestSignal
      return await pending as T
    })
    const selection = controller.selectItem(detail.key, true)
    expect(controller.store.getSnapshot().detailLoading).toBe(true)
    controller.clearSelection()
    expect(signal?.aborted).toBe(true)
    resolveDetail(detail)
    await selection
    expect(controller.store.getSnapshot()).toMatchObject({ selectedKey: '', detail: undefined, detailLoading: false, recentItems: [] })
  })

  it('refreshes the list when a collection or search changes', async () => {
    const calls: Array<[string, Record<string, string | number | undefined>]> = []
    const fetcher: Fetcher = async <T>(action: string, query: Record<string, string | number | undefined>): Promise<T> => {
      calls.push([action, query])
      if (action === 'status') return { connected: true } as T
      if (action === 'collections') return [] as T
      if (action === 'items') return { items: [], total: 0, offset: query.offset, limit: query.limit } as T
      return detail as T
    }
    const controller = new ZoteroLibraryController(fetcher)
    await controller.attach()
    await controller.selectCollection('ROOT0001')
    await controller.search('methods')

    expect(calls.filter(([action]) => action === 'items').map(([, query]) => query)).toEqual([
      expect.objectContaining({ collection: undefined, q: undefined }),
      expect.objectContaining({ collection: 'ROOT0001', q: undefined }),
      expect.objectContaining({ collection: 'ROOT0001', q: 'methods' }),
    ])
  })

  it('loads extracted text when the reader switches PDF attachments', async () => {
    const fetcher: Fetcher = async <T>(action: string, query: Record<string, string | number | undefined>): Promise<T> => {
      if (action === 'status') return { connected: true } as T
      if (action === 'collections') return [] as T
      if (action === 'items') {
        const item: ZoteroItemSummary = { key: detail.key, title: detail.title, creators: detail.creators, ...(detail.year ? { year: detail.year } : {}), itemType: detail.itemType, ...(detail.venue ? { venue: detail.venue } : {}), ...(detail.doi ? { doi: detail.doi } : {}), tags: detail.tags, childCount: detail.childCount, hasPdf: true, abstract: 'Evidence' }
        return { items: [item], total: 1, offset: 0, limit: 40 } as ZoteroItemsResult as T
      }
      if (action === 'item') return { ...detail, attachments: [{ ...detail.attachments[0]!, key: 'PDF00001' }, { ...detail.attachments[0]!, key: 'PDF00002' }] } as T
      if (action === 'fulltext') return { attachmentKey: query.key, content: `Text for ${query.key}` } as T
      return detail as T
    }
    const controller = new ZoteroLibraryController(fetcher)
    await controller.attach()
    await controller.selectItem(detail.key)
    await controller.loadFulltext('PDF00002')
    expect(controller.store.getSnapshot().detail?.fulltext).toEqual({ attachmentKey: 'PDF00002', content: 'Text for PDF00002' })
  })
})
