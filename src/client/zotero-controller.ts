import { withReadingState, type ReadingFilter, type ReadingState } from '../shared/zotero-reading.js'
import type { WorkbenchItem } from '../shared/workbench.js'
import type { ZoteroPaperMatch, ZoteroSaveResult } from '../shared/zotero.js'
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
  readingFilter?: ReadingFilter
  collectionKey: string
  offset: number
  limit: number
  selectedKey: string
  detail: ZoteroItemDetail | undefined
  recentItems: ZoteroItemSummary[]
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

export class ZoteroRouteError extends Error {
  constructor(message: string, readonly code?: string) { super(message) }
}

export async function mutateZoteroRoute<T>(
  method: 'POST' | 'PATCH' | 'DELETE',
  action: string,
  body: Record<string, unknown>,
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetch(`${ZOTERO_ROUTE}?action=${encodeURIComponent(action)}`, {
    method,
    credentials: 'same-origin',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    ...(signal === undefined ? {} : { signal }),
  })
  const payload = await response.json().catch(() => null) as ZoteroResponse<T> | null
  if (!payload || !payload.ok) throw payload && !payload.ok ? new ZoteroRouteError(payload.error, payload.code) : new ZoteroRouteError(`Zotero write unavailable (HTTP ${response.status})`)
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
  recentItems: [],
  collectionsLoading: false,
  itemsLoading: false,
  detailLoading: false,
  error: '',
}

export class ZoteroLibraryController {
  readonly store = createCardStore<ZoteroLibraryState>(initialState)
  private attached = false
  private probing = false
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
      const connection = await this.fetcher<ZoteroStatus>('status', {}, signal)
      if (generation !== this.generation) return
      // Without a reachable Zotero the library calls only repeat the same
      // network error, so report the classified status instead.
      if (!connection.connected) {
        this.patch({ connection, collections: [], items: [], total: 0, status: 'error', collectionsLoading: false, itemsLoading: false, error: connection.reason && connection.reason !== 'error' ? '' : connection.message ?? 'Zotero is not available' })
        return
      }
      const collections = await this.fetcher<ZoteroCollection[]>('collections', {}, signal)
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

  /** Ask the host to start Zotero, optionally selecting one item; DSH blocks zotero:// links in the page. */
  async openZotero(key?: string): Promise<void> {
    await mutateZoteroRoute('POST', 'open-zotero', key === undefined ? {} : { key })
  }

  /**
   * Cheap reconnection probe while Zotero is unreachable: reload the library
   * once Zotero answers, otherwise only update the reason shown to the user.
   */
  async reconnect(): Promise<void> {
    if (this.probing || this.state.connection.connected || this.state.status === 'loading') return
    this.probing = true
    try {
      const connection = await this.fetcher<ZoteroStatus>('status', {}, AbortSignal.timeout(5_000))
      // A manual refresh may have started or finished while the probe waited.
      const latest = this.store.getSnapshot()
      if (latest.connection.connected || latest.status === 'loading') return
      if (connection.connected) await this.refresh()
      else if (connection.reason !== this.state.connection.reason) this.patch({ connection })
    } catch { /* The next probe retries. */ } finally { this.probing = false }
  }

  async selectCollection(collectionKey: string): Promise<void> {
    this.clearSelection()
    this.patch({ collectionKey, offset: 0 })
    await this.reloadItems()
  }

  async filterReading(readingFilter: ReadingFilter): Promise<void> {
    this.clearSelection()
    this.patch({ readingFilter, offset: 0 })
    await this.reloadItems()
  }

  async search(query: string): Promise<void> {
    this.clearSelection()
    this.patch({ query, offset: 0 })
    await this.reloadItems()
  }

  async next(): Promise<void> {
    if (this.state.offset + this.state.items.length >= this.state.total || this.state.itemsLoading) return
    this.clearSelection()
    this.patch({ offset: this.state.offset + this.state.limit })
    await this.reloadItems()
  }

  async previous(): Promise<void> {
    if (this.state.offset === 0 || this.state.itemsLoading) return
    this.clearSelection()
    this.patch({ offset: Math.max(0, this.state.offset - this.state.limit) })
    await this.reloadItems()
  }

  clearSelection(): void {
    this.cancelDetail()
    this.patch({ selectedKey: '', detail: undefined, detailLoading: false })
  }

  async selectItem(key: string, remember = false): Promise<void> {
    this.detailActive?.abort()
    const controller = new AbortController()
    this.detailActive = controller
    const signal = controller.signal
    const generation = ++this.detailGeneration
    this.patch({ selectedKey: key, detail: this.state.detail?.key === key ? this.state.detail : undefined, detailLoading: true, error: '' })
    try {
      const detail = await this.fetcher<ZoteroItemDetail>('item', { key }, signal)
      if (signal.aborted || generation !== this.detailGeneration) return
      this.patch({ detail, detailLoading: false })
      if (remember) this.patch({ recentItems: [detail, ...this.state.recentItems.filter(item => item.key !== key)].slice(0, 6) })
    } catch (error) {
      if (signal.aborted || generation !== this.detailGeneration) return
      this.patch({ detailLoading: false, error: error instanceof Error ? error.message : String(error) })
    }
  }

  async loadFulltext(attachmentKey: string): Promise<void> {
    const current = this.state.detail
    if (!current || !attachmentKey || current.fulltext?.attachmentKey === attachmentKey) return
    const controller = new AbortController()
    const generation = this.detailGeneration
    try {
      const fulltext = await this.fetcher<NonNullable<ZoteroItemDetail['fulltext']>>('fulltext', { key: attachmentKey }, controller.signal)
      if (generation !== this.detailGeneration || this.state.detail?.key !== current.key) return
      this.patch({ detail: { ...this.state.detail, fulltext } })
    } catch {
      // A missing index is a valid state for an attachment; the reader still exposes the PDF.
    }
  }

  async authorize(): Promise<{ authorized: boolean; remember: boolean }> {
    const result = await mutateZoteroRoute<{ authorized: boolean; remember: boolean }>('POST', 'authorize', {})
    this.patch({ connection: { ...this.state.connection, writeAuthorized: result.authorized } })
    return result
  }

  /** Clear the remembered "Always Allow" key; the next write asks Zotero again. */
  async forgetAuthorization(): Promise<void> {
    await mutateZoteroRoute('POST', 'forget-authorization', {})
    this.patch({ connection: { ...this.state.connection, writeAuthorized: false, writeRemembered: false } })
  }

  private async write<T = unknown>(method: 'POST' | 'PATCH' | 'DELETE', action: string, body: Record<string, unknown>): Promise<T> {
    try {
      // Ask Zotero only when a write actually needs it.
      const fresh = !this.state.connection.writeAuthorized
      if (fresh) await this.authorize()
      try {
        return await mutateZoteroRoute<T>(method, action, body)
      } catch (error) {
        // An unauthorized write was rejected before reaching the library, so
        // one retry after a new grant cannot duplicate it.
        if (fresh || !(error instanceof ZoteroRouteError) || error.code !== 'ZOTERO_WRITE_UNAUTHORIZED') throw error
        await this.authorize()
        return await mutateZoteroRoute<T>(method, action, body)
      }
    } finally {
      // A one-time grant is consumed on both success and a rejected write.
      try {
        const connection = await this.fetcher<ZoteroStatus>('status', {}, new AbortController().signal)
        this.patch({ connection })
      } catch {
        this.patch({ connection: { ...this.state.connection, writeAuthorized: false } })
      }
    }
  }

  async matchPaper(paper: WorkbenchItem, signal: AbortSignal): Promise<ZoteroPaperMatch> {
    return mutateZoteroRoute('POST', 'match-paper', { paper }, signal)
  }

  async savePaper(paper: WorkbenchItem, collection?: string): Promise<ZoteroSaveResult> {
    const result = await this.write<ZoteroSaveResult>('POST', 'save-paper', { paper, ...(collection ? { collection } : {}) })
    await this.refresh()
    return result
  }

  async createNote(parentItem: string, note: string): Promise<void> {
    await this.write('POST', 'create-note', { parentItem, note: `<p>${note.replace(/&/gu, '&amp;').replace(/</gu, '&lt;').replace(/>/gu, '&gt;').replace(/\n/gu, '<br>')}</p>` })
    await this.selectItem(parentItem)
  }

  async createCollection(name: string, parentCollection?: string): Promise<void> {
    await this.write('POST', 'create-collection', { name, ...(parentCollection ? { parentCollection } : {}) })
    await this.refresh()
  }

  async updateNote(key: string, version: number, note: string, parentItem: string): Promise<void> {
    await this.write('PATCH', 'update-note', { key, version, note })
    await this.selectItem(parentItem)
  }

  async deleteNote(key: string, version: number, parentItem: string): Promise<void> {
    await this.write('DELETE', 'delete-note', { key, version })
    await this.selectItem(parentItem)
  }

  async setReadingState(key: string, version: number, tags: string[], reading: ReadingState): Promise<void> {
    await this.updateTags(key, version, withReadingState(tags, reading))
  }

  async updateTags(key: string, version: number, tags: string[]): Promise<void> {
    await this.write('PATCH', 'update-tags', { key, version, tags })
    const { signal, generation } = this.begin()
    await this.loadItems(signal, generation)
    // Keep the edited paper open even if its new status is outside the filter.
    await this.selectItem(key)
  }

  async updateCollections(key: string, version: number, collections: string[]): Promise<void> {
    await this.write('PATCH', 'update-collections', { key, version, collections })
    await this.selectItem(key)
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
        reading: this.state.readingFilter === 'all' ? undefined : this.state.readingFilter,
        offset: this.state.offset,
        limit: this.state.limit,
      }, signal)
      if (signal.aborted || generation !== this.generation) return
      const selected = result.items.some((item) => item.key === this.state.selectedKey) ? this.state.selectedKey : ''
      this.patch({ items: result.items, total: result.total, offset: result.offset, limit: result.limit, selectedKey: selected, itemsLoading: false })
      if (selected) await this.selectItem(selected)
      else this.clearSelection()
    } catch (error) {
      if (signal.aborted || generation !== this.generation) return
      this.patch({ itemsLoading: false, error: error instanceof Error ? error.message : String(error) })
    }
  }
}
