import { describe, expect, it, vi } from 'vitest'
import { readingState, withReadingState } from '../src/shared/zotero-reading.js'
import { ZoteroLibraryController } from '../src/client/zotero-controller.js'
import { listItems } from '../src/zotero-library.js'

describe('reading status', () => {
  it('resolves legacy unread and conflicting tags consistently', () => {
    expect(readingState([])).toBe('unread')
    expect(readingState(['/unread'])).toBe('unread')
    expect(readingState(['/unread', '/reading'])).toBe('reading')
    expect(readingState(['/unread', '/reading', '/read'])).toBe('read')
    expect(withReadingState(['biology', '/read', '/reading', '/unread', 'read'], 'unread')).toEqual(['biology', 'read', '/unread'])
  })
  it('filters across source pages before paginating and excludes child records', async () => {
    const row = (key: string, tags: string[], itemType = 'journalArticle') => ({ key, data: { title: key, tags: tags.map(tag => ({ tag })), itemType } })
    const fetch = vi.fn(async (_input: RequestInfo | URL) => {
      const url = new URL(String(_input))
      expect(url.searchParams.has('tag')).toBe(false)
      expect(url.searchParams.get('q')).toBe('bird')
      expect(url.pathname).toBe('/api/users/0/collections/COLL0001/items/top')
      const rows = url.searchParams.get('start') === '0'
        ? [row('PAPER001', ['/read']), row('PAPER002', ['/reading']), row('ATTACH01', [], 'attachment')]
        : [row('PAPER003', []), row('PAPER004', ['/unread'])]
      return new Response(JSON.stringify(rows), { headers: { 'Total-Results': '5' } })
    })
    vi.stubGlobal('fetch', fetch)
    try {
      const result = await listItems(new URL('http://127.0.0.1:23119/api'), new URLSearchParams({ reading: 'unread', q: 'bird', collection: 'COLL0001', offset: '1', limit: '1' }), new AbortController().signal)
      expect(result.total).toBe(2)
      expect(result.items.map(item => item.key)).toEqual(['PAPER004'])
      expect(fetch).toHaveBeenCalledTimes(2)
    } finally { vi.unstubAllGlobals() }
  })
  it('resets the page for a new status and preserves it in subsequent searches', async () => {
    const fetcher = vi.fn(async (action: string, query: Record<string, unknown>) => action === 'status' ? { connected: true } : action === 'collections' ? [] : { items: [], total: 0, offset: query.offset, limit: 40 })
    const controller = new ZoteroLibraryController(fetcher as never)
    await controller.attach()
    await controller.filterReading('read')
    await controller.search('bird')
    expect(fetcher).toHaveBeenLastCalledWith('items', expect.objectContaining({ reading: 'read', q: 'bird', offset: 0 }), expect.any(AbortSignal))
    controller.dispose()
  })
  it('does not change tags or optimistic state after a rejected write', async () => {
    const controller = new ZoteroLibraryController()
    const update = vi.spyOn(controller, 'updateTags').mockRejectedValue(new Error('version conflict'))
    await expect(controller.setReadingState('ITEM0001', 12, ['biology', '/unread'], 'read')).rejects.toThrow('version conflict')
    expect(update).toHaveBeenCalledWith('ITEM0001', 12, ['biology', '/read'])
    expect(controller.store.getSnapshot().detail).toBeUndefined()
  })
})
