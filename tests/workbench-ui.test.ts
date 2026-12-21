// @vitest-environment jsdom
import { act, createElement, useSyncExternalStore } from 'react'
import type { ComponentProps } from 'react'
import { createRoot } from 'react-dom/client'
import { describe, expect, it, vi } from 'vitest'
import { Ai4ScholarWorkbench } from '../src/client/Workbench.js'
import { WorkbenchController } from '../src/client/workbench-controller.js'
import { zh } from '../src/client/locales.js'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

describe('workbench browser controls', () => {
  it('cancels without the changing button type accidentally submitting another search', async () => {
    const controller = new WorkbenchController()
    controller.store.set({
      ...controller.store.getSnapshot(),
      loading: false,
      busy: true,
      catalog: {
        defaultSource: 'semantic-scholar',
        sources: [{ id: 'semantic-scholar', defaultLimit: 10, maxLimit: 100, needsKey: true }],
      },
      draft: { query: 'slow', limit: 10, yearFrom: '', yearTo: '', days: 30, sort: 'relevance' },
    })
    const search = vi.fn()
    const cancel = vi.fn(() => controller.cancel())
    const openZotero = vi.fn(() => true)
    const props = workbenchProps(controller, { searchWorkbench: search, cancelWorkbench: cancel, openZotero })
    const element = document.createElement('div')
    document.body.append(element)
    const root = createRoot(element)
    try {
      await act(async () => root.render(createElement(Ai4ScholarWorkbench, props)))
      await act(async () => element.querySelector<HTMLButtonElement>('.ai4s-wb-literature-trigger')?.click())
      expect(openZotero).toHaveBeenCalledOnce()
      expect(element.querySelector('.ai4s-wb-assistant-trigger')).toBeNull()
      const button = element.querySelector<HTMLButtonElement>('button[aria-label="取消"]')!
      await act(async () => button.click())
      expect(cancel).toHaveBeenCalledOnce()
      expect(search).not.toHaveBeenCalled()
      expect(controller.store.getSnapshot().busy).toBe(false)
      expect(element.querySelector('button[aria-label="搜索"]')).not.toBeNull()
    } finally {
      await act(async () => root.unmount())
      element.remove()
      controller.dispose()
    }
  })

  it('offers arXiv only when free, carries over the first draft and waits for submit', async () => {
    const controller = new WorkbenchController()
    const state = controller.store.getSnapshot()
    const arxiv = { id: 'arxiv' as const, defaultLimit: 10, maxLimit: 50, needsKey: true }
    const catalog = {
      defaultSource: 'semantic-scholar' as const,
      sources: [{ ...arxiv, id: 'semantic-scholar' as const }, arxiv],
    }
    controller.store.set({ ...state, loading: false, catalog, draft: { ...state.draft, query: 'attention' } })
    const props = workbenchProps(controller, {
      useCard: select => select({ ref: 'AI4SCHOLAR_API_KEY', loaded: true, configured: false,
        writable: true, revision: 0, draft: '', busy: false }),
      chooseSource: source => controller.choose(source),
    })
    const element = document.createElement('div')
    const root = createRoot(element)
    try {
      await act(async () => root.render(createElement(Ai4ScholarWorkbench, props)))
      expect(element.textContent).not.toContain('切换到免费 arXiv')
      await act(async () => {
        controller.store.set({ ...controller.store.getSnapshot(),
          catalog: { ...catalog, sources: [catalog.sources[0]!, { ...arxiv, needsKey: false }] } })
      })
      const button = [...element.querySelectorAll('button')].find(b => b.textContent === '切换到免费 arXiv')!
      await act(async () => button.click())
      expect(controller.store.getSnapshot()).toMatchObject({ source: 'arxiv', draft: { query: 'attention' } })
      expect(props.searchWorkbench).not.toHaveBeenCalled()
      await act(async () => {
        controller.store.set({ ...controller.store.getSnapshot(), error: 'arXiv search failed: fetch failed' })
      })
      expect(element.querySelector('[role="alert"]')?.textContent).toContain('暂时无法连接 arXiv')
      expect(props.searchWorkbench).not.toHaveBeenCalled()
    } finally {
      await act(async () => root.unmount())
      controller.dispose()
    }
  })

  it('explains an expired login instead of showing the bare error code', async () => {
    const controller = new WorkbenchController()
    controller.store.set({
      ...controller.store.getSnapshot(),
      loading: false,
      catalog: {
        defaultSource: 'semantic-scholar',
        sources: [{ id: 'semantic-scholar', defaultLimit: 10, maxLimit: 100, needsKey: true }],
      },
      error: 'LOGIN_EXPIRED',
      errorCode: 'LOGIN_EXPIRED',
    })
    const element = document.createElement('div')
    document.body.append(element)
    const root = createRoot(element)
    try {
      await act(async () => root.render(createElement(Ai4ScholarWorkbench, workbenchProps(controller))))
      const alert = element.querySelector('[role="alert"]')!
      expect(alert.textContent).toContain('登录已过期')
      expect(alert.textContent).not.toContain('LOGIN_EXPIRED')
      expect([...alert.querySelectorAll('button')].map((b) => b.textContent)).toEqual(['账号设置', '重试'])
    } finally {
      await act(async () => root.unmount())
      element.remove()
      controller.dispose()
    }
  })
})

function workbenchProps(
  controller: WorkbenchController,
  overrides: Partial<ComponentProps<typeof Ai4ScholarWorkbench>> = {},
): ComponentProps<typeof Ai4ScholarWorkbench> {
  return {
    t: (key, params) =>
      ((zh as Record<string, string>)[key] ?? key).replace(/\{(\w+)\}/g, (_: string, name: string) =>
        String(params?.[name] ?? `{${name}}`),
      ),
    useWorkbench: (select) =>
      useSyncExternalStore(controller.store.subscribe, () => select(controller.store.getSnapshot())),
    useCard: (select) =>
      select({
        ref: 'AI4SCHOLAR_API_KEY',
        loaded: true,
        configured: true,
        writable: true,
        revision: 0,
        draft: '',
        busy: false,
      }),
    useSearch: () => {
      throw new Error('Settings are not open')
    },
    attachWorkbench: vi.fn(),
    refresh: vi.fn(),
    searchWorkbench: vi.fn(),
    cancelWorkbench: vi.fn(),
    editWorkbench: (patch) => controller.edit(patch),
    chooseSource: vi.fn(),
    previousPage: vi.fn(),
    nextPage: vi.fn(),
    selectPaper: vi.fn(),
    openPluginManager: vi.fn(() => false),
    openZotero: vi.fn(() => true),
    edit: vi.fn(),
    save: vi.fn(),
    remove: vi.fn(),
    testKey: vi.fn(),
    attachSearch: vi.fn(),
    toggleSource: vi.fn(),
    editCount: vi.fn(),
    editSearch: vi.fn(),
    saveSearch: vi.fn(),
    resetSearch: vi.fn(),
    discardSearch: vi.fn(),
    ...overrides,
  }
}
