// Shared Ai4Scholar account module. AGPL-3.0-only.
// Canonical source: dsh-ai4scholar/src/account; sync with scripts/sync-account-module.mjs.
import type { AccountController, AccountUI } from './client.js'
import { formatCreditBalance } from './credit-format.js'
import { WalletLinks } from './Wallet.js'
import type { WalletSource } from './wallet-links.js'
export function AccountPanel({ source, state, controller, independentKey = false }: { source: WalletSource; state?: AccountUI | undefined; controller?: AccountController | undefined; independentKey?: boolean }) {
  const view = state?.view, pending = view?.pending, active = view?.status === 'signed_in', busy = state?.busy, recovering = state?.recovering === true
  const error = state?.error === 'LOGOUT_FAILED' ? '退出失败，请重试。' : state?.error === 'access_denied' ? '已取消网页授权。' : state?.error === 'expired_token' ? '授权已过期，请重新登录。' : state?.error === 'CONNECTION_FAILED' ? '无法连接 Ai4Scholar。请检查网络或代理设置。使用系统代理时，需为 DeepSeek Harness 配置 HTTP_PROXY 和 HTTPS_PROXY，或开启 TUN 模式。' : '账号服务暂不可用，请重试。'
  return <section className="ai4s-shared-account" aria-label="Ai4Scholar 账号">
    <style>{`.ai4s-shared-account{border:1px solid var(--dsw-alias-border-l3,rgba(128,128,128,.25));border-radius:16px;padding:20px;margin-bottom:24px;font-size:14px;line-height:1.6}.ai4s-shared-account h2{font-size:16px;margin:0 0 12px;font-weight:600}.ai4s-shared-account p{margin:8px 0;color:var(--dsw-alias-label-secondary,inherit);opacity:.8}.ai4s-shared-account .ai4s-account-row{display:flex;gap:12px;align-items:center;justify-content:space-between;flex-wrap:wrap}.ai4s-shared-account .ai4s-account-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:16px}.ai4s-shared-account button,.ai4s-shared-account a{font:inherit;color:inherit;border:1px solid var(--dsw-alias-border-l3,rgba(128,128,128,.3));background:transparent;border-radius:9px;padding:7px 12px;text-decoration:none;cursor:pointer}.ai4s-shared-account button:disabled{opacity:.45;cursor:default}.ai4s-shared-account .ai4s-account-primary{background:var(--dsw-alias-label-primary,#222);color:var(--dsw-alias-bg-base,#fff)}.ai4s-shared-account [role=alert]{color:#ed6464;opacity:1}.ai4s-shared-account code{font-size:20px;letter-spacing:.12em}`}</style>
    <h2>Ai4Scholar 账号</h2>
    <div className="ai4s-account-row"><strong>{recovering ? '正在读取登录状态…' : active ? view.account?.email : pending ? '等待网页授权' : view?.status === 'expired' ? '登录已过期' : '未登录'}</strong>
      {!active && !pending && !recovering && <button className="ai4s-account-primary" disabled={busy || !controller || view?.available === false} onClick={() => controller?.login()}>{busy ? '正在打开…' : '登录 Ai4Scholar'}</button>}
      {pending && <button disabled={busy} onClick={() => void controller?.cancel()}>取消登录</button>}
    </div>
    <p>与 Ai4Scholar、PlotFig、全文搜索共用登录。</p>
    {independentKey && <p role="status">当前全文检索使用独立 API Key；移除后使用此账号。</p>}
    {recovering && <p role="status">宿主重启或连接恢复时会自动重试，登录信息会在宿主恢复后重新读取。</p>}
    {active && view.credits !== undefined && <p>{independentKey ? '共享账号余额' : '可用积分'}：{formatCreditBalance(view.credits)}</p>}
    <WalletLinks source={source} community/>
    {pending && <div><p>请核对网页上的授权码</p><code>{pending.userCode}</code><div className="ai4s-account-actions"><a href={pending.verificationUrl} target="_blank" rel="noopener noreferrer">打开授权网页 ↗</a></div></div>}
    {state?.error && <p role="alert">{error}</p>}
    {view?.available === false && <p>当前宿主不支持网页登录，请更新 DSH 或使用 API Key。</p>}
    {(active || view?.status === 'expired') && <div className="ai4s-account-actions">
      {active && <button disabled={busy} onClick={() => void controller?.credits()}>刷新积分</button>}
      {view.manageUrl && <a href={view.manageUrl} target="_blank" rel="noopener noreferrer">设备授权 ↗</a>}
      <button disabled={busy} onClick={() => controller?.login(true)}>切换账号</button>
      <button disabled={busy} onClick={() => void controller?.logout()}>退出所有插件</button>
    </div>}
  </section>
}
