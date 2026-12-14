// @vitest-environment jsdom
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PaperLibraryActions } from '../src/client/PaperLibraryActions.js'
import { ZoteroLibraryController } from '../src/client/zotero-controller.js'
import { ResearchSetController } from '../src/client/research-sets.js'
import type { WorkbenchItem } from '../src/shared/workbench.js'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
let root: Root | undefined
afterEach(async () => {
  if (root) await act(async () => root!.unmount())
  root = undefined
  localStorage.clear()
  vi.restoreAllMocks()
})
const paper: WorkbenchItem = { kind: 'paper', source: 'semantic-scholar', id: 'external-paper', title: 'Memory evidence', authors: ['Ada Lovelace'], year: 2024, doi: '10.1000/memory', abstract: 'Original abstract', url: 'https://example.com/paper' }

function fixture() {
  const library = new ZoteroLibraryController()
  library.store.set({ ...library.store.getSnapshot(), status: 'ready', connection: { connected: true }, collections: [
    { key: 'ROOT0001', name: 'Research', itemCount: 0 },
    { key: 'CHILD001', name: 'Memory', parentKey: 'ROOT0001', itemCount: 0 },
  ] })
  vi.spyOn(library, 'attach').mockResolvedValue()
  const match = vi.spyOn(library, 'matchPaper').mockResolvedValue({ items: [] })
  const authorize = vi.spyOn(library, 'authorize').mockResolvedValue({ authorized: true, remember: false })
  const save = vi.spyOn(library, 'savePaper').mockResolvedValue({ kind: 'created', key: 'PAPER001' })
  const researchSets = new ResearchSetController('save-paper-ui')
  const onOpen = vi.fn()
  const container = document.createElement('div')
  const render = async () => {
    root = createRoot(container)
    await act(async () => root!.render(createElement(PaperLibraryActions, { paper, workspace: { library, researchSets }, t: key => key, onOpen })))
  }
  const click = async (selector: string) => {
    const button = container.querySelector<HTMLButtonElement>(selector)!
    expect(button).not.toBeNull()
    await act(async () => button.click())
  }
  return { library, researchSets, match, authorize, save, onOpen, container, render, click }
}

describe('paper library actions', () => {
  it('waits for Zotero, keeps research sets available offline and checks for duplicates after reconnection', async () => {
    const view = fixture()
    const { store } = view.library
    const online = store.getSnapshot()
    store.set({ ...online, status: 'loading', connection: { connected: false } })
    await view.render()
    expect(view.match).not.toHaveBeenCalled()
    await act(async () => store.set({ ...online, status: 'error', connection: { connected: false, reason: 'not-running' } }))
    expect(view.container.querySelector('[role="alert"]')!.textContent).toContain('wbZoteroConnectHint')
    await view.click('.ai4s-paper-save')
    await view.click('.ai4s-paper-evidence')
    expect(view.researchSets.active()!.evidence).toHaveLength(1)
    expect(view.match).not.toHaveBeenCalled()
    vi.spyOn(view.library, 'refresh').mockImplementation(async () => { store.set(online) })
    view.match.mockResolvedValue({ items: [{ key: 'EXIST001', title: paper.title }] })
    await view.click('[role="alert"] button')
    expect(view.match).toHaveBeenCalledTimes(1)
    expect(view.container.querySelector('.ai4s-paper-open')).not.toBeNull()
    expect(view.authorize).not.toHaveBeenCalled()
    expect(view.save).not.toHaveBeenCalled()
  })

  it('opens a duplicate without requesting write access or creating another item', async () => {
    const view = fixture()
    view.match.mockResolvedValue({ items: [{ key: 'EXIST001', title: paper.title }] })
    await view.render()
    expect(view.container.querySelector('select')).toBeNull()
    await view.click('.ai4s-paper-open')
    expect(view.onOpen).toHaveBeenCalledWith('EXIST001')
    expect(view.authorize).not.toHaveBeenCalled()
    expect(view.save).not.toHaveBeenCalled()
  })

  it('preserves the chosen collection and waits for authorization before a single save', async () => {
    const view = fixture()
    let grant!: (value: { authorized: boolean; remember: boolean }) => void
    view.authorize.mockImplementation(() => new Promise(resolve => { grant = resolve }))
    await view.render()
    const select = view.container.querySelector('select')!
    expect(select.options[2]!.textContent).toBe('Research / Memory')
    await act(async () => { select.value = 'CHILD001'; select.dispatchEvent(new Event('change', { bubbles: true })) })
    await view.click('.ai4s-paper-save')
    expect(view.save).not.toHaveBeenCalled()
    expect(view.container.querySelector<HTMLButtonElement>('.ai4s-paper-save')!.disabled).toBe(true)
    await view.click('.ai4s-paper-save')
    await act(async () => grant({ authorized: true, remember: false }))
    expect(view.authorize).toHaveBeenCalledTimes(1)
    expect(view.save).toHaveBeenCalledExactlyOnceWith(paper, 'CHILD001')
    expect(view.container.querySelector('.ai4s-paper-open')!.textContent).toBe('wbSavedOpen')
  })

  it('blocks a save after a failed duplicate check and can recover on retry', async () => {
    const view = fixture()
    view.match.mockRejectedValueOnce(new Error('Zotero unavailable'))
    await view.render()
    expect(view.container.querySelector('[role="alert"]')!.textContent).toContain('Zotero unavailable')
    await view.click('.ai4s-paper-save')
    expect(view.save).not.toHaveBeenCalled()
    await view.click('[role="alert"] button')
    expect(view.container.querySelector('[role="alert"]')).toBeNull()
    expect(view.container.querySelector<HTMLButtonElement>('.ai4s-paper-save')!.disabled).toBe(false)
  })

  it('keeps external source identity in research evidence and prevents repeated additions', async () => {
    const view = fixture()
    await view.render()
    await view.click('.ai4s-paper-evidence')
    await view.click('.ai4s-paper-evidence')
    const evidence = view.researchSets.active()!.evidence
    expect(evidence).toHaveLength(1)
    expect(evidence[0]).toMatchObject({ sourceKey: 'external:semantic-scholar:external-paper', title: paper.title })
    expect(evidence[0]!.text).toContain('DOI: 10.1000/memory')
    expect(evidence[0]!.text).toContain('Original abstract')
    expect(view.save).not.toHaveBeenCalled()
  })

  it('rechecks the library after an ambiguous save failure before enabling another save', async () => {
    const view = fixture()
    view.save.mockRejectedValueOnce(new Error('Connection interrupted'))
    await view.render()
    await view.click('.ai4s-paper-save')
    expect(view.container.querySelector('[role="alert"]')!.textContent).toContain('Connection interrupted')
    view.match.mockResolvedValue({ items: [{ key: 'PAPER001', title: paper.title }] })
    await view.click('[role="alert"] button')
    expect(view.container.querySelector('.ai4s-paper-open')).not.toBeNull()
    expect(view.save).toHaveBeenCalledTimes(1)
  })
})
