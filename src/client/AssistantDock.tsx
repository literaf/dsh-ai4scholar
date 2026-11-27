import { useRef, useState } from 'react'
import type { AssistantOutcome } from './assistant-handoff.js'

export interface AssistantCopy {
  title: string
  eyebrow: string
  context: string
  model: string
  modelHint: string
  placeholder: string
  send: string
  filled: string
  copied: string
  unavailable: string
  busy: string
  suggestions: readonly string[]
}
export interface AssistantDockProps {
  copy: AssistantCopy
  contextValue?: string | undefined
  onSend(text: string): Promise<AssistantOutcome>
}

function SparkIcon() {
  return <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m12 2 1.6 6.4L20 10l-6.4 1.6L12 18l-1.6-6.4L4 10l6.4-1.6L12 2Z" />
    <path d="m19 16 .7 2.3L22 19l-2.3.7L19 22l-.7-2.3L16 19l2.3-.7L19 16Z" />
  </svg>
}

function outcomeText(copy: AssistantCopy, outcome: AssistantOutcome): string {
  if (outcome === 'filled') return copy.filled
  if (outcome === 'copied') return copy.copied
  if (outcome === 'busy') return copy.busy
  return copy.unavailable
}

export function AssistantDock({ copy, contextValue, onSend }: AssistantDockProps) {
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const [receipt, setReceipt] = useState('')
  const textarea = useRef<HTMLTextAreaElement>(null)
  const choose = (value: string) => {
    setDraft(value)
    setReceipt('')
    requestAnimationFrame(() => textarea.current?.focus())
  }
  const submit = async () => {
    const text = draft.trim()
    if (!text || busy) return
    setBusy(true)
    setReceipt('')
    try {
      const outcome = await onSend(text)
      setReceipt(outcomeText(copy, outcome))
      if (outcome === 'filled') setDraft('')
    } catch {
      setReceipt(copy.unavailable)
    } finally {
      setBusy(false)
    }
  }
  return <section className="ai4s-assistant" aria-label={copy.title}>
    <header className="ai4s-assistant-head">
      <div className="ai4s-assistant-title">
        <span className="ai4s-assistant-icon"><SparkIcon /></span>
        <div>
          <small>{copy.eyebrow}</small>
          <h1>{copy.title}</h1>
        </div>
      </div>
      <span className="ai4s-assistant-model">{copy.model}</span>
    </header>
    <div className="ai4s-assistant-body">
    {contextValue ? <div className="ai4s-assistant-context" role="status">
      <span>{copy.context}</span>
      <strong title={contextValue}>{contextValue}</strong>
    </div> : null}
    <div className="ai4s-assistant-suggestions" aria-label={copy.title}>
      {copy.suggestions.map((suggestion) => <button type="button" key={suggestion} onClick={() => choose(suggestion)}>{suggestion}</button>)}
    </div>
    </div>
    <form className="ai4s-assistant-compose" onSubmit={(event) => { event.preventDefault(); void submit() }}>
      <textarea
        ref={textarea}
        value={draft}
        rows={4}
        maxLength={4000}
        placeholder={copy.placeholder}
        aria-label={copy.placeholder}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.nativeEvent.isComposing && (event.metaKey || event.ctrlKey)) { event.preventDefault(); void submit() }
        }}
      />
      <div className="ai4s-assistant-compose-foot">
        <button type="submit" className="ai4s-wb-button ai4s-wb-primary" aria-keyshortcuts="Control+Enter Meta+Enter" title={`${copy.modelHint} (⌘ / Ctrl + Enter)`} disabled={busy || !draft.trim()}>
          {busy ? <span className="ai4s-wb-spinner" /> : null}
          {copy.send}
        </button>
      </div>
    </form>
    <p className="ai4s-assistant-receipt" role="status" aria-live="polite" data-visible={receipt ? 'true' : undefined}>{receipt}</p>
  </section>
}
