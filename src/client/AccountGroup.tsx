import { formatCreditBalance } from '../account/credit-format.js'
import { WalletLinks } from '../account/Wallet.js'
import { walletLabels } from './locales.js'
import type { Ai4ScholarSettingsProps } from './Card.js'
import { cls } from './styles.js'

export function AccountGroup(props: Ai4ScholarSettingsProps) {
  const { t } = props
  const state = props.useCard(s => s)
  const ui = state.auth
  const view = ui?.view
  const active = view?.status === 'signed_in'
  const pending = view?.pending
  return <div className={cls.group}>
    <div className={cls.groupHead}><h3 className={cls.groupTitle}>{t('accountTitle')}</h3></div>
    <div className={cls.panel}>
      <div className={`${cls.row} ${cls.rowInline}`}>
        <div className={cls.rowText}>
          <span className={cls.label}>{active ? view.account?.email : t(view?.status === 'expired' ? 'accountExpired' : pending ? 'accountWaiting' : 'accountSignedOut')}</span>
          {active && state.check?.status === 'ok' && <p className={cls.hint}>{t('accountCredits', { credits: formatCreditBalance(state.check.totalAvailable) })}</p>}
        </div>
        {active ? <button className={cls.buttonGhost} disabled={ui?.busy} onClick={props.logoutAccount}>{t('accountSignOut')}</button>
          : pending ? <button className={cls.buttonGhost} disabled={ui?.busy} onClick={props.cancelLogin}>{t('accountCancel')}</button>
          : <button className={`${cls.button} ${cls.buttonPrimary}`} disabled={ui?.busy || !props.loginAccount || view?.available === false} onClick={props.loginAccount}>{t(ui?.busy ? 'accountOpening' : 'accountSignIn')}</button>}
      </div>
      <div className={cls.row}><WalletLinks source="ai4scholar" labels={walletLabels(t)} community/></div>
      {pending && <div className={cls.row}>
        <p className={cls.hint}>{t('accountMatchCode')}</p>
        <p style={{ fontSize: 22, letterSpacing: '0.16em', fontFamily: 'monospace', margin: '12px 0' }}>{pending.userCode}</p>
        <a className={cls.link} href={pending.verificationUrl} target="_blank" rel="noopener noreferrer">{t('accountOpenBrowser')} ↗</a>
      </div>}
      {view?.status === 'expired' && <div className={cls.row}><button className={cls.buttonGhost} disabled={ui?.busy} onClick={props.logoutAccount}>{t('accountSignOut')}</button></div>}
      {view?.available === false && <div className={cls.row}><p className={cls.hint}>{t('accountUnsupported')}</p></div>}
      {ui?.error && <div className={cls.row}><p className={cls.hintError} role="alert">{t(ui.error === 'LOGOUT_FAILED' ? 'accountLogoutFailed' : ui.error === 'access_denied' ? 'accountDenied' : ui.error === 'expired_token' ? 'accountExpired' : ui.error === 'CONNECTION_FAILED' ? 'accountConnectionFailed' : 'accountUnavailable')}</p></div>}
      {active && <div className={`${cls.row} ${cls.rowInline}`}>
        <a className={cls.link} href={view.manageUrl} target="_blank" rel="noopener noreferrer">{t('accountManage')} ↗</a>
        <button className={cls.buttonGhost} disabled={ui?.busy} onClick={props.switchAccount}>{t('accountSwitch')}</button>
        <button className={cls.buttonGhost} onClick={props.testKey}>{t('accountRefreshCredits')}</button>
      </div>}
    </div>
  </div>
}
