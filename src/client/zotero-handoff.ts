import { ZOTERO_TAB_KIND } from '../shared/zotero.js'

export interface ZoteroSidebar {
  openTab(kind: string): void
  isExpanded(): boolean
  toggleExpanded(): void
  mounted?: { getSnapshot(): string | undefined }
}

/** Reveal AI4Scholar's own Zotero library tab for the visible conversation. */
export function showZoteroLibrary(right: ZoteroSidebar | undefined, sessionId: string): boolean {
  if (!right || !sessionId) return false
  const mounted = right.mounted?.getSnapshot()
  if (mounted !== undefined && mounted !== sessionId) return false
  try {
    right.openTab(ZOTERO_TAB_KIND)
  } catch {
    return false
  }
  if (!right.isExpanded()) right.toggleExpanded()
  return true
}
