import { describe, expect, it, vi } from 'vitest'
import { WorkbenchController } from '../src/client/workbench-controller.js'
import * as wallet from '../src/account/wallet-links.js'
import type { WorkbenchCatalog, WorkbenchRequest, WorkbenchResponse, WorkbenchResult } from '../src/shared/workbench.js'

const catalog: WorkbenchCatalog = {
  defaultSource: 'semantic-scholar',
  sources: [
    { id: 'semantic-scholar', defaultLimit: 10, maxLimit: 100, needsKey: true },
    { id: 'arxiv', defaultLimit: 25, maxLimit: 100, needsKey: false },
  ],
}
const result = (query: string, offset = 0): WorkbenchResult => ({
  source: 'semantic-scholar',
  query,
  items: [{ id: String(offset), source: 'semantic-scholar', kind: 'paper', title: query, authors: [] }],
  next: { offset: offset + 10 },
})
type Response = WorkbenchResponse<WorkbenchCatalog | WorkbenchResult>

describe('workbench request lifecycle', () => {
  it('only requests a balance refresh for new results with usage data', async () => {
    const refresh = vi.spyOn(wallet, 'refreshWallet')
    const controller = new WorkbenchController(async body => ({
      ok: true, value: !body ? catalog : body.offset
        ? { ...result(body.query, body.offset), credits: { remaining: 0 } }
        : result(body.query),
    }))
    try {
      await controller.attach()
      controller.edit({ query: 'test' })
      await controller.search()
      expect(refresh).not.toHaveBeenCalled()
      await controller.next()
      controller.previous()
      await controller.next()
      expect(refresh).toHaveBeenCalledExactlyOnceWith('ai4scholar')
    } finally { refresh.mockRestore(); controller.dispose() }
  })

  it.each(['semantic-scholar', 'arxiv'] as const)('preserves a query typed before the initial %s catalog finishes loading', async (defaultSource) => {
    let finish: (response: Response) => void = () => {}
    const fetch = vi.fn(() => new Promise<Response>((resolve) => { finish = resolve }))
    const controller = new WorkbenchController(fetch)
    const loading = controller.attach()
    controller.edit({ query: 'early research query' })
    finish({ ok: true, value: { ...catalog, defaultSource } })
    await loading
    expect(controller.store.getSnapshot()).toMatchObject({
      loading: false,
      source: defaultSource,
      draft: { query: 'early research query', limit: defaultSource === 'arxiv' ? 25 : 10 },
    })
    expect(fetch).toHaveBeenCalledOnce()
    controller.dispose()
  })

  it('uses submitted parameters for paging, reuses cached pages, and restores a source’s results', async () => {
    const fetch = vi.fn(
      async (body: WorkbenchRequest | undefined): Promise<Response> => ({
        ok: true,
        value: body ? result(body.query, body.offset) : catalog,
      }),
    )
    const controller = new WorkbenchController(fetch)
    await controller.attach()
    controller.edit({ query: 'original', yearFrom: '2020' })
    await controller.search()
    controller.edit({ query: 'unfinished next query', yearFrom: '2024', limit: 50 })
    await controller.next()
    expect(fetch.mock.calls[2]?.[0]).toMatchObject({ query: 'original', yearFrom: 2020, limit: 10, offset: 10 })
    controller.previous()
    await controller.next()
    expect(fetch).toHaveBeenCalledTimes(3)
    controller.choose('arxiv')
    expect(controller.store.getSnapshot().draft.limit).toBe(25)
    expect(controller.store.getSnapshot().pages).toHaveLength(0)
    controller.choose('semantic-scholar')
    expect(controller.store.getSnapshot().pageIndex).toBe(1)
    expect(controller.store.getSnapshot().draft.query).toBe('unfinished next query')
    expect(controller.store.getSnapshot().pages).toHaveLength(2)
    controller.dispose()
  })

  it('ignores out-of-order and cancelled responses even when the transport ignores cancellation', async () => {
    const pending: Array<(response: Response) => void> = []
    const fetch = vi.fn(
      (body: WorkbenchRequest | undefined): Promise<Response> =>
        body ? new Promise((resolve) => pending.push(resolve)) : Promise.resolve({ ok: true, value: catalog }),
    )
    const controller = new WorkbenchController(fetch)
    await controller.attach()
    controller.edit({ query: 'slow' })
    const slow = controller.search()
    controller.edit({ query: 'fast' })
    const fast = controller.search()
    pending[1]!({ ok: true, value: result('fast') })
    await fast
    pending[0]!({ ok: true, value: result('slow') })
    await slow
    expect(controller.store.getSnapshot().pages[0]?.result.query).toBe('fast')
    const cancelled = controller.search()
    controller.cancel()
    pending[2]!({ ok: true, value: result('cancelled') })
    await cancelled
    expect(controller.store.getSnapshot().pages[0]?.result.query).toBe('fast')
    expect(controller.store.getSnapshot().busy).toBe(false)
    controller.dispose()
  })

  it('recovers the catalog after temporary unavailability without leaving a stale error', async () => {
    let available = false
    const controller = new WorkbenchController(async () => {
      if (!available) throw new Error('offline')
      return { ok: true, value: catalog }
    })
    await controller.attach()
    expect(controller.store.getSnapshot().error).toBe('offline')
    available = true
    await controller.attach()
    expect(controller.store.getSnapshot().error).toBeUndefined()
    expect(controller.store.getSnapshot().catalog).toEqual(catalog)
    controller.dispose()
  })

  it('applies updated shared defaults while preserving an explicit per-search count', async () => {
    let defaultLimit = 10
    const controller = new WorkbenchController(async () => ({
      ok: true,
      value: { ...catalog, sources: catalog.sources.map((s) => ({ ...s, defaultLimit })) },
    }))
    await controller.attach()
    defaultLimit = 5
    await controller.attach()
    expect(controller.store.getSnapshot().draft.limit).toBe(5)
    controller.edit({ limit: 12 })
    defaultLimit = 20
    await controller.attach()
    expect(controller.store.getSnapshot().draft.limit).toBe(12)
    controller.dispose()
  })

  it('does not start a billed search with stale defaults while returning from settings', async () => {
    let completeRefresh: ((response: Response) => void) | undefined
    let reads = 0
    const fetch = vi.fn((body: WorkbenchRequest | undefined): Promise<Response> => {
      if (body) return Promise.resolve({ ok: true, value: result(body.query) })
      if (reads++ === 0) return Promise.resolve({ ok: true, value: catalog })
      return new Promise((resolve) => {
        completeRefresh = resolve
      })
    })
    const controller = new WorkbenchController(fetch)
    await controller.attach()
    controller.edit({ query: 'bird migration' })
    const refresh = controller.attach()
    expect(controller.store.getSnapshot().loading).toBe(true)
    await controller.search()
    expect(fetch.mock.calls.filter(([request]) => request)).toHaveLength(0)
    completeRefresh!({
      ok: true,
      value: { ...catalog, sources: catalog.sources.map((s) => ({ ...s, defaultLimit: 5 })) },
    })
    await refresh
    await controller.search()
    expect(fetch.mock.calls.at(-1)?.[0]).toMatchObject({ query: 'bird migration', limit: 5 })
    controller.dispose()
  })
})
