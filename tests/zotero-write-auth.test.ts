import { afterEach, describe, expect, it, vi } from 'vitest'
import { ZoteroLibraryController } from '../src/client/zotero-controller.js'
import type { ZoteroStatus } from '../src/shared/zotero.js'

afterEach(() => vi.unstubAllGlobals())

function fixture(connection: ZoteroStatus, responses: Array<{ ok: true; value: unknown } | { ok: false; code: string; error: string }>) {
  const actions: string[] = []
  vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
    const action = new URL(String(input), 'http://dsh.local').searchParams.get('action')!
    actions.push(action)
    if (action === 'authorize') return Response.json({ ok: true, value: { authorized: true, remember: true } })
    return Response.json(responses.shift() ?? { ok: true, value: {} })
  }))
  const library = new ZoteroLibraryController(async <T,>() => connection as T)
  library.store.set({ ...library.store.getSnapshot(), connection })
  return { library, actions }
}

describe('on-demand Zotero write authorization', () => {
  it('asks Zotero only when the first write needs access', async () => {
    const { library, actions } = fixture({ connected: true }, [])
    await library.updateTags('ITEM0001', 1, ['keep'])
    expect(actions).toEqual(['authorize', 'update-tags'])
  })

  it('does not ask again while a grant is active', async () => {
    const { library, actions } = fixture({ connected: true, writeAuthorized: true }, [])
    await library.updateTags('ITEM0001', 1, ['keep'])
    expect(actions).toEqual(['update-tags'])
  })

  it('re-authorizes once when a remembered grant was revoked in Zotero', async () => {
    const { library, actions } = fixture({ connected: true, writeAuthorized: true }, [
      { ok: false, code: 'ZOTERO_WRITE_UNAUTHORIZED', error: 'expired' },
    ])
    await library.updateTags('ITEM0001', 1, ['keep'])
    expect(actions).toEqual(['update-tags', 'authorize', 'update-tags'])
  })

  it('does not retry other failures', async () => {
    const { library, actions } = fixture({ connected: true, writeAuthorized: true }, [
      { ok: false, code: 'ZOTERO_CONFLICT', error: 'changed' },
    ])
    await expect(library.updateTags('ITEM0001', 1, ['keep'])).rejects.toThrow('changed')
    expect(actions).toEqual(['update-tags'])
  })
})
