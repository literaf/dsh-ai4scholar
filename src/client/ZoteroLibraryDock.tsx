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
  collections: string
  expandCollection: string
  collapseCollection: string
  details: string
  closeDetails: string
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
}

interface CollectionNode {
  collection: ZoteroCollection
  children: CollectionNode[]
}

type View = 'library' | 'reader' | 'sets'

function LibraryControlIcon({ name }: { name: 'search' | 'refresh' | 'enter' | 'close' }) {
  const paths = { search: 'm21 21-5-5M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0', refresh: 'M20 7v5h-5M4 17v-5h5M6 6a8 8 0 0 1 13 3M5 15a8 8 0 0 0 13 3', enter: 'M20 5v8H4m5-5-5 5 5 5', close: 'm6 6 12 12M6 18 18 6' }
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
  onSelect(key: string): void
}

function CollectionBranch({ node, selected, copy, onSelect }: Omit<CollectionRowsProps, 'nodes'> & { node: CollectionNode }) {
  const [expanded, setExpanded] = useState(true)
  const childrenId = useId()
  const active = selected === node.collection.key
  return <div className="ai4s-zotero-collection-node">
    <div className={`ai4s-zotero-collection-row${active ? ' is-selected' : ''}`}>
      {node.children.length ? <button type="button" className="ai4s-zotero-collection-toggle" aria-expanded={expanded} aria-controls={childrenId} aria-label={format(expanded ? copy.collapseCollection : copy.expandCollection, { name: node.collection.name })} onClick={() => setExpanded(value => !value)}><svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d={expanded ? 'm4 6 4 4 4-4' : 'm6 4 4 4-4 4'} /></svg></button> : <span className="ai4s-zotero-collection-spacer" aria-hidden="true" />}
      <button type="button" className="ai4s-zotero-collection" aria-current={active ? 'page' : undefined} onClick={() => onSelect(node.collection.key)}>
        <span className="ai4s-zotero-collection-name" title={node.collection.name}>{node.collection.name}</span>
        <small>{node.collection.itemCount}</small>
      </button>
    </div>
    {node.children.length ? <div id={childrenId} className="ai4s-zotero-collection-children" hidden={!expanded}><CollectionRows nodes={node.children} selected={selected} copy={copy} onSelect={onSelect} /></div> : null}
  </div>
}

function CollectionRows({ nodes, ...props }: CollectionRowsProps) {
  return <>{nodes.map(node => <CollectionBranch key={node.collection.key} node={node} {...props} />)}</>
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

function DetailEvidence({ copy, detail, onAdd, onSend }: { copy: ZoteroLibraryCopy; detail: ZoteroItemDetail; onAdd(kind: ResearchEvidenceKind, title: string, text: string, sourceKey: string, pageLabel?: string): void; onSend: ((text: string) => void) | undefined }) {
  const text = [detail.title, metadata(detail), detail.abstract].filter(Boolean).join('\n')
  return <><button type="button" className="ai4s-zotero-secondary-action" onClick={() => onAdd('item', detail.title, text, detail.key)}>{copy.addEvidence}</button><button type="button" className="ai4s-zotero-secondary-action" disabled={!onSend} onClick={() => onSend?.(`[Zotero item ${detail.key}]\n${text}`)}>{copy.sendEvidence}</button></>
}

function ReaderPane({ copy, detail, pdfKey, setPdfKey, onSelectPdf, onAdd, onSend }: { copy: ZoteroLibraryCopy; detail: ZoteroItemDetail | undefined; pdfKey: string; setPdfKey(key: string): void; onSelectPdf(key: string): void; onAdd(kind: ResearchEvidenceKind, title: string, text: string, sourceKey: string, pageLabel?: string): void; onSend: ((text: string) => void) | undefined }) {
  if (!detail) return <div className="ai4s-zotero-empty">{copy.selectHint}</div>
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

export function ZoteroLibraryDock({ copy, controller, researchSets, onSendToAssistant, view: controlledView, onViewChange, showNavigation = true }: Props) {
  const state = useSyncExternalStore(controller.store.subscribe, () => controller.store.getSnapshot())
  const researchState = useSyncExternalStore(researchSets.store.subscribe, () => researchSets.store.getSnapshot())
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
  const [writeBusy, setWriteBusy] = useState(false)
  const [writeMessage, setWriteMessage] = useState('')
  const forest = useMemo(() => collectionForest(state.collections), [state.collections])
  const listRef = useRef<HTMLDivElement>(null)
  const selected = state.detail?.key === state.selectedKey ? state.detail : undefined
  const closeDetails = (): void => {
    listRef.current?.querySelector<HTMLButtonElement>('[aria-current="true"]')?.focus({ preventScroll: true })
    controller.clearSelection()
  }
  useEffect(() => { void controller.attach(); researchSets.attach() }, [controller, researchSets])
  useEffect(() => { setDraft(state.query) }, [state.query])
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
    void runWrite(async () => { await controller.createCollection(collectionName.trim(), state.collectionKey || undefined); setCollectionName('') })
  }
  const page = state.offset === 0 ? 1 : Math.floor(state.offset / state.limit) + 1
  const canPrevious = state.offset > 0 && !state.itemsLoading
  const canNext = state.offset + state.items.length < state.total && !state.itemsLoading

  return <section className="ai4s-zotero" aria-label={copy.title}>
    {view !== 'sets' || showNavigation ? <header className="ai4s-zotero-head">
      <div className="ai4s-zotero-heading"><span className="ai4s-zotero-mark">Z</span><div><small>{copy.eyebrow}</small><h1>{copy.title}</h1></div></div>
      <div className="ai4s-zotero-head-actions"><span className={`ai4s-zotero-status${state.connection.connected ? ' is-connected' : ''}`}><i />{state.connection.connected ? copy.connected : copy.offline}</span>{state.connection.connected && !state.connection.writeAuthorized ? <button type="button" className="ai4s-zotero-authorize" disabled={writeBusy} onClick={() => { void authorize() }}>{copy.authorize}</button> : state.connection.writeAuthorized ? <span className="ai4s-zotero-authorized">✓ {copy.authorized}</span> : null}<button type="button" className="ai4s-zotero-refresh" onClick={() => { void controller.refresh() }} aria-label={copy.refresh} title={copy.refresh} disabled={state.status === 'loading' || state.itemsLoading}><LibraryControlIcon name="refresh" /></button></div>
    </header> : null}
    {view !== 'sets' && !state.connection.connected && state.status !== 'loading' ? <p className="ai4s-zotero-connect-hint" role="status">{state.error || copy.connectHint}</p> : null}
    {showNavigation ? <nav className="ai4s-zotero-tabs" aria-label={copy.title}><button type="button" className={view === 'library' ? 'is-selected' : ''} onClick={() => setView('library')}>{copy.libraryTab}</button><button type="button" className={view === 'reader' ? 'is-selected' : ''} onClick={() => setView('reader')}>{copy.readerTab}</button><button type="button" className={view === 'sets' ? 'is-selected' : ''} onClick={() => setView('sets')}>{copy.setsTab}<small>{researchState.sets.find((set) => set.id === researchState.activeSetId)?.evidence.length ?? 0}</small></button></nav> : view === 'reader' ? <button className="ai4s-zotero-back" type="button" onClick={() => setView('library')}>← {copy.libraryTab}</button> : null}
    {writeMessage ? <p className="ai4s-zotero-write-message" role="status">{writeMessage}</p> : null}
    {view === 'reader' ? <ReaderPane copy={copy} detail={selected} pdfKey={pdfKey} setPdfKey={setPdfKey} onSelectPdf={(key) => { void controller.loadFulltext(key) }} onAdd={addEvidence} onSend={sendEvidence} /> : view === 'sets' ? <SetsPane onBrowse={() => setView('library')} copy={copy} state={researchState} controller={researchSets} onSend={onSendToAssistant} /> : <div className={`ai4s-zotero-workspace${state.selectedKey ? ' has-detail' : ''}`} onKeyDown={event => { if (state.selectedKey && event.key === 'Escape' && !event.nativeEvent.isComposing) { event.preventDefault(); event.stopPropagation(); closeDetails() } }}>
      <aside className="ai4s-zotero-collections" aria-label={copy.collections}>
        <div className="ai4s-zotero-section-title"><span>{copy.collections}</span><small>{state.collections.length}</small></div>
        <div className={`ai4s-zotero-collection-row ai4s-zotero-root${state.collectionKey === '' ? ' is-selected' : ''}`}><span className="ai4s-zotero-collection-spacer" aria-hidden="true">⌂</span><button type="button" className="ai4s-zotero-collection" title={copy.allItems} aria-current={state.collectionKey === '' ? 'page' : undefined} onClick={() => { void controller.selectCollection('') }}><span className="ai4s-zotero-collection-name">{copy.myLibrary}</span></button></div>
        <div className="ai4s-zotero-tree">{forest.length ? <CollectionRows nodes={forest} selected={state.collectionKey} copy={copy} onSelect={(key) => { void controller.selectCollection(key) }} /> : <p className="ai4s-zotero-empty-small">{state.collectionsLoading ? copy.loading : copy.noCollections}</p>}</div>
        <form className="ai4s-zotero-create-collection" onSubmit={createCollection}><input value={collectionName} onChange={(event) => setCollectionName(event.target.value)} placeholder={copy.collectionNamePlaceholder} aria-label={copy.collectionNamePlaceholder} /><button type="submit" disabled={writeBusy}>＋ {copy.newCollection}</button></form>
      </aside>
      <main className="ai4s-zotero-list-pane">
        <form className="ai4s-zotero-search" onSubmit={(event) => { event.preventDefault(); submitSearch() }}><LibraryControlIcon name="search" /><input value={draft} onChange={(event) => setDraft(event.target.value)} placeholder={copy.search} aria-label={copy.search} /><button type="submit" aria-label={copy.search} title={copy.search}><LibraryControlIcon name="enter" /></button></form>
        <div className="ai4s-zotero-list-toolbar"><span>{format(copy.itemCount, { count: state.total })}</span>{state.itemsLoading ? <span className="ai4s-zotero-loading-dot" /> : null}</div>
        {state.error && state.connection.connected ? <p className="ai4s-zotero-inline-error" role="alert">{state.error}</p> : null}
        <div ref={listRef} className="ai4s-zotero-items" aria-busy={state.itemsLoading}>{state.items.length ? state.items.map((item) => <ItemRow key={item.key} item={item} selected={state.selectedKey === item.key} onSelect={() => { void controller.selectItem(item.key, true) }} />) : <div className="ai4s-zotero-empty">{state.itemsLoading || state.status === 'loading' ? copy.loading : copy.noItems}</div>}</div>
        <footer className="ai4s-zotero-pagination"><button type="button" disabled={!canPrevious} onClick={() => { void controller.previous() }}>‹ {copy.previous}</button><span>{format(copy.page, { count: page })}</span><button type="button" disabled={!canNext} onClick={() => { void controller.next() }}>{copy.next} ›</button></footer>
      </main>
      {state.selectedKey ? <aside className="ai4s-zotero-detail" aria-label={copy.details}>
        <header className="ai4s-zotero-detail-head"><span>{copy.details}</span><button type="button" className="ai4s-zotero-detail-close" aria-label={copy.closeDetails} title={copy.closeDetails} onClick={closeDetails}><LibraryControlIcon name="close" /></button></header>
        {state.detailLoading ? <div className="ai4s-zotero-empty">{copy.loading}</div> : selected ? <>
          <div className="ai4s-zotero-detail-actions"><button type="button" onClick={openInZotero}>{copy.open}</button><button type="button" onClick={() => { void copyCitation() }}>{copyState ? copy.copied : copy.copy}</button><DetailEvidence copy={copy} detail={selected} onAdd={addEvidence} onSend={sendEvidence} /></div>
          <h2>{selected.title}</h2><p className="ai4s-zotero-detail-meta">{metadata(selected)}</p>{selected.doi ? <p className="ai4s-zotero-doi">DOI: {selected.doi}</p> : null}
          {selected.abstract ? <section><h3>{copy.abstract}</h3><p className="ai4s-zotero-abstract">{selected.abstract}</p></section> : null}
          <section><div className="ai4s-zotero-section-heading"><h3>{copy.attachments}</h3><button type="button" className="ai4s-zotero-link-button" onClick={() => setView('reader')}>{copy.readerTab}</button></div>{selected.attachments.length ? <ul className="ai4s-zotero-attachments">{selected.attachments.map((attachment) => <li key={attachment.key}>{attachment.isPdf ? <button type="button" className="ai4s-zotero-attachment-button" onClick={() => { setPdfKey(attachment.key); setView('reader') }} title={copy.readPdf}><span className="is-pdf">PDF</span><span title={attachment.title}>{attachment.title}</span></button> : <><span>FILE</span><span title={attachment.title}>{attachment.title}</span></>}</li>)}</ul> : <p className="ai4s-zotero-muted">{copy.noFullText}</p>}</section>
          <section><div className="ai4s-zotero-section-heading"><h3>{copy.tags}</h3>{selected.version !== undefined ? <button type="button" className="ai4s-zotero-link-button" disabled={writeBusy} onClick={saveTags}>{copy.saveTags}</button> : null}</div><input className="ai4s-zotero-inline-input" value={tagDraft} onChange={(event) => setTagDraft(event.target.value)} placeholder={copy.tagsPlaceholder} aria-label={copy.tags} /></section>
          <section><div className="ai4s-zotero-section-heading"><h3>{copy.assignCollections}</h3>{selected.version !== undefined ? <button type="button" className="ai4s-zotero-link-button" disabled={writeBusy} onClick={saveCollections}>{copy.saveCollections}</button> : null}</div><div className="ai4s-zotero-collection-checks">{state.collections.map((collection) => <label key={collection.key}><input type="checkbox" checked={collectionDraft.includes(collection.key)} onChange={(event) => setCollectionDraft((current) => event.target.checked ? [...new Set([...current, collection.key])] : current.filter((key) => key !== collection.key))} />{collection.name}</label>)}</div></section>
          <section><div className="ai4s-zotero-section-heading"><h3>{copy.notes.replace('{count}', String(selected.notes.length))}</h3></div>{selected.notes.length ? <ul className="ai4s-zotero-notes">{selected.notes.map((note) => <li key={note.key}>{editingNote === note.key ? <><textarea value={editingNoteDraft} onChange={(event) => setEditingNoteDraft(event.target.value)} aria-label={copy.editNote} /><div><button type="button" onClick={() => saveNote(note.key, note.version, note.parentItem ?? selected.key)}>{copy.saveNote}</button><button type="button" onClick={() => setEditingNote(undefined)}>{copy.closePdf}</button></div></> : <><p>{plainText(note.note)}</p><div><button type="button" className="ai4s-zotero-link-button" onClick={() => { setEditingNote(note.key); setEditingNoteDraft(plainText(note.note)) }}>{copy.editNote}</button>{note.version !== undefined ? <button type="button" className="ai4s-zotero-link-button" onClick={() => deleteNote(note.key, note.version, note.parentItem ?? selected.key)}>{copy.deleteNote}</button> : null}<button type="button" className="ai4s-zotero-link-button" onClick={() => addEvidence('note', `${selected.title} · ${note.title}`, plainText(note.note), note.key)}>{copy.addEvidence}</button></div></>}</li>)}</ul> : <p className="ai4s-zotero-muted">{copy.noNotes}</p>}<form className="ai4s-zotero-note-form" onSubmit={createNote}><textarea value={noteDraft} onChange={(event) => setNoteDraft(event.target.value)} placeholder={copy.notePlaceholder} aria-label={copy.newNote} /><button type="submit" disabled={writeBusy || !state.connection.writeAuthorized}>{copy.createNote}</button></form></section>
        </> : <div className="ai4s-zotero-empty ai4s-zotero-detail-empty">{copy.selectHint}</div>}
      </aside> : null}
    </div>}
  </section>
}
