import { afterEach, describe, expect, it, vi } from 'vitest'
import { openZoteroPdf, zoteroPdfAddress } from '../src/client/zotero-reader.js'
import { SessionPanelNavigation } from '../src/client/zotero-handoff.js'

afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers() })

function fixture() {
  const right = {
    mounted: { getSnapshot: () => 'session-1' },
    openResourceIn: vi.fn(), openTab: vi.fn(), isExpanded: () => true, toggleExpanded: vi.fn(),
  }
  const ctx = { get: (name: string) => name === 'sidebarRight' ? right : { openSession: vi.fn() } }
  const navigation = new SessionPanelNavigation(ctx as never)
  return { right, ctx, navigation }
}

describe('native Zotero PDF reading', () => {
  it('opens a validated attachment in the owning session without replacing the library tab', async () => {
    const f = fixture()
    const fetch = vi.fn(async () => Response.json({ ok: true, value: { path: '/Users/me/Papers/论文 #1.pdf' } }))
    vi.stubGlobal('fetch', fetch)
    try {
      expect(await openZoteroPdf(f.ctx as never, f.navigation, 'session-1', 'PDF00001', new AbortController().signal)).toBe(true)
      expect(fetch.mock.calls).toHaveLength(1)
      expect(fetch).toHaveBeenCalledWith('/api/ai4scholar/zotero?action=file-location&key=PDF00001', expect.objectContaining({ method: 'GET', credentials: 'same-origin' }))
      expect(f.right.openResourceIn).toHaveBeenCalledWith('session-1', 'dsh-resource://file/session/session-1//Users/me/Papers/%E8%AE%BA%E6%96%87%20%231.pdf', { destination: 'sidebar' })
      expect(f.right.openTab).not.toHaveBeenCalled()
    } finally { f.navigation.dispose() }
  })

  it('does not contact Zotero when no conversation owns the reader', async () => {
    const f = fixture()
    const fetch = vi.fn()
    vi.stubGlobal('fetch', fetch)
    expect(await openZoteroPdf(f.ctx as never, f.navigation, undefined, 'PDF00001', new AbortController().signal)).toBe(false)
    expect(fetch).not.toHaveBeenCalled()
    f.navigation.dispose()
  })

  it('propagates attachment failures instead of opening a broken or arbitrary resource', async () => {
    const f = fixture()
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ ok: false, error: 'PDF is unavailable' }, { status: 502 })))
    await expect(openZoteroPdf(f.ctx as never, f.navigation, 'session-1', 'PDF00001', new AbortController().signal)).rejects.toThrow('PDF is unavailable')
    expect(f.right.openResourceIn).not.toHaveBeenCalled()
    f.navigation.dispose()
  })

  it('does not open a late attachment response after the initiating view is disposed', async () => {
    const f = fixture()
    const controller = new AbortController()
    vi.stubGlobal('fetch', vi.fn(async () => {
      controller.abort()
      return Response.json({ ok: true, value: { path: '/Papers/late.pdf' } })
    }))
    await expect(openZoteroPdf(f.ctx as never, f.navigation, 'session-1', 'PDF00001', controller.signal)).rejects.toThrow()
    expect(f.right.openResourceIn).not.toHaveBeenCalled()
    f.navigation.dispose()
  })

  it('retains Windows drive spelling and encodes reserved characters in native resource addresses', () => {
    expect(zoteroPdfAddress('session id', 'C:\\Papers\\A&B #2.pdf')).toBe('dsh-resource://file/session/session%20id/C:/Papers/A%26B%20%232.pdf')
  })

  it('ignores a late sidebar mount after falling back on a navigation timeout', async () => {
    vi.useFakeTimers()
    const f = fixture()
    let reveal!: Parameters<SessionPanelNavigation['open']>[1]
    vi.spyOn(f.navigation, 'open').mockImplementation((_session, callback) => { reveal = callback; return true })
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ ok: true, value: { path: '/Papers/late.pdf' } })))
    const result = openZoteroPdf(f.ctx as never, f.navigation, 'session-1', 'PDF00001', new AbortController().signal)
    await vi.advanceTimersByTimeAsync(8000)
    expect(await result).toBe(false)
    expect(reveal(f.right, 'session-1')).toBe(false)
    expect(f.right.openResourceIn).not.toHaveBeenCalled()
    f.navigation.dispose()
  })
})
