import { describe, expect, it, vi } from 'vitest'
import { showZoteroLibrary } from '../src/client/zotero-handoff.js'
import { ZOTERO_TAB_KIND } from '../src/shared/zotero.js'

const sidebar = (mounted?: string) => ({
  mounted: { getSnapshot: () => mounted },
  openTab: vi.fn(),
  isExpanded: vi.fn(() => false),
  toggleExpanded: vi.fn(),
})

describe('standalone Zotero library handoff', () => {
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
})
