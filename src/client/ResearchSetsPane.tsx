import { useEffect, useId, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import type { ResearchEvidence, ResearchSetController, ResearchSetState } from './research-sets.js'
import type { ZoteroLibraryCopy } from './ZoteroLibraryDock.js'
import { researchEvidenceView, researchSetName } from './research-evidence-view.js'

function SetIcon({ name }: { name: 'folder' | 'paper' | 'plus' | 'close' | 'arrow' | 'external' | 'chevron' }) {
  const paths = {
    folder: 'M3 7V5h6l3 3h9v12H3V7Z',
    paper: 'M14 3H5v18h14V8l-5-5Zm0 0v5h5M8 12h8M8 16h6',
    plus: 'M12 5v14M5 12h14', close: 'm6 6 12 12M6 18 18 6',
    arrow: 'M4 12h16m-6-6 6 6-6 6', external: 'M14 3h7v7m0-7-12 12M10 3H3v18h18v-7',
    chevron: 'm6 9 6 6 6-6',
  }
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>
}

function EvidenceRow({ entry, copy, onRemove }: { entry: ResearchEvidence; copy: ZoteroLibraryCopy; onRemove(): void }) {
  const [expanded, setExpanded] = useState(false)
  const bodyId = useId()
  const view = researchEvidenceView(entry)
  return <li className="ai4s-evidence-row">
    <span className="ai4s-evidence-mark"><SetIcon name="paper" /></span>
    <article className="ai4s-evidence-content">
      <div className="ai4s-evidence-meta"><span className="ai4s-evidence-kind">{copy.evidenceKinds[entry.kind]}</span>{view.source ? <span>{view.source}</span> : null}{entry.pageLabel ? <span>p. {entry.pageLabel}</span> : null}</div>
      <h3>{entry.title}</h3>
      {view.byline ? <p className={`ai4s-evidence-byline${expanded ? ' is-expanded' : ''}`} title={view.byline}>{view.byline}</p> : null}
      {view.body ? <p id={bodyId} className={`ai4s-evidence-body${expanded ? ' is-expanded' : ''}`}>{view.body}</p> : null}
      {(view.body || view.links.length || view.byline) ? <div className="ai4s-evidence-footer">
        {view.body || view.byline ? <button type="button" className="ai4s-evidence-expand" aria-expanded={expanded} aria-controls={view.body ? bodyId : undefined} onClick={() => setExpanded(value => !value)}>{expanded ? copy.collapse : copy.expandEvidence}<SetIcon name="chevron" /></button> : null}
        {view.links.map(link => <a key={link.kind} href={link.href} target="_blank" rel="noreferrer" title={link.title}>{link.kind === 'doi' ? 'DOI' : copy.source}<SetIcon name="external" /></a>)}
      </div> : null}
    </article>
    <button type="button" className="ai4s-evidence-remove" aria-label={`${copy.removeEvidence}：${entry.title}`} title={copy.removeEvidence} onClick={onRemove}><SetIcon name="close" /></button>
  </li>
}

export function ResearchSetsPane({ copy, state, controller, onSend, onBrowse }: {
  copy: ZoteroLibraryCopy
  state: ResearchSetState
  controller: ResearchSetController
  onBrowse(): void
  onSend: ((text: string) => Promise<unknown> | unknown) | undefined
}) {
  const [name, setName] = useState('')
  const [creating, setCreating] = useState(false)
  const [sent, setSent] = useState(false)
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState('')
  const createButton = useRef<HTMLButtonElement>(null)
  const active = state.sets.find(set => set.id === state.activeSetId)
  const currentSet = useRef(active)
  currentSet.current = active
  useEffect(() => { setSent(false); setSendError('') }, [active])
  const endCreate = (): void => { setCreating(false); setName(''); createButton.current?.focus() }
  const create = (event: FormEvent): void => { event.preventDefault(); if (controller.create(name)) endCreate() }
  const send = async (): Promise<void> => {
    if (!active || !onSend || sending) return
    setSending(true); setSent(false); setSendError('')
    try { await onSend(controller.prompt(active.id)); if (currentSet.current === active) setSent(true) }
    catch (error) { if (currentSet.current === active) setSendError(error instanceof Error ? error.message : String(error)) }
    finally { setSending(false) }
  }
  const count = (size: number): string => copy.evidence.replace('{count}', String(size))
  return <div className="ai4s-zotero-sets ai4s-research-sets">
    <aside className="ai4s-sets-sidebar" aria-label={copy.setsTab}>
      <div className="ai4s-sets-sidebar-heading"><h3>{copy.setsTab}</h3><button ref={createButton} type="button" className="ai4s-sets-new" aria-label={copy.newSet} title={copy.newSet} aria-expanded={creating} onClick={() => setCreating(value => !value)}><SetIcon name="plus" /></button></div>
      {creating ? <form className="ai4s-zotero-create-set" onSubmit={create} onKeyDown={event => { if (event.key === 'Escape' && !event.nativeEvent.isComposing) { event.stopPropagation(); endCreate() } }}>
        <input autoFocus value={name} onChange={event => setName(event.target.value)} placeholder={copy.setNamePlaceholder} aria-label={copy.setNamePlaceholder} />
        <div><button type="button" onClick={endCreate}>{copy.cancel}</button><button type="submit" disabled={!name.trim()}>{copy.createSet}</button></div>
      </form> : null}
      <nav className="ai4s-zotero-set-list" aria-label={copy.setsTab}>{state.sets.length ? state.sets.map(set => <button type="button" key={set.id} className={`ai4s-zotero-set-row${set.id === state.activeSetId ? ' is-selected' : ''}`} aria-current={set.id === state.activeSetId ? 'true' : undefined} onClick={() => controller.select(set.id)}><SetIcon name="folder" /><span title={researchSetName(set, copy.defaultSet)}>{researchSetName(set, copy.defaultSet)}<small>{count(set.evidence.length)}</small></span></button>) : <p className="ai4s-zotero-muted">{copy.noSets}</p>}</nav>
    </aside>
    {active ? <section className="ai4s-zotero-set-detail" aria-label={researchSetName(active, copy.defaultSet)}>
      <header><div className="ai4s-set-heading"><div><h2>{researchSetName(active, copy.defaultSet)}</h2><span className="ai4s-set-count">{count(active.evidence.length)}</span></div><p>{copy.setHint}</p></div><div className="ai4s-zotero-set-actions"><button type="button" className="ai4s-zotero-primary-action" disabled={sending || !active.evidence.length || !onSend} onClick={() => { void send() }}>{sent ? copy.sentSet : copy.sendSet}<SetIcon name="arrow" /></button>{state.sets.length > 1 ? <button type="button" className="ai4s-zotero-link-button" onClick={() => { if (window.confirm(copy.deleteSet)) controller.delete(active.id) }}>{copy.deleteSet}</button> : null}</div></header>
      {sendError ? <p className="ai4s-zotero-write-message" role="status">{sendError}</p> : null}
      {sent ? <span className="ai4s-sets-receipt" role="status">{copy.sentSet}</span> : null}
      {active.evidence.length ? <ul className="ai4s-zotero-evidence-list">{active.evidence.map(entry => <EvidenceRow key={entry.id} entry={entry} copy={copy} onRemove={() => controller.remove(entry.id)} />)}</ul> : <div className="ai4s-set-empty"><svg viewBox="0 0 96 72" fill="none" aria-hidden="true"><rect x="14" y="16" width="42" height="48" rx="6" stroke="currentColor" opacity=".25"/><rect x="38" y="6" width="42" height="48" rx="6" fill="var(--ws-accent-soft,var(--wb-panel))" stroke="currentColor" opacity=".7"/><path d="M48 21h22M48 29h16M48 37h19" stroke="currentColor" strokeLinecap="round" opacity=".6"/></svg><p>{copy.noEvidence}</p><button type="button" className="ai4s-zotero-primary-action" onClick={onBrowse}>{copy.myLibrary}<SetIcon name="arrow" /></button></div>}
    </section> : null}
  </div>
}
