// @vitest-environment jsdom
import { act, createElement, useSyncExternalStore } from 'react'
import type { ComponentProps } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Ai4ScholarWorkbench } from '../src/client/Workbench.js'
import { WorkbenchController } from '../src/client/workbench-controller.js'
import { ZoteroLibraryController } from '../src/client/zotero-controller.js'
import { ResearchSetController } from '../src/client/research-sets.js'
import { zh } from '../src/client/locales.js'
import type { ZoteroCollection, ZoteroItemDetail } from '../src/shared/zotero.js'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
afterEach(() => { localStorage.clear(); vi.unstubAllGlobals() })
const paper: ZoteroItemDetail = {
  key: 'PAPER001', title: 'Traceable evidence', creators: ['Ada'], year: '2024',
  itemType: 'journalArticle', tags: [], childCount: 0, hasPdf: false,
  abstract: 'A bounded finding', collections: [], attachments: [], notes: [], annotations: [],
}

async function fixture(collections: ZoteroCollection[] = [], itemTotal = 1) {
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => { callback(0); return 0 })
  const controller = new WorkbenchController()
  controller.store.set({ ...controller.store.getSnapshot(), loading: false,
    catalog: { defaultSource: 'semantic-scholar', sources: [{ id: 'semantic-scholar', defaultLimit: 10, maxLimit: 100, needsKey: false }] },
    history: [{ source: 'semantic-scholar', query: 'Saved question' }],
  })
  const libraryRequests: { action: string; query: Record<string, string | number | undefined> }[] = []
  const library = new ZoteroLibraryController(async <T,>(action: string, query: Record<string, string | number | undefined>): Promise<T> => {
    libraryRequests.push({ action, query })
    if (action === 'status') return { connected: true } as T
    if (action === 'collections') return collections as T
    if (action === 'items') return { items: query.q === 'no-match' ? [] : [paper], total: query.q === 'no-match' ? 0 : itemTotal, offset: query.offset ?? 0, limit: 40 } as T
    return paper as T
  })
  const researchSets = new ResearchSetController('workspace-test')
  const workspace = { library, researchSets }
  const props: ComponentProps<typeof Ai4ScholarWorkbench> = {
    t: (key, params) => String((zh as Record<string, string>)[key]).replace(/\{(\w+)\}/g, (_, name: string) => String(params?.[name] ?? `{${name}}`)),
    useWorkbench: select => useSyncExternalStore(controller.store.subscribe, () => select(controller.store.getSnapshot())),
    useCard: select => select({ ref: 'test', loaded: true, configured: true, writable: true, revision: 0, draft: '', busy: false }),
    useSearch: () => { throw new Error('Settings not under test') },
    attachWorkbench: vi.fn(), refresh: vi.fn(), searchWorkbench: vi.fn(), cancelWorkbench: vi.fn(),
    editWorkbench: patch => controller.edit(patch), chooseSource: source => controller.choose(source),
    previousPage: vi.fn(), nextPage: vi.fn(), selectPaper: vi.fn(), openPluginManager: () => false,
    openZotero: vi.fn(() => true), openAssistant: vi.fn(() => true),
    researchWorkspace: () => workspace, prepareResearchDraft: vi.fn(async () => 'filled' as const),
    edit: vi.fn(), save: vi.fn(), remove: vi.fn(), testKey: vi.fn(), attachSearch: vi.fn(),
    toggleSource: vi.fn(), editCount: vi.fn(), editSearch: vi.fn(), saveSearch: vi.fn(), resetSearch: vi.fn(), discardSearch: vi.fn(),
  }
  const element = document.createElement('div')
  document.body.append(element)
  const root = createRoot(element)
  await act(async () => root.render(createElement(Ai4ScholarWorkbench, props)))
  const click = async (selector: string) => {
    const button = element.querySelector<HTMLButtonElement>(selector)
    expect(button, selector).not.toBeNull()
    await act(async () => button!.click())
  }
  const close = async () => { await act(async () => root.unmount()); element.remove(); controller.dispose() }
  const fill = async (selector: string, value: string) => {
    const input = element.querySelector<HTMLInputElement>(selector)!
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
  }
  return { controller, workspace, props, element, libraryRequests, click, fill, close }
}

describe('integrated research workspace', () => {
  it('applies a reading theme across views and restores it without changing the search draft', async () => {
    const first = await fixture()
    try {
      expect(first.element.querySelector('main')!.dataset.readingTheme).toBe('neutral')
      await act(async () => first.controller.edit({ query: 'Keep this question' }))
      await first.click('.ai4s-theme-trigger')
      expect(document.activeElement).toBe(first.element.querySelector('input[value="neutral"]'))
      await first.click('input[value="blue"]')
      expect(first.element.querySelector('main')!.dataset.readingTheme).toBe('blue')
      expect(first.element.querySelector<HTMLInputElement>('input[value="blue"]')!.checked).toBe(true)
      expect(first.element.querySelector('.ai4s-theme-popover')).not.toBeNull()
      await act(async () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })))
      expect(first.element.querySelector('.ai4s-theme-popover')).toBeNull()
      expect(document.activeElement).toBe(first.element.querySelector('.ai4s-theme-trigger'))
      await first.click('.ai4s-workspace-nav button:nth-child(2)')
      expect(first.element.querySelector('main')!.dataset.readingTheme).toBe('blue')
      await first.click('.ai4s-workspace-nav button:nth-child(3)')
      expect(first.element.querySelector('main')!.dataset.readingTheme).toBe('blue')
      await first.click('.ai4s-workspace-nav button:first-child')
      expect(first.controller.store.getSnapshot().draft.query).toBe('Keep this question')
      expect(first.props.searchWorkbench).not.toHaveBeenCalled()
    } finally { await first.close() }
    const second = await fixture()
    try {
      expect(second.element.querySelector('main')!.dataset.readingTheme).toBe('blue')
      await second.click('.ai4s-theme-trigger')
      expect(document.activeElement).toBe(second.element.querySelector('input[value="blue"]'))
      await act(async () => document.body.dispatchEvent(new Event('pointerdown', { bubbles: true })))
      expect(second.element.querySelector('.ai4s-theme-popover')).toBeNull()
      await second.click('.ai4s-theme-trigger')
      await act(async () => second.element.querySelector<HTMLButtonElement>('.ai4s-wb-assistant-trigger')!.focus())
      expect(second.element.querySelector('.ai4s-theme-popover')).toBeNull()
      expect(document.activeElement).toBe(second.element.querySelector('.ai4s-wb-assistant-trigger'))
    } finally { await second.close() }
  })

  it('falls back to neutral for an unrecognized saved theme', async () => {
    localStorage.setItem('ai4scholar:reading-theme', 'removed-theme')
    const f = await fixture()
    try { expect(f.element.querySelector('main')!.dataset.readingTheme).toBe('neutral') }
    finally { await f.close() }
  })

  it('starts with the assistant collapsed and remembers an explicit choice across mounts', async () => {
    const first = await fixture()
    try {
      expect(first.element.querySelector('aside')!.getAttribute('aria-hidden')).toBe('true')
      expect(first.element.querySelector('aside')!.hasAttribute('inert')).toBe(true)
      await first.click('.ai4s-wb-assistant-trigger')
      expect(first.element.querySelector('aside')!.getAttribute('aria-hidden')).toBe('false')
    } finally { await first.close() }
    const second = await fixture()
    try {
      expect(second.element.querySelector('.ai4s-wb-assistant-trigger')!.getAttribute('aria-expanded')).toBe('true')
      await second.click('.ai4s-assistant-collapse')
    } finally { await second.close() }
    const third = await fixture()
    try {
      expect(third.element.querySelector('aside')!.getAttribute('aria-hidden')).toBe('true')
    } finally { await third.close() }
  })

  it('keeps the assistant and theme selection usable when preference storage is blocked', async () => {
    const read = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('Blocked') })
    const write = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('Blocked') })
    const f = await fixture()
    try {
      expect(f.element.querySelector('main')!.dataset.readingTheme).toBe('neutral')
      await f.click('.ai4s-theme-trigger')
      await f.click('input[value="paper"]')
      expect(f.element.querySelector('main')!.dataset.readingTheme).toBe('paper')
      await f.click('.ai4s-theme-popover header button')
      expect(f.element.querySelector('aside')!.hasAttribute('inert')).toBe(true)
      await f.click('.ai4s-wb-assistant-trigger')
      expect(f.element.querySelector('aside')!.getAttribute('aria-hidden')).toBe('false')
    } finally { await f.close(); read.mockRestore(); write.mockRestore() }
  })

  it('opens paper details on demand and restores row focus when closed', async () => {
    const f = await fixture()
    try {
      await f.click('.ai4s-workspace-nav button:nth-child(2)')
      expect(f.element.querySelector('.ai4s-zotero-detail')).toBeNull()
      expect(f.element.querySelector('.ai4s-zotero-workspace')!.classList.contains('has-detail')).toBe(false)
      await f.click('.ai4s-zotero-item')
      expect(f.element.querySelector('.ai4s-zotero-detail h2')!.textContent).toBe(paper.title)
      await f.click('.ai4s-zotero-detail-close')
      expect(f.element.querySelector('.ai4s-zotero-detail')).toBeNull()
      expect(document.activeElement).toBe(f.element.querySelector('.ai4s-zotero-item'))
      await f.click('.ai4s-zotero-refresh')
      expect(f.element.querySelector('.ai4s-zotero-detail')).toBeNull()
      await f.click('.ai4s-zotero-item')
      await act(async () => f.element.querySelector('.ai4s-zotero-detail-close')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })))
      expect(f.element.querySelector('.ai4s-zotero-detail')).toBeNull()
      expect(document.activeElement).toBe(f.element.querySelector('.ai4s-zotero-item'))
      await f.click('.ai4s-workspace-nav button:first-child')
      await f.click('.ai4s-reading-card li button')
      expect(f.element.querySelector('.ai4s-zotero-detail h2')!.textContent).toBe(paper.title)
    } finally { await f.close() }
  })

  it('folds nested collections independently of selecting their paper list', async () => {
    const f = await fixture([
      { key: 'ROOT', name: 'Journals', itemCount: 0 },
      { key: 'CHILD', parentKey: 'ROOT', name: 'Cell', itemCount: 1 },
      { key: 'LEAF', name: 'Reviews', itemCount: 2 },
    ])
    try {
      await f.click('.ai4s-workspace-nav button:nth-child(2)')
      const children = f.element.querySelector<HTMLElement>('.ai4s-zotero-collection-children')!
      expect(children.hidden).toBe(true)
      expect(f.element.querySelector('.ai4s-zotero-collection-toggle')!.getAttribute('aria-expanded')).toBe('false')
      expect(f.workspace.library.store.getSnapshot().collectionKey).toBe('')
      await f.click('.ai4s-zotero-collection-toggle')
      await f.click('.ai4s-zotero-collection-children .ai4s-zotero-collection')
      expect(f.workspace.library.store.getSnapshot().collectionKey).toBe('CHILD')
      expect(f.element.querySelector('.ai4s-zotero-detail')).toBeNull()
      expect(children.hidden).toBe(false)
    } finally { await f.close() }
  })

  it('finds nested collections with their ancestors, preserving selection when the filter is cleared', async () => {
    const f = await fixture([
      { key: 'ROOT', name: 'Journals', itemCount: 0 },
      { key: 'CHILD', parentKey: 'ROOT', name: 'Cell Biology', itemCount: 1 },
      { key: 'SIBLING', parentKey: 'ROOT', name: 'Nature', itemCount: 2 },
      { key: 'LEAF', name: 'Reviews', itemCount: 3 },
    ])
    try {
      await f.click('.ai4s-workspace-nav button:nth-child(2)')
      const before = f.libraryRequests.length
      await f.fill('.ai4s-zotero-collection-search input', 'cELL')
      expect(f.libraryRequests).toHaveLength(before)
      const tree = f.element.querySelector('.ai4s-zotero-tree')!
      expect(tree.textContent).toContain('Journals')
      expect(tree.textContent).toContain('Cell Biology')
      expect(tree.textContent).not.toContain('Nature')
      expect(tree.textContent).not.toContain('Reviews')
      expect(tree.querySelector<HTMLElement>('.ai4s-zotero-collection-children')!.hidden).toBe(false)
      await f.click('.ai4s-zotero-collection-children .ai4s-zotero-collection')
      expect(f.libraryRequests.at(-1)?.query.collection).toBe('CHILD')
      expect(f.element.querySelector('.ai4s-zotero-breadcrumbs')!.textContent).toContain('Journals/Cell Biology')
      expect(f.element.querySelector<HTMLInputElement>('.ai4s-zotero-search input')!.placeholder).toContain('Cell Biology')
      await f.click('.ai4s-zotero-collection-search button')
      expect(tree.textContent).toContain('Nature')
      expect(tree.querySelector('[aria-current="page"]')!.textContent).toContain('Cell Biology')
      expect(tree.querySelector<HTMLElement>('.ai4s-zotero-collection-children')!.hidden).toBe(false)
      expect(document.activeElement).toBe(f.element.querySelector('.ai4s-zotero-collection-search input'))
      await f.click('.ai4s-zotero-breadcrumbs>button')
      expect(f.workspace.library.store.getSnapshot().collectionKey).toBe('')
      expect(f.element.querySelectorAll('.ai4s-zotero-crumb')).toHaveLength(0)
    } finally { await f.close() }
  })

  it('expands and collapses the collection tree without changing the library scope, and handles no filter matches', async () => {
    const f = await fixture([
      { key: 'ROOT', name: 'Journals', itemCount: 0 },
      { key: 'CHILD', parentKey: 'ROOT', name: 'Cell', itemCount: 1 },
    ])
    try {
      await f.click('.ai4s-workspace-nav button:nth-child(2)')
      const children = f.element.querySelector<HTMLElement>('.ai4s-zotero-collection-children')!
      const before = f.libraryRequests.length
      await f.click('.ai4s-zotero-tree-toggle')
      expect(children.hidden).toBe(false)
      await f.click('.ai4s-zotero-tree-toggle')
      expect(children.hidden).toBe(true)
      await f.fill('.ai4s-zotero-collection-search input', 'missing collection')
      expect(f.element.querySelector('.ai4s-zotero-tree [role="status"]')!.textContent).toBe('没有匹配的分类')
      await f.click('.ai4s-zotero-collection-search button')
      expect(f.element.querySelector<HTMLElement>('.ai4s-zotero-collection-children')!.hidden).toBe(true)
      expect(f.libraryRequests).toHaveLength(before)
      expect(f.workspace.library.store.getSnapshot().collectionKey).toBe('')
    } finally { await f.close() }
  })

  it('keeps searches scoped through paging and clears both the query and page, including empty results', async () => {
    const f = await fixture([{ key: 'ROOT', name: 'Journals', itemCount: 81 }], 81)
    try {
      await f.click('.ai4s-workspace-nav button:nth-child(2)')
      await f.click('.ai4s-zotero-tree .ai4s-zotero-collection')
      await f.fill('.ai4s-zotero-search input', '2024')
      await f.click('.ai4s-zotero-search button[type="submit"]')
      expect(f.libraryRequests.at(-1)?.query).toMatchObject({ collection: 'ROOT', q: '2024', offset: 0 })
      expect(f.element.querySelector('.ai4s-zotero-search-summary')!.textContent).toContain('2024')
      await f.click('.ai4s-zotero-pagination button:last-child')
      expect(f.libraryRequests.at(-1)?.query).toMatchObject({ collection: 'ROOT', q: '2024', offset: 40 })
      await f.click('.ai4s-zotero-clear-search')
      expect(f.libraryRequests.at(-1)?.query).toMatchObject({ collection: 'ROOT', q: undefined, offset: 0 })
      expect(f.element.querySelector('.ai4s-zotero-search-summary')).toBeNull()
      expect(document.activeElement).toBe(f.element.querySelector('.ai4s-zotero-search input'))
      await f.fill('.ai4s-zotero-search input', 'no-match')
      await f.click('.ai4s-zotero-search button[type="submit"]')
      expect(f.element.querySelectorAll('.ai4s-zotero-item')).toHaveLength(0)
      expect(f.element.querySelector('.ai4s-zotero-range')!.textContent).toBe('0–0 / 0 篇')
      await f.click('.ai4s-zotero-search-summary button')
      expect(f.element.querySelectorAll('.ai4s-zotero-item')).toHaveLength(1)
      expect(f.workspace.library.store.getSnapshot().collectionKey).toBe('ROOT')
    } finally { await f.close() }
  })

  it('switches views without host navigation or paid search, preserving search and assistant drafts', async () => {
    const f = await fixture()
    try {
      await f.click('.ai4s-recent-card li button')
      expect(f.controller.store.getSnapshot().draft.query).toBe('Saved question')
      await f.click('.ai4s-wb-assistant-trigger')
      await f.click('.ai4s-assistant-suggestions button')
      const draft = f.element.querySelector<HTMLTextAreaElement>('.ai4s-assistant textarea')!.value
      await f.click('.ai4s-assistant-collapse')
      const assistant = f.element.querySelector('aside')!
      expect(assistant.getAttribute('aria-hidden')).toBe('true')
      expect(assistant.hasAttribute('inert')).toBe(true)
      expect(document.activeElement).toBe(f.element.querySelector('.ai4s-wb-assistant-trigger'))
      await f.click('.ai4s-workspace-nav button:nth-child(2)')
      expect(f.element.querySelector('.ai4s-zotero-workspace')).not.toBeNull()
      await f.click('.ai4s-workspace-nav button:nth-child(3)')
      expect(f.element.querySelector('.ai4s-zotero-sets')).not.toBeNull()
      await f.click('.ai4s-set-empty button')
      expect(f.element.querySelector('.ai4s-zotero-workspace')).not.toBeNull()
      await f.click('.ai4s-workspace-nav button:first-child')
      await f.click('.ai4s-wb-assistant-trigger')
      expect(f.element.querySelector('aside')).toBe(assistant)
      expect(assistant.getAttribute('aria-hidden')).toBe('false')
      expect(assistant.hasAttribute('inert')).toBe(false)
      expect(f.element.querySelector<HTMLTextAreaElement>('.ai4s-assistant textarea')!.value).toBe(draft)
      expect(f.element.querySelector<HTMLInputElement>('input[type="search"]')!.value).toBe('Saved question')
      expect(f.props.openZotero).not.toHaveBeenCalled()
      expect(f.props.searchWorkbench).not.toHaveBeenCalled()
    } finally { await f.close() }
  })

  it('records explicit reading and hands the current paper evidence to a draft only after submit', async () => {
    const f = await fixture()
    try {
      expect(f.workspace.library.store.getSnapshot().recentItems).toEqual([])
      await f.click('.ai4s-workspace-nav button:nth-child(2)')
      await f.click('.ai4s-zotero-items button')
      expect(f.workspace.library.store.getSnapshot().recentItems.map(item => item.key)).toEqual(['PAPER001'])
      await f.click('.ai4s-wb-assistant-trigger')
      await f.click('.ai4s-assistant-suggestions button')
      expect(f.props.prepareResearchDraft).not.toHaveBeenCalled()
      await f.click('.ai4s-assistant-compose button[type="submit"]')
      expect(f.props.prepareResearchDraft).toHaveBeenCalledWith(expect.stringContaining('[Zotero item PAPER001]\nTraceable evidence\nAda\nA bounded finding'))
      await f.click('.ai4s-workspace-nav button:first-child')
      expect(f.element.querySelector('.ai4s-recent-grid')!.textContent).toContain('Traceable evidence')
    } finally { await f.close() }
  })

  it('keeps IME confirmation from submitting an assistant draft and supports the explicit shortcut', async () => {
    const f = await fixture()
    try {
      await f.click('.ai4s-wb-assistant-trigger')
      await f.click('.ai4s-assistant-suggestions button')
      const textarea = f.element.querySelector<HTMLTextAreaElement>('.ai4s-assistant textarea')!
      await act(async () => textarea.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, isComposing: true, bubbles: true })))
      expect(f.props.prepareResearchDraft).not.toHaveBeenCalled()
      expect(textarea.value).not.toBe('')
      await act(async () => textarea.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true })))
      expect(f.props.prepareResearchDraft).toHaveBeenCalledOnce()
    } finally { await f.close() }
  })

  it('reports a failed set handoff instead of claiming it was sent', async () => {
    const f = await fixture()
    try {
      vi.mocked(f.props.prepareResearchDraft!).mockResolvedValue('busy' as never)
      await act(async () => f.workspace.researchSets.add({ kind: 'item', title: paper.title, text: 'Evidence', sourceKey: paper.key }))
      await f.click('.ai4s-workspace-nav button:nth-child(3)')
      await f.click('.ai4s-zotero-set-actions button')
      expect(f.element.querySelector('.ai4s-zotero-write-message')!.textContent).toBe(zh.wbAssistantBusy)
      expect(f.element.querySelector('.ai4s-zotero-set-actions button')!.textContent).toBe(zh.wbZoteroSendSet)
    } finally { await f.close() }
  })
})
