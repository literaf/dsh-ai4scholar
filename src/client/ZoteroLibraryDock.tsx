import { READING_STATES, readingState, type ReadingFilter, type ReadingState } from '../shared/zotero-reading.js'
import { ZoteroNoteEditor } from './ZoteroNoteEditor.js'
import { ZoteroDetailDialog } from './ZoteroDetailDialog.js'
import { ResearchSetsPane } from './ResearchSetsPane.js'
import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import type { FormEvent } from 'react'
import type { ZoteroCollection, ZoteroItemDetail, ZoteroItemSummary, ZoteroStatus } from '../shared/zotero.js'
import { zoteroFileUrl } from '../shared/zotero.js'
import { ZoteroRouteError } from './zotero-controller.js'
import type { ZoteroLibraryController } from './zotero-controller.js'
import type { ResearchEvidenceKind } from './research-sets.js'
import { ResearchSetController } from './research-sets.js'

export interface ZoteroLibraryCopy {
  readingStatus: string
  readingAll: string
  readingUnread: string
  readingActive: string
  readingDone: string
  readingConfirm: string
  readingSaved: string
  title: string
  eyebrow: string
  connected: string
  offline: string
  connectHint: string
  notRunning: string
  apiDisabled: string
  unsupported: string
  openZoteroApp: string
  openingZoteroApp: string
  launchFailed: string
  reconnect: string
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
  /** Labels for Zotero item types, keyed by `itemType`; unknown types are omitted. */
  itemTypes: Readonly<Record<string, string>>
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
  openPdfTab: string
  openingPdf: string
  expand: string
  collapse: string
  edit: string
  information: string
  source: string
  link: string
  none: string
  closePdf: string
  notes: string
  previous: string
  next: string
  page: string
  libraryTab: string
  readerTab: string
  setsTab: string
  authorizeHint: string
  writeDenied: string
  addEvidence: string
  evidenceAdded: string
  sendEvidence: string
  sentEvidence: string
  askPaper: string
  paperQuestions: readonly string[]
  askPrompt: string
  askSent: string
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
  defaultSet: string
  setHint: string
  cancel: string
  expandEvidence: string
  evidenceKinds: Record<ResearchEvidenceKind, string>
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
  onOpenPdf?: ((key: string, signal: AbortSignal) => Promise<boolean>) | undefined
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

function LibraryControlIcon({ name }: { name: 'search' | 'refresh' | 'enter' | 'close' | 'folder' | 'library' | 'paper' | 'collapse' | 'expand' | 'plus' | 'panel' | 'external' | 'copy' | 'ask' }) {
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
    external: 'M14 3h7v7m0-7L10 14M10 3H3v18h18v-7',
    copy: 'M8 8h12v13H8zM4 16H2V2h13v2',
    ask: 'M4 4h16v12H9l-5 4V4Zm4 5h8M8 12h5',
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

function launchError(copy: ZoteroLibraryCopy, error: unknown): string {
  return error instanceof ZoteroRouteError && error.code === 'ZOTERO_LAUNCH_FAILED' ? copy.launchFailed : error instanceof Error ? error.message : String(error)
}

/** Explains why Zotero is unreachable and offers the fix that applies. */
function ConnectHint({ copy, reason, error, onOpen, onRetry }: { copy: ZoteroLibraryCopy; reason: ZoteroStatus['reason']; error: string; onOpen(): Promise<void>; onRetry(): void }) {
  const [opening, setOpening] = useState(false)
  const [openError, setOpenError] = useState('')
  const message = reason === 'not-running' ? copy.notRunning : reason === 'api-disabled' ? copy.apiDisabled : reason === 'unsupported' ? copy.unsupported : error || copy.connectHint
  const openZotero = (): void => {
    setOpening(true); setOpenError('')
    onOpen().catch((cause: unknown) => setOpenError(launchError(copy, cause))).finally(() => setOpening(false))
  }
  return <div className="ai4s-zotero-connect-hint" role="status">
    <p>{openError || message}</p>
    <div className="ai4s-zotero-connect-actions">
      {reason === 'not-running' || reason === 'api-disabled' ? <button type="button" className="ai4s-zotero-secondary-action" disabled={opening} onClick={openZotero}>{opening ? copy.openingZoteroApp : copy.openZoteroApp}</button> : null}
      <button type="button" className="ai4s-zotero-link-button" onClick={onRetry}>{copy.reconnect}</button>
    </div>
  </div>
}

function readingLabel(copy: ZoteroLibraryCopy, state: ReadingState): string {
  return state === 'read' ? copy.readingDone : state === 'reading' ? copy.readingActive : copy.readingUnread
}

/** Two lines per paper: title with status/PDF marks, then year, type, venue and authors. */
function ItemRow({ item, selected, onSelect, copy }: { item: ZoteroItemSummary; selected: boolean; onSelect(): void; copy: ZoteroLibraryCopy }) {
  const reading = readingState(item.tags)
  const type = copy.itemTypes[item.itemType]
  return <button type="button" className={`ai4s-zotero-item${selected ? ' is-selected' : ''}`} aria-current={selected ? 'true' : undefined} onClick={onSelect} title={[item.title, metadata(item), item.tags.join(', ')].filter(Boolean).join('\n')}>
    <span className="ai4s-zotero-item-line">
      <span className="ai4s-zotero-item-title">{item.title}</span>
      {/* Unread is the default for every untagged paper, so only Reading and Read are marked. */}
      {reading === 'unread' ? null : <span className="ai4s-reading-badge" data-reading={reading}>{readingLabel(copy, reading)}</span>}
      {item.hasPdf ? <span className="ai4s-zotero-badge ai4s-zotero-pdf-badge">PDF</span> : null}
    </span>
    <span className="ai4s-zotero-item-meta">
      {item.year ? <span className="ai4s-zotero-item-year">{item.year}</span> : null}
      {type ? <span className="ai4s-zotero-item-type">{type}</span> : null}
      {item.venue ? <span className="ai4s-zotero-item-venue">{item.venue}</span> : null}
      <span className="ai4s-zotero-item-authors">{item.creators.join('; ') || '—'}</span>
    </span>
  </button>
}

function itemText(detail: ZoteroItemDetail): string {
  return [detail.title, metadata(detail), detail.abstract].filter(Boolean).join('\n')
}

function DetailEvidence({ copy, detail, onAdd, onSend }: { copy: ZoteroLibraryCopy; detail: ZoteroItemDetail; onAdd(kind: ResearchEvidenceKind, title: string, text: string, sourceKey: string, pageLabel?: string): void; onSend: ((text: string) => void) | undefined }) {
  const text = itemText(detail)
  return <><button type="button" className="ai4s-zotero-secondary-action" onClick={() => onAdd('item', detail.title, text, detail.key)}>{copy.addEvidence}</button><button type="button" className="ai4s-zotero-secondary-action" disabled={!onSend} onClick={() => onSend?.(`[Zotero item ${detail.key}]\n${text}`)}>{copy.sendEvidence}</button></>
}

/** Questions scoped to one paper; the item key lets the conversation read its full text. */
function AskPaper({ copy, detail, onSend }: { copy: ZoteroLibraryCopy; detail: ZoteroItemDetail; onSend(text: string, sent: string): void }) {
  return <section className="ai4s-zotero-ask" aria-label={copy.askPaper}><div className="ai4s-zotero-ask-actions">
    {copy.paperQuestions.map((question) => <button type="button" key={question} className="ai4s-zotero-secondary-action" onClick={() => onSend(`${format(copy.askPrompt, { question })}\n\n[Zotero item ${detail.key}]\n${itemText(detail)}`, copy.askSent)}>{question}</button>)}
  </div></section>
}

function ReaderPane({ copy, detail, pdfKey, setPdfKey, onSelectPdf, onAdd, onSend, onBrowse, onReadPdf, inlinePdf, pdfBusy }: {
  onBrowse(): void; copy: ZoteroLibraryCopy; detail: ZoteroItemDetail | undefined; pdfKey: string;
  setPdfKey(key: string): void; onSelectPdf(key: string): void; onReadPdf(key: string): void;
  inlinePdf: boolean; pdfBusy: boolean;
  onAdd(kind: ResearchEvidenceKind, title: string, text: string, sourceKey: string, pageLabel?: string): void;
  onSend: ((text: string) => void) | undefined;
}) {
  const [section, setSection] = useState<'annotations' | 'fulltext'>('annotations')
  if (!detail) return <div className="ai4s-zotero-empty ai4s-zotero-reader-empty"><LibraryControlIcon name="paper" /><p>{copy.selectHint}</p><button type="button" className="ai4s-zotero-secondary-action" onClick={onBrowse}>{copy.browseLibrary}</button></div>
  const pdfs = detail.attachments.filter(attachment => attachment.isPdf)
  const activePdf = pdfKey || pdfs[0]?.key || ''
  const annotations = detail.annotations.filter(annotation => !activePdf || annotation.attachmentKey === activePdf)
  const fulltext = detail.fulltext?.attachmentKey === activePdf ? detail.fulltext : undefined
  return <div className="ai4s-zotero-reader">
    <header className="ai4s-zotero-reader-head"><h2>{detail.title}</h2>
      <div className="ai4s-zotero-reader-controls">
        {pdfs.length > 1 ? <select value={activePdf} onChange={event => { setPdfKey(event.target.value); onSelectPdf(event.target.value) }} aria-label={copy.attachments}>
          {pdfs.map(pdf => <option key={pdf.key} value={pdf.key}>{pdf.title}</option>)}
        </select> : null}
        {activePdf ? <button type="button" className="ai4s-zotero-secondary-action" disabled={pdfBusy} title={copy.openPdfTab} onClick={() => onReadPdf(activePdf)}><LibraryControlIcon name="external" />{pdfBusy ? copy.openingPdf : copy.readPdf}</button> : null}
      </div>
    </header>
    {inlinePdf && activePdf ? <iframe className="ai4s-zotero-pdf ai4s-zotero-reader-pdf" title={copy.readPdf} src={`${zoteroFileUrl(activePdf)}#navpanes=0&view=FitH`} /> : null}
    <nav className="ai4s-zotero-excerpt-tabs" aria-label={copy.readerTab}>
      <button type="button" aria-current={section === 'annotations' ? 'page' : undefined} onClick={() => setSection('annotations')}>{copy.annotations}<small>{annotations.length}</small></button>
      <button type="button" aria-current={section === 'fulltext' ? 'page' : undefined} onClick={() => setSection('fulltext')}>{copy.fullText}{fulltext ? <small>{fulltext.content.length.toLocaleString()}</small> : null}</button>
    </nav>
    {section === 'annotations' ? <section className="ai4s-zotero-reader-section">
      {annotations.length ? <ul className="ai4s-zotero-annotation-list">{annotations.map(annotation => <li key={annotation.key}>
        <div><span className="ai4s-zotero-badge">{annotation.type}</span>{annotation.pageLabel ? <small> · p. {annotation.pageLabel}</small> : null}</div>
        {annotation.text ? <p>{annotation.text}</p> : null}{annotation.comment ? <p className="ai4s-zotero-muted">{annotation.comment}</p> : null}
        <div className="ai4s-zotero-evidence-actions"><button type="button" className="ai4s-zotero-link-button" onClick={() => onAdd('annotation', `${detail.title} · ${annotation.type}`, [annotation.text, annotation.comment].filter(Boolean).join('\n'), annotation.key, annotation.pageLabel)}>{copy.addAnnotation}</button><button type="button" className="ai4s-zotero-link-button" disabled={!onSend} onClick={() => onSend?.(`[Zotero annotation ${annotation.key} on ${detail.title}]\n${[annotation.text, annotation.comment].filter(Boolean).join('\n')}`)}>{copy.sendEvidence}</button></div>
      </li>)}</ul> : <p className="ai4s-zotero-muted ai4s-zotero-excerpt-empty">{copy.noAnnotations}</p>}
    </section> : <section className="ai4s-zotero-reader-section">
      {fulltext ? <><div className="ai4s-zotero-evidence-actions"><button type="button" className="ai4s-zotero-secondary-action" onClick={() => onAdd('fulltext', `${detail.title} · ${copy.fullText}`, fulltext.content, fulltext.attachmentKey)}>{copy.addFullText}</button><button type="button" className="ai4s-zotero-secondary-action" disabled={!onSend} onClick={() => onSend?.(`[Zotero fulltext ${fulltext.attachmentKey} for ${detail.title}]\n${fulltext.content}`)}>{copy.sendEvidence}</button></div><pre className="ai4s-zotero-fulltext">{fulltext.content.slice(0, 40000)}</pre></> : <p className="ai4s-zotero-muted ai4s-zotero-excerpt-empty">{copy.noFullText}</p>}
    </section>}
  </div>
}

export function ZoteroLibraryDock({ copy, controller, researchSets, onSendToAssistant, onOpenPdf, view: controlledView, onViewChange, showNavigation = true, layout = 'workspace' }: Props) {
  const state = useSyncExternalStore(controller.store.subscribe, () => controller.store.getSnapshot())
  const researchState = useSyncExternalStore(researchSets.store.subscribe, () => researchSets.store.getSnapshot())
  const compact = layout === 'conversation'
  const panelRef = useRef<HTMLElement>(null)
  const [panelWidth, setPanelWidth] = useState(0)
  const wide = compact && panelWidth >= 760
  const collectionsId = useId()
  const [collectionsOpen, setCollectionsOpen] = useState(false)
  const collectionDrawerOpen = compact && !wide && collectionsOpen
  const restoreCollectionsFocus = useRef(false)
  const collectionsButton = useRef<HTMLButtonElement>(null)
  const [localView, setLocalView] = useState<View>('library')
  const view = controlledView ?? localView
  const setView = (next: View) => { setLocalView(next); onViewChange?.(next) }
  const [draft, setDraft] = useState(state.query)
  const [copyState, setCopyState] = useState(false)
  const [pdfKey, setPdfKey] = useState('')
  const [inlinePdf, setInlinePdf] = useState(false)
  const [pdfBusy, setPdfBusy] = useState(false)
  const pdfRequest = useRef<AbortController>(undefined)
  const [askOpen, setAskOpen] = useState(false)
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
  const restoreItemFocus = useRef<HTMLElement | null>(null)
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
    if (collectionDrawerOpen) closeCollections()
  }
  const selected = state.detail?.key === state.selectedKey ? state.detail : undefined
  const detailOpen = view === 'library' && !!state.selectedKey && !collectionDrawerOpen
  const closeDetails = (): void => {
    const row = listRef.current?.querySelector<HTMLButtonElement>('[aria-current="true"]') ?? searchRef.current
    restoreItemFocus.current = row
    controller.clearSelection()
  }
  useEffect(() => { void controller.attach(); researchSets.attach() }, [controller, researchSets])
  // While Zotero is unreachable, probe the loopback port so the library
  // connects by itself once the user opens Zotero or enables its local API.
  const disconnected = state.status === 'error' && !state.connection.connected
  useEffect(() => {
    if (!disconnected) return
    const probe = (): void => { if (document.visibilityState !== 'hidden') void controller.reconnect() }
    const timer = setInterval(probe, 4_000)
    window.addEventListener('focus', probe)
    return () => { clearInterval(timer); window.removeEventListener('focus', probe) }
  }, [controller, disconnected])
  useEffect(() => {
    const element = panelRef.current
    if (!compact || !element) return
    setPanelWidth(element.getBoundingClientRect().width)
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(entries => setPanelWidth(entries[0]?.contentRect.width ?? 0))
    observer.observe(element)
    return () => observer.disconnect()
  }, [compact])
  useEffect(() => () => pdfRequest.current?.abort(), [])
  useEffect(() => { pdfRequest.current?.abort(); setPdfBusy(false) }, [state.selectedKey])
  useEffect(() => { if (wide) setCollectionsOpen(false) }, [wide])
  useEffect(() => { setDraft(state.query) }, [state.query])
  useEffect(() => {
    if (!state.selectedKey && restoreItemFocus.current) {
      restoreItemFocus.current.focus({ preventScroll: true })
      restoreItemFocus.current = null
    }
  }, [state.selectedKey])
  useEffect(() => {
    if (!compact || view !== 'library') return
    if (collectionDrawerOpen) collectionFilterRef.current?.focus()
    else if (restoreCollectionsFocus.current) {
      collectionsButton.current?.focus({ preventScroll: true })
      restoreCollectionsFocus.current = false
    }
  }, [compact, collectionDrawerOpen, view])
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
    setInlinePdf(false)
    setAskOpen(false)
    setTagDraft(selected?.tags.join(', ') ?? '')
    setCollectionDraft(selected?.collections ?? [])
    setNoteDraft('')
    setEditingNote(undefined)
  }, [state.selectedKey, selected?.tags, selected?.collections])
  useEffect(() => {
    const attachmentKey = pdfKey || selected?.attachments.find((attachment) => attachment.isPdf)?.key
    if (view === 'reader' && selected && attachmentKey && selected.fulltext?.attachmentKey !== attachmentKey) void controller.loadFulltext(attachmentKey)
  }, [controller, pdfKey, selected, view])

  const readPdf = async (key: string): Promise<void> => {
    pdfRequest.current?.abort()
    const request = new AbortController()
    pdfRequest.current = request
    setPdfBusy(true); setWriteMessage('')
    try {
      const opened = await onOpenPdf?.(key, request.signal)
      if (request.signal.aborted) return
      if (!opened) { setPdfKey(key); setInlinePdf(true); setView('reader') }
    } catch (error) {
      if (!request.signal.aborted) setWriteMessage(error instanceof Error ? error.message : String(error))
    } finally {
      if (!request.signal.aborted) setPdfBusy(false)
    }
  }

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
    void controller.openZotero(selected.key).catch((error: unknown) => setWriteMessage(launchError(copy, error)))
  }
  const addEvidence = (kind: ResearchEvidenceKind, title: string, text: string, sourceKey: string, pageLabel?: string): void => {
    researchSets.add({ kind, title, text, sourceKey, ...(pageLabel ? { pageLabel } : {}) })
    setWriteMessage(copy.evidenceAdded)
  }
  const sendEvidence: ((text: string, sent?: string) => void) | undefined = onSendToAssistant === undefined ? undefined : (text, sent = copy.sentEvidence) => {
    if (!text.trim()) return
    void Promise.resolve(onSendToAssistant(text)).then(() => setWriteMessage(sent)).catch((error: unknown) => setWriteMessage(error instanceof Error ? error.message : String(error)))
  }
  const runWrite = async (action: () => Promise<void>, success = ''): Promise<void> => {
    // The controller asks Zotero for access on demand; its dialog may open behind DSH.
    setWriteMessage(state.connection.writeAuthorized ? '' : copy.authorizeHint)
    setWriteBusy(true)
    try { await action(); setWriteMessage(success) } catch (error) { setWriteMessage(error instanceof ZoteroRouteError && error.code === 'ZOTERO_WRITE_DENIED' ? copy.writeDenied : error instanceof Error ? error.message : String(error)) } finally { setWriteBusy(false) }
  }
  const changeReading = (next: ReadingState): void => {
    if (!selected || selected.version === undefined || writeBusy || readingState(selected.tags) === next) return
    if (!confirmWrite(copy.readingConfirm.replace('{status}', readingLabel(copy, next)))) return
    void runWrite(() => controller.setReadingState(selected.key, selected.version!, selected.tags, next), copy.readingSaved)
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

  const evidenceCount = researchState.sets.find(set => set.id === researchState.activeSetId)?.evidence.length ?? 0
  const navigationBar = showNavigation ? <nav className="ai4s-zotero-tabs" aria-label={copy.title}>
    <button type="button" className={view === 'library' ? 'is-selected' : ''} aria-current={view === 'library' ? 'page' : undefined} onClick={() => setView('library')}>{copy.libraryTab}</button>
    <button type="button" className={view === 'reader' ? 'is-selected' : ''} aria-current={view === 'reader' ? 'page' : undefined} onClick={() => setView('reader')}>{copy.readerTab}</button>
    <button type="button" className={view === 'sets' ? 'is-selected' : ''} aria-current={view === 'sets' ? 'page' : undefined} onClick={() => setView('sets')}>{copy.setsTab}{evidenceCount ? <small>{evidenceCount}</small> : null}</button>
  </nav> : null
  const firstPdf = selected?.attachments.find(attachment => attachment.isPdf)
  const selectedCollections = state.collections.filter(collection => selected?.collections.includes(collection.key))

  return <section ref={panelRef} className="ai4s-zotero" data-layout={layout} data-columns={compact ? wide ? 2 : 1 : undefined} aria-label={copy.title}>
    <div className="ai4s-zotero-content" aria-hidden={detailOpen || undefined}
      ref={node => { node?.toggleAttribute('inert', detailOpen) }}>
    {view !== 'sets' || showNavigation ? <header className="ai4s-zotero-head">
      {compact ? navigationBar : <div className="ai4s-zotero-heading"><span className="ai4s-zotero-mark">Z</span><div><small>{copy.eyebrow}</small><h1>{copy.title}</h1></div></div>}
      <div className="ai4s-zotero-head-actions"><span className={`ai4s-zotero-status${state.connection.connected ? ' is-connected' : ''}`} title={state.connection.connected ? copy.connected : copy.offline}><i /><span>{state.connection.connected ? copy.connected : copy.offline}</span></span><button type="button" className="ai4s-zotero-refresh" onClick={() => { void controller.refresh() }} aria-label={copy.refresh} title={copy.refresh} disabled={state.status === 'loading' || state.itemsLoading}><LibraryControlIcon name="refresh" /></button></div>
    </header> : null}
    {view !== 'sets' && !state.connection.connected && state.status !== 'loading' ? <ConnectHint copy={copy} reason={state.connection.reason} error={state.error} onOpen={() => controller.openZotero()} onRetry={() => { void controller.refresh() }} /> : null}
    {!compact ? navigationBar : null}
    {!showNavigation && view === 'reader' ? <button className="ai4s-zotero-back" type="button" onClick={() => setView('library')}>← {copy.libraryTab}</button> : null}
    {writeMessage && !detailOpen ? <p className="ai4s-zotero-write-message" role="status">{writeMessage}</p> : null}
    {view === 'reader' ? <ReaderPane onReadPdf={key => { void readPdf(key) }} inlinePdf={inlinePdf} pdfBusy={pdfBusy} onBrowse={() => setView('library')} copy={copy} detail={selected} pdfKey={pdfKey} setPdfKey={setPdfKey} onSelectPdf={(key) => { void controller.loadFulltext(key) }} onAdd={addEvidence} onSend={sendEvidence} /> : view === 'sets' ? <ResearchSetsPane onBrowse={() => setView('library')} copy={copy} state={researchState} controller={researchSets} onSend={onSendToAssistant} /> : <div className={`ai4s-zotero-workspace${collectionDrawerOpen ? ' choosing-collection' : ''}`} onKeyDown={event => { if (event.key === 'Escape' && !event.nativeEvent.isComposing && collectionDrawerOpen) { event.preventDefault(); event.stopPropagation(); closeCollections() } }}>
      <aside id={collectionsId} className="ai4s-zotero-collections" aria-label={copy.collections} hidden={compact && !wide && !collectionsOpen}>
        <div className="ai4s-zotero-section-title">{compact && !wide ? <button type="button" className="ai4s-zotero-collections-close" aria-label={copy.hideCollections} title={copy.hideCollections} onClick={closeCollections}><LibraryControlIcon name="close" /></button> : null}<span>{copy.collections}</span><small>{state.collections.length}</small><button type="button" className="ai4s-zotero-tree-toggle" disabled={!branchKeys.size || !!collectionQuery} aria-label={collectionsExpanded ? copy.collapseAllCollections : copy.expandAllCollections} title={collectionsExpanded ? copy.collapseAllCollections : copy.expandAllCollections} onClick={() => setExpandedCollections(collectionsExpanded ? new Set() : new Set(branchKeys))}><LibraryControlIcon name={collectionsExpanded ? 'collapse' : 'expand'} /></button></div>
        <div className="ai4s-zotero-collection-search"><LibraryControlIcon name="search" /><input ref={collectionFilterRef} type="search" value={collectionFilter} onChange={event => setCollectionFilter(event.target.value)} placeholder={copy.filterCollections} aria-label={copy.filterCollections} />{collectionFilter ? <button type="button" aria-label={copy.clearCollectionFilter} title={copy.clearCollectionFilter} onClick={() => { setCollectionFilter(''); collectionFilterRef.current?.focus() }}><LibraryControlIcon name="close" /></button> : null}</div>
        <div className={`ai4s-zotero-collection-row ai4s-zotero-root${state.collectionKey === '' ? ' is-selected' : ''}`}><span className="ai4s-zotero-collection-spacer" aria-hidden="true" /><button type="button" className="ai4s-zotero-collection" title={copy.allItems} aria-current={state.collectionKey === '' ? 'page' : undefined} onClick={() => selectCollection('')}><LibraryControlIcon name="library" /><span className="ai4s-zotero-collection-name">{copy.allItems}</span></button></div>
        <div className="ai4s-zotero-tree">{filteredForest.length ? <CollectionRows nodes={filteredForest} selected={state.collectionKey} copy={copy} expandedKeys={expandedCollections} filtering={!!collectionQuery} onToggle={toggleCollection} onSelect={selectCollection} /> : <p className="ai4s-zotero-empty-small" role="status">{state.collectionsLoading ? copy.loading : collectionQuery ? copy.noMatchingCollections : copy.noCollections}</p>}</div>
        <div className="ai4s-zotero-collection-footer">{creatingCollection ? <form className="ai4s-zotero-create-collection" onSubmit={createCollection}><input ref={collectionNameRef} value={collectionName} onChange={(event) => setCollectionName(event.target.value)} placeholder={copy.collectionNamePlaceholder} aria-label={copy.collectionNamePlaceholder} /><div><button type="button" onClick={() => setCreatingCollection(false)}>{copy.closePdf}</button><button type="submit" disabled={writeBusy || !collectionName.trim()}>{copy.createCollection}</button></div></form> : <button type="button" className="ai4s-zotero-new-collection" onClick={() => setCreatingCollection(true)}><LibraryControlIcon name="plus" />{copy.newCollection}</button>}</div>
      </aside>
      <main className="ai4s-zotero-list-pane" hidden={collectionDrawerOpen}>
        <div className="ai4s-zotero-browse-head">{compact && !wide ? <button ref={collectionsButton} type="button" className="ai4s-zotero-collections-trigger" aria-label={copy.showCollections} title={copy.showCollections} aria-controls={collectionsId} aria-expanded={collectionsOpen} onClick={() => setCollectionsOpen(true)}><LibraryControlIcon name="panel" /><span>{copy.collections}</span></button> : null}<nav ref={breadcrumbRef} className="ai4s-zotero-breadcrumbs" aria-label={copy.collectionPath}><button type="button" aria-current={!state.collectionKey ? 'page' : undefined} onClick={() => selectCollection('')}><LibraryControlIcon name="library" /><span>{copy.myLibrary}</span></button>{path.map((collection, index) => <span className="ai4s-zotero-crumb" key={collection.key}><span aria-hidden="true">/</span><button type="button" title={collection.name} aria-current={index === path.length - 1 ? 'page' : undefined} onClick={() => selectCollection(collection.key)}>{collection.name}</button></span>)}</nav><span className="ai4s-zotero-total">{format(copy.itemCount, { count: state.total.toLocaleString() })}</span><select className="ai4s-reading-filter" aria-label={copy.readingStatus} title={copy.readingStatus} value={state.readingFilter || 'all'} onChange={event => { void controller.filterReading(event.target.value as ReadingFilter) }}><option value="all">{copy.readingAll}</option>{READING_STATES.map(value => <option key={value} value={value}>{readingLabel(copy, value)}</option>)}</select></div>
        <form className="ai4s-zotero-search" onSubmit={(event) => { event.preventDefault(); submitSearch() }}><LibraryControlIcon name="search" /><input ref={searchRef} type="search" value={draft} onChange={(event) => setDraft(event.target.value)} placeholder={state.collectionKey ? format(copy.searchCollection, { name: path.at(-1)?.name ?? copy.collections }) : copy.search} aria-label={copy.search} />{draft || state.query ? <button type="button" className="ai4s-zotero-clear-search" aria-label={copy.clearSearch} title={copy.clearSearch} onClick={clearSearch}><LibraryControlIcon name="close" /></button> : null}<button type="submit" aria-label={copy.search} title={copy.search}><LibraryControlIcon name="enter" /></button></form>
        {state.query ? <div className="ai4s-zotero-search-summary" role="status"><span>{format(copy.searchResults, { query: state.query })}</span><button type="button" onClick={clearSearch}>{copy.clearSearch}</button></div> : null}
        {state.error && state.connection.connected ? <p className="ai4s-zotero-inline-error" role="alert">{state.error}</p> : null}
        <div ref={listRef} className="ai4s-zotero-items" aria-busy={state.itemsLoading}>{state.items.length ? state.items.map((item) => <ItemRow copy={copy} key={item.key} item={item} selected={state.selectedKey === item.key} onSelect={() => { void controller.selectItem(item.key, true) }} />) : <div className="ai4s-zotero-empty">{state.itemsLoading || state.status === 'loading' ? copy.loading : copy.noItems}</div>}</div>
        <footer className="ai4s-zotero-pagination"><span className="ai4s-zotero-range" role="status">{state.itemsLoading ? copy.loading : format(copy.itemRange, { start: state.items.length ? state.offset + 1 : 0, end: state.offset + state.items.length, total: state.total.toLocaleString() })}</span><div><button type="button" disabled={!canPrevious} onClick={() => { void controller.previous() }}>‹ {copy.previous}</button><span>{format(copy.page, { count: page })}</span><button type="button" disabled={!canNext} onClick={() => { void controller.next() }}>{copy.next} ›</button></div></footer>
      </main>
    </div>}
    </div>
      {detailOpen ? <ZoteroDetailDialog key={state.selectedKey} label={copy.details} closeLabel={copy.closeDetails} onClose={closeDetails}>
        {writeMessage ? <p className="ai4s-zotero-write-message" role="status">{writeMessage}</p> : null}
        {state.error ? <p className="ai4s-zotero-inline-error" role="alert">{state.error}</p> : null}
        {state.detailLoading ? <div className="ai4s-zotero-empty">{copy.loading}</div> : selected ? <>
          <h2>{selected.title}</h2>
          <p className="ai4s-zotero-authors">{selected.creators.join('; ')}</p>
          <p className="ai4s-zotero-detail-meta">{[selected.venue, selected.year].filter(Boolean).join(' · ')}</p>
          <div className="ai4s-zotero-metadata-strip">
            <label className="ai4s-reading-control">{copy.readingStatus}<select aria-label={copy.readingStatus} disabled={writeBusy || selected.version === undefined} value={readingState(selected.tags)} onChange={event => changeReading(event.target.value as ReadingState)}>{READING_STATES.map(value => <option key={value} value={value}>{readingLabel(copy, value)}</option>)}</select></label>
          <details className="ai4s-zotero-compact-disclosure"><summary><LibraryControlIcon name="folder" /><span className="ai4s-zotero-meta-preview">{selectedCollections[0]?.name || copy.assignCollections}</span>{selectedCollections.length > 1 ? <span>+{selectedCollections.length - 1}</span> : null}</summary><div className="ai4s-zotero-compact-content"><div className="ai4s-zotero-chip-list">{selectedCollections.length ? selectedCollections.map(collection => <button type="button" key={collection.key} onClick={() => selectCollection(collection.key)}><LibraryControlIcon name="folder" />{collection.name}</button>) : <span className="ai4s-zotero-muted">{copy.none}</span>}</div>
            <details key={`${selected.key}-collections`} className="ai4s-zotero-edit-section"><summary>{copy.edit}</summary><div className="ai4s-zotero-collection-checks">{state.collections.map(collection => <label key={collection.key}><input type="checkbox" checked={collectionDraft.includes(collection.key)} onChange={event => setCollectionDraft(current => event.target.checked ? [...new Set([...current, collection.key])] : current.filter(key => key !== collection.key))} />{collection.name}</label>)}</div>{selected.version !== undefined ? <button type="button" className="ai4s-zotero-secondary-action" disabled={writeBusy} onClick={saveCollections}>{copy.saveCollections}</button> : null}</details>
          </div></details>
          <details className="ai4s-zotero-compact-disclosure"><summary><span>{copy.tags}</span><span className="ai4s-zotero-meta-preview">{selected.tags.slice(0, 2).join(' · ') || copy.none}</span>{selected.tags.length > 2 ? <span>+{selected.tags.length - 2}</span> : null}</summary><div className="ai4s-zotero-compact-content"><div className="ai4s-zotero-chip-list">{selected.tags.length ? selected.tags.map(tag => <span key={tag}>{tag}</span>) : <span className="ai4s-zotero-muted">{copy.none}</span>}</div>
            <div className="ai4s-zotero-edit-section"><input className="ai4s-zotero-inline-input" value={tagDraft} onChange={event => setTagDraft(event.target.value)} placeholder={copy.tagsPlaceholder} aria-label={copy.tags} />{selected.version !== undefined ? <button type="button" className="ai4s-zotero-secondary-action" disabled={writeBusy} onClick={saveTags}>{copy.saveTags}</button> : null}</div>
          </div></details>
          </div>
          <div className="ai4s-zotero-detail-actions">
            {firstPdf ? <button type="button" className="ai4s-zotero-read-action" disabled={pdfBusy} title={onOpenPdf ? copy.openPdfTab : copy.readPdf} onClick={() => { void readPdf(firstPdf.key) }}><LibraryControlIcon name="paper" />{pdfBusy ? copy.openingPdf : copy.readPdf}<LibraryControlIcon name="external" /></button> : null}
            {sendEvidence ? <button type="button" className="ai4s-zotero-ask-trigger" aria-expanded={askOpen} onClick={() => setAskOpen(open => !open)}><LibraryControlIcon name="ask" />{copy.askPaper}</button> : null}
            <button type="button" onClick={() => { void copyCitation() }}><LibraryControlIcon name="copy" />{copyState ? copy.copied : copy.copy}</button>
          </div>
          {askOpen && sendEvidence ? <AskPaper copy={copy} detail={selected} onSend={sendEvidence} /> : null}
          <div className="ai4s-zotero-detail-secondary"><DetailEvidence copy={copy} detail={selected} onAdd={addEvidence} onSend={sendEvidence} /><button type="button" className="ai4s-zotero-link-button" onClick={openInZotero}><LibraryControlIcon name="external" />{copy.open}</button></div>
          <div className="ai4s-zotero-detail-resources">
          <details className="ai4s-zotero-compact-disclosure"><summary>{copy.attachments}<span className="ai4s-zotero-meta-count">{selected.attachments.length}</span></summary><div className="ai4s-zotero-compact-content">{selected.attachments.length ? <ul className="ai4s-zotero-attachments">{selected.attachments.map(attachment => <li key={attachment.key}>{attachment.isPdf ? <button type="button" className="ai4s-zotero-attachment-button" disabled={pdfBusy} onClick={() => { void readPdf(attachment.key) }} title={onOpenPdf ? copy.openPdfTab : copy.readPdf}><span className="is-pdf">PDF</span><span title={attachment.filename || attachment.title}>{attachment.filename || attachment.title}</span><LibraryControlIcon name="external" /></button> : <><span>FILE</span><span title={attachment.title}>{attachment.title}</span></>}</li>)}</ul> : <p className="ai4s-zotero-muted">{copy.noFullText}</p>}</div></details>
            <button type="button" className="ai4s-zotero-link-button" onClick={() => setView('reader')}>{copy.annotations} / {copy.fullText}</button>
            {selected.doi ? <a href={`https://doi.org/${encodeURI(selected.doi)}`} title={selected.doi} target="_blank" rel="noopener noreferrer">DOI<LibraryControlIcon name="external" /></a> : null}
            {selected.url && /^https?:\/\//i.test(selected.url) ? <a href={selected.url} title={selected.url} target="_blank" rel="noopener noreferrer">{copy.link}<LibraryControlIcon name="external" /></a> : null}
          </div>
          {selected.abstract ? <section><h3>{copy.abstract}</h3><p className="ai4s-zotero-abstract">{selected.abstract}</p></section> : null}
          <details key={`${selected.key}-notes`} className="ai4s-zotero-note-section"><summary>{copy.notes.replace('{count}', String(selected.notes.length))}</summary>{selected.notes.length ? <ul className="ai4s-zotero-notes">{selected.notes.map((note) => <li key={note.key}>{editingNote === note.key ? <><ZoteroNoteEditor key={note.key} note={note.note} label={copy.editNote} onChange={setEditingNoteDraft} /><div><button type="button" onClick={() => saveNote(note.key, note.version, note.parentItem ?? selected.key)}>{copy.saveNote}</button><button type="button" onClick={() => setEditingNote(undefined)}>{copy.closePdf}</button></div></> : <><p>{plainText(note.note)}</p><div><button type="button" className="ai4s-zotero-link-button" onClick={() => { setEditingNote(note.key); setEditingNoteDraft(note.note) }}>{copy.editNote}</button>{note.version !== undefined ? <button type="button" className="ai4s-zotero-link-button" onClick={() => deleteNote(note.key, note.version, note.parentItem ?? selected.key)}>{copy.deleteNote}</button> : null}<button type="button" className="ai4s-zotero-link-button" onClick={() => addEvidence('note', `${selected.title} · ${note.title}`, plainText(note.note), note.key)}>{copy.addEvidence}</button></div></>}</li>)}</ul> : <p className="ai4s-zotero-muted">{copy.noNotes}</p>}<form className="ai4s-zotero-note-form" onSubmit={createNote}><textarea value={noteDraft} onChange={(event) => setNoteDraft(event.target.value)} placeholder={copy.notePlaceholder} aria-label={copy.newNote} /><button type="submit" disabled={writeBusy || !noteDraft.trim()}>{copy.createNote}</button></form></details>
        </> : <div className="ai4s-zotero-empty ai4s-zotero-detail-empty">{copy.selectHint}</div>}
      </ZoteroDetailDialog> : null}
  </section>
}
