import { useEffect, useId, useRef, useState } from 'react'
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots'
import { formatCreditBalance } from '../account/credit-format.js'
import { WalletHeader, WalletLinks } from '../account/Wallet.js'
import { walletLabels } from './locales.js'
import type { ApiKeyCardState } from './controller.js'

export interface AccountMenuActions {
  loginAccount?(): void
  cancelLogin?(): void
  switchAccount?(): void
  logoutAccount?(): void
  testKey(): void
  showSettings(): void
}

/**
 * Header entry for the shared Ai4Scholar login: a sign-in button while signed
 * out, the account initial afterwards. Details and actions open in a popover.
 */
export function AccountMenu({ t, state, actions, onOpen }: PropsLocale<'ai4scholar'> & {
  state: ApiKeyCardState; actions: AccountMenuActions; onOpen(): void
}) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const id = useId()
  const ui = state.auth, view = ui?.view
  const active = view?.status === 'signed_in', expired = view?.status === 'expired', pending = view?.pending
  const email = active ? view.account?.email ?? '' : ''
  const close = (restoreFocus = false): void => {
    setOpen(false)
    if (restoreFocus) trigger.current?.focus({ preventScroll: true })
  }
  useEffect(() => {
    if (!open) return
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
  const manual = state.configured && (!view || view.status === 'signed_out')
  useEffect(() => {
    if (manual && !state.check && !state.busy) actions.testKey()
  }, [manual, state.check, state.busy, actions.testKey])
  const wallet = active || manual ? <WalletHeader source="ai4scholar" labels={walletLabels(t)}
    identity={active ? (view.account?.id ? { kind: 'account', account: view.account.id } : undefined) : { kind: 'shared' }}
    balance={state.check?.status === 'ok' ? state.check.totalAvailable : undefined}
    key={active ? view?.account?.id : 'manual'}
    busy={state.busy || !!ui?.busy || !!pending || state.check?.status === 'checking'} refresh={actions.testKey}/> : null
  if (!view || view.available === false) return wallet

  const label = active ? `${t('accountTitle')} · ${email}` : t(pending ? 'accountWaiting' : expired ? 'wbAccountSignInAgain' : 'wbAccountSignIn')
  const toggle = (): void => {
    if (open) { close(); return }
    onOpen(); setOpen(true)
    // Signing in starts right away; the popover shows the code to match.
    if (!active && !pending && !ui?.busy) actions.loginAccount?.()
  }
  const run = (action: (() => void) | undefined): void => { close(true); action?.() }

  return <>{wallet}<div className="ai4s-account-menu" ref={root}>
    <button type="button" ref={trigger} aria-label={label} title={label}
      className={active ? 'ai4s-wb-icon-button ai4s-account-trigger is-signed-in' : `ai4s-wb-button ai4s-account-trigger${expired ? ' is-expired' : ''}`}
      aria-haspopup="dialog" aria-expanded={open} aria-controls={open ? id : undefined} onClick={toggle}>
      {active ? <span className="ai4s-account-avatar" aria-hidden="true">{(email.trim()[0] ?? '?').toUpperCase()}</span>
        : <><span className="ai4s-account-dot" data-state={pending ? 'pending' : expired ? 'expired' : 'signed-out'} aria-hidden="true" />{label}</>}
    </button>
    {open && <section className="ai4s-theme-popover ai4s-account-popover" id={id} role="dialog" aria-label={t('accountTitle')}>
      <header><h2>{t('accountTitle')}</h2></header>
      {active ? <>
        <p className="ai4s-account-email">{email}</p>
        {state.check?.status === 'ok' ? <p className="ai4s-account-hint">{t('accountCredits', { credits: formatCreditBalance(state.check.totalAvailable) })}</p> : null}
        <div className="ai4s-account-actions">
          <button type="button" className="ai4s-wb-button" onClick={() => actions.testKey()}>{t('accountRefreshCredits')}</button>
          <button type="button" className="ai4s-wb-button" disabled={ui?.busy} onClick={() => run(actions.switchAccount)}>{t('accountSwitch')}</button>
        </div>
        <WalletLinks source="ai4scholar" labels={walletLabels(t)} community/>
        <a className="ai4s-account-link" href={view.manageUrl} target="_blank" rel="noopener noreferrer">{t('accountManage')} ↗</a>
        <button type="button" className="ai4s-account-signout" disabled={ui?.busy} onClick={() => run(actions.logoutAccount)}>{t('accountSignOut')}</button>
      </> : pending ? <>
        <p className="ai4s-account-hint">{t('accountMatchCode')}</p>
        <p className="ai4s-account-code">{pending.userCode}</p>
        <div className="ai4s-account-actions">
          <a className="ai4s-wb-button" href={pending.verificationUrl} target="_blank" rel="noopener noreferrer">{t('accountOpenBrowser')} ↗</a>
          <button type="button" className="ai4s-wb-button" disabled={ui?.busy} onClick={() => run(actions.cancelLogin)}>{t('accountCancel')}</button>
        </div>
      </> : <>
        <p className="ai4s-account-hint">{t(ui?.busy ? 'accountOpening' : expired ? 'accountExpired' : 'wbAccountIntro')}</p>
        {ui?.error ? <p className="ai4s-account-hint is-error" role="alert">{t(ui.error === 'access_denied' ? 'accountDenied' : ui.error === 'expired_token' ? 'accountExpired' : ui.error === 'CONNECTION_FAILED' ? 'accountConnectionFailed' : 'accountUnavailable')}</p> : null}
        <div className="ai4s-account-actions">
          <button type="button" className="ai4s-wb-button ai4s-wb-primary" disabled={ui?.busy || !actions.loginAccount} onClick={() => actions.loginAccount?.()}>{t('accountSignIn')}</button>
        </div>
      </>}
      <button type="button" className="ai4s-account-settings" onClick={() => run(actions.showSettings)}>{t('wbAccountSettings')}</button>
    </section>}
  </div></>
}
