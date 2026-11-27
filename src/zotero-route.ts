/** Authenticated bridge from the AI4Scholar workbench to Zotero's loopback Local API. */
import type { Context } from '@deepseek-ai/cordis'
import { open } from 'node:fs/promises'
import { Readable } from 'node:stream'
import { fileURLToPath } from 'node:url'
import { basename } from 'node:path'
import { ZOTERO_DEFAULT_BASE_URL, ZOTERO_ROUTE } from './shared/zotero.js'
import type {
  ZoteroAttachment,
  ZoteroAnnotation,
  ZoteroCollection,
  ZoteroFulltext,
  ZoteroItemDetail,
  ZoteroItemSummary,
  ZoteroItemsResult,
  ZoteroNote,
  ZoteroStatus,
} from './shared/zotero.js'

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

interface RawCreator {
  name?: string
  firstName?: string
  lastName?: string
}

interface RawTag { tag?: string }

interface RawData {
  itemType?: string
  name?: string
  parentCollection?: string | false
  version?: number
  title?: string
  filename?: string
  path?: string
  abstractNote?: string
  date?: string
  publicationTitle?: string
  DOI?: string
  url?: string
  creators?: RawCreator[]
  tags?: RawTag[]
  collections?: string[]
  contentType?: string
  parentItem?: string | false
  note?: string
  annotationType?: string
  annotationText?: string
  annotationComment?: string
  annotationColor?: string
  annotationPageLabel?: string
  annotationSortIndex?: string
  annotationPosition?: string
}

interface RawItem {
  key?: string
  version?: number
  meta?: { parsedDate?: string; numChildren?: number; numItems?: number }
  links?: { enclosure?: { length?: number; href?: string } }
  data?: RawData
}

class InputError extends Error {}
class ZoteroRequestError extends Error {
  constructor(readonly status: number, message: string, readonly code = 'ZOTERO_UNAVAILABLE') {
    super(message)
  }
}

const ITEM_KEY = /^[A-Za-z0-9]{8}$/u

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

function loopbackBase(raw: string): URL {
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    throw new Error('Zotero Local API address is invalid')
  }
  const host = url.hostname.toLowerCase()
  if (url.protocol !== 'http:' || !['127.0.0.1', 'localhost', '::1', '[::1]'].includes(host))
    throw new Error('Zotero Local API must use a loopback http address')
  url.search = ''
  url.hash = ''
  return url
}

function apiUrl(base: URL, path: string, query?: URLSearchParams): string {
  const root = base.toString().replace(/\/$/u, '')
  const url = `${root}${path.startsWith('/') ? path : `/${path}`}`
  return query === undefined || query.size === 0 ? url : `${url}?${query.toString()}`
}

function versionOf(raw: RawItem): number | undefined {
  const value = raw.version ?? raw.data?.version
  return typeof value === 'number' && Number.isSafeInteger(value) ? value : undefined
}

function writeToken(): string {
  try {
    return crypto.randomUUID().replaceAll('-', '')
  } catch {
    return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 18)}`.slice(0, 32)
  }
}

async function requestJson<T>(base: URL, path: string, query: URLSearchParams, signal: AbortSignal): Promise<{ body: T; total: number }> {
  const response = await fetch(apiUrl(base, path, query), {
    headers: { Accept: 'application/json', 'Zotero-API-Version': '3' },
    redirect: 'error',
    cache: 'no-store',
    signal: AbortSignal.any([signal, AbortSignal.timeout(10_000)]),
  })
  if (!response.ok) {
    const detail = (await response.text().catch(() => '')).slice(0, 300)
    throw new Error(`Zotero Local API returned ${response.status}${detail ? `: ${detail}` : ''}`)
  }
  const totalHeader = response.headers.get('total-results')
  const parsed = totalHeader === null ? undefined : Number.parseInt(totalHeader, 10)
  return { body: (await response.json()) as T, total: Number.isFinite(parsed) ? parsed! : 0 }
}

async function requestWrite<T>(
  base: URL,
  method: 'POST' | 'PATCH' | 'DELETE',
  path: string,
  body: unknown,
  headers: { serverId: string; apiKey: string; version?: number },
  signal: AbortSignal,
): Promise<{ body: T | undefined; libraryVersion?: number }> {
  const requestHeaders: Record<string, string> = {
    Accept: 'application/json',
    'Zotero-API-Version': '3',
    'Zotero-Server-ID': headers.serverId,
    'Zotero-API-Key': headers.apiKey,
  }
  if (headers.version !== undefined) requestHeaders['If-Unmodified-Since-Version'] = String(headers.version)
  if (method === 'POST') requestHeaders['Zotero-Write-Token'] = writeToken()
  if (method !== 'DELETE') requestHeaders['Content-Type'] = 'application/json'
  const response = await fetch(apiUrl(base, path), {
    method,
    headers: requestHeaders,
    ...(method === 'DELETE' ? {} : { body: JSON.stringify(body) }),
    redirect: 'error',
    cache: 'no-store',
    signal: AbortSignal.any([signal, AbortSignal.timeout(30_000)]),
  })
  const text = await response.text().catch(() => '')
  if (!response.ok) {
    const message = text.slice(0, 300)
    if (response.status === 401) throw new ZoteroRequestError(401, 'Zotero write authorization expired; authorize again', 'ZOTERO_WRITE_UNAUTHORIZED')
    if (response.status === 412) throw new ZoteroRequestError(409, 'Zotero changed this item; refresh before writing again', 'ZOTERO_WRITE_CONFLICT')
    throw new ZoteroRequestError(response.status, `Zotero write returned ${response.status}${message ? `: ${message}` : ''}`, 'ZOTERO_WRITE_FAILED')
  }
  const libraryHeader = response.headers.get('last-modified-version')
  const libraryVersion = libraryHeader === null ? undefined : Number.parseInt(libraryHeader, 10)
  const modifiedVersion = libraryVersion !== undefined && Number.isFinite(libraryVersion) ? libraryVersion : undefined
  if (text.trim() === '') return modifiedVersion === undefined ? { body: undefined } : { body: undefined, libraryVersion: modifiedVersion }
  try {
    return modifiedVersion === undefined
      ? { body: JSON.parse(text) as T }
      : { body: JSON.parse(text) as T, libraryVersion: modifiedVersion }
  } catch {
    throw new ZoteroRequestError(502, 'Zotero returned an invalid write response', 'ZOTERO_WRITE_FAILED')
  }
}

function creatorName(creator: RawCreator): string {
  if (creator.name?.trim()) return creator.name.trim()
  return [creator.lastName, creator.firstName].filter((part): part is string => !!part?.trim()).join(', ')
}

function yearOf(raw: RawItem): string | undefined {
  const parsed = raw.meta?.parsedDate
  if (parsed && /^\d{4}/u.test(parsed)) return parsed.slice(0, 4)
  const date = raw.data?.date
  return date && /^\d{4}/u.test(date) ? date.slice(0, 4) : undefined
}

function titleOf(raw: RawItem): string {
  const data = raw.data ?? {}
  return data.title?.trim() || data.filename?.trim() || (data.itemType === 'note' ? 'Untitled note' : 'Untitled item')
}

function creatorsOf(raw: RawItem): string[] {
  return (raw.data?.creators ?? []).map(creatorName).filter((name) => name !== '')
}

function tagsOf(raw: RawItem): string[] {
  return (raw.data?.tags ?? []).map((tag) => tag.tag?.trim() ?? '').filter((tag) => tag !== '')
}

function isPdf(raw: RawItem): boolean {
  const data = raw.data ?? {}
  return data.contentType === 'application/pdf' || /\.pdf$/iu.test(data.filename ?? '')
}

function summaryOf(raw: RawItem, children: readonly RawItem[] = []): ZoteroItemSummary {
  const attachments = children.filter((child) => child.data?.itemType === 'attachment')
  const year = yearOf(raw)
  const version = versionOf(raw)
  return {
    key: raw.key ?? '',
    ...(version === undefined ? {} : { version }),
    title: titleOf(raw),
    creators: creatorsOf(raw),
    ...(year === undefined ? {} : { year }),
    itemType: raw.data?.itemType ?? '',
    ...(raw.data?.publicationTitle ? { venue: raw.data.publicationTitle } : {}),
    ...(raw.data?.DOI ? { doi: raw.data.DOI } : {}),
    ...(raw.data?.abstractNote ? { abstract: raw.data.abstractNote } : {}),
    tags: tagsOf(raw),
    childCount: raw.meta?.numChildren ?? children.length,
    hasPdf: isPdf(raw) || attachments.some(isPdf),
  }
}

function attachmentOf(raw: RawItem): ZoteroAttachment {
  const version = versionOf(raw)
  return {
    key: raw.key ?? '',
    ...(version === undefined ? {} : { version }),
    title: titleOf(raw),
    ...(raw.data?.filename ? { filename: raw.data.filename } : {}),
    ...(raw.data?.contentType ? { contentType: raw.data.contentType } : {}),
    isPdf: isPdf(raw),
  }
}

function noteOf(raw: RawItem): ZoteroNote | undefined {
  if (raw.key === undefined || raw.data?.itemType !== 'note' || typeof raw.data.note !== 'string') return undefined
  const version = versionOf(raw)
  return {
    key: raw.key,
    ...(version === undefined ? {} : { version }),
    title: titleOf(raw),
    note: raw.data.note,
    ...(typeof raw.data.parentItem === 'string' ? { parentItem: raw.data.parentItem } : {}),
    tags: tagsOf(raw),
  }
}

function positionOf(raw: RawItem): ZoteroAnnotation['position'] | undefined {
  const value = raw.data?.annotationPosition
  if (!value) return undefined
  try {
    const parsed = JSON.parse(value) as { pageIndex?: unknown; rects?: unknown }
    if (!Number.isSafeInteger(parsed.pageIndex) || !Array.isArray(parsed.rects)) return undefined
    const rects = parsed.rects.flatMap((rect) => Array.isArray(rect) && rect.every((part) => typeof part === 'number' && Number.isFinite(part)) ? [rect as number[]] : [])
    return { pageIndex: parsed.pageIndex as number, rects }
  } catch {
    return undefined
  }
}

function annotationOf(raw: RawItem, attachmentKey: string): ZoteroAnnotation | undefined {
  if (raw.key === undefined || raw.data?.itemType !== 'annotation') return undefined
  const version = versionOf(raw)
  const position = positionOf(raw)
  return {
    key: raw.key,
    ...(version === undefined ? {} : { version }),
    attachmentKey,
    type: raw.data.annotationType ?? 'unknown',
    text: raw.data.annotationText ?? '',
    comment: raw.data.annotationComment ?? '',
    color: raw.data.annotationColor ?? '',
    pageLabel: raw.data.annotationPageLabel ?? '',
    sortIndex: raw.data.annotationSortIndex ?? '',
    ...(position === undefined ? {} : { position }),
  }
}

async function listCollections(base: URL, signal: AbortSignal): Promise<ZoteroCollection[]> {
  const query = new URLSearchParams({ limit: '1000', sort: 'title', direction: 'asc' })
  const { body } = await requestJson<RawItem[]>(base, '/users/0/collections', query, signal)
  if (!Array.isArray(body)) return []
  return body.flatMap((raw) => {
    if (!raw.key) return []
    const data = raw.data ?? {}
    const parent = data.parentCollection
    return [{
      key: raw.key,
      name: (data as RawData & { name?: string }).name?.trim() || 'Untitled collection',
      ...(typeof parent === 'string' && parent !== '' ? { parentKey: parent } : {}),
      itemCount: raw.meta?.numItems ?? raw.meta?.numChildren ?? 0,
    }]
  })
}

async function listItems(base: URL, params: URLSearchParams, signal: AbortSignal): Promise<ZoteroItemsResult> {
  const collection = params.get('collection')
  const path = collection
    ? `/users/0/collections/${encodeURIComponent(collection)}/items/top`
    : '/users/0/items/top'
  const query = new URLSearchParams({
    limit: params.get('limit') ?? '40',
    start: params.get('offset') ?? '0',
    sort: 'dateModified',
    direction: 'desc',
  })
  const search = params.get('q')?.trim()
  if (search) {
    query.set('q', search)
    query.set('qmode', 'titleCreatorYear')
  }
  const { body, total } = await requestJson<RawItem[]>(base, path, query, signal)
  const raws = Array.isArray(body) ? body.filter((raw) => raw.data?.itemType !== 'annotation' && raw.key) : []
  const items: ZoteroItemSummary[] = []
  for (const raw of raws) {
    const childrenQuery = new URLSearchParams({ limit: '100', itemType: '-annotation' })
    let children: RawItem[] = []
    try {
      const result = await requestJson<RawItem[]>(base, `/users/0/items/${encodeURIComponent(raw.key!)}/children`, childrenQuery, signal)
      children = Array.isArray(result.body) ? result.body : []
    } catch {
      // The list remains useful when one item cannot expose its children.
    }
    items.push(summaryOf(raw, children))
  }
  return {
    items,
    total: total || items.length,
    offset: Number.parseInt(params.get('offset') ?? '0', 10),
    limit: Number.parseInt(params.get('limit') ?? '40', 10),
  }
}

async function getItem(base: URL, key: string, signal: AbortSignal): Promise<ZoteroItemDetail> {
  const query = new URLSearchParams()
  const { body } = await requestJson<RawItem>(base, `/users/0/items/${encodeURIComponent(key)}`, query, signal)
  if (!body.key || !body.data) throw new Error('Zotero returned an invalid item')
  const childResult = await requestJson<RawItem[]>(base, `/users/0/items/${encodeURIComponent(key)}/children`, new URLSearchParams({ limit: '1000', itemType: '-annotation' }), signal).catch(() => ({ body: [] as RawItem[], total: 0 }))
  const children = Array.isArray(childResult.body) ? childResult.body : []
  const detail = summaryOf(body, children)
  const attachments = children.filter((child) => child.data?.itemType === 'attachment')
  const notes = (body.data.itemType === 'note' ? [body] : children).flatMap((child) => {
    const note = noteOf(child)
    return note === undefined ? [] : [note]
  })
  const annotationLists = await Promise.all(attachments.map(async (attachment) => {
    if (!attachment.key) return [] as ZoteroAnnotation[]
    try {
      const result = await requestJson<RawItem[]>(base, `/users/0/items/${encodeURIComponent(attachment.key)}/children`, new URLSearchParams({ limit: '1000', itemType: 'annotation' }), signal)
      return (Array.isArray(result.body) ? result.body : []).flatMap((raw) => {
        const annotation = annotationOf(raw, attachment.key!)
        return annotation === undefined ? [] : [annotation]
      })
    } catch {
      return [] as ZoteroAnnotation[]
    }
  }))
  const firstPdf = attachments.find(isPdf)
  const fulltext = firstPdf?.key === undefined ? undefined : await getFulltext(base, firstPdf.key, signal).catch(() => undefined)
  return {
    ...detail,
    ...(body.data.url ? { url: body.data.url } : {}),
    collections: body.data.collections ?? [],
    attachments: attachments.map(attachmentOf),
    notes,
    annotations: annotationLists.flat().sort((a, b) => a.sortIndex.localeCompare(b.sortIndex)),
    ...(fulltext === undefined ? {} : { fulltext }),
  }
}

async function getFulltext(base: URL, key: string, signal: AbortSignal): Promise<ZoteroFulltext> {
  const { body } = await requestJson<{ content?: unknown; indexedPages?: unknown; indexedChars?: unknown }>(
    base,
    `/users/0/items/${encodeURIComponent(key)}/fulltext`,
    new URLSearchParams(),
    signal,
  )
  if (typeof body.content !== 'string') throw new Error('Zotero full-text response has no content')
  return {
    attachmentKey: key,
    content: body.content,
    ...(typeof body.indexedPages === 'number' ? { indexedPages: body.indexedPages } : {}),
    ...(typeof body.indexedChars === 'number' ? { indexedChars: body.indexedChars } : {}),
  }
}

async function getFile(base: URL, key: string, signal: AbortSignal): Promise<Response> {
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
      return new Response(Readable.toWeb(file.createReadStream({ start: 0, signal })) as ReadableStream<Uint8Array>, {
        headers: { 'Content-Type': 'application/pdf', 'Content-Length': String(stat.size), 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
      })
    } catch {
      await file?.close()
      throw new Error('Zotero PDF is unavailable or is not a supported local PDF (maximum 100 MB)')
    }
  }
  if (!response.ok) throw new Error(`Zotero file request returned ${response.status}`)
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
    if (!response.ok) return { connected: false, message: `Zotero returned HTTP ${response.status}` }
    return {
      connected: true,
      ...(response.headers.get('zotero-api-version') ? { apiVersion: response.headers.get('zotero-api-version')! } : {}),
      ...(response.headers.get('zotero-version') ? { zoteroVersion: response.headers.get('zotero-version')! } : {}),
      ...(response.headers.get('zotero-server-id') ? { serverId: response.headers.get('zotero-server-id')! } : {}),
    }
  } catch (error) {
    return { connected: false, message: error instanceof Error ? error.message : 'Zotero is unavailable' }
  }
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
              if (serverId !== undefined && serverId !== value.serverId) writeKey = undefined
              serverId = value.serverId
            }
            return ok({ ...value, writeAuthorized: writeKey !== undefined })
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
          if (action === 'file') {
            const key = params.get('key') ?? ''
            if (!ITEM_KEY.test(key)) throw new InputError('Invalid Zotero attachment key')
            return await getFile(base, key, request.signal)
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
            return ok({ authorized: true, remember: grant.remember })
          }
          if (writeKey === undefined) throw new ZoteroRequestError(403, 'Authorize Zotero writes before changing the library', 'ZOTERO_WRITE_UNAUTHORIZED')
          if (serverId === undefined) {
            const value = await status(base, request.signal)
            serverId = value.serverId
          }
          if (!serverId) throw new ZoteroRequestError(503, 'Zotero did not expose a server id; update Zotero and try again')
          const body = await bodyOf(request)
          const version = versionField(body)
          const writeHeaders = { serverId, apiKey: writeKey, ...(version === undefined ? {} : { version }) }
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
              if (error instanceof ZoteroRequestError && error.status === 401 && writeKey === writeHeaders.apiKey) writeKey = undefined
              throw error
            }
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
