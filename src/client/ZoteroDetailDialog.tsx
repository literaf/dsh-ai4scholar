import { useLayoutEffect, useRef } from 'react'
import type { KeyboardEvent, ReactNode } from 'react'

/** A dialog scoped to the library pane, so native chat and PDF tabs stay usable. */
export function ZoteroDetailDialog({ label, closeLabel, onClose, children }: {
  label: string; closeLabel: string; onClose(): void; children: ReactNode;
}) {
  const dialog = useRef<HTMLElement>(null)
  const close = useRef<HTMLButtonElement>(null)
  const backdropPressed = useRef(false)
  useLayoutEffect(() => { close.current?.focus({ preventScroll: true }) }, [])

  const keyDown = (event: KeyboardEvent<HTMLElement>): void => {
    if (event.defaultPrevented || event.nativeEvent.isComposing) return
    if (event.key === 'Escape') {
      event.preventDefault(); event.stopPropagation(); onClose()
    } else if (event.key === 'Tab') {
      const controls = [...dialog.current!.querySelectorAll<HTMLElement>(
        'button:not(:disabled),a[href],input:not(:disabled):not([type=hidden]),select:not(:disabled),textarea:not(:disabled),summary,[tabindex]:not([tabindex="-1"]),[contenteditable=true]',
      )].filter(element => {
        if (element.tabIndex < 0 || element.closest('[hidden],[inert]')) return false
        const closed = element.closest('details:not([open])')
        return !closed || (element.tagName === 'SUMMARY' && element.parentElement === closed)
      })
      const first = controls[0], last = controls.at(-1)
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus() }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus() }
    }
  }

  return <div className="ai4s-zotero-detail-backdrop"
    onPointerDown={event => { backdropPressed.current = event.target === event.currentTarget }}
    onClick={event => { if (backdropPressed.current && event.target === event.currentTarget) onClose(); backdropPressed.current = false }}>
    <section ref={dialog} role="dialog" aria-label={label} className="ai4s-zotero-detail" onKeyDown={keyDown}>
      <header className="ai4s-zotero-detail-head"><span>{label}</span><button ref={close} type="button" className="ai4s-zotero-detail-close" aria-label={closeLabel} title={closeLabel} onClick={onClose}><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true"><path d="m6 6 12 12M6 18 18 6" /></svg></button></header>
      <div className="ai4s-zotero-detail-body">{children}</div>
    </section>
  </div>
}
