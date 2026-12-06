import type { ClientContext } from '@deepseek-ai/dsh-client-runtime/client'
import { fetchZoteroRoute } from './zotero-controller.js'
import { SessionPanelNavigation, type ZoteroSidebar } from './zotero-handoff.js'

/** Host file-resource grammar; keep each path segment encoded, including spaces and #. */
export function zoteroPdfAddress(sessionId: string, path: string): string {
  const encode = (segment: string) => encodeURIComponent(segment).replace(/%3A/gi, ':')
  return `dsh-resource://file/session/${encode(sessionId)}/${path.replace(/\\/g, '/').split('/').map(encode).join('/')}`
}

/** Resolve by attachment key, then let the host own the PDF tab and its lifetime. */
export async function openZoteroPdf(
  ctx: Pick<ClientContext, 'get'>,
  navigation: SessionPanelNavigation,
  sessionId: string | undefined,
  key: string,
  signal: AbortSignal,
): Promise<boolean> {
  const right = ctx.get('sidebarRight' as never) as unknown as ZoteroSidebar | undefined
  if (!sessionId || !right?.openResourceIn) return false
  const location = await fetchZoteroRoute<{ path: string | null }>('file-location', { key }, signal)
  signal.throwIfAborted()
  if (!location.path) return false
  const address = zoteroPdfAddress(sessionId, location.path)
  return await new Promise<boolean>((resolve, reject) => {
    let settled = false
    const finish = (opened: boolean) => { settled = true; clearTimeout(timer); signal.removeEventListener('abort', abort); resolve(opened) }
    const abort = () => finish(false)
    const timer = setTimeout(() => finish(false), 8000)
    signal.addEventListener('abort', abort, { once: true })
    const accepted = navigation.open(sessionId, current => {
      if (settled || signal.aborted || !current.openResourceIn) { finish(false); return false }
      try {
        current.openResourceIn(sessionId, address, { destination: 'sidebar' })
        finish(true)
        return true
      } catch (error) {
        settled = true; clearTimeout(timer); signal.removeEventListener('abort', abort); reject(error)
        return false
      }
    })
    if (!accepted) finish(false)
  })
}
