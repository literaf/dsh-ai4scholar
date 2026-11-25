import type { ClientContext } from '@deepseek-ai/dsh-client-runtime/client'

export type AssistantOutcome = 'filled' | 'busy' | 'copied' | 'unavailable'

interface Binding { ctx: ClientContext }
interface SessionInput {
  state: { getSnapshot(): { draft: string; phase: string } }
  focus?(): void
}
interface InputService {
  for(ctx: ClientContext): SessionInput
  requestDraftInitialization?(binding: Binding, options: { prompt: string; whenDraftExists: 'append'; clearPreviousDraft: false }): 'applied' | 'preserved' | 'blocked'
}
/**
 * Put an assistant suggestion into the native DSH composer without sending it.
 * Keeping this boundary in the plugin means the dock never duplicates the
 * host's model call, history, receipts or cancellation rules.
 */
export async function promptConversation(ctx: Pick<ClientContext, 'get'>, sessionId: string, text: string): Promise<AssistantOutcome> {
  const sessions = ctx.get('sessions') as unknown as { binding(id: string): Binding | undefined } | undefined
  const service = (ctx.get('conversation') as unknown as { input?: InputService } | undefined)?.input
  const mounted = (ctx.get('sidebarRight' as never) as unknown as { mounted?: { getSnapshot(): string | undefined } } | undefined)?.mounted
  const binding = sessions?.binding(sessionId)
  const visible = () => !mounted || mounted.getSnapshot() === sessionId
  if (binding && service?.for && visible()) {
    const input = service.for(binding.ctx), state = input.state.getSnapshot()
    if (['submitting', 'adjudicating', 'sending', 'submitted'].includes(state.phase)) return 'busy'
    if (!text || state.draft.includes(text)) {
      input.focus?.()
      return 'filled'
    }
    if (service.requestDraftInitialization) {
      const result = service.requestDraftInitialization(binding, {
        prompt: text,
        whenDraftExists: 'append',
        clearPreviousDraft: false,
      })
      if (result === 'blocked') return 'busy'
      if (result === 'applied') {
        queueMicrotask(() => { if (visible() && sessions?.binding(sessionId) === binding) input.focus?.() })
        return 'filled'
      }
    }
  }
  if (!text) return 'unavailable'
  try {
    await navigator.clipboard.writeText(text)
    return 'copied'
  } catch {
    return 'unavailable'
  }
}
