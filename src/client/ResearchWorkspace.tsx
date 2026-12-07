import { useEffect, useSyncExternalStore } from 'react'
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots'
import type { ZoteroLibraryController } from './zotero-controller.js'
import type { ResearchSetController } from './research-sets.js'
import { researchSetName } from './research-evidence-view.js'
import type { WorkbenchState } from './workbench-controller.js'
import type { WorkbenchItem, WorkbenchSource } from '../shared/workbench.js'
import { AssistantDock } from './AssistantDock.js'
import type { AssistantCopy } from './AssistantDock.js'
import type { AssistantOutcome } from './assistant-handoff.js'

export type WorkspaceTab = 'discover' | 'library' | 'sets'
export interface ResearchWorkspace {
  library: ZoteroLibraryController
  researchSets: ResearchSetController
}
type Translate = PropsLocale<'ai4scholar'>['t']

function ForwardIcon() {
  return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6" /></svg>
}

function HomeIcon({ kind }: { kind: 'search' | 'paper' | 'sets' }) {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
    <path d={kind === 'search' ? 'M10.5 3a7.5 7.5 0 1 0 0 15 7.5 7.5 0 0 0 0-15ZM16 16l5 5' : kind === 'paper' ? 'M6 3h9l4 4v14H6V3Zm9 0v5h4M9 12h7M9 16h5' : 'm3 7 9-4 9 4-9 4-9-4Zm0 5 9 4 9-4M3 17l9 4 9-4'} />
  </svg>
}

/** An abstract document, not a thumbnail of a paper we have not rendered. */
function PaperMark({ stacked = false }: { stacked?: boolean }) {
  return <span className={`ai4s-paper-mark${stacked ? ' is-stacked' : ''}`} aria-hidden="true">
    <span className="ai4s-paper-sheet"><span /><i /><i /><i /></span>
  </span>
}

function FolderMark() {
  return <svg className="ai4s-folder-mark" width="48" height="40" viewBox="0 0 48 40" fill="none" aria-hidden="true">
    <path className="ai4s-folder-back" d="M3 9a4 4 0 0 1 4-4h11l5 5h18a4 4 0 0 1 4 4v19H3V9Z" />
    <path className="ai4s-folder-paper" d="M9 12h30v20H9z" />
    <path className="ai4s-folder-front" d="M3 20a4 4 0 0 1 4-4h34a4 4 0 0 1 4 4v13a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V20Z" />
    <path d="M10 28h12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity=".45" />
  </svg>
}

export function ResearchOverview({ workspace, history, t, sourceLabel, onSearch, onNavigate }: {
  workspace: ResearchWorkspace
  history: WorkbenchState['history']
  t: Translate
  sourceLabel(source: WorkbenchSource): string
  onSearch(source: WorkbenchSource, query: string): void
  onNavigate(tab: WorkspaceTab): void
}) {
  const library = useSyncExternalStore(workspace.library.store.subscribe, workspace.library.store.getSnapshot)
  const research = useSyncExternalStore(workspace.researchSets.store.subscribe, workspace.researchSets.store.getSnapshot)
  useEffect(() => { void workspace.library.attach(); workspace.researchSets.attach() }, [workspace])
  const sets = research.sets.filter(set => set.evidence.length > 0)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  return <section className="ai4s-recent" aria-label={t('wsRecentWork')}>
    <div className="ai4s-section-heading"><h2>{t('wsRecentWork')}</h2></div>
    <div className="ai4s-recent-grid">
      <article className="ai4s-recent-card ai4s-reading-card">
        <header><HomeIcon kind="paper" /><h3>{t('wsRecentReading')}</h3><button type="button" onClick={() => onNavigate('library')} aria-label={t('wsLibrary')} title={t('wsLibrary')}><ForwardIcon /></button></header>
        {library.recentItems.length ? <ul>{library.recentItems.slice(0, 3).map(item => <li key={item.key}>
          <button type="button" onClick={() => { onNavigate('library'); void workspace.library.selectItem(item.key, true) }}>
            <PaperMark />
            <span className="ai4s-home-item-copy"><strong>{item.title}</strong><span className="ai4s-home-item-meta">{[item.creators[0], item.year, item.venue].filter(Boolean).join(' · ')}</span></span>
            <ForwardIcon />
          </button>
        </li>)}</ul>
          : <div className="ai4s-home-empty ai4s-reading-empty"><PaperMark stacked /><div><p>{t('wsReadingEmpty')}</p><button type="button" onClick={() => onNavigate('library')}>{t('wsBrowseLibrary')} <ForwardIcon /></button></div></div>}
        <div className="ai4s-library-status"><span className={library.connection.connected ? 'is-connected' : ''} />{library.status === 'loading' ? t('wbZoteroLoading') : library.connection.connected ? t('wsLibraryReady', { count: library.collections.length }) : t(library.connection.reason === 'not-running' ? 'wbZoteroNotRunning' : library.connection.reason === 'api-disabled' ? 'wbZoteroApiDisabled' : library.connection.reason === 'unsupported' ? 'wbZoteroUnsupported' : 'wbZoteroConnectHint')}</div>
      </article>
      <article className="ai4s-recent-card ai4s-research-card">
        <header><HomeIcon kind="sets" /><h3>{t('wbZoteroSetsTab')}</h3><button type="button" onClick={() => onNavigate('sets')} aria-label={t('wbZoteroSetsTab')} title={t('wbZoteroSetsTab')}><ForwardIcon /></button></header>
        {sets.length ? <ul>{sets.slice(0, 3).map(set => <li key={set.id}>
          <button type="button" onClick={() => { workspace.researchSets.select(set.id); onNavigate('sets') }}>
            <FolderMark /><span className="ai4s-home-item-copy"><strong>{researchSetName(set, t('wbZoteroDefaultSet'))}</strong><span className="ai4s-home-item-meta">{t('wbZoteroEvidence', { count: set.evidence.length })}</span></span><ForwardIcon />
          </button>
        </li>)}</ul>
          : <div className="ai4s-home-empty ai4s-sets-empty"><FolderMark /><div><p>{t('wsSetsEmpty')}</p><button type="button" onClick={() => onNavigate('sets')}>{t('wbZoteroCreateSet')} <ForwardIcon /></button></div></div>}
      </article>
      <article className="ai4s-recent-card ai4s-search-card">
        <header><HomeIcon kind="search" /><h3>{t('wbHistory')}</h3></header>
        {history.length ? <ul>{history.slice(0, 3).map(entry => <li key={`${entry.source}:${entry.query}`}>
          <button type="button" onClick={() => onSearch(entry.source, entry.query)}>
            <span className="ai4s-home-item-copy"><strong>{entry.query}</strong><span className="ai4s-home-item-meta">{sourceLabel(entry.source)}</span></span><ForwardIcon />
          </button>
        </li>)}</ul> : <div className="ai4s-home-empty"><p>{t('wsSearchEmpty')}</p></div>}
      </article>
    </div>

  </section>
}

export function ResearchAssistant({ workspace, copy, tab, paper, query, t, onSend }: {
  workspace: ResearchWorkspace
  copy: AssistantCopy
  tab: WorkspaceTab
  paper: WorkbenchItem | undefined
  query: string
  t: Translate
  onSend(text: string): Promise<AssistantOutcome>
}) {
  const library = useSyncExternalStore(workspace.library.store.subscribe, workspace.library.store.getSnapshot)
  const research = useSyncExternalStore(workspace.researchSets.store.subscribe, workspace.researchSets.store.getSnapshot)
  const set = research.sets.find(item => item.id === research.activeSetId)
  const localPaper = library.detail?.key === library.selectedKey && !library.detailLoading ? library.detail : undefined
  const context = tab === 'sets' ? (set ? researchSetName(set, t('wbZoteroDefaultSet')) : undefined) : tab === 'library' ? localPaper?.title : paper?.title ?? query
  const send = (text: string) => {
    let evidence = ''
    if (tab === 'sets' && set?.evidence.length) evidence = workspace.researchSets.prompt()
    else if (tab === 'library' && localPaper) evidence = [`[Zotero item ${localPaper.key}]`, localPaper.title, localPaper.creators.join(', '), localPaper.doi, localPaper.abstract].filter(Boolean).join('\n')
    else if (tab === 'discover' && paper) evidence = [`[${paper.source} ${paper.id}]`, paper.title, paper.authors.join(', '), paper.doi, paper.abstract].filter(Boolean).join('\n')
    else if (query && tab === 'discover') evidence = `${t('wsResearchQuestion')}: ${query}`
    return onSend([text, evidence].filter(Boolean).join('\n\n'))
  }
  return <AssistantDock copy={copy} contextValue={context} onSend={send} />
}
