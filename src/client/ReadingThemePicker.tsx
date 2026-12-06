import { useCallback, useEffect, useId, useRef, useState } from 'react'
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots'
import { READING_THEMES, READING_THEME_KEY, readingTheme } from './reading-themes.js'
import type { ReadingTheme } from './reading-themes.js'

export function useReadingTheme() {
  const [theme, setTheme] = useState<ReadingTheme>(() => {
    try { return readingTheme(localStorage.getItem(READING_THEME_KEY)) } catch { return 'neutral' }
  })
  useEffect(() => {
    const sync = (event: Event) => {
      if (event instanceof StorageEvent) {
        if (event.key === READING_THEME_KEY || event.key === null) setTheme(readingTheme(event.newValue))
      } else if (event instanceof CustomEvent && typeof event.detail === 'string') setTheme(readingTheme(event.detail))
    }
    window.addEventListener('storage', sync)
    window.addEventListener('ai4scholar:reading-theme-change', sync)
    return () => {
      window.removeEventListener('storage', sync)
      window.removeEventListener('ai4scholar:reading-theme-change', sync)
    }
  }, [])
  const chooseTheme = useCallback((next: ReadingTheme) => {
    setTheme(next)
    try { localStorage.setItem(READING_THEME_KEY, next) } catch { /* Keep mounted panels in sync even without storage. */ }
    window.dispatchEvent(new CustomEvent('ai4scholar:reading-theme-change', { detail: next }))
  }, [])
  return [theme, chooseTheme] as const
}

export function ReadingThemePicker({ t, theme, onChange, onOpen }: PropsLocale<'ai4scholar'> & {
  theme: ReadingTheme; onChange(theme: ReadingTheme): void; onOpen(): void;
}) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const id = useId()
  const current = READING_THEMES.find(option => option.id === theme)!
  const close = (restoreFocus = false): void => {
    setOpen(false)
    if (restoreFocus) trigger.current?.focus({ preventScroll: true })
  }
  useEffect(() => {
    if (!open) return
    root.current?.querySelector<HTMLInputElement>('input:checked')?.focus({ preventScroll: true })
    const outside = (event: Event): void => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) close()
    }
    const escape = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') { event.preventDefault(); close(true) }
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('focusin', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('focusin', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [open])

  return <div className="ai4s-theme-picker" ref={root}>
    <button type="button" ref={trigger} className="ai4s-wb-icon-button ai4s-theme-trigger"
      aria-label={`${t('wsReadingTheme')} · ${t(current.label)}`} title={`${t('wsReadingTheme')} · ${t(current.label)}`}
      aria-haspopup="dialog" aria-expanded={open} aria-controls={open ? id : undefined}
      onClick={() => { if (open) close(); else { onOpen(); setOpen(true) } }}>
      <span className="ai4s-theme-chip" aria-hidden="true" />
    </button>
    {open && <section className="ai4s-theme-popover" id={id} role="dialog" aria-label={t('wsReadingTheme')}>
      <header><h2>{t('wsReadingTheme')}</h2><button type="button" className="ai4s-wb-icon-button" aria-label={t('wbClose')} onClick={() => close(true)}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true"><path d="m6 6 12 12M6 18 18 6" /></svg>
      </button></header>
      <div className="ai4s-theme-options" role="radiogroup" aria-label={t('wsReadingTheme')}>
        {READING_THEMES.map(option => <label className="ai4s-theme-option" key={option.id}>
          <input type="radio" name={`${id}-choice`} value={option.id} checked={theme === option.id} onChange={() => onChange(option.id)} />
          <span className="ai4s-theme-preview" data-theme={option.id} aria-hidden="true" />
          <span className="ai4s-theme-option-name">{t(option.label)}<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="m5 12 4 4L19 6" /></svg></span>
        </label>)}
      </div>
    </section>}
  </div>
}
