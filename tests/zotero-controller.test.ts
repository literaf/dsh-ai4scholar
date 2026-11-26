import { describe, expect, it } from 'vitest'
import { ZoteroLibraryController } from '../src/client/zotero-controller.js'
import type { ZoteroItemDetail, ZoteroItemSummary, ZoteroItemsResult } from '../src/shared/zotero.js'
type Fetcher = ConstructorParameters<typeof ZoteroLibraryController>[0]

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
  it('loads the library, selects the first paper and fetches its detail', async () => {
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

    expect(controller.store.getSnapshot()).toMatchObject({ status: 'ready', connection: { connected: true }, collections: [{ key: 'ROOT0001' }], selectedKey: 'ITEM0001', detail: { title: 'A local paper' } })
    expect(calls).toEqual(['status', 'collections', 'items', 'item'])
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
    await controller.loadFulltext('PDF00002')
    expect(controller.store.getSnapshot().detail?.fulltext).toEqual({ attachmentKey: 'PDF00002', content: 'Text for PDF00002' })
  })
})
