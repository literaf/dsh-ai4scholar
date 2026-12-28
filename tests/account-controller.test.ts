import { afterEach, describe, expect, it, vi } from 'vitest'
import { AccountController, createAccountRequest } from '../src/client/account-controller.js'
import type { AccountAuthView } from '../src/shared/account-auth.js'
const pending = (): AccountAuthView => ({ available: true, status: 'pending', pending: { id: 'one', userCode: 'ABCDE-FGHJK', verificationUrl: 'https://ai4scholar.net/connect/dsh', expiresAt: Date.now()+600_000, interval: 5 } })
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

describe('account request transport errors', () => {
  it('normalizes a browser-side network failure to CONNECTION_FAILED', async () => {
    vi.stubGlobal('fetch', vi.fn<typeof fetch>().mockRejectedValue(new TypeError('fetch failed')))
    await expect(createAccountRequest('/api/ai4scholar/account')()).rejects.toThrow('CONNECTION_FAILED')
  })
})
describe('login UI polling', () => {
  it('polls one chain then stops on success and announces state transitions', async () => {
    vi.useFakeTimers(); const update = vi.fn(), connected = vi.fn(), open = vi.fn()
    const request = vi.fn().mockResolvedValueOnce(pending()).mockResolvedValueOnce({ available: true, status: 'signed_in', account: { id: '1', email: 'a@test' } })
    const controller = new AccountController(update,request,connected)
    await controller.start(open)
    expect(open).toHaveBeenCalledWith('https://ai4scholar.net/connect/dsh')
    await vi.advanceTimersByTimeAsync(5000)
    expect(connected.mock.calls.map(([v]) => v.status)).toEqual(['pending', 'signed_in'])
    await vi.advanceTimersByTimeAsync(60_000)
    expect(request).toHaveBeenCalledTimes(2)
    controller.dispose()
  })
  it('cancels on the host and stops polling', async () => {
    vi.useFakeTimers(); const request=vi.fn().mockResolvedValueOnce(pending()).mockResolvedValueOnce({ available:true,status:'signed_out' })
    const controller = new AccountController(vi.fn(),request)
    await controller.start(vi.fn()); await controller.cancel(); await vi.advanceTimersByTimeAsync(60_000)
    expect(request.mock.calls).toEqual([['start'],['cancel','one']])
  })
  it('does not start polling again after disposal', async () => {
    vi.useFakeTimers(); let resolve!: (v:AccountAuthView)=>void
    const request=vi.fn().mockImplementationOnce(()=>new Promise(r=>{resolve=r})).mockResolvedValue({available:true,status:'signed_out'})
    const controller = new AccountController(vi.fn(),request)
    const starting=controller.start(vi.fn());controller.dispose();resolve(pending());await starting
    await vi.advanceTimersByTimeAsync(60_000)
    expect(request).toHaveBeenCalledTimes(2)
    expect(request.mock.calls[1]).toEqual(['cancel','one'])
  })
})

describe('shared account synchronization', () => {
  it('keeps the account in a recovery state while the Host restarts', async () => {
    vi.useFakeTimers()
    const update = vi.fn()
    const request = vi.fn()
      .mockRejectedValueOnce(new Error('UNAVAILABLE'))
      .mockResolvedValueOnce({ available: true, status: 'signed_in', account: { id: '1', email: 'one@test' } })
    const controller = new AccountController(update, request)
    controller.watch()
    expect(update.mock.calls[0]?.[0]).toMatchObject({ recovering: true, busy: false })
    await Promise.resolve(); await Promise.resolve()
    expect(update.mock.calls.at(-1)?.[0]).toMatchObject({ recovering: true })
    expect(update.mock.calls.at(-1)?.[0]).not.toHaveProperty('view')

    await vi.advanceTimersByTimeAsync(500)
    expect(request).toHaveBeenCalledTimes(2)
    expect(update.mock.calls.at(-1)?.[0]).toMatchObject({ recovering: false, view: { status: 'signed_in' } })
    controller.dispose()
  })

  it('notices account switches and logout, coalesces reads and stops after disposal', async () => {
    vi.useFakeTimers()
    const changed = vi.fn(), update = vi.fn()
    const request = vi.fn().mockResolvedValue({ available: true, status: 'signed_in', account: { id: '1', email: 'one@test' } })
    const controller = new AccountController(update, request, changed)
    controller.watch(); await controller.refresh()
    expect(request).toHaveBeenCalledOnce()
    request.mockResolvedValue({ available: true, status: 'signed_in', account: { id: '2', email: 'two@test' } })
    await vi.advanceTimersByTimeAsync(10_000)
    expect(changed.mock.calls.at(-1)?.[0].account.id).toBe('2')
    request.mockResolvedValue({ available: true, status: 'signed_out' })
    await vi.advanceTimersByTimeAsync(10_000)
    expect(update.mock.calls.at(-1)?.[0].view.status).toBe('signed_out')
    controller.dispose(); const calls = request.mock.calls.length
    await vi.advanceTimersByTimeAsync(60_000); expect(request).toHaveBeenCalledTimes(calls)
  })
  it('cannot restore the old identity from an in-flight read after logout', async () => {
    let respond!: (v: AccountAuthView) => void
    const request = vi.fn().mockImplementationOnce(() => new Promise(r => { respond = r })).mockResolvedValue({ available: true, status: 'signed_out' })
    const update = vi.fn(), controller = new AccountController(update, request)
    const reading = controller.refresh(); await controller.logout()
    respond({ available: true, status: 'signed_in', account: { id: 'old', email: 'old@test' } }); await reading
    expect(update.mock.calls.at(-1)?.[0].view.status).toBe('signed_out')
    controller.dispose()
  })
})
