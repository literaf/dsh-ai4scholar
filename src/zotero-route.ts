import { findExistingPaper, importPaper, paperItemData } from './zotero-import.js'
/** Authenticated bridge from the AI4Scholar workbench to Zotero's loopback Local API. */
import type { Context } from '@deepseek-ai/cordis'
import { credentialKey } from '@deepseek-ai/dsh-credentials'
import type { CredentialProvider, CredentialRecord } from '@deepseek-ai/dsh-credentials'
import { spawn } from 'node:child_process'
import { open } from 'node:fs/promises'
import { Readable } from 'node:stream'
import { fileURLToPath } from 'node:url'
import { basename } from 'node:path'
import { ZOTERO_DEFAULT_BASE_URL, ZOTERO_ROUTE } from './shared/zotero.js'
import type { ZoteroStatus } from './shared/zotero.js'
import { InputError, ZoteroRequestError, ITEM_KEY, loopbackBase, apiUrl, requestJson, requestWrite, listCollections, listItems, getItem, getFulltext } from './zotero-library.js'
import type { RawItem } from './zotero-library.js'

interface Connection {
  fetch?: {
    register(route: {
      path: string
      methods: readonly string[]
      requestBody: 'buffered'
      fetch(request: Request): Promise<Response>
    }): () => Promise<void>
  }
}

function answer(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}

function ok<T>(value: T): Response {
  return answer({ ok: true, value })
}

function fail(code: string, error: string, status = 400): Response {
  return answer({ ok: false, code, error }, status)
}

async function getFile(base: URL, key: string, signal: AbortSignal, locationOnly = false): Promise<Response> {
  const response = await fetch(apiUrl(base, `/users/0/items/${encodeURIComponent(key)}/file`), {
    headers: { Accept: 'application/pdf, application/octet-stream', 'Zotero-API-Version': '3' },
    redirect: 'manual',
    cache: 'no-store',
    signal: AbortSignal.any([signal, AbortSignal.timeout(30_000)]),
  })
  if (response.status === 302) {
    // Local API redirects to a disk attachment. Never follow a network redirect
    // or accept a caller-supplied path: bind the file to this attachment's metadata.
    const location = response.headers.get('location')
    const { body: item } = await requestJson<RawItem>(base, `/users/0/items/${encodeURIComponent(key)}`, new URLSearchParams(), signal)
    if (!location || item.key !== key || item.data?.itemType !== 'attachment'
      || item.data.contentType !== 'application/pdf'
      || (item.links?.enclosure?.href !== undefined && item.links.enclosure.href !== location)) {
      throw new Error('Zotero did not return a matching PDF attachment')
    }
    const url = new URL(location)
    if (url.protocol !== 'file:' || url.hostname || url.search || url.hash) throw new Error('Unsupported Zotero attachment location')
    const path = fileURLToPath(url)
    const filename = item.data.filename ?? (item.data.path ? basename(item.data.path) : undefined)
    if (!filename || basename(path) !== filename) throw new Error('Zotero PDF filename does not match its attachment')
    let file
    try {
      file = await open(path, 'r')
      const stat = await file.stat()
      if (!stat.isFile() || stat.size > 100 * 1024 * 1024) throw new Error('Unsupported PDF size')
      const signature = Buffer.alloc(5)
      await file.read(signature, 0, 5, 0)
      if (signature.toString('ascii') !== '%PDF-') throw new Error('Invalid PDF signature')
      signal.throwIfAborted()
      if (locationOnly) {
        await file.close()
        return ok({ path })
      }
      return new Response(Readable.toWeb(file.createReadStream({ start: 0, signal })) as ReadableStream<Uint8Array>, {
        headers: { 'Content-Type': 'application/pdf', 'Content-Length': String(stat.size), 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
      })
    } catch {
      await file?.close()
      throw new Error('Zotero PDF is unavailable or is not a supported local PDF (maximum 100 MB)')
    }
  }
  if (!response.ok) throw new Error(`Zotero file request returned ${response.status}`)
  if (locationOnly) {
    await response.body?.cancel()
    return ok({ path: null })
  }
  return new Response(response.body, {
    status: 200,
    headers: {
      'Content-Type': response.headers.get('content-type') ?? 'application/octet-stream',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...(response.headers.get('content-length') ? { 'Content-Length': response.headers.get('content-length')! } : {}),
    },
  })
}

async function status(base: URL, signal: AbortSignal): Promise<ZoteroStatus> {
  try {
    const response = await fetch(apiUrl(base, '/users/0/items', new URLSearchParams({ limit: '1' })), {
      headers: { Accept: 'application/json', 'Zotero-API-Version': '3' },
      redirect: 'error',
      cache: 'no-store',
      signal: AbortSignal.any([signal, AbortSignal.timeout(3_000)]),
    })
    if (!response.ok) {
      const detail = (await response.text().catch(() => '')).slice(0, 200)
      // Zotero 7+ answers 403 while "allow other applications" is off; Zotero 6 has no /api endpoint.
      const reason = response.status === 403 && /not enabled/i.test(detail) ? 'api-disabled' : response.status === 404 ? 'unsupported' : 'error'
      return { connected: false, reason, message: `Zotero returned HTTP ${response.status}${detail ? `: ${detail}` : ''}` }
    }
    return {
      connected: true,
      ...(response.headers.get('zotero-api-version') ? { apiVersion: response.headers.get('zotero-api-version')! } : {}),
      ...(response.headers.get('zotero-version') ? { zoteroVersion: response.headers.get('zotero-version')! } : {}),
      ...(response.headers.get('zotero-server-id') ? { serverId: response.headers.get('zotero-server-id')! } : {}),
    }
  } catch (error) {
    // A refused connection or timeout on the loopback port means Zotero is not running.
    return { connected: false, reason: signal.aborted ? 'error' : 'not-running', message: error instanceof Error ? error.message : 'Zotero is unavailable' }
  }
}

type Spawn = typeof spawn
type LaunchStep = readonly [command: string, args: readonly string[]]

/**
 * Commands that start Zotero, most specific first. Without an item there is no
 * valid `zotero://select` target, so the app itself is launched where possible;
 * the bare URL stays as a fallback for installs without an app entry.
 */
export function zoteroLaunchSteps(key: string | undefined, platform: NodeJS.Platform = process.platform): LaunchStep[] {
  const url = key === undefined ? 'zotero://select/library' : `zotero://select/library/items/${key}`
  if (platform === 'darwin') return key === undefined ? [['open', ['-a', 'Zotero']], ['open', [url]]] : [['open', [url]], ['open', ['-a', 'Zotero']]]
  // The Windows installer registers zotero://; rundll32 hands it over without a shell.
  if (platform === 'win32') return [['rundll32', ['url.dll,FileProtocolHandler', url]]]
  // Tarball installs often lack a zotero:// handler, so try the binary as well.
  return key === undefined ? [['zotero', []], ['xdg-open', [url]]] : [['xdg-open', [url]], ['zotero', []]]
}

/**
 * Start one detached command. It counts as launched when it exits with 0 or is
 * still running after `settleMs` (an opener waiting on Zotero, or Zotero
 * itself). The child is never killed, so Zotero outlives the request.
 */
function launchStep([command, args]: LaunchStep, run: Spawn, settleMs: number): Promise<boolean> {
  return new Promise((resolve) => {
    let child: ReturnType<Spawn>
    try { child = run(command, [...args], { detached: true, stdio: 'ignore', windowsHide: true }) } catch { resolve(false); return }
    const timer = setTimeout(() => { child.unref(); resolve(true) }, settleMs)
    child.once('error', () => { clearTimeout(timer); resolve(false) })
    child.once('exit', (code) => { clearTimeout(timer); resolve(code === 0) })
  })
}

/** Start Zotero or bring it forward on the host, the machine whose loopback API we read. */
export async function launchZotero(key?: string, options: { platform?: NodeJS.Platform; spawn?: Spawn; settleMs?: number } = {}): Promise<void> {
  for (const step of zoteroLaunchSteps(key, options.platform)) {
    if (await launchStep(step, options.spawn ?? spawn, options.settleMs ?? 1_500)) return
  }
  throw new ZoteroRequestError(503, 'Zotero could not be opened. Install Zotero 7 or later, or start it manually.', 'ZOTERO_LAUNCH_FAILED')
}

async function authorize(base: URL, serverId: string, signal: AbortSignal): Promise<{ authorized: true; key: string; remember: boolean }> {
  const response = await fetch(apiUrl(base, '/local/authorize'), {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'Zotero-API-Version': '3',
      'Zotero-Server-ID': serverId,
    },
    body: JSON.stringify({ appName: 'AI4Scholar' }),
    redirect: 'error',
    cache: 'no-store',
    signal: AbortSignal.any([signal, AbortSignal.timeout(120_000)]),
  })
  const text = await response.text().catch(() => '')
  if (response.status === 403) throw new ZoteroRequestError(403, 'Zotero write access was denied', 'ZOTERO_WRITE_DENIED')
  if (!response.ok) {
    const detail = text.slice(0, 300)
    throw new ZoteroRequestError(response.status, `Zotero authorization returned ${response.status}${detail ? `: ${detail}` : ''}`, 'ZOTERO_WRITE_UNAUTHORIZED')
  }
  let record: unknown
  try { record = JSON.parse(text) } catch { throw new ZoteroRequestError(502, 'Zotero returned an invalid authorization response') }
  if (typeof record !== 'object' || record === null || typeof (record as { key?: unknown }).key !== 'string' || (record as { key: string }).key === '') {
    throw new ZoteroRequestError(502, 'Zotero authorization did not return a write key')
  }
  return { authorized: true, key: (record as { key: string }).key, remember: (record as { remember?: unknown }).remember === true }
}

function bodyOf(request: Request): Promise<Record<string, unknown>> {
  return request.text().then((text) => {
    if (text.trim() === '') return {}
    try {
      const value = JSON.parse(text) as unknown
      if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new InputError('Request body must be a JSON object')
      return value as Record<string, unknown>
    } catch (error) {
      if (error instanceof InputError) throw error
      throw new InputError('Request body must be valid JSON')
    }
  })
}

function stringField(body: Record<string, unknown>, key: string, required = true): string | undefined {
  const value = body[key]
  if (value === undefined && !required) return undefined
  if (typeof value !== 'string' || value.trim() === '') throw new InputError(`${key} must be a non-empty string`)
  return value.trim()
}

function versionField(body: Record<string, unknown>): number | undefined {
  const value = body.version
  if (value === undefined) return undefined
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) throw new InputError('version must be a non-negative integer')
  return value
}

function tagsField(body: Record<string, unknown>): string[] {
  const value = body.tags
  if (!Array.isArray(value)) throw new InputError('tags must be an array')
  return value.map((tag) => {
    if (typeof tag !== 'string' || tag.trim() === '') throw new InputError('tags must contain non-empty strings')
    return tag.trim()
  }).filter((tag, index, list) => list.indexOf(tag) === index)
}

function collectionsField(body: Record<string, unknown>): string[] {
  const value = body.collections
  if (!Array.isArray(value)) throw new InputError('collections must be an array')
  return value.map((key) => {
    if (typeof key !== 'string' || !ITEM_KEY.test(key)) throw new InputError('collections must contain valid Zotero keys')
    return key
  }).filter((key, index, list) => list.indexOf(key) === index)
}

/** "Always Allow" keys per Zotero server id; one-time keys are never stored. */
const WRITE_GRANTS = credentialKey('ai4scholar', 'zotero-write')
type GrantStore = Pick<CredentialProvider, 'readRecord' | 'modifyRecord'>

function storedGrants(record: CredentialRecord | undefined): Record<string, string> {
  const grants = record?.kind === 'grant' ? (record.payload as { grants?: unknown } | null)?.grants : undefined
  if (typeof grants !== 'object' || grants === null || Array.isArray(grants)) return {}
  return Object.fromEntries(Object.entries(grants).filter((entry): entry is [string, string] => typeof entry[1] === 'string' && entry[1] !== ''))
}

export function applyZoteroRoute(ctx: Context, baseUrl = ZOTERO_DEFAULT_BASE_URL): void {
  let base: URL
  try {
    base = loopbackBase(baseUrl)
  } catch {
    base = loopbackBase(ZOTERO_DEFAULT_BASE_URL)
  }
  let serverId: string | undefined
  let writeKey: string | undefined
  let writeRemember = false
  let saveQueue: Promise<unknown> = Promise.resolve()
  // Read lazily so the route still works, in memory only, without the credentials seam.
  const grantStore = (): GrantStore | undefined => {
    try {
      const store = (ctx as unknown as { get?(name: string): unknown }).get?.('credentials') as Partial<GrantStore> | undefined
      return typeof store?.readRecord === 'function' && typeof store.modifyRecord === 'function' ? store as GrantStore : undefined
    } catch {
      return undefined
    }
  }
  const restoreGrant = async (id: string): Promise<void> => {
    if (writeKey !== undefined) return
    try {
      const key = storedGrants(await grantStore()?.readRecord(WRITE_GRANTS))[id]
      if (key !== undefined && writeKey === undefined && serverId === id) { writeKey = key; writeRemember = true }
    } catch { /* An unreadable store means Zotero asks again on the next write. */ }
  }
  const updateGrant = async (id: string, key: string | undefined, expected?: string): Promise<void> => {
    try {
      await grantStore()?.modifyRecord(WRITE_GRANTS, async (current) => {
        const { [id]: previous, ...others } = storedGrants(current)
        if (key === undefined && (previous === undefined || (expected !== undefined && previous !== expected))) return undefined
        return { kind: 'grant', payload: { grants: key === undefined ? others : { ...others, [id]: key } } }
      })
    } catch { /* The in-memory grant still serves this session. */ }
  }
  ctx.inject(['connection'], (child) => {
    const connection = child.get('connection') as Connection | undefined
    if (!connection?.fetch?.register) return
    connection.fetch.register({
      path: ZOTERO_ROUTE,
      methods: ['GET', 'POST', 'PATCH', 'DELETE'],
      requestBody: 'buffered',
      async fetch(request) {
        const params = new URL(request.url).searchParams
        const action = params.get('action') ?? 'status'
        try {
          if (action === 'status') {
            const value = await status(base, request.signal)
            if (value.serverId) {
              if (serverId !== undefined && serverId !== value.serverId) { writeKey = undefined; writeRemember = false }
              serverId = value.serverId
              await restoreGrant(serverId)
            }
            return ok({ ...value, writeAuthorized: writeKey !== undefined, writeRemembered: writeKey !== undefined && writeRemember })
          }
          if (action === 'collections') return ok(await listCollections(base, request.signal))
          if (action === 'items') {
            const limit = Number.parseInt(params.get('limit') ?? '40', 10)
            const offset = Number.parseInt(params.get('offset') ?? '0', 10)
            if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) throw new InputError('Invalid Zotero page size')
            if (!Number.isSafeInteger(offset) || offset < 0 || offset > 1_000_000) throw new InputError('Invalid Zotero offset')
            const query = new URLSearchParams(params)
            query.set('limit', String(limit))
            query.set('offset', String(offset))
            return ok(await listItems(base, query, request.signal))
          }
          if (action === 'item') {
            const key = params.get('key') ?? ''
            if (!ITEM_KEY.test(key)) throw new InputError('Invalid Zotero item key')
            return ok(await getItem(base, key, request.signal))
          }
          if (action === 'fulltext') {
            const key = params.get('key') ?? ''
            if (!ITEM_KEY.test(key)) throw new InputError('Invalid Zotero attachment key')
            return ok(await getFulltext(base, key, request.signal))
          }
          if (action === 'file' || action === 'file-location') {
            const key = params.get('key') ?? ''
            if (!ITEM_KEY.test(key)) throw new InputError('Invalid Zotero attachment key')
            return await getFile(base, key, request.signal, action === 'file-location')
          }
          if (request.method === 'POST' && action === 'open-zotero') {
            // The desktop renderer only opens http(s) links, so the host launches
            // Zotero. Only a validated item key reaches the fixed URL.
            const body = await bodyOf(request)
            const key = stringField(body, 'key', false)
            if (key !== undefined && !ITEM_KEY.test(key)) throw new InputError('Invalid Zotero item key')
            await launchZotero(key)
            return ok({ launched: true })
          }
          if (request.method === 'POST' && action === 'match-paper') {
            const body = await bodyOf(request)
            const matches = await findExistingPaper(base, importPaper(body.paper), request.signal)
            return ok({ items: matches.map(item => ({ key: item.key!, title: item.data?.title ?? '' })) })
          }
          if (request.method === 'POST' && action === 'authorize') {
            if (serverId === undefined) {
              const value = await status(base, request.signal)
              serverId = value.serverId
            }
            if (!serverId) throw new ZoteroRequestError(503, 'Zotero did not expose a server id; update Zotero and try again')
            const grant = await authorize(base, serverId, request.signal)
            writeKey = grant.key
            writeRemember = grant.remember
            if (grant.remember) await updateGrant(serverId, grant.key)
            return ok({ authorized: true, remember: grant.remember })
          }
          if (request.method === 'POST' && action === 'forget-authorization') {
            writeKey = undefined
            writeRemember = false
            if (serverId !== undefined) await updateGrant(serverId, undefined)
            return ok({ forgotten: true })
          }
          if (serverId === undefined) {
            const value = await status(base, request.signal)
            serverId = value.serverId
          }
          if (!serverId) throw new ZoteroRequestError(503, 'Zotero did not expose a server id; update Zotero and try again')
          await restoreGrant(serverId)
          if (writeKey === undefined) throw new ZoteroRequestError(403, 'Authorize Zotero writes before changing the library', 'ZOTERO_WRITE_UNAUTHORIZED')
          const body = await bodyOf(request)
          const version = versionField(body)
          const writeHeaders = { serverId, apiKey: writeKey, remembered: writeRemember, ...(version === undefined ? {} : { version }) }
          const write = async (method: 'POST' | 'PATCH' | 'DELETE', path: string, payload: unknown) => {
            // Reserve a single-use grant before the first await so concurrent
            // requests cannot reuse it. Zotero consumes it even on a conflict.
            if (writeKey === undefined || writeKey !== writeHeaders.apiKey) throw new ZoteroRequestError(403, 'Authorize Zotero writes before changing the library', 'ZOTERO_WRITE_UNAUTHORIZED')
            if (!writeRemember) writeKey = undefined
            try {
              const result = await requestWrite<unknown>(base, method, path, payload, writeHeaders, request.signal)
              if (method === 'POST') {
                const batch = result.body as { successful?: Record<string, unknown>; failed?: Record<string, unknown> } | undefined
                if (!batch?.successful?.['0'] || Object.keys(batch.failed ?? {}).length) {
                  throw new ZoteroRequestError(502, 'Zotero did not commit the new item; refresh and retry', 'ZOTERO_WRITE_FAILED')
                }
              }
              return result
            } catch (error) {
              if (error instanceof ZoteroRequestError && error.status === 401) {
                // The key was revoked or removed in Zotero; drop the stored copy too.
                if (writeKey === writeHeaders.apiKey) { writeKey = undefined; writeRemember = false }
                if (writeHeaders.remembered) await updateGrant(writeHeaders.serverId, undefined, writeHeaders.apiKey)
              }
              throw error
            }
          }
          if (request.method === 'POST' && action === 'save-paper') {
            const paper = importPaper(body.paper)
            const collection = stringField(body, 'collection', false)
            if (collection && !ITEM_KEY.test(collection)) throw new InputError('Invalid collection key')
            const save = async () => {
              request.signal.throwIfAborted()
              const existing = await findExistingPaper(base, paper, request.signal)
              if (existing[0]?.key) return { kind: 'existing', key: existing[0].key }
              if (collection) {
                const target = await requestJson<RawItem>(base, `/users/0/collections/${collection}`, new URLSearchParams(), request.signal)
                if (target.body.key !== collection) throw new InputError('Target collection is unavailable')
              }
              const result = await write('POST', '/users/0/items', [paperItemData(paper, collection)])
              const key = (result.body as { successful?: { '0'?: { key?: string } } })?.successful?.['0']?.key
              if (!key || !ITEM_KEY.test(key)) throw new ZoteroRequestError(502, 'Zotero accepted the save but returned no item key. Refresh the library before trying again.', 'ZOTERO_WRITE_UNVERIFIED')
              return { kind: 'created', key }
            }
            // Duplicate check + commit are serialized, including requests from
            // other workbench tabs. Failures do not poison the queue.
            const pending = saveQueue.then(save, save)
            saveQueue = pending.catch(() => undefined)
            return ok(await pending)
          }
          if (request.method === 'POST' && action === 'create-note') {
            const parentItem = stringField(body, 'parentItem')
            const note = stringField(body, 'note')
            if (!ITEM_KEY.test(parentItem!)) throw new InputError('Invalid Zotero parent item key')
            const result = await write('POST', '/users/0/items', [{ itemType: 'note', parentItem, note }])
            return ok({ committed: true, result: result.body, libraryVersion: result.libraryVersion })
          }
          if (request.method === 'POST' && action === 'create-collection') {
            const name = stringField(body, 'name')
            const parentCollection = stringField(body, 'parentCollection', false)
            const result = await write('POST', '/users/0/collections', [{ name, ...(parentCollection === undefined ? {} : { parentCollection }) }])
            return ok({ committed: true, result: result.body, libraryVersion: result.libraryVersion })
          }
          if (request.method === 'PATCH' && action === 'update-note') {
            const key = stringField(body, 'key')
            const note = stringField(body, 'note')
            if (!ITEM_KEY.test(key!)) throw new InputError('Invalid Zotero note key')
            if (version === undefined) throw new InputError('version is required for note updates')
            const result = await write('PATCH', `/users/0/items/${encodeURIComponent(key!)}`, { note })
            return ok({ committed: true, key, libraryVersion: result.libraryVersion })
          }
          if (request.method === 'PATCH' && action === 'update-tags') {
            const key = stringField(body, 'key')
            if (!ITEM_KEY.test(key!)) throw new InputError('Invalid Zotero item key')
            if (version === undefined) throw new InputError('version is required for tag updates')
            const tags = tagsField(body)
            const result = await write('PATCH', `/users/0/items/${encodeURIComponent(key!)}`, { tags: tags.map((tag) => ({ tag })) })
            return ok({ committed: true, key, tags, libraryVersion: result.libraryVersion })
          }
          if (request.method === 'PATCH' && action === 'update-collections') {
            const key = stringField(body, 'key')
            if (!ITEM_KEY.test(key!)) throw new InputError('Invalid Zotero item key')
            if (version === undefined) throw new InputError('version is required for collection updates')
            const collections = collectionsField(body)
            const result = await write('PATCH', `/users/0/items/${encodeURIComponent(key!)}`, { collections })
            return ok({ committed: true, key, collections, libraryVersion: result.libraryVersion })
          }
          if (request.method === 'DELETE' && action === 'delete-note') {
            const key = stringField(body, 'key')
            if (!ITEM_KEY.test(key!)) throw new InputError('Invalid Zotero note key')
            if (version === undefined) throw new InputError('version is required for note deletion')
            const result = await write('DELETE', `/users/0/items/${encodeURIComponent(key!)}`, undefined)
            return ok({ committed: true, key, libraryVersion: result.libraryVersion })
          }
          throw new InputError('Unknown Zotero action')
        } catch (error) {
          const statusCode = error instanceof InputError ? 400 : error instanceof ZoteroRequestError ? error.status : request.signal.aborted ? 499 : 502
          const code = error instanceof InputError ? 'INVALID_INPUT' : error instanceof ZoteroRequestError ? error.code : 'ZOTERO_UNAVAILABLE'
          return fail(code, error instanceof Error ? error.message : 'Zotero request failed', statusCode)
        }
      },
    })
  })
}
