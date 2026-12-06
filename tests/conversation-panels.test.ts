// @vitest-environment jsdom
import { act, createElement } from 'react'
import type { ComponentProps } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Ai4ScholarLibraryPanel } from '../src/client/Workbench.js'
import { useReadingTheme } from '../src/client/ReadingThemePicker.js'
import { READING_THEME_KEY } from '../src/client/reading-themes.js'
import { ZoteroLibraryController } from '../src/client/zotero-controller.js'
import { ResearchSetController } from '../src/client/research-sets.js'
import { zh } from '../src/client/locales.js'
import type { ZoteroItemDetail } from '../src/shared/zotero.js'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
afterEach(() => { localStorage.clear(); vi.unstubAllGlobals(); vi.restoreAllMocks() })

const paper: ZoteroItemDetail = {
  key: 'PAPER001', title: 'Traceable evidence', creators: ['Ada'], year: '2024',
  itemType: 'journalArticle', tags: [], childCount: 1, hasPdf: true,
  abstract: 'A bounded finding', collections: ['CELL'],
  attachments: [{ key: 'PDF00001', title: 'Paper PDF', filename: 'paper.pdf', isPdf: true }], notes: [], annotations: [],
  fulltext: { attachmentKey: 'PDF00001', content: 'Indexed evidence from the local PDF.' },
}
const t: ComponentProps<typeof Ai4ScholarLibraryPanel>['t'] = (key, params) =>
  String((zh as Record<string, string>)[key]).replace(/\{(\w+)\}/g, (_, name: string) => String(params?.[name] ?? `{${name}}`))

function ThemeControl() {
  const [, choose] = useReadingTheme()
  return createElement('button', { id: 'choose-theme', onClick: () => choose('blue') }, 'Choose theme')
}

async function fixture(panels = 1) {
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => { callback(0); return 0 })
  const resizeListeners: ResizeObserverCallback[] = []
  vi.stubGlobal('ResizeObserver', class {
    constructor(callback: ResizeObserverCallback) { resizeListeners.push(callback) }
    observe() {}
    disconnect() {}
  })
  const requests: { action: string; query: Record<string, string | number | undefined> }[] = []
  const library = new ZoteroLibraryController(async <T,>(action: string, query: Record<string, string | number | undefined>): Promise<T> => {
    requests.push({ action, query })
    if (action === 'status') return { connected: true } as T
    if (action === 'collections') return [
      { key: 'ROOT', name: 'Journals', itemCount: 0 },
      { key: 'CELL', name: 'Cell', parentKey: 'ROOT', itemCount: 1 },
    ] as T
    if (action === 'items') return { items: [paper], total: 1, offset: 0, limit: 40 } as T
    return paper as T
  })
  const researchSets = new ResearchSetController('conversation-panel-test')
  const onSend = vi.fn(async () => 'filled' as const)
  const onOpenPdf = vi.fn(async (_key: string, _signal: AbortSignal) => true)
  const element = document.createElement('div')
  document.body.append(element)
  const root = createRoot(element)
  await act(async () => root.render(createElement('div', null,
    createElement(ThemeControl),
    ...Array.from({ length: panels }, (_, index) => createElement(Ai4ScholarLibraryPanel, { key: index, t, workspace: { library, researchSets }, onSend, onOpenPdf })),
  )))
  const click = async (selector: string) => {
    const button = element.querySelector<HTMLButtonElement>(selector)
    expect(button, selector).not.toBeNull()
    await act(async () => button!.click())
  }
  const fill = async (selector: string, value: string) => {
    const input = element.querySelector<HTMLInputElement | HTMLTextAreaElement>(selector)!
    const prototype = input instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
    await act(async () => {
      Object.getOwnPropertyDescriptor(prototype, 'value')!.set!.call(input, value)
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
  }
  const escape = async () => { await act(async () => document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))) }
  const close = async () => { await act(async () => root.unmount()); element.remove(); library.dispose() }
  const resize = async (width: number) => { await act(async () => resizeListeners.forEach(listener => listener([{ contentRect: { width } } as ResizeObserverEntry], {} as ResizeObserver))) }
  return { element, library, requests, onSend, onOpenPdf, click, fill, escape, close, resize }
}

describe('conversation research panels', () => {
  it('opens a full-width collection chooser and restores the paper list and focus after selection or Escape', async () => {
    const f = await fixture()
    try {
      const collections = f.element.querySelector<HTMLElement>('.ai4s-zotero-collections')!
      const list = f.element.querySelector<HTMLElement>('.ai4s-zotero-list-pane')!
      const trigger = f.element.querySelector<HTMLButtonElement>('.ai4s-zotero-collections-trigger')!
      expect(collections.hidden).toBe(true)
      expect(list.hidden).toBe(false)
      expect(f.element.querySelector('.ai4s-zotero-heading')).toBeNull()
      const before = f.requests.length
      await f.click('.ai4s-zotero-collections-trigger')
      expect(collections.hidden).toBe(false)
      expect(list.hidden).toBe(true)
      expect(trigger.getAttribute('aria-expanded')).toBe('true')
      expect(document.activeElement).toBe(f.element.querySelector('.ai4s-zotero-collection-search input'))
      await f.fill('.ai4s-zotero-collection-search input', 'Cell')
      expect(f.requests).toHaveLength(before)
      await f.click('.ai4s-zotero-collection-children .ai4s-zotero-collection')
      expect(f.library.store.getSnapshot().collectionKey).toBe('CELL')
      expect(collections.hidden).toBe(true)
      expect(list.hidden).toBe(false)
      expect(document.activeElement).toBe(trigger)
      expect(f.element.querySelector('.ai4s-zotero-breadcrumbs')!.textContent).toContain('Journals/Cell')
      await f.click('.ai4s-zotero-collections-trigger')
      expect(f.element.querySelector<HTMLInputElement>('.ai4s-zotero-collection-search input')!.value).toBe('Cell')
      await f.escape()
      expect(collections.hidden).toBe(true)
      expect(document.activeElement).toBe(trigger)
      expect(f.library.store.getSnapshot().collectionKey).toBe('CELL')
      expect(f.onSend).not.toHaveBeenCalled()
    } finally { await f.close() }
  })

  it('returns from details to the selected row and keeps the search draft when switching panel views', async () => {
    const f = await fixture()
    try {
      await f.fill('.ai4s-zotero-search input', 'keep this draft')
      await f.click('.ai4s-zotero-item')
      const list = f.element.querySelector<HTMLElement>('.ai4s-zotero-list-pane')!
      const row = f.element.querySelector<HTMLButtonElement>('.ai4s-zotero-item')!
      expect(list.hidden).toBe(false)
      expect(f.element.querySelector('.ai4s-zotero-content')!.hasAttribute('inert')).toBe(true)
      const close = f.element.querySelector<HTMLButtonElement>('.ai4s-zotero-detail-close')!
      expect(document.activeElement).toBe(close)
      await f.escape()
      expect(list.hidden).toBe(false)
      expect(f.element.querySelector('.ai4s-zotero-detail')).toBeNull()
      expect(document.activeElement).toBe(row)
      await f.click('.ai4s-zotero-tabs button:nth-child(2)')
      expect(f.element.querySelector('.ai4s-zotero-tabs [aria-current="page"]')!.textContent).toBe('摘录')
      expect(f.element.querySelector('.ai4s-zotero-reader-empty')).not.toBeNull()
      await f.click('.ai4s-zotero-reader-empty button')
      expect(f.element.querySelector<HTMLInputElement>('.ai4s-zotero-search input')!.value).toBe('keep this draft')
      await f.click('.ai4s-zotero-tabs button:nth-child(3)')
      await f.click('.ai4s-zotero-tabs button:first-child')
      expect(f.element.querySelector<HTMLInputElement>('.ai4s-zotero-search input')!.value).toBe('keep this draft')
      expect(f.library.store.getSnapshot().query).toBe('')
      expect(f.onSend).not.toHaveBeenCalled()
    } finally { await f.close() }
  })

  it('drafts a paper-scoped question with the item key and abstract into the conversation', async () => {
    const f = await fixture()
    try {
      await f.click('.ai4s-zotero-item')
      await f.click('.ai4s-zotero-ask-trigger')
      const questions = [...f.element.querySelectorAll<HTMLButtonElement>('.ai4s-zotero-ask-actions button')]
      expect(questions.map(button => button.textContent)).toEqual([zh.wbZoteroAskFindings, zh.wbZoteroAskLimits, zh.wbZoteroAskRelated])
      await act(async () => questions[1]!.click())
      expect(f.onSend).toHaveBeenCalledOnce()
      const text = (f.onSend.mock.calls[0] as unknown as [string])[0]
      expect(text.startsWith(`请依据下面这篇 Zotero 文献：${zh.wbZoteroAskLimits}。`)).toBe(true)
      expect(text).toContain('[Zotero item PAPER001]\nTraceable evidence')
      expect(text).toContain('A bounded finding')
      expect(f.element.querySelector('.ai4s-zotero-write-message')!.textContent).toBe(zh.wbZoteroAskSent)
    } finally { await f.close() }
  })

  it('opens the PDF on explicit request while preserving library selection and the search draft', async () => {
    const f = await fixture()
    try {
      await f.fill('.ai4s-zotero-search input', 'unsent query')
      await f.click('.ai4s-zotero-item')
      expect(f.onOpenPdf).not.toHaveBeenCalled()
      await f.click('.ai4s-zotero-read-action')
      expect(f.onOpenPdf).toHaveBeenCalledWith('PDF00001', expect.any(AbortSignal))
      expect(f.library.store.getSnapshot().selectedKey).toBe('PAPER001')
      expect(f.element.querySelector<HTMLInputElement>('.ai4s-zotero-search input')!.value).toBe('unsent query')
      expect(f.element.querySelector('.ai4s-zotero-tabs [aria-current="page"]')!.textContent).toBe('文库')
      expect(f.element.querySelector('iframe')).toBeNull()
      expect(f.onSend).not.toHaveBeenCalled()
      await f.click('.ai4s-zotero-detail-resources > .ai4s-zotero-link-button')
      await f.click('.ai4s-zotero-excerpt-tabs button:nth-child(2)')
      expect(f.element.querySelector('.ai4s-zotero-fulltext')!.textContent).toBe(paper.fulltext!.content)
      expect(f.element.querySelector('iframe')).toBeNull()
    } finally { await f.close() }
  })

  it('reports a missing PDF without changing the selected paper or opening an empty reader', async () => {
    const f = await fixture()
    try {
      f.onOpenPdf.mockRejectedValue(new Error('PDF is unavailable'))
      await f.click('.ai4s-zotero-item')
      await f.click('.ai4s-zotero-read-action')
      expect(f.element.querySelector('[role="dialog"] [role="status"]')!.textContent).toContain('PDF is unavailable')
      expect(f.element.querySelector('iframe')).toBeNull()
      expect(f.element.querySelector('.ai4s-zotero-detail h2')!.textContent).toBe(paper.title)
    } finally { await f.close() }
  })

  it('keeps a readable inline fallback when the host cannot open a file tab', async () => {
    const f = await fixture()
    try {
      f.onOpenPdf.mockResolvedValue(false)
      await f.click('.ai4s-zotero-item')
      await f.click('.ai4s-zotero-read-action')
      expect(f.element.querySelector('iframe')!.getAttribute('src')).toContain('key=PDF00001#navpanes=0&view=FitH')
    } finally { await f.close() }
  })

  it('cancels a pending PDF request when the selected paper is closed', async () => {
    const f = await fixture()
    let finish!: (opened: boolean) => void
    try {
      f.onOpenPdf.mockImplementation(() => new Promise(resolve => { finish = resolve }))
      await f.click('.ai4s-zotero-item')
      await f.click('.ai4s-zotero-read-action')
      const signal = f.onOpenPdf.mock.calls[0]![1]
      await f.click('.ai4s-zotero-detail-close')
      expect(signal.aborted).toBe(true)
      await act(async () => finish(false))
      expect(f.element.querySelector('iframe')).toBeNull()
      expect(f.element.querySelector('.ai4s-zotero-tabs [aria-current="page"]')!.textContent).toBe('文库')
      await f.click('.ai4s-zotero-item')
      expect(f.element.querySelector<HTMLButtonElement>('.ai4s-zotero-read-action')!.disabled).toBe(false)
    } finally { await f.close() }
  })

  it('keeps the list behind the same dialog at wide and narrow widths without losing scroll or focus', async () => {
    const f = await fixture()
    try {
      await f.resize(1100)
      await f.click('.ai4s-zotero-item')
      const list = f.element.querySelector<HTMLElement>('.ai4s-zotero-list-pane')!
      const collections = f.element.querySelector<HTMLElement>('.ai4s-zotero-collections')!
      const dialog = f.element.querySelector('[role="dialog"]')!
      const items = f.element.querySelector<HTMLElement>('.ai4s-zotero-items')!
      items.scrollTop = 280
      expect(list.hidden).toBe(false)
      expect(collections.hidden).toBe(false)
      expect(f.element.querySelector('.ai4s-zotero-workspace')!.classList.contains('has-detail')).toBe(false)
      await f.resize(820)
      expect(list.hidden).toBe(false)
      expect(collections.hidden).toBe(false)
      await f.resize(420)
      expect(list.hidden).toBe(false)
      expect(collections.hidden).toBe(true)
      expect(f.element.querySelector('[role="dialog"]')).toBe(dialog)
      expect(document.activeElement).toBe(f.element.querySelector('.ai4s-zotero-detail-close'))
      await f.escape()
      expect(list.hidden).toBe(false)
      expect(items.scrollTop).toBe(280)
      expect(f.element.querySelector('.ai4s-zotero-content')!.hasAttribute('inert')).toBe(false)
      expect(document.activeElement).toBe(f.element.querySelector('.ai4s-zotero-item'))
    } finally { await f.close() }
  })

  it('dismisses only a backdrop click, preserves the search draft and ignores Escape during composition', async () => {
    const f = await fixture()
    try {
      await f.fill('.ai4s-zotero-search input', 'keep draft')
      await f.click('.ai4s-zotero-item')
      const dialog = f.element.querySelector<HTMLElement>('[role="dialog"]')!
      const backdrop = f.element.querySelector<HTMLElement>('.ai4s-zotero-detail-backdrop')!
      await act(async () => dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, isComposing: true })))
      expect(f.element.querySelector('[role="dialog"]')).toBe(dialog)
      // Text selection can start inside the dialog and end over the backdrop.
      await act(async () => {
        dialog.dispatchEvent(new Event('pointerdown', { bubbles: true }))
        backdrop.click()
      })
      expect(f.element.querySelector('[role="dialog"]')).toBe(dialog)
      await act(async () => {
        backdrop.dispatchEvent(new Event('pointerdown', { bubbles: true }))
        backdrop.click()
      })
      expect(f.element.querySelector('[role="dialog"]')).toBeNull()
      expect(f.element.querySelector<HTMLInputElement>('.ai4s-zotero-search input')!.value).toBe('keep draft')
      expect(document.activeElement).toBe(f.element.querySelector('.ai4s-zotero-item'))
    } finally { await f.close() }
  })

  it('keeps Tab navigation inside the detail dialog and skips controls in collapsed editors', async () => {
    const f = await fixture()
    try {
      await f.click('.ai4s-zotero-item')
      const close = f.element.querySelector<HTMLButtonElement>('.ai4s-zotero-detail-close')!
      const last = f.element.querySelector<HTMLElement>('.ai4s-zotero-note-section>summary')!
      await act(async () => close.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true })))
      expect(document.activeElement).toBe(last)
      await act(async () => last.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true })))
      expect(document.activeElement).toBe(close)
      expect(f.element.querySelector('.ai4s-zotero-abstract')!.classList.contains('is-collapsed')).toBe(false)
    } finally { await f.close() }
  })

  it('keeps mounted conversation panels in sync with reading-theme changes without losing drafts or requiring storage', async () => {
    localStorage.setItem(READING_THEME_KEY, 'paper')
    const f = await fixture(2)
    try {
      const themes = () => [...f.element.querySelectorAll<HTMLElement>('.ai4s-conversation-panel')].map(node => node.dataset.readingTheme)
      expect(themes()).toEqual(['paper', 'paper'])
      await f.fill('.ai4s-zotero-search input', 'Keep this search')
      await f.click('#choose-theme')
      expect(themes()).toEqual(['blue', 'blue'])
      expect(localStorage.getItem(READING_THEME_KEY)).toBe('blue')
      await act(async () => window.dispatchEvent(new StorageEvent('storage', { key: READING_THEME_KEY, newValue: 'violet' })))
      expect(themes()).toEqual(['violet', 'violet'])
      // A received storage event must not echo the value back over a newer preference.
      expect(localStorage.getItem(READING_THEME_KEY)).toBe('blue')
      vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('Storage unavailable') })
      await f.click('#choose-theme')
      expect(themes()).toEqual(['blue', 'blue'])
      expect(f.element.querySelector<HTMLInputElement>('.ai4s-zotero-search input')!.value).toBe('Keep this search')
      expect(f.onSend).not.toHaveBeenCalled()
    } finally { await f.close() }
  })
})
