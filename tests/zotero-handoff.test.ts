import { describe, expect, it, vi } from 'vitest'
import { showZoteroLibrary, ZOTERO_COMPAT_TAB_KIND, ZOTERO_LIBRARY_TAB_KIND } from '../src/client/zotero-handoff.js'

const sidebar = (options: {
  mounted?: string
  expanded?: boolean
  tabs?: Array<{ sessionId?: string; kind?: string }>
} = {}) => {
  const base = {
    mounted: { getSnapshot: () => options.mounted },
    openTab: vi.fn(),
    isExpanded: vi.fn(() => options.expanded ?? false),
    toggleExpanded: vi.fn(),
  }
  return options.tabs === undefined
    ? base
    : { ...base, openTabs: { getSnapshot: () => options.tabs! } }
}

describe('zotero library handoff', () => {
  it('opens and expands the companion library for the visible session', () => {
    const right = sidebar({
      mounted: 'session-1',
      tabs: [{ sessionId: 'session-1', kind: ZOTERO_LIBRARY_TAB_KIND }],
    })

    expect(showZoteroLibrary(right, 'session-1')).toBe(true)
    expect(right.openTab).toHaveBeenCalledWith(ZOTERO_LIBRARY_TAB_KIND)
    expect(right.toggleExpanded).toHaveBeenCalledOnce()
  })

  it('does not open a panel mounted for another conversation', () => {
    const right = sidebar({ mounted: 'session-2' })

    expect(showZoteroLibrary(right, 'session-1')).toBe(false)
    expect(right.openTab).not.toHaveBeenCalled()
  })

  it('reports an unavailable companion when the tab registry does not contain Zotero', () => {
    const right = sidebar({ mounted: 'session-1', tabs: [] })

    expect(showZoteroLibrary(right, 'session-1')).toBe(false)
    expect(right.openTab).toHaveBeenNthCalledWith(1, ZOTERO_LIBRARY_TAB_KIND)
    expect(right.openTab).toHaveBeenNthCalledWith(2, ZOTERO_COMPAT_TAB_KIND)
    expect(right.toggleExpanded).not.toHaveBeenCalled()
  })

  it('falls back to the older dsh-plugin-zotero tab kind', () => {
    const right = sidebar({ mounted: 'session-1', tabs: [{ sessionId: 'session-1', kind: ZOTERO_COMPAT_TAB_KIND }] })

    expect(showZoteroLibrary(right, 'session-1')).toBe(true)
    expect(right.openTab).toHaveBeenNthCalledWith(1, ZOTERO_LIBRARY_TAB_KIND)
    expect(right.openTab).toHaveBeenNthCalledWith(2, ZOTERO_COMPAT_TAB_KIND)
    expect(right.toggleExpanded).toHaveBeenCalledOnce()
  })

  it('keeps best-effort compatibility with hosts without a tab inventory', () => {
    const right = sidebar({ mounted: 'session-1' })
    delete (right as { openTabs?: unknown }).openTabs

    expect(showZoteroLibrary(right, 'session-1')).toBe(true)
    expect(right.toggleExpanded).toHaveBeenCalledOnce()
  })
})
