/**
 * Open a companion Zotero library in the current conversation's
 * session-scoped right sidebar. The current dsh-zotero and older
 * dsh-plugin-zotero tab kinds are both supported.
 *
 * AI4Scholar owns the entry points, while the companion owns the Zotero data
 * plane and reader. Keeping this boundary structural lets AI4Scholar remain
 * installable without either companion and avoids duplicating their local API,
 * caching, write approvals, and PDF lifecycle.
 */

export const ZOTERO_LIBRARY_TAB_KIND = 'zotero-library'
/** Tab kind used by the older dsh-plugin-zotero companion. */
export const ZOTERO_COMPAT_TAB_KIND = 'zotero'
export const ZOTERO_TAB_KINDS = [ZOTERO_LIBRARY_TAB_KIND, ZOTERO_COMPAT_TAB_KIND] as const

interface OpenTabSnapshot {
  readonly sessionId?: string
  readonly kind?: string
}

export interface ZoteroSidebar {
  openTab(kind: string): void
  isExpanded(): boolean
  toggleExpanded(): void
  mounted?: { getSnapshot(): string | undefined }
  openTabs?: { getSnapshot(): readonly OpenTabSnapshot[] }
}

/**
 * Reveal a companion Zotero library tab for the visible conversation.
 *
 * The host has shipped both eager and lazy sidebar registries. When the tab
 * inventory is available we verify that the companion registered the tab;
 * older hosts without that inventory still get the best-effort open call.
 */
export function showZoteroLibrary(right: ZoteroSidebar | undefined, sessionId: string): boolean {
  if (!right || !sessionId) return false
  const mounted = right.mounted?.getSnapshot()
  if (mounted !== undefined && mounted !== sessionId) return false
  let opened = false
  for (const kind of ZOTERO_TAB_KINDS) {
    try {
      right.openTab(kind)
    } catch {
      continue
    }
    const tabs = right.openTabs?.getSnapshot()
    // Newer hosts expose the inventory, which lets us distinguish the two
    // companion plugins. Older hosts still get the first best-effort opener.
    if (tabs === undefined || tabs.some((tab) => tab.sessionId === sessionId && tab.kind === kind)) {
      opened = true
      break
    }
  }
  if (!opened) return false
  if (!right.isExpanded()) right.toggleExpanded()
  return true
}
