import { useEffect, useState, useSyncExternalStore } from 'react'
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots'
import { cls } from './styles.js'
import type { ZoteroLibraryController } from './zotero-controller.js'

/** Write access is requested on demand; settings only show and clear a remembered grant. */
export function ZoteroWriteSetting({ t, library }: PropsLocale<'ai4scholar'> & { library: ZoteroLibraryController }) {
  const state = useSyncExternalStore(library.store.subscribe, () => library.store.getSnapshot())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => { void library.attach() }, [library])
  const remembered = !!state.connection.writeRemembered
  const forget = async (): Promise<void> => {
    setBusy(true); setError('')
    try { await library.forgetAuthorization() } catch (failure) { setError(failure instanceof Error ? failure.message : String(failure)) } finally { setBusy(false) }
  }
  return (
    <div className={`${cls.group} ai4s-zotero-write-setting`}>
      <div className={cls.groupHead}>
        <div className={cls.groupText}>
          <h3 className={cls.groupTitle}>{t('wbZoteroWriteTitle')}</h3>
          <p className={cls.groupIntro}>{t(remembered ? 'wbZoteroWriteRemembered' : 'wbZoteroWriteOnDemand')}</p>
        </div>
        {remembered ? <button type="button" className={cls.button} disabled={busy} title={t('wbZoteroForgetHint')} onClick={() => { void forget() }}>{t('wbZoteroForget')}</button> : null}
      </div>
      {error ? <p className={`${cls.hint} ${cls.hintError}`} role="alert">{error}</p> : null}
    </div>
  )
}
