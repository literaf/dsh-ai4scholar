import { createCardStore } from './controller.js'
import { ZOTERO_ROUTE } from '../shared/zotero.js'
import type {
  ZoteroCollection,
  ZoteroItemDetail,
  ZoteroItemsResult,
  ZoteroResponse,
  ZoteroStatus,
} from '../shared/zotero.js'
import type { ZoteroItemSummary } from '../shared/zotero.js'

export interface ZoteroLibraryState {
  status: 'idle' | 'loading' | 'ready' | 'error'
  connection: ZoteroStatus
  collections: ZoteroCollection[]
  items: ZoteroItemSummary[]
  total: number
  query: string
  collectionKey: string
  offset: number
  limit: number
  selectedKey: string
  detail: ZoteroItemDetail | undefined
  collectionsLoading: boolean
  itemsLoading: boolean
  detailLoading: boolean
  error: string
}

type Fetcher = <T>(action: string, query: Record<string, string | number | undefined>, signal: AbortSignal) => Promise<T>

export const fetchZoteroRoute: Fetcher = async <T>(action: string, query: Record<string, string | number | undefined>, signal: AbortSignal) => {
  const params = new URLSearchParams({ action })
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== '') params.set(key, String(value))
  }
  const response = await fetch(`${ZOTERO_ROUTE}?${params.toString()}`, {
    method: 'GET',
    credentials: 'same-origin',
    cache: 'no-store',
    signal,
  })
  const payload = await response.json().catch(() => null) as ZoteroResponse<T> | null
  if (!payload || !payload.ok) throw new Error(payload && !payload.ok ? payload.error : `Zotero route unavailable (HTTP ${response.status})`)
  return payload.value
}

const initialState: ZoteroLibraryState = {
  status: 'idle',
  connection: { connected: false },
  collections: [],
  items: [],
  total: 0,
  query: '',
  collectionKey: '',
  offset: 0,
  limit: 40,
  selectedKey: '',
  detail: undefined,
  collectionsLoading: false,
  itemsLoading: false,
  detailLoading: false,
  error: '',
}

export class ZoteroLibraryController {
  readonly store = createCardStore<ZoteroLibraryState>(initialState)
  private attached = false
  private generation = 0
  private active: AbortController | undefined
  private detailGeneration = 0
  private detailActive: AbortController | undefined

  constructor(private readonly fetcher: Fetcher = fetchZoteroRoute) {}

  private get state(): ZoteroLibraryState {
    return this.store.getSnapshot()
  }

  private patch(changes: Partial<ZoteroLibraryState>): void {
    this.store.set({ ...this.state, ...changes })
  }

  private begin(): { signal: AbortSignal; generation: number } {
    this.active?.abort()
    const controller = new AbortController()
    this.active = controller
    return { signal: controller.signal, generation: ++this.generation }
  }

  async attach(): Promise<void> {
    if (this.attached) return
    this.attached = true
    await this.refresh()
  }

  async refresh(): Promise<void> {
    this.cancelDetail()
    const { signal, generation } = this.begin()
    this.patch({ status: 'loading', collectionsLoading: true, itemsLoading: true, error: '' })
    try {
      const [connection, collections] = await Promise.all([
        this.fetcher<ZoteroStatus>('status', {}, signal),
        this.fetcher<ZoteroCollection[]>('collections', {}, signal),
      ])
      if (generation !== this.generation) return
      this.patch({ connection, collections, collectionsLoading: false })
      await this.loadItems(signal, generation)
      if (generation === this.generation) {
        const itemError = this.state.error
        this.patch({
          status: connection.connected && !itemError ? 'ready' : 'error',
          error: connection.connected ? itemError : connection.message ?? itemError ?? 'Zotero is not available',
        })
      }
    } catch (error) {
      if (signal.aborted || generation !== this.generation) return
      this.patch({ status: 'error', collectionsLoading: false, itemsLoading: false, error: error instanceof Error ? error.message : String(error) })
    }
  }

  async selectCollection(collectionKey: string): Promise<void> {
    this.patch({ collectionKey, offset: 0, selectedKey: '', detail: undefined })
    await this.reloadItems()
  }

  async search(query: string): Promise<void> {
    this.patch({ query, offset: 0, selectedKey: '', detail: undefined })
    await this.reloadItems()
  }

  async next(): Promise<void> {
    if (this.state.offset + this.state.items.length >= this.state.total || this.state.itemsLoading) return
    this.patch({ offset: this.state.offset + this.state.limit })
    await this.reloadItems()
  }

  async previous(): Promise<void> {
    if (this.state.offset === 0 || this.state.itemsLoading) return
    this.patch({ offset: Math.max(0, this.state.offset - this.state.limit) })
    await this.reloadItems()
  }

  async selectItem(key: string): Promise<void> {
    this.detailActive?.abort()
    const controller = new AbortController()
    this.detailActive = controller
    const signal = controller.signal
    const generation = ++this.detailGeneration
    this.patch({ selectedKey: key, detailLoading: true, error: '' })
    try {
      const detail = await this.fetcher<ZoteroItemDetail>('item', { key }, signal)
      if (signal.aborted || generation !== this.detailGeneration) return
      this.patch({ detail, detailLoading: false })
    } catch (error) {
      if (signal.aborted || generation !== this.detailGeneration) return
      this.patch({ detailLoading: false, error: error instanceof Error ? error.message : String(error) })
    }
  }

  dispose(): void {
    this.active?.abort()
    this.cancelDetail()
    this.active = undefined
  }

  private cancelDetail(): void {
    this.detailActive?.abort()
    this.detailActive = undefined
    this.detailGeneration += 1
  }

  private async reloadItems(): Promise<void> {
    this.cancelDetail()
    const { signal, generation } = this.begin()
    this.patch({ itemsLoading: true, error: '' })
    await this.loadItems(signal, generation)
  }

  private async loadItems(signal: AbortSignal, generation: number): Promise<void> {
    try {
      const result = await this.fetcher<ZoteroItemsResult>('items', {
        collection: this.state.collectionKey || undefined,
        q: this.state.query.trim() || undefined,
        offset: this.state.offset,
        limit: this.state.limit,
      }, signal)
      if (signal.aborted || generation !== this.generation) return
      const selected = result.items.some((item) => item.key === this.state.selectedKey) ? this.state.selectedKey : result.items[0]?.key ?? ''
      this.patch({ items: result.items, total: result.total, offset: result.offset, limit: result.limit, selectedKey: selected, itemsLoading: false })
      if (selected) await this.selectItem(selected)
    } catch (error) {
      if (signal.aborted || generation !== this.generation) return
      this.patch({ itemsLoading: false, error: error instanceof Error ? error.message : String(error) })
    }
  }
}
