import { describe, expect, it } from 'vitest'
import { ZoteroLibraryController } from '../src/client/zotero-controller.js'
import type { ZoteroItemDetail, ZoteroItemsResult } from '../src/shared/zotero.js'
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
  notes: 0,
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
})
