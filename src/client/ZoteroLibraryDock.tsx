import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import type { ZoteroCollection } from '../shared/zotero.js'
import { zoteroFileUrl } from '../shared/zotero.js'
import type { ZoteroItemSummary } from '../shared/zotero.js'
import type { ZoteroLibraryController } from './zotero-controller.js'

export interface ZoteroLibraryCopy {
  title: string
  eyebrow: string
  connected: string
  offline: string
  connectHint: string
  refresh: string
  search: string
  collections: string
  myLibrary: string
  allItems: string
  itemCount: string
  noItems: string
  noCollections: string
  loading: string
  selectHint: string
  open: string
  copy: string
  copied: string
  abstract: string
  attachments: string
  readPdf: string
  closePdf: string
  notes: string
  previous: string
  next: string
  page: string
}

interface Props {
  copy: ZoteroLibraryCopy
  controller: ZoteroLibraryController
}

interface CollectionNode {
  collection: ZoteroCollection
  children: CollectionNode[]
}

function format(text: string, values: Record<string, string | number>): string {
  return text.replace(/\{(\w+)\}/gu, (_match, key: string) => String(values[key] ?? ''))
}

function collectionForest(collections: readonly ZoteroCollection[]): CollectionNode[] {
  const nodes = new Map(collections.map((collection) => [collection.key, { collection, children: [] as CollectionNode[] }] as const))
  const roots: CollectionNode[] = []
  for (const node of nodes.values()) {
    const parent = node.collection.parentKey ? nodes.get(node.collection.parentKey) : undefined
    if (parent) parent.children.push(node)
    else roots.push(node)
  }
  const sort = (list: CollectionNode[]): void => {
    list.sort((a, b) => a.collection.name.localeCompare(b.collection.name, 'zh'))
    for (const node of list) sort(node.children)
  }
  sort(roots)
  return roots
}

function metadata(item: ZoteroItemSummary): string {
  return [item.creators.slice(0, 3).join(', '), item.year, item.venue].filter(Boolean).join(' · ')
}

function citation(detail: NonNullable<ReturnType<ZoteroLibraryController['store']['getSnapshot']>['detail']>): string {
  return [
    detail.title,
    detail.creators.join(', '),
    detail.year,
    detail.venue,
    detail.doi ? `DOI: ${detail.doi}` : '',
  ].filter(Boolean).join('. ')
}

function CollectionRows({ nodes, selected, onSelect }: { nodes: readonly CollectionNode[]; selected: string; onSelect(key: string): void }) {
  return <>
    {nodes.map((node) => <div key={node.collection.key} className="ai4s-zotero-collection-node">
      <button type="button" className={`ai4s-zotero-collection${selected === node.collection.key ? ' is-selected' : ''}`} aria-current={selected === node.collection.key ? 'page' : undefined} onClick={() => onSelect(node.collection.key)}>
        <span className="ai4s-zotero-collection-chevron">{node.children.length ? '›' : ''}</span>
        <span className="ai4s-zotero-collection-name" title={node.collection.name}>{node.collection.name}</span>
        <small>{node.collection.itemCount}</small>
      </button>
      {node.children.length ? <div className="ai4s-zotero-collection-children"><CollectionRows nodes={node.children} selected={selected} onSelect={onSelect} /></div> : null}
    </div>)}
  </>
}

function ItemRow({ item, selected, onSelect }: { item: ZoteroItemSummary; selected: boolean; onSelect(): void }) {
  return <button type="button" className={`ai4s-zotero-item${selected ? ' is-selected' : ''}`} aria-current={selected ? 'true' : undefined} onClick={onSelect}>
    <span className="ai4s-zotero-item-title" title={item.title}>{item.title}</span>
    <span className="ai4s-zotero-item-meta">{metadata(item) || item.itemType}</span>
    <span className="ai4s-zotero-item-badges">
      {item.hasPdf ? <span className="ai4s-zotero-badge">PDF</span> : null}
      {item.tags.slice(0, 2).map((tag) => <span key={tag} className="ai4s-zotero-badge ai4s-zotero-badge-muted">{tag}</span>)}
    </span>
  </button>
}

export function ZoteroLibraryDock({ copy, controller }: Props) {
  const state = useSyncExternalStore(controller.store.subscribe, () => controller.store.getSnapshot())
  const [draft, setDraft] = useState(state.query)
  const [copyState, setCopyState] = useState(false)
  const [pdfKey, setPdfKey] = useState('')
  const forest = useMemo(() => collectionForest(state.collections), [state.collections])
  const selected = state.detail
  useEffect(() => { void controller.attach() }, [controller])
  useEffect(() => { setDraft(state.query) }, [state.query])
  useEffect(() => {
    setCopyState(false)
    setPdfKey('')
  }, [state.selectedKey])

  const submitSearch = (): void => { void controller.search(draft.trim()) }
  const copyCitation = async (): Promise<void> => {
    if (!selected) return
    try {
      await navigator.clipboard.writeText(citation(selected))
      setCopyState(true)
    } catch {
      setCopyState(false)
    }
  }
  const openInZotero = (): void => {
    if (!selected) return
    window.open(`zotero://select/library/items/${encodeURIComponent(selected.key)}`, '_blank', 'noopener,noreferrer')
  }
  const page = state.offset === 0 ? 1 : Math.floor(state.offset / state.limit) + 1
  const canPrevious = state.offset > 0 && !state.itemsLoading
  const canNext = state.offset + state.items.length < state.total && !state.itemsLoading

  return <section className="ai4s-zotero" aria-label={copy.title}>
    <header className="ai4s-zotero-head">
      <div className="ai4s-zotero-heading">
        <span className="ai4s-zotero-mark">Z</span>
        <div><small>{copy.eyebrow}</small><h1>{copy.title}</h1></div>
      </div>
      <div className="ai4s-zotero-head-actions">
        <span className={`ai4s-zotero-status${state.connection.connected ? ' is-connected' : ''}`}><i />{state.connection.connected ? copy.connected : copy.offline}</span>
        <button type="button" className="ai4s-zotero-refresh" onClick={() => { void controller.refresh() }} aria-label={copy.refresh} title={copy.refresh}>↻</button>
      </div>
    </header>
    {!state.connection.connected && state.status !== 'loading' ? <p className="ai4s-zotero-connect-hint" role="status">{state.error || copy.connectHint}</p> : null}
    <div className="ai4s-zotero-workspace">
      <aside className="ai4s-zotero-collections" aria-label={copy.collections}>
        <div className="ai4s-zotero-section-title"><span>{copy.collections}</span><small>{state.collections.length}</small></div>
        <button type="button" className={`ai4s-zotero-collection ai4s-zotero-root${state.collectionKey === '' ? ' is-selected' : ''}`} aria-current={state.collectionKey === '' ? 'page' : undefined} onClick={() => { void controller.selectCollection('') }}>
          <span className="ai4s-zotero-collection-chevron">⌂</span><span className="ai4s-zotero-collection-name">{copy.myLibrary}</span>
        </button>
        <button type="button" className="ai4s-zotero-all-items" onClick={() => { void controller.selectCollection('') }}>{copy.allItems}</button>
        <div className="ai4s-zotero-tree">{forest.length ? <CollectionRows nodes={forest} selected={state.collectionKey} onSelect={(key) => { void controller.selectCollection(key) }} /> : <p className="ai4s-zotero-empty-small">{state.collectionsLoading ? copy.loading : copy.noCollections}</p>}</div>
      </aside>
      <main className="ai4s-zotero-list-pane">
        <form className="ai4s-zotero-search" onSubmit={(event) => { event.preventDefault(); submitSearch() }}>
          <span>⌕</span><input value={draft} onChange={(event) => setDraft(event.target.value)} placeholder={copy.search} aria-label={copy.search} /><button type="submit">↵</button>
        </form>
        <div className="ai4s-zotero-list-toolbar"><span>{format(copy.itemCount, { count: state.total })}</span>{state.itemsLoading ? <span className="ai4s-zotero-loading-dot" /> : null}</div>
        {state.error && state.connection.connected ? <p className="ai4s-zotero-inline-error" role="alert">{state.error}</p> : null}
        <div className="ai4s-zotero-items" aria-busy={state.itemsLoading}>
          {state.items.length ? state.items.map((item) => <ItemRow key={item.key} item={item} selected={state.selectedKey === item.key} onSelect={() => { void controller.selectItem(item.key) }} />) : <div className="ai4s-zotero-empty">{state.itemsLoading || state.status === 'loading' ? copy.loading : copy.noItems}</div>}
        </div>
        <footer className="ai4s-zotero-pagination">
          <button type="button" disabled={!canPrevious} onClick={() => { void controller.previous() }}>‹ {copy.previous}</button>
          <span>{format(copy.page, { count: page })}</span>
          <button type="button" disabled={!canNext} onClick={() => { void controller.next() }}>{copy.next} ›</button>
        </footer>
      </main>
      <aside className="ai4s-zotero-detail" aria-label={copy.title}>
        {state.detailLoading ? <div className="ai4s-zotero-empty">{copy.loading}</div> : selected ? <>
          <div className="ai4s-zotero-detail-actions"><button type="button" onClick={openInZotero}>{copy.open}</button><button type="button" onClick={() => { void copyCitation() }}>{copyState ? copy.copied : copy.copy}</button></div>
          <h2>{selected.title}</h2>
          <p className="ai4s-zotero-detail-meta">{metadata(selected)}</p>
          {selected.doi ? <p className="ai4s-zotero-doi">DOI: {selected.doi}</p> : null}
          {selected.abstract ? <section><h3>{copy.abstract}</h3><p className="ai4s-zotero-abstract">{selected.abstract}</p></section> : null}
          <section><h3>{copy.attachments}</h3>{selected.attachments.length ? <ul className="ai4s-zotero-attachments">{selected.attachments.map((attachment) => <li key={attachment.key}>
            {attachment.isPdf ? <button type="button" className="ai4s-zotero-attachment-button" onClick={() => setPdfKey(attachment.key)} title={copy.readPdf}>
              <span className="is-pdf">PDF</span><span title={attachment.title}>{attachment.title}</span>
            </button> : <><span>FILE</span><span title={attachment.title}>{attachment.title}</span></>}
          </li>)}</ul> : <p className="ai4s-zotero-muted">{format(copy.notes, { count: selected.notes })}</p>}</section>
          {pdfKey ? <section className="ai4s-zotero-pdf-section">
            <div className="ai4s-zotero-pdf-heading"><h3>{copy.readPdf}</h3><button type="button" onClick={() => setPdfKey('')} aria-label={copy.closePdf}>×</button></div>
            <iframe className="ai4s-zotero-pdf" title={copy.readPdf} src={zoteroFileUrl(pdfKey)} />
          </section> : null}
        </> : <div className="ai4s-zotero-empty ai4s-zotero-detail-empty">{copy.selectHint}</div>}
      </aside>
    </div>
  </section>
}
