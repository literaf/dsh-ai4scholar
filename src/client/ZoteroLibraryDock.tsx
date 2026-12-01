import { ZoteroNoteEditor } from './ZoteroNoteEditor.js'
import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import type { FormEvent } from 'react'
import type { ZoteroCollection, ZoteroItemDetail, ZoteroItemSummary } from '../shared/zotero.js'
import { zoteroFileUrl } from '../shared/zotero.js'
import type { ZoteroLibraryController } from './zotero-controller.js'
import type { ResearchEvidenceKind } from './research-sets.js'
import { ResearchSetController } from './research-sets.js'

export interface ZoteroLibraryCopy {
  title: string
  eyebrow: string
  connected: string
  offline: string
  connectHint: string
  refresh: string
  search: string
  clearSearch: string
  searchCollection: string
  searchResults: string
  collections: string
  filterCollections: string
  clearCollectionFilter: string
  noMatchingCollections: string
  expandAllCollections: string
  collapseAllCollections: string
  showCollections: string
  hideCollections: string
  browseLibrary: string
  collectionPath: string
  expandCollection: string
  collapseCollection: string
  details: string
  closeDetails: string
  myLibrary: string
  allItems: string
  itemCount: string
  itemRange: string
  itemTitle: string
  itemYear: string
  itemVenue: string
  itemFile: string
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
  libraryTab: string
  readerTab: string
  setsTab: string
  authorize: string
  authorized: string
  authorizeHint: string
  addEvidence: string
  evidenceAdded: string
  sendEvidence: string
  sentEvidence: string
  tags: string
  saveTags: string
  tagsPlaceholder: string
  newNote: string
  notePlaceholder: string
  createNote: string
  editNote: string
  saveNote: string
  deleteNote: string
  noteSaved: string
  noNotes: string
  annotations: string
  noAnnotations: string
  fullText: string
  noFullText: string
  addAnnotation: string
  addFullText: string
  newSet: string
  setNamePlaceholder: string
  createSet: string
  noSets: string
  noEvidence: string
  evidence: string
  removeEvidence: string
  deleteSet: string
  sendSet: string
  sentSet: string
  newCollection: string
  collectionNamePlaceholder: string
  createCollection: string
  assignCollections: string
  saveCollections: string
}

interface Props {
  copy: ZoteroLibraryCopy
  controller: ZoteroLibraryController
  researchSets: ResearchSetController
  onSendToAssistant?: (text: string) => Promise<unknown> | unknown
  view?: View
  onViewChange?: (view: View) => void
  showNavigation?: boolean
  layout?: 'workspace' | 'conversation'
}

interface CollectionNode {
  collection: ZoteroCollection
  children: CollectionNode[]
}

type View = 'library' | 'reader' | 'sets'

function LibraryControlIcon({ name }: { name: 'search' | 'refresh' | 'enter' | 'close' | 'folder' | 'library' | 'paper' | 'collapse' | 'expand' | 'plus' | 'panel' }) {
  const paths = {
    search: 'm21 21-5-5M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0',
    refresh: 'M20 7v5h-5M4 17v-5h5M6 6a8 8 0 0 1 13 3M5 15a8 8 0 0 0 13 3',
    enter: 'M20 5v8H4m5-5-5 5 5 5', close: 'm6 6 12 12M6 18 18 6',
    folder: 'M3 7V5a1 1 0 0 1 1-1h5l3 3h8a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V7Z',
    library: 'M4 4h4v16H4zM12 4v16M16 5l4 14',
    paper: 'M14 3H5v18h14V8l-5-5Zm0 0v5h5M8 12h8M8 16h6',
    collapse: 'm8 4 4 4 4-4M4 12h16m-12 8 4-4 4 4',
    expand: 'm8 8 4-4 4 4M4 12h16m-12 4 4 4 4-4', plus: 'M12 5v14M5 12h14',
    panel: 'M3 4h18v16H3zM9 4v16',
  }
  return <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>
}

function format(text: string, values: Record<string, string | number>): string {
  return text.replace(/\{(\w+)\}/gu, (_match, key: string) => String(values[key] ?? ''))
}

function plainText(markup: string): string {
  if (!markup) return ''
  try {
    const parsed = new DOMParser().parseFromString(markup, 'text/html')
    return parsed.body.textContent?.replace(/\s+/gu, ' ').trim() ?? ''
  } catch {
    return markup.replace(/<[^>]+>/gu, ' ').replace(/\s+/gu, ' ').trim()
  }
}

function confirmWrite(message: string): boolean {
  return typeof window.confirm !== 'function' || window.confirm(message)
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

function filterCollectionForest(nodes: readonly CollectionNode[], query: string): CollectionNode[] {
  if (!query) return [...nodes]
  return nodes.flatMap(node => {
    if (node.collection.name.toLocaleLowerCase().includes(query)) return [node]
    const children = filterCollectionForest(node.children, query)
    return children.length ? [{ ...node, children }] : []
  })
}

function collectionPath(collections: readonly ZoteroCollection[], key: string): ZoteroCollection[] {
  const byKey = new Map(collections.map(collection => [collection.key, collection]))
  const path: ZoteroCollection[] = []
  const seen = new Set<string>()
  let current = byKey.get(key)
  while (current && !seen.has(current.key)) {
    path.unshift(current)
    seen.add(current.key)
    current = current.parentKey ? byKey.get(current.parentKey) : undefined
  }
  return path
}

function metadata(item: ZoteroItemSummary): string {
  return [item.creators.slice(0, 3).join(', '), item.year, item.venue].filter(Boolean).join(' · ')
}

function citation(detail: ZoteroItemDetail): string {
  return [detail.title, detail.creators.join(', '), detail.year, detail.venue, detail.doi ? `DOI: ${detail.doi}` : '']
    .filter(Boolean)
    .join('. ')
}

interface CollectionRowsProps {
  nodes: readonly CollectionNode[]
  selected: string
  copy: ZoteroLibraryCopy
  expandedKeys: ReadonlySet<string>
  filtering: boolean
  onToggle(key: string): void
  onSelect(key: string): void
}

function CollectionBranch({ node, selected, copy, expandedKeys, filtering, onToggle, onSelect }: Omit<CollectionRowsProps, 'nodes'> & { node: CollectionNode }) {
  const expanded = filtering || expandedKeys.has(node.collection.key)
  const childrenId = useId()
  const active = selected === node.collection.key
  return <div className="ai4s-zotero-collection-node">
    <div className={`ai4s-zotero-collection-row${active ? ' is-selected' : ''}`}>
      {node.children.length ? <button type="button" className="ai4s-zotero-collection-toggle" disabled={filtering} aria-expanded={expanded} aria-controls={childrenId} aria-label={format(expanded ? copy.collapseCollection : copy.expandCollection, { name: node.collection.name })} onClick={() => onToggle(node.collection.key)}><svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d={expanded ? 'm4 6 4 4 4-4' : 'm6 4 4 4-4 4'} /></svg></button> : <span className="ai4s-zotero-collection-spacer" aria-hidden="true" />}
      <button type="button" className="ai4s-zotero-collection" aria-current={active ? 'page' : undefined} onClick={() => onSelect(node.collection.key)}>
        <LibraryControlIcon name="folder" />
        <span className="ai4s-zotero-collection-name" title={node.collection.name}>{node.collection.name}</span>
        <small>{node.collection.itemCount}</small>
      </button>
    </div>
    {node.children.length ? <div id={childrenId} className="ai4s-zotero-collection-children" hidden={!expanded}><CollectionRows nodes={node.children} selected={selected} copy={copy} expandedKeys={expandedKeys} filtering={filtering} onToggle={onToggle} onSelect={onSelect} /></div> : null}
  </div>
}

function CollectionRows({ nodes, ...props }: CollectionRowsProps) {
  return <>{nodes.map(node => <CollectionBranch key={node.collection.key} node={node} {...props} />)}</>
}

function ItemRow({ item, selected, onSelect }: { item: ZoteroItemSummary; selected: boolean; onSelect(): void }) {
  const authors = item.creators.slice(0, 2).join('; ') + (item.creators.length > 2 ? ' et al.' : '')
  return <button type="button" className={`ai4s-zotero-item${selected ? ' is-selected' : ''}`} aria-current={selected ? 'true' : undefined} onClick={onSelect} title={[item.title, metadata(item), item.tags.join(', ')].filter(Boolean).join('\n')}>
    <span className="ai4s-zotero-item-icon"><LibraryControlIcon name="paper" /></span>
    <span className="ai4s-zotero-item-content">
      <span className="ai4s-zotero-item-title">{item.title}</span>
      <span className="ai4s-zotero-item-meta" title={item.creators.join('; ')}>{authors || '—'}<span className="ai4s-zotero-mobile-meta">{[item.year, item.venue].filter(Boolean).map(value => ` · ${value}`).join('')}</span></span>
      {item.tags.length ? <span className="ai4s-zotero-item-badges">{item.tags.slice(0, 2).map(tag => <span key={tag} className="ai4s-zotero-badge ai4s-zotero-badge-muted">{tag}</span>)}</span> : null}
    </span>
    <span className="ai4s-zotero-item-year">{item.year || '—'}</span>
    <span className="ai4s-zotero-item-venue" title={item.venue}>{item.venue || '—'}</span>
    <span className="ai4s-zotero-item-file">{item.hasPdf ? <span className="ai4s-zotero-badge">PDF</span> : <span className="ai4s-zotero-no-file">—</span>}</span>
  </button>
}

function DetailEvidence({ copy, detail, onAdd, onSend }: { copy: ZoteroLibraryCopy; detail: ZoteroItemDetail; onAdd(kind: ResearchEvidenceKind, title: string, text: string, sourceKey: string, pageLabel?: string): void; onSend: ((text: string) => void) | undefined }) {
  const text = [detail.title, metadata(detail), detail.abstract].filter(Boolean).join('\n')
  return <><button type="button" className="ai4s-zotero-secondary-action" onClick={() => onAdd('item', detail.title, text, detail.key)}>{copy.addEvidence}</button><button type="button" className="ai4s-zotero-secondary-action" disabled={!onSend} onClick={() => onSend?.(`[Zotero item ${detail.key}]\n${text}`)}>{copy.sendEvidence}</button></>
}

function ReaderPane({ copy, detail, pdfKey, setPdfKey, onSelectPdf, onAdd, onSend, onBrowse }: { onBrowse(): void; copy: ZoteroLibraryCopy; detail: ZoteroItemDetail | undefined; pdfKey: string; setPdfKey(key: string): void; onSelectPdf(key: string): void; onAdd(kind: ResearchEvidenceKind, title: string, text: string, sourceKey: string, pageLabel?: string): void; onSend: ((text: string) => void) | undefined }) {
  if (!detail) return <div className="ai4s-zotero-empty ai4s-zotero-reader-empty"><LibraryControlIcon name="paper" /><p>{copy.selectHint}</p><button type="button" className="ai4s-zotero-secondary-action" onClick={onBrowse}>{copy.browseLibrary}</button></div>
  const pdfs = detail.attachments.filter((attachment) => attachment.isPdf)
  const activePdf = pdfKey || pdfs[0]?.key || ''
  const annotations = detail.annotations.filter((annotation) => !activePdf || annotation.attachmentKey === activePdf)
  const fulltext = detail.fulltext?.attachmentKey === activePdf ? detail.fulltext : undefined
  return <div className="ai4s-zotero-reader">
    <header className="ai4s-zotero-reader-head"><div><small>{copy.readerTab}</small><h2>{detail.title}</h2></div><select value={activePdf} onChange={(event) => { setPdfKey(event.target.value); onSelectPdf(event.target.value) }} aria-label={copy.attachments}>
      <option value="">{copy.noFullText}</option>{pdfs.map((pdf) => <option key={pdf.key} value={pdf.key}>{pdf.title}</option>)}
    </select></header>
    {activePdf ? <iframe className="ai4s-zotero-pdf ai4s-zotero-reader-pdf" title={copy.readPdf} src={zoteroFileUrl(activePdf)} /> : <p className="ai4s-zotero-muted">{copy.noFullText}</p>}
    <section className="ai4s-zotero-reader-section"><div className="ai4s-zotero-section-heading"><h3>{copy.annotations}</h3><small>{annotations.length}</small></div>
      {annotations.length ? <ul className="ai4s-zotero-annotation-list">{annotations.map((annotation) => <li key={annotation.key}>
        <div><span className="ai4s-zotero-badge">{annotation.type}</span>{annotation.pageLabel ? <small> · p. {annotation.pageLabel}</small> : null}</div>
        {annotation.text ? <p>{annotation.text}</p> : null}{annotation.comment ? <p className="ai4s-zotero-muted">{annotation.comment}</p> : null}
        <div className="ai4s-zotero-evidence-actions"><button type="button" className="ai4s-zotero-link-button" onClick={() => onAdd('annotation', `${detail.title} · ${annotation.type}`, [annotation.text, annotation.comment].filter(Boolean).join('\n'), annotation.key, annotation.pageLabel)}>{copy.addAnnotation}</button><button type="button" className="ai4s-zotero-link-button" disabled={!onSend} onClick={() => onSend?.(`[Zotero annotation ${annotation.key} on ${detail.title}]\n${[annotation.text, annotation.comment].filter(Boolean).join('\n')}`)}>{copy.sendEvidence}</button></div>
      </li>)}</ul> : <p className="ai4s-zotero-muted">{copy.noAnnotations}</p>}
    </section>
    <section className="ai4s-zotero-reader-section"><div className="ai4s-zotero-section-heading"><h3>{copy.fullText}</h3>{fulltext ? <small>{fulltext.content.length.toLocaleString()}</small> : null}</div>
      {fulltext ? <><pre className="ai4s-zotero-fulltext">{fulltext.content.slice(0, 40000)}</pre><div className="ai4s-zotero-evidence-actions"><button type="button" className="ai4s-zotero-secondary-action" onClick={() => onAdd('fulltext', `${detail.title} · ${copy.fullText}`, fulltext.content, fulltext.attachmentKey)}>{copy.addFullText}</button><button type="button" className="ai4s-zotero-secondary-action" disabled={!onSend} onClick={() => onSend?.(`[Zotero fulltext ${fulltext.attachmentKey} for ${detail.title}]\n${fulltext.content}`)}>{copy.sendEvidence}</button></div></> : <p className="ai4s-zotero-muted">{copy.noFullText}</p>}
    </section>
  </div>
}

function SetsPane({ copy, state, controller, onSend, onBrowse }: { copy: ZoteroLibraryCopy; state: ReturnType<ResearchSetController['store']['getSnapshot']>; controller: ResearchSetController; onBrowse(): void; onSend: ((text: string) => Promise<unknown> | unknown) | undefined }) {
  const [name, setName] = useState('')
  const [sent, setSent] = useState(false)
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState('')
  const active = state.sets.find((set) => set.id === state.activeSetId)
  const create = (event: FormEvent): void => { event.preventDefault(); if (controller.create(name)) setName('') }
  const send = async (): Promise<void> => {
    if (!active || !onSend || sending) return
    setSending(true); setSent(false); setSendError('')
    try { await onSend(controller.prompt(active.id)); setSent(true) }
    catch (error) { setSendError(error instanceof Error ? error.message : String(error)) }
    finally { setSending(false) }
  }
  return <div className="ai4s-zotero-sets">
    {sendError ? <p className="ai4s-zotero-write-message" role="status">{sendError}</p> : null}
    <form className="ai4s-zotero-create-set" onSubmit={create}><input value={name} onChange={(event) => setName(event.target.value)} placeholder={copy.setNamePlaceholder} aria-label={copy.setNamePlaceholder} /><button type="submit">＋ {copy.createSet}</button></form>
    <div className="ai4s-zotero-set-list">{state.sets.length ? state.sets.map((set) => <button type="button" key={set.id} className={`ai4s-zotero-set-row${set.id === state.activeSetId ? ' is-selected' : ''}`} aria-current={set.id === state.activeSetId ? 'true' : undefined} onClick={() => { controller.select(set.id); setSent(false) }}><span title={set.name}>{set.name}</span><small>{format(copy.evidence, { count: set.evidence.length })}</small></button>) : <p className="ai4s-zotero-muted">{copy.noSets}</p>}</div>
    {active ? <section className="ai4s-zotero-set-detail"><header><div><small>{copy.setsTab}</small><h2>{active.name}</h2></div><div className="ai4s-zotero-set-actions"><button type="button" className="ai4s-zotero-primary-action" disabled={sending || !active.evidence.length || !onSend} onClick={() => { void send() }}>{sent ? copy.sentSet : copy.sendSet}</button>{state.sets.length > 1 ? <button type="button" className="ai4s-zotero-link-button" onClick={() => { if (confirmWrite(copy.deleteSet)) controller.delete(active.id) }}>{copy.deleteSet}</button> : null}</div></header>
      {active.evidence.length ? <ul className="ai4s-zotero-evidence-list">{active.evidence.map((entry) => <li key={entry.id}><div className="ai4s-zotero-evidence-head"><span className="ai4s-zotero-badge">{entry.kind}</span>{entry.pageLabel ? <small> · p. {entry.pageLabel}</small> : null}<button type="button" onClick={() => controller.remove(entry.id)}>{copy.removeEvidence}</button></div><strong>{entry.title}</strong><p>{entry.text.slice(0, 900)}{entry.text.length > 900 ? '…' : ''}</p></li>)}</ul> : <div className="ai4s-set-empty"><svg viewBox="0 0 96 72" fill="none" aria-hidden="true"><rect x="14" y="16" width="42" height="48" rx="6" stroke="currentColor" opacity=".25"/><rect x="38" y="6" width="42" height="48" rx="6" fill="var(--ws-accent-soft,var(--wb-panel))" stroke="currentColor" opacity=".7"/><path d="M48 21h22M48 29h16M48 37h19" stroke="currentColor" strokeLinecap="round" opacity=".6"/></svg><p>{copy.noEvidence}</p><button type="button" className="ai4s-zotero-primary-action" onClick={onBrowse}>{copy.myLibrary} →</button></div>}
    </section> : null}
  </div>
}

export function ZoteroLibraryDock({ copy, controller, researchSets, onSendToAssistant, view: controlledView, onViewChange, showNavigation = true, layout = 'workspace' }: Props) {
  const state = useSyncExternalStore(controller.store.subscribe, () => controller.store.getSnapshot())
  const researchState = useSyncExternalStore(researchSets.store.subscribe, () => researchSets.store.getSnapshot())
  const compact = layout === 'conversation'
  const collectionsId = useId()
  const [collectionsOpen, setCollectionsOpen] = useState(false)
  const restoreCollectionsFocus = useRef(false)
  const collectionsButton = useRef<HTMLButtonElement>(null)
  const [localView, setLocalView] = useState<View>('library')
  const view = controlledView ?? localView
  const setView = (next: View) => { setLocalView(next); onViewChange?.(next) }
  const [draft, setDraft] = useState(state.query)
  const [copyState, setCopyState] = useState(false)
  const [pdfKey, setPdfKey] = useState('')
  const [tagDraft, setTagDraft] = useState('')
  const [collectionDraft, setCollectionDraft] = useState<string[]>([])
  const [noteDraft, setNoteDraft] = useState('')
  const [editingNote, setEditingNote] = useState<string | undefined>()
  const [editingNoteDraft, setEditingNoteDraft] = useState('')
  const [collectionName, setCollectionName] = useState('')
  const [collectionFilter, setCollectionFilter] = useState('')
  const [expandedCollections, setExpandedCollections] = useState<Set<string>>(() => new Set())
  const [creatingCollection, setCreatingCollection] = useState(false)
  const [writeBusy, setWriteBusy] = useState(false)
  const [writeMessage, setWriteMessage] = useState('')
  const forest = useMemo(() => collectionForest(state.collections), [state.collections])
  const collectionQuery = collectionFilter.trim().toLocaleLowerCase()
  const filteredForest = useMemo(() => filterCollectionForest(forest, collectionQuery), [forest, collectionQuery])
  const path = useMemo(() => collectionPath(state.collections, state.collectionKey), [state.collections, state.collectionKey])
  const branchKeys = useMemo(() => new Set(state.collections.map(collection => collection.parentKey).filter((key): key is string => !!key)), [state.collections])
  const collectionsExpanded = [...branchKeys].some(key => expandedCollections.has(key))
  const listRef = useRef<HTMLDivElement>(null)
  const restoreItemFocus = useRef<HTMLButtonElement | null>(null)
  const detailCloseButton = useRef<HTMLButtonElement>(null)
  const breadcrumbRef = useRef<HTMLElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const collectionFilterRef = useRef<HTMLInputElement>(null)
  const collectionNameRef = useRef<HTMLInputElement>(null)
  const closeCollections = () => {
    restoreCollectionsFocus.current = true
    setCollectionsOpen(false)
  }
  const selectCollection = (key: string) => {
    void controller.selectCollection(key)
    if (compact && collectionsOpen) closeCollections()
  }
  const selected = state.detail?.key === state.selectedKey ? state.detail : undefined
  const closeDetails = (): void => {
    const row = listRef.current?.querySelector<HTMLButtonElement>('[aria-current="true"]') ?? null
    if (compact) restoreItemFocus.current = row
    else row?.focus({ preventScroll: true })
    controller.clearSelection()
  }
  useEffect(() => { void controller.attach(); researchSets.attach() }, [controller, researchSets])
  useEffect(() => { setDraft(state.query) }, [state.query])
  useEffect(() => {
    if (compact && state.selectedKey && view === 'library') detailCloseButton.current?.focus({ preventScroll: true })
  }, [compact, state.selectedKey, view])
  useEffect(() => {
    if (!state.selectedKey && restoreItemFocus.current) {
      restoreItemFocus.current.focus({ preventScroll: true })
      restoreItemFocus.current = null
    }
  }, [state.selectedKey])
  useEffect(() => {
    if (!compact || view !== 'library') return
    if (collectionsOpen) collectionFilterRef.current?.focus()
    else if (restoreCollectionsFocus.current) {
      collectionsButton.current?.focus({ preventScroll: true })
      restoreCollectionsFocus.current = false
    }
  }, [compact, collectionsOpen, view])
  useEffect(() => {
    if (path.length > 1) setExpandedCollections(current => new Set([...current, ...path.slice(0, -1).map(collection => collection.key)]))
  }, [path])
  useEffect(() => {
    const breadcrumb = breadcrumbRef.current
    if (breadcrumb) breadcrumb.scrollLeft = path.length ? breadcrumb.scrollWidth : 0
  }, [path])
  useEffect(() => { if (creatingCollection) collectionNameRef.current?.focus() }, [creatingCollection])
  useEffect(() => { if (listRef.current) listRef.current.scrollTop = 0 }, [state.collectionKey, state.query, state.offset])
  useEffect(() => {
    setCopyState(false)
    setPdfKey('')
    setTagDraft(selected?.tags.join(', ') ?? '')
    setCollectionDraft(selected?.collections ?? [])
    setNoteDraft('')
    setEditingNote(undefined)
  }, [state.selectedKey, selected?.tags, selected?.collections])
  useEffect(() => {
    const attachmentKey = pdfKey || selected?.attachments.find((attachment) => attachment.isPdf)?.key
    if (selected && attachmentKey && selected.fulltext?.attachmentKey !== attachmentKey) void controller.loadFulltext(attachmentKey)
  }, [controller, pdfKey, selected])

  const submitSearch = (): void => { void controller.search(draft.trim()) }
  const clearSearch = (): void => {
    setDraft('')
    if (state.query) void controller.search('')
    searchRef.current?.focus()
  }
  const toggleCollection = (key: string): void => setExpandedCollections(current => {
    const next = new Set(current)
    if (next.has(key)) next.delete(key)
    else next.add(key)
    return next
  })
  const copyCitation = async (): Promise<void> => {
    if (!selected) return
    try { await navigator.clipboard.writeText(citation(selected)); setCopyState(true) } catch { setCopyState(false) }
  }
  const openInZotero = (): void => {
    if (!selected) return
    window.open(`zotero://select/library/items/${encodeURIComponent(selected.key)}`, '_blank', 'noopener,noreferrer')
  }
  const addEvidence = (kind: ResearchEvidenceKind, title: string, text: string, sourceKey: string, pageLabel?: string): void => {
    researchSets.add({ kind, title, text, sourceKey, ...(pageLabel ? { pageLabel } : {}) })
    setWriteMessage(copy.evidenceAdded)
  }
  const sendEvidence: ((text: string) => void) | undefined = onSendToAssistant === undefined ? undefined : (text) => {
    if (!text.trim()) return
    void Promise.resolve(onSendToAssistant(text)).then(() => setWriteMessage(copy.sentEvidence)).catch((error: unknown) => setWriteMessage(error instanceof Error ? error.message : String(error)))
  }
  const runWrite = async (action: () => Promise<void>, success = ''): Promise<void> => {
    if (!state.connection.writeAuthorized) { setWriteMessage(copy.authorizeHint); return }
    setWriteBusy(true)
    try { await action(); setWriteMessage(success) } catch (error) { setWriteMessage(error instanceof Error ? error.message : String(error)) } finally { setWriteBusy(false) }
  }
  const authorize = async (): Promise<void> => {
    setWriteBusy(true); setWriteMessage('')
    try { await controller.authorize(); await controller.refresh(); setWriteMessage(copy.authorized) } catch (error) { setWriteMessage(error instanceof Error ? error.message : String(error)) } finally { setWriteBusy(false) }
  }
  const saveTags = (): void => {
    if (!selected || selected.version === undefined || !confirmWrite(copy.saveTags)) return
    const tags = tagDraft.split(',').map((tag) => tag.trim()).filter(Boolean)
    void runWrite(() => controller.updateTags(selected.key, selected.version!, tags), copy.noteSaved)
  }
  const saveCollections = (): void => {
    if (!selected || selected.version === undefined || !confirmWrite(copy.saveCollections)) return
    void runWrite(() => controller.updateCollections(selected.key, selected.version!, collectionDraft))
  }
  const createNote = (event: FormEvent): void => {
    event.preventDefault()
    if (!selected || !noteDraft.trim() || !confirmWrite(copy.createNote)) return
    void runWrite(async () => { await controller.createNote(selected.key, noteDraft.trim()); setNoteDraft('') }, copy.noteSaved)
  }
  const saveNote = (noteKey: string, version: number | undefined, parentItem: string | undefined): void => {
    if (version === undefined || !parentItem || !editingNoteDraft.trim() || !confirmWrite(copy.saveNote)) return
    void runWrite(async () => { await controller.updateNote(noteKey, version, editingNoteDraft.trim(), parentItem); setEditingNote(undefined) }, copy.noteSaved)
  }
  const deleteNote = (noteKey: string, version: number | undefined, parentItem: string | undefined): void => {
    if (version === undefined || !parentItem || !confirmWrite(copy.deleteNote)) return
    void runWrite(() => controller.deleteNote(noteKey, version, parentItem), copy.noteSaved)
  }
  const createCollection = (event: FormEvent): void => {
    event.preventDefault()
    if (!collectionName.trim() || !confirmWrite(copy.createCollection)) return
    void runWrite(async () => { await controller.createCollection(collectionName.trim(), state.collectionKey || undefined); setCollectionName(''); setCreatingCollection(false) })
  }
  const page = state.offset === 0 ? 1 : Math.floor(state.offset / state.limit) + 1
  const canPrevious = state.offset > 0 && !state.itemsLoading
  const canNext = state.offset + state.items.length < state.total && !state.itemsLoading

  return <section className="ai4s-zotero" data-layout={layout} aria-label={copy.title}>
    {view !== 'sets' || showNavigation ? <header className="ai4s-zotero-head">
      {compact ? <span className="ai4s-zotero-compact-brand">Zotero</span> : <div className="ai4s-zotero-heading"><span className="ai4s-zotero-mark">Z</span><div><small>{copy.eyebrow}</small><h1>{copy.title}</h1></div></div>}
      <div className="ai4s-zotero-head-actions"><span className={`ai4s-zotero-status${state.connection.connected ? ' is-connected' : ''}`}><i />{state.connection.connected ? copy.connected : copy.offline}</span>{state.connection.connected && !state.connection.writeAuthorized ? <button type="button" className="ai4s-zotero-authorize" disabled={writeBusy} onClick={() => { void authorize() }}>{copy.authorize}</button> : state.connection.writeAuthorized ? <span className="ai4s-zotero-authorized">✓ {copy.authorized}</span> : null}<button type="button" className="ai4s-zotero-refresh" onClick={() => { void controller.refresh() }} aria-label={copy.refresh} title={copy.refresh} disabled={state.status === 'loading' || state.itemsLoading}><LibraryControlIcon name="refresh" /></button></div>
    </header> : null}
    {view !== 'sets' && !state.connection.connected && state.status !== 'loading' ? <p className="ai4s-zotero-connect-hint" role="status">{state.error || copy.connectHint}</p> : null}
    {showNavigation ? <nav className="ai4s-zotero-tabs" aria-label={copy.title}><button type="button" className={view === 'library' ? 'is-selected' : ''} aria-current={view === 'library' ? 'page' : undefined} onClick={() => setView('library')}>{copy.libraryTab}</button><button type="button" className={view === 'reader' ? 'is-selected' : ''} aria-current={view === 'reader' ? 'page' : undefined} onClick={() => setView('reader')}>{copy.readerTab}</button><button type="button" className={view === 'sets' ? 'is-selected' : ''} aria-current={view === 'sets' ? 'page' : undefined} onClick={() => setView('sets')}>{copy.setsTab}<small>{researchState.sets.find((set) => set.id === researchState.activeSetId)?.evidence.length ?? 0}</small></button></nav> : view === 'reader' ? <button className="ai4s-zotero-back" type="button" onClick={() => setView('library')}>← {copy.libraryTab}</button> : null}
    {writeMessage ? <p className="ai4s-zotero-write-message" role="status">{writeMessage}</p> : null}
    {view === 'reader' ? <ReaderPane onBrowse={() => setView('library')} copy={copy} detail={selected} pdfKey={pdfKey} setPdfKey={setPdfKey} onSelectPdf={(key) => { void controller.loadFulltext(key) }} onAdd={addEvidence} onSend={sendEvidence} /> : view === 'sets' ? <SetsPane onBrowse={() => setView('library')} copy={copy} state={researchState} controller={researchSets} onSend={onSendToAssistant} /> : <div className={`ai4s-zotero-workspace${state.selectedKey ? ' has-detail' : ''}`} onKeyDown={event => { if (event.key === 'Escape' && !event.nativeEvent.isComposing) { if (compact && collectionsOpen) { event.preventDefault(); event.stopPropagation(); closeCollections() } else if (state.selectedKey) { event.preventDefault(); event.stopPropagation(); closeDetails() } } }}>
      <aside id={collectionsId} className="ai4s-zotero-collections" aria-label={copy.collections} hidden={compact && !collectionsOpen}>
        <div className="ai4s-zotero-section-title">{compact ? <button type="button" className="ai4s-zotero-collections-close" aria-label={copy.hideCollections} title={copy.hideCollections} onClick={closeCollections}><LibraryControlIcon name="close" /></button> : null}<span>{copy.collections}</span><small>{state.collections.length}</small><button type="button" className="ai4s-zotero-tree-toggle" disabled={!branchKeys.size || !!collectionQuery} aria-label={collectionsExpanded ? copy.collapseAllCollections : copy.expandAllCollections} title={collectionsExpanded ? copy.collapseAllCollections : copy.expandAllCollections} onClick={() => setExpandedCollections(collectionsExpanded ? new Set() : new Set(branchKeys))}><LibraryControlIcon name={collectionsExpanded ? 'collapse' : 'expand'} /></button></div>
        <div className="ai4s-zotero-collection-search"><LibraryControlIcon name="search" /><input ref={collectionFilterRef} type="search" value={collectionFilter} onChange={event => setCollectionFilter(event.target.value)} placeholder={copy.filterCollections} aria-label={copy.filterCollections} />{collectionFilter ? <button type="button" aria-label={copy.clearCollectionFilter} title={copy.clearCollectionFilter} onClick={() => { setCollectionFilter(''); collectionFilterRef.current?.focus() }}><LibraryControlIcon name="close" /></button> : null}</div>
        <div className={`ai4s-zotero-collection-row ai4s-zotero-root${state.collectionKey === '' ? ' is-selected' : ''}`}><span className="ai4s-zotero-collection-spacer" aria-hidden="true" /><button type="button" className="ai4s-zotero-collection" title={copy.allItems} aria-current={state.collectionKey === '' ? 'page' : undefined} onClick={() => selectCollection('')}><LibraryControlIcon name="library" /><span className="ai4s-zotero-collection-name">{copy.allItems}</span></button></div>
        <div className="ai4s-zotero-tree">{filteredForest.length ? <CollectionRows nodes={filteredForest} selected={state.collectionKey} copy={copy} expandedKeys={expandedCollections} filtering={!!collectionQuery} onToggle={toggleCollection} onSelect={selectCollection} /> : <p className="ai4s-zotero-empty-small" role="status">{state.collectionsLoading ? copy.loading : collectionQuery ? copy.noMatchingCollections : copy.noCollections}</p>}</div>
        <div className="ai4s-zotero-collection-footer">{creatingCollection ? <form className="ai4s-zotero-create-collection" onSubmit={createCollection}><input ref={collectionNameRef} value={collectionName} onChange={(event) => setCollectionName(event.target.value)} placeholder={copy.collectionNamePlaceholder} aria-label={copy.collectionNamePlaceholder} /><div><button type="button" onClick={() => setCreatingCollection(false)}>{copy.closePdf}</button><button type="submit" disabled={writeBusy || !collectionName.trim()}>{copy.createCollection}</button></div></form> : <button type="button" className="ai4s-zotero-new-collection" onClick={() => setCreatingCollection(true)}><LibraryControlIcon name="plus" />{copy.newCollection}</button>}</div>
      </aside>
      <main className="ai4s-zotero-list-pane" hidden={compact && (collectionsOpen || !!state.selectedKey)}>
        <div className="ai4s-zotero-browse-head">{compact ? <button ref={collectionsButton} type="button" className="ai4s-zotero-collections-trigger" aria-label={copy.showCollections} title={copy.showCollections} aria-controls={collectionsId} aria-expanded={collectionsOpen} onClick={() => setCollectionsOpen(true)}><LibraryControlIcon name="panel" /><span>{copy.collections}</span></button> : null}<nav ref={breadcrumbRef} className="ai4s-zotero-breadcrumbs" aria-label={copy.collectionPath}><button type="button" aria-current={!state.collectionKey ? 'page' : undefined} onClick={() => selectCollection('')}><LibraryControlIcon name="library" /><span>{copy.myLibrary}</span></button>{path.map((collection, index) => <span className="ai4s-zotero-crumb" key={collection.key}><span aria-hidden="true">/</span><button type="button" title={collection.name} aria-current={index === path.length - 1 ? 'page' : undefined} onClick={() => selectCollection(collection.key)}>{collection.name}</button></span>)}</nav><span className="ai4s-zotero-total">{format(copy.itemCount, { count: state.total.toLocaleString() })}</span></div>
        <form className="ai4s-zotero-search" onSubmit={(event) => { event.preventDefault(); submitSearch() }}><LibraryControlIcon name="search" /><input ref={searchRef} type="search" value={draft} onChange={(event) => setDraft(event.target.value)} placeholder={state.collectionKey ? format(copy.searchCollection, { name: path.at(-1)?.name ?? copy.collections }) : copy.search} aria-label={copy.search} />{draft || state.query ? <button type="button" className="ai4s-zotero-clear-search" aria-label={copy.clearSearch} title={copy.clearSearch} onClick={clearSearch}><LibraryControlIcon name="close" /></button> : null}<button type="submit" aria-label={copy.search} title={copy.search}><LibraryControlIcon name="enter" /></button></form>
        {state.query ? <div className="ai4s-zotero-search-summary" role="status"><span>{format(copy.searchResults, { query: state.query })}</span><button type="button" onClick={clearSearch}>{copy.clearSearch}</button></div> : null}
        <div className="ai4s-zotero-column-head" aria-hidden="true"><span /><span>{copy.itemTitle}</span><span className="ai4s-zotero-item-year">{copy.itemYear}</span><span className="ai4s-zotero-item-venue">{copy.itemVenue}</span><span>{copy.itemFile}</span></div>
        {state.error && state.connection.connected ? <p className="ai4s-zotero-inline-error" role="alert">{state.error}</p> : null}
        <div ref={listRef} className="ai4s-zotero-items" aria-busy={state.itemsLoading}>{state.items.length ? state.items.map((item) => <ItemRow key={item.key} item={item} selected={state.selectedKey === item.key} onSelect={() => { void controller.selectItem(item.key, true) }} />) : <div className="ai4s-zotero-empty">{state.itemsLoading || state.status === 'loading' ? copy.loading : copy.noItems}</div>}</div>
        <footer className="ai4s-zotero-pagination"><span className="ai4s-zotero-range" role="status">{state.itemsLoading ? copy.loading : format(copy.itemRange, { start: state.items.length ? state.offset + 1 : 0, end: state.offset + state.items.length, total: state.total.toLocaleString() })}</span><div><button type="button" disabled={!canPrevious} onClick={() => { void controller.previous() }}>‹ {copy.previous}</button><span>{format(copy.page, { count: page })}</span><button type="button" disabled={!canNext} onClick={() => { void controller.next() }}>{copy.next} ›</button></div></footer>
      </main>
      {state.selectedKey ? <aside className="ai4s-zotero-detail" aria-label={copy.details} hidden={compact && collectionsOpen}>
        <header className="ai4s-zotero-detail-head"><span>{copy.details}</span><button ref={detailCloseButton} type="button" className="ai4s-zotero-detail-close" aria-label={copy.closeDetails} title={copy.closeDetails} onClick={closeDetails}><LibraryControlIcon name="close" /></button></header>
        {state.detailLoading ? <div className="ai4s-zotero-empty">{copy.loading}</div> : selected ? <>
          <div className="ai4s-zotero-detail-actions"><button type="button" onClick={openInZotero}>{copy.open}</button><button type="button" onClick={() => { void copyCitation() }}>{copyState ? copy.copied : copy.copy}</button><DetailEvidence copy={copy} detail={selected} onAdd={addEvidence} onSend={sendEvidence} /></div>
          <h2>{selected.title}</h2><p className="ai4s-zotero-detail-meta">{metadata(selected)}</p>{selected.doi ? <p className="ai4s-zotero-doi">DOI: {selected.doi}</p> : null}
          {selected.abstract ? <section><h3>{copy.abstract}</h3><p className="ai4s-zotero-abstract">{selected.abstract}</p></section> : null}
          <section><div className="ai4s-zotero-section-heading"><h3>{copy.attachments}</h3><button type="button" className="ai4s-zotero-link-button" onClick={() => setView('reader')}>{copy.readerTab}</button></div>{selected.attachments.length ? <ul className="ai4s-zotero-attachments">{selected.attachments.map((attachment) => <li key={attachment.key}>{attachment.isPdf ? <button type="button" className="ai4s-zotero-attachment-button" onClick={() => { setPdfKey(attachment.key); setView('reader') }} title={copy.readPdf}><span className="is-pdf">PDF</span><span title={attachment.title}>{attachment.title}</span></button> : <><span>FILE</span><span title={attachment.title}>{attachment.title}</span></>}</li>)}</ul> : <p className="ai4s-zotero-muted">{copy.noFullText}</p>}</section>
          <section><div className="ai4s-zotero-section-heading"><h3>{copy.tags}</h3>{selected.version !== undefined ? <button type="button" className="ai4s-zotero-link-button" disabled={writeBusy} onClick={saveTags}>{copy.saveTags}</button> : null}</div><input className="ai4s-zotero-inline-input" value={tagDraft} onChange={(event) => setTagDraft(event.target.value)} placeholder={copy.tagsPlaceholder} aria-label={copy.tags} /></section>
          <section><div className="ai4s-zotero-section-heading"><h3>{copy.assignCollections}</h3>{selected.version !== undefined ? <button type="button" className="ai4s-zotero-link-button" disabled={writeBusy} onClick={saveCollections}>{copy.saveCollections}</button> : null}</div><div className="ai4s-zotero-collection-checks">{state.collections.map((collection) => <label key={collection.key}><input type="checkbox" checked={collectionDraft.includes(collection.key)} onChange={(event) => setCollectionDraft((current) => event.target.checked ? [...new Set([...current, collection.key])] : current.filter((key) => key !== collection.key))} />{collection.name}</label>)}</div></section>
          <section><div className="ai4s-zotero-section-heading"><h3>{copy.notes.replace('{count}', String(selected.notes.length))}</h3></div>{selected.notes.length ? <ul className="ai4s-zotero-notes">{selected.notes.map((note) => <li key={note.key}>{editingNote === note.key ? <><ZoteroNoteEditor key={note.key} note={note.note} label={copy.editNote} onChange={setEditingNoteDraft} /><div><button type="button" onClick={() => saveNote(note.key, note.version, note.parentItem ?? selected.key)}>{copy.saveNote}</button><button type="button" onClick={() => setEditingNote(undefined)}>{copy.closePdf}</button></div></> : <><p>{plainText(note.note)}</p><div><button type="button" className="ai4s-zotero-link-button" onClick={() => { setEditingNote(note.key); setEditingNoteDraft(note.note) }}>{copy.editNote}</button>{note.version !== undefined ? <button type="button" className="ai4s-zotero-link-button" onClick={() => deleteNote(note.key, note.version, note.parentItem ?? selected.key)}>{copy.deleteNote}</button> : null}<button type="button" className="ai4s-zotero-link-button" onClick={() => addEvidence('note', `${selected.title} · ${note.title}`, plainText(note.note), note.key)}>{copy.addEvidence}</button></div></>}</li>)}</ul> : <p className="ai4s-zotero-muted">{copy.noNotes}</p>}<form className="ai4s-zotero-note-form" onSubmit={createNote}><textarea value={noteDraft} onChange={(event) => setNoteDraft(event.target.value)} placeholder={copy.notePlaceholder} aria-label={copy.newNote} /><button type="submit" disabled={writeBusy || !state.connection.writeAuthorized}>{copy.createNote}</button></form></section>
        </> : <div className="ai4s-zotero-empty ai4s-zotero-detail-empty">{copy.selectHint}</div>}
      </aside> : null}
    </div>}
  </section>
}
