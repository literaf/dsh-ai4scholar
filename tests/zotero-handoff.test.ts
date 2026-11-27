import { describe, expect, it, vi } from 'vitest'
import { SessionPanelNavigation, showZoteroLibrary, workbenchSession } from '../src/client/zotero-handoff.js'
import { ZOTERO_TAB_KIND } from '../src/shared/zotero.js'

const sidebar = (mounted?: string) => ({
  mounted: { getSnapshot: () => mounted },
  openTab: vi.fn(),
  isExpanded: vi.fn(() => false),
  toggleExpanded: vi.fn(),
})

describe('standalone Zotero library handoff', () => {
  it('finds the main-view session from the current host retention contract', () => {
    const ctx = { get: () => ({ list: { getSnapshot: () => ({ byId: {
      background: { id: 'background', retainedBy: { runtime: 1 } },
      visible: { id: 'visible', retainedBy: { mainView: 1 } },
    } }) } }) }
    expect(workbenchSession(ctx as never)).toBe('visible')
  })

  it('leaves a global panel even when the retained session is already mounted', () => {
    const right = sidebar('target')
    const workspace = { openSession: vi.fn() }
    const navigation = new SessionPanelNavigation({ get: (name: string) => name === 'sidebarRight' ? right : workspace } as never)
    expect(navigation.open('target', showZoteroLibrary)).toBe(true)
    expect(workspace.openSession).toHaveBeenCalledWith('target')
    expect(right.openTab).toHaveBeenCalledWith(ZOTERO_TAB_KIND)
  })
  it('opens and expands AI4Scholar’s own tab for the visible session', () => {
    const right = sidebar('session-1')

    expect(showZoteroLibrary(right, 'session-1')).toBe(true)
    expect(right.openTab).toHaveBeenCalledWith(ZOTERO_TAB_KIND)
    expect(right.toggleExpanded).toHaveBeenCalledOnce()
  })

  it('does not open a panel mounted for another conversation', () => {
    const right = sidebar('session-2')

    expect(showZoteroLibrary(right, 'session-1')).toBe(false)
    expect(right.openTab).not.toHaveBeenCalled()
  })

  it('still opens on hosts that do not expose a mounted-session snapshot', () => {
    const right = {
      openTab: vi.fn(),
      isExpanded: vi.fn(() => true),
      toggleExpanded: vi.fn(),
    }

    expect(showZoteroLibrary(right, 'session-1')).toBe(true)
    expect(right.openTab).toHaveBeenCalledWith(ZOTERO_TAB_KIND)
    expect(right.toggleExpanded).not.toHaveBeenCalled()
  })

  it('fails safely when the host rejects the tab opener', () => {
    const right = sidebar('session-1')
    right.openTab.mockImplementation(() => { throw new Error('unavailable') })

    expect(showZoteroLibrary(right, 'session-1')).toBe(false)
    expect(right.toggleExpanded).not.toHaveBeenCalled()
  })

  it('does not claim to open a known unmounted sidebar', () => {
    const right = sidebar()
    expect(showZoteroLibrary(right, 'session-1')).toBe(false)
    expect(right.openTab).not.toHaveBeenCalled()
  })

  it.each([false, true])('waits for the target session and cancels when navigation moves elsewhere (%s)', (elsewhere) => {
    let current: string | undefined
    let changed = () => {}
    const stop = vi.fn()
    const right = { ...sidebar(), mounted: { getSnapshot: () => current, subscribe: (callback: () => void) => { changed = callback; return stop } } }
    const workspace = { openSession: vi.fn() }
    const navigation = new SessionPanelNavigation({ get: (name: string) => name === 'sidebarRight' ? right : workspace } as never)
    expect(navigation.open('target', showZoteroLibrary)).toBe(true)
    expect(workspace.openSession).toHaveBeenCalledWith('target')
    expect(right.openTab).not.toHaveBeenCalled()
    current = elsewhere ? 'another-session' : 'target'
    changed()
    expect(right.openTab).toHaveBeenCalledTimes(elsewhere ? 0 : 1)
    current = 'target'
    changed()
    expect(right.openTab).toHaveBeenCalledTimes(elsewhere ? 0 : 1)
    expect(stop).toHaveBeenCalledOnce()
    navigation.dispose()
  })
})
