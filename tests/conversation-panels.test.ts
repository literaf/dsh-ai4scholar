// @vitest-environment jsdom
import { act, createElement } from 'react'
import type { ComponentProps } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Ai4ScholarAssistantPanel, Ai4ScholarLibraryPanel } from '../src/client/Workbench.js'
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
  itemType: 'journalArticle', tags: [], childCount: 0, hasPdf: false,
  abstract: 'A bounded finding', collections: ['CELL'], attachments: [], notes: [], annotations: [],
}
const t: ComponentProps<typeof Ai4ScholarLibraryPanel>['t'] = (key, params) =>
  String((zh as Record<string, string>)[key]).replace(/\{(\w+)\}/g, (_, name: string) => String(params?.[name] ?? `{${name}}`))

function ThemeControl() {
  const [, choose] = useReadingTheme()
  return createElement('button', { id: 'choose-theme', onClick: () => choose('blue') }, 'Choose theme')
}

async function fixture() {
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => { callback(0); return 0 })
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
  const element = document.createElement('div')
  document.body.append(element)
  const root = createRoot(element)
  await act(async () => root.render(createElement('div', null,
    createElement(ThemeControl),
    createElement(Ai4ScholarLibraryPanel, { t, workspace: { library, researchSets }, onSend }),
    createElement(Ai4ScholarAssistantPanel, { t, contextValue: 'Research question', onSend }),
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
  return { element, library, requests, onSend, click, fill, escape, close }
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
      expect(list.hidden).toBe(true)
      const close = f.element.querySelector<HTMLButtonElement>('.ai4s-zotero-detail-close')!
      expect(document.activeElement).toBe(close)
      await f.escape()
      expect(list.hidden).toBe(false)
      expect(f.element.querySelector('.ai4s-zotero-detail')).toBeNull()
      expect(document.activeElement).toBe(row)
      await f.click('.ai4s-zotero-tabs button:nth-child(2)')
      expect(f.element.querySelector('.ai4s-zotero-tabs [aria-current="page"]')!.textContent).toBe('阅读器')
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

  it('keeps mounted conversation panels in sync with reading-theme changes without losing drafts or requiring storage', async () => {
    localStorage.setItem(READING_THEME_KEY, 'paper')
    const f = await fixture()
    try {
      const themes = () => [...f.element.querySelectorAll<HTMLElement>('.ai4s-conversation-panel')].map(node => node.dataset.readingTheme)
      expect(themes()).toEqual(['paper', 'paper'])
      await f.fill('.ai4s-assistant-compose textarea', 'Keep this research question')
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
      expect(f.element.querySelector<HTMLTextAreaElement>('.ai4s-assistant-compose textarea')!.value).toBe('Keep this research question')
      expect(f.onSend).not.toHaveBeenCalled()
    } finally { await f.close() }
  })
})
