import { ZOTERO_TAB_KIND } from '../shared/zotero.js'
import type { ClientContext } from '@deepseek-ai/dsh-client-runtime/client'

export interface ZoteroSidebar {
  openTab(kind: string): void
  openResourceIn?(sessionId: string, address: string, options: { destination: 'sidebar' }): void
  isExpanded(): boolean
  toggleExpanded(): void
  mounted?: { getSnapshot(): string | undefined; subscribe?(listener: () => void): () => void }
}

export function workbenchSession(ctx: Pick<ClientContext, 'get'>): string | undefined {
  const sessions = ctx.get('sessions') as unknown as {
    list?: { getSnapshot(): { current?: string; byId?: Record<string, { id: string; retainedBy?: { mainView?: number } }> } }
  } | undefined
  const snapshot = sessions?.list?.getSnapshot()
  return Object.values(snapshot?.byId ?? {}).find(row => (row.retainedBy?.mainView ?? 0) > 0)?.id ?? snapshot?.current
}

/** Reveal AI4Scholar's own Zotero library tab for the visible conversation. */
export function showZoteroLibrary(right: ZoteroSidebar | undefined, sessionId: string): boolean {
  if (!right || !sessionId) return false
  const mounted = right.mounted?.getSnapshot()
  if (right.mounted && mounted !== sessionId) return false
  try {
    right.openTab(ZOTERO_TAB_KIND)
  } catch {
    return false
  }
  if (!right.isExpanded()) right.toggleExpanded()
  return true
}

/** A global workbench has no conversation pane until the host mounts it. */
export class SessionPanelNavigation {
  private cancel: (() => void) | undefined
  constructor(private readonly ctx: Pick<ClientContext, 'get'>) {}
  dispose(): void { this.cancel?.(); this.cancel = undefined }

  open(sessionId: string, reveal: (right: ZoteroSidebar, sessionId: string) => boolean): boolean {
    this.dispose()
    const right = this.ctx.get('sidebarRight' as never) as unknown as ZoteroSidebar | undefined
    if (!right || !sessionId) return false
    const workspace = this.ctx.get('uiWorkspace' as never) as unknown as { openSession(id: string): void } | undefined
    if (right.mounted?.getSnapshot() === sessionId) {
      try { workspace?.openSession(sessionId); return reveal(right, sessionId) } catch { return false }
    }
    if (!workspace?.openSession || !right.mounted?.subscribe) return false
    const previous = right.mounted.getSnapshot()
    let finished = false
    let stop = () => {}
    let timer: ReturnType<typeof setTimeout> | undefined
    const cleanup = () => { finished = true; stop(); clearTimeout(timer) }
    const onMount = () => {
      if (finished) return
      const current = right.mounted!.getSnapshot()
      if (current === sessionId) { cleanup(); reveal(right, sessionId) }
      else if (current !== undefined && current !== previous) cleanup()
    }
    stop = right.mounted.subscribe(onMount)
    timer = setTimeout(cleanup, 8000)
    this.cancel = cleanup
    try { workspace.openSession(sessionId); onMount(); return true }
    catch { cleanup(); return false }
  }
}
