// @vitest-environment jsdom
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AccountMenu } from '../src/client/AccountMenu.js'
import type { AccountMenuActions } from '../src/client/AccountMenu.js'
import type { ApiKeyCardState } from '../src/client/controller.js'
import { zh } from '../src/client/locales.js'
import { refreshWallet } from '../src/account/wallet-links.js'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const t = ((key: string, params?: Record<string, unknown>) =>
  String((zh as Record<string, string>)[key] ?? key).replace(/\{(\w+)\}/g, (_, name: string) => String(params?.[name] ?? ''))) as never
const base: ApiKeyCardState = { ref: 'AI4SCHOLAR_API_KEY', loaded: true, configured: false, writable: true, revision: 0, draft: '', busy: false }
const view = (patch: object) => ({ ...base, auth: { busy: false, view: { available: true, status: 'signed_out', manageUrl: 'https://ai4scholar.net/connect/devices', ...patch } } }) as ApiKeyCardState

let cleanup: (() => Promise<void>) | undefined
afterEach(async () => { await cleanup?.(); cleanup = undefined })
async function render(state: ApiKeyCardState, actions: Partial<AccountMenuActions> = {}) {
  const element = document.createElement('div'); document.body.append(element)
  const root = createRoot(element)
  const all: AccountMenuActions = { loginAccount: vi.fn(), cancelLogin: vi.fn(), switchAccount: vi.fn(), logoutAccount: vi.fn(), testKey: vi.fn(), showSettings: vi.fn(), ...actions }
  await act(async () => root.render(createElement(AccountMenu, { t, state, actions: all, onOpen: () => {} })))
  cleanup = async () => { await act(async () => root.unmount()); element.remove() }
  return { element, actions: all }
}

describe('header account menu', () => {
  it('starts sign-in from the header and shows the code to match', async () => {
    const { element, actions } = await render(view({}))
    const trigger = element.querySelector<HTMLButtonElement>('.ai4s-account-trigger')!
    expect(trigger.textContent).toBe('登录')
    await act(async () => trigger.click())
    expect(actions.loginAccount).toHaveBeenCalledOnce()
    expect(element.querySelector('[role="dialog"]')?.textContent).toContain('共用一个登录')
  })

  it('shows the pending code without starting another login', async () => {
    const { element, actions } = await render(view({ status: 'pending', pending: { id: 'p', userCode: 'ABCDE-FGHJK', verificationUrl: 'https://ai4scholar.net/connect/dsh?user_code=ABCDE-FGHJK', expiresAt: 0, interval: 5 } }))
    await act(async () => element.querySelector<HTMLButtonElement>('.ai4s-account-trigger')!.click())
    expect(actions.loginAccount).not.toHaveBeenCalled()
    expect(element.querySelector('.ai4s-account-code')?.textContent).toBe('ABCDE-FGHJK')
  })

  it.each([
    [0, '0.00'],
    [9.99, '9.99'],
    [10, '10.00'],
    [50, '50.00'],
    [1234.5, '1,234.50'],
    [1.005, '1.01'],
  ] as const)('displays the balance %s with exactly two decimals', async (totalAvailable, expected) => {
    const { element } = await render({ ...view({ status: 'signed_in', account: { id: 'u', email: 'reader@example.org' } }), check: { status: 'ok', totalAvailable } } as ApiKeyCardState)
    const button = element.querySelector('.ai4s-wallet button')
    expect(button?.textContent).toBe(expected + ' 积分 ↻')
    expect(button?.getAttribute('aria-label')).toContain(expected + ' 积分')
    const status = element.querySelector('.ai4s-wallet [role="status"]')
    expect(status?.textContent).toBe(totalAvailable === 0 ? '积分已用完' : totalAvailable < 10 ? '余额较低' : undefined)
    expect(element.querySelectorAll('.ai4s-wallet a')).toHaveLength(totalAvailable < 10 ? 2 : 1)
  })

  it('refreshes once per batch and once on returning from pricing, never for another plugin or ordinary focus', async () => {
    const state = { ...view({ status: 'signed_in', account: { id: 'u' } }), check: { status: 'ok', totalAvailable: 6 } } as ApiKeyCardState
    const { element, actions } = await render(state)
    const purchase = element.querySelector<HTMLAnchorElement>('.ai4s-wallet a')!
    expect(purchase.href).toBe('https://ai4scholar.net/pricing?src=dsh_ai4scholar')
    expect(element.querySelector('.ai4s-wallet a[href*="apiTab=redeem"]')?.textContent).toBe('兑换积分')
    purchase.addEventListener('click', e => e.preventDefault())
    const focus = () => window.dispatchEvent(new Event('focus'))
    vi.useFakeTimers()
    try {
      focus()
      refreshWallet('fulltext')
      vi.advanceTimersByTime(500)
      expect(actions.testKey).not.toHaveBeenCalled()
      refreshWallet('ai4scholar')
      refreshWallet('ai4scholar')
      vi.advanceTimersByTime(500)
      expect(actions.testKey).toHaveBeenCalledOnce()
      purchase.click()
      focus()
      vi.advanceTimersByTime(500)
      focus()
      vi.advanceTimersByTime(10_000)
      expect(actions.testKey).toHaveBeenCalledTimes(2)
    } finally { vi.useRealTimers() }
  })

  it('does not present an unknown manual key balance as zero', async () => {
    const { element } = await render({ ...base, configured: true, check: { status: 'checking' } })
    expect(element.querySelector('.ai4s-wallet button')?.textContent).toContain('…')
    expect(element.querySelector('.ai4s-wallet [role="status"]')).toBeNull()
  })

  it('shows the account initial once signed in and keeps sign-out one click away', async () => {
    const state = { ...view({ status: 'signed_in', account: { id: 'u', email: 'reader@example.org' } }), check: { status: 'ok', totalAvailable: 75634.76760202 } } as ApiKeyCardState
    const { element, actions } = await render(state)
    const trigger = element.querySelector<HTMLButtonElement>('.ai4s-account-trigger')!
    expect(element.querySelector('.ai4s-wallet')?.textContent).toContain('75,634.77 积分')
    expect(element.querySelector('.ai4s-wallet a')?.getAttribute('href')).toBe('https://ai4scholar.net/pricing?src=dsh_ai4scholar')
    await act(async () => element.querySelector<HTMLButtonElement>('.ai4s-wallet button')!.click())
    expect(actions.testKey).toHaveBeenCalledOnce()
    expect(state.check).toMatchObject({ totalAvailable: 75634.76760202 })
    expect(trigger.textContent).toBe('R')
    expect(trigger.getAttribute('aria-label')).toContain('reader@example.org')
    await act(async () => trigger.click())
    expect(actions.loginAccount).not.toHaveBeenCalled()
    expect(element.textContent).toContain('可用积分 75,634.77')
    expect(element.querySelector('a[href*="apiTab=redeem"]')?.textContent).toBe('兑换积分')
    expect(element.querySelector('a[href*="/community?"]')?.textContent).toContain('用户福利群')
    await act(async () => element.querySelector<HTMLButtonElement>('.ai4s-account-signout')!.click())
    expect(actions.logoutAccount).toHaveBeenCalledOnce()
    expect(element.querySelector('[role="dialog"]')).toBeNull()
  })

  it('asks to sign in again after expiry and stays hidden where the host cannot store logins', async () => {
    let { element } = await render(view({ status: 'expired' }))
    expect(element.querySelector('.ai4s-account-trigger')?.textContent).toBe('重新登录')
    await cleanup!(); cleanup = undefined
    ;({ element } = await render(view({ available: false })))
    expect(element.querySelector('.ai4s-account-trigger')).toBeNull()
  })
})
