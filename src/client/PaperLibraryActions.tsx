import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { WorkbenchItem } from '../shared/workbench.js'
import type { Ai4ScholarLocaleKey } from './locales.js'
import type { ResearchWorkspace } from './ResearchWorkspace.js'
import { researchSetName } from './research-evidence-view.js'

export function PaperLibraryActions({ paper, workspace, t, onOpen }: {
  paper: WorkbenchItem
  workspace: ResearchWorkspace
  t(key: Ai4ScholarLocaleKey): string
  onOpen(key: string): void
}) {
  const library = useSyncExternalStore(workspace.library.store.subscribe, workspace.library.store.getSnapshot)
  const research = useSyncExternalStore(workspace.researchSets.store.subscribe, workspace.researchSets.store.getSnapshot)
  const [collection, setCollection] = useState('')
  const [existing, setExisting] = useState('')
  const [matching, setMatching] = useState(true)
  const [requestError, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const alive = useRef(true)
  const saving = useRef(false)
  const { connected, reason } = library.connection
  const offline = !connected && library.status === 'error'
  const checking = connected ? matching : !offline
  const error = !offline ? requestError
    : reason === 'api-disabled' ? t('wbZoteroApiDisabled')
    : reason === 'unsupported' ? t('wbZoteroUnsupported')
    : library.error || t('wbZoteroConnectHint')
  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])
  useEffect(() => {
    workspace.researchSets.attach()
    void workspace.library.attach()
  }, [workspace])
  useEffect(() => {
    setMatching(true); setError('')
    // A separate status probe distinguishes an offline library from a failed search.
    if (!connected) return
    const controller = new AbortController()
    void workspace.library.matchPaper(paper, controller.signal).then(result => {
      if (!controller.signal.aborted) setExisting(result.items[0]?.key ?? '')
    }).catch(error => {
      if (!controller.signal.aborted) setError(error instanceof Error ? error.message : String(error))
    }).finally(() => { if (!controller.signal.aborted) setMatching(false) })
    return () => controller.abort()
  }, [paper, workspace, attempt, connected])

  const retry = () => {
    if (offline) void workspace.library.refresh()
    else setAttempt(value => value + 1)
  }

  const save = async () => {
    if (saving.current || checking || existing || error) return
    saving.current = true; setBusy(true); setError('')
    try {
      if (!library.connection.writeAuthorized) await workspace.library.authorize()
      const result = await workspace.library.savePaper(paper, collection || undefined)
      if (alive.current) { setExisting(result.key); setSaved(result.kind === 'created') }
    } catch (error) {
      if (alive.current) setError(error instanceof Error ? error.message : String(error))
    } finally {
      saving.current = false
      if (alive.current) setBusy(false)
    }
  }
  const sourceKey = `external:${paper.source}:${paper.id}`
  const activeSet = research.sets.find(set => set.id === research.activeSetId)
  const added = activeSet?.evidence.some(evidence => evidence.sourceKey === sourceKey)
  const addEvidence = () => workspace.researchSets.add({ kind: 'item', sourceKey, title: paper.title,
    text: [paper.title, paper.authors.join(', '), paper.year, paper.venue, paper.doi ? `DOI: ${paper.doi}` : '', paper.url, paper.abstract].filter(Boolean).join('\n') })
  const collections = new Map(library.collections.map(row => [row.key, row]))
  const collectionLabel = (key: string) => {
    const names: string[] = [], seen = new Set<string>()
    let current = collections.get(key)
    while (current && !seen.has(current.key)) { seen.add(current.key); names.unshift(current.name); current = current.parentKey ? collections.get(current.parentKey) : undefined }
    return names.join(' / ')
  }
  return <section className="ai4s-paper-library" aria-label={t('wbSaveToZotero')}>
    <div className="ai4s-paper-library-actions">
      {existing ? <button type="button" className="ai4s-wb-button ai4s-paper-open" onClick={() => onOpen(existing)}>{t(saved ? 'wbSavedOpen' : 'wbAlreadyInLibrary')}</button> : <>
        <div className="ai4s-paper-collection">
          <select aria-label={t('wbTargetCollection')} value={collection} onChange={event => setCollection(event.target.value)} disabled={busy || checking || library.collectionsLoading}>
            <option value="">{t('wsLibrary')}</option>
            {library.collections.map(row => <option key={row.key} value={row.key}>{collectionLabel(row.key)}</option>)}
          </select>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
        </div>
        <button type="button" className="ai4s-wb-button ai4s-wb-primary ai4s-paper-save" disabled={checking || busy || !!error} onClick={() => { void save() }}>{t(busy ? 'wbSavingPaper' : checking ? 'wbCheckingLibrary' : library.connection.writeAuthorized ? 'wbSaveToZotero' : 'wbAuthorizeSave')}</button>
      </>}
      <button type="button" className="ai4s-wb-button ai4s-paper-evidence" disabled={!activeSet || added} onClick={addEvidence} title={activeSet ? researchSetName(activeSet, t('wbZoteroDefaultSet')) : undefined}>{t(added ? 'wbAddedToSet' : 'wbZoteroAddEvidence')}</button>
    </div>
    {error ? <div className="ai4s-paper-library-error" role="alert"><span>{error}</span><button type="button" className="ai4s-wb-button" disabled={busy} onClick={retry}>{t('wbRetry')}</button></div> : null}
  </section>
}
