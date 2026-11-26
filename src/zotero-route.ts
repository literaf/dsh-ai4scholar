/** Read-only bridge from the AI4Scholar workbench to Zotero's loopback Local API. */
import type { Context } from '@deepseek-ai/cordis'
import { ZOTERO_DEFAULT_BASE_URL, ZOTERO_ROUTE } from './shared/zotero.js'
import type {
  ZoteroAttachment,
  ZoteroCollection,
  ZoteroItemDetail,
  ZoteroItemSummary,
  ZoteroItemsResult,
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
  title?: string
  filename?: string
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
}

interface RawItem {
  key?: string
  meta?: { parsedDate?: string; numChildren?: number; numItems?: number }
  links?: { enclosure?: { length?: number } }
  data?: RawData
}

class InputError extends Error {}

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
  return {
    key: raw.key ?? '',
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
  return {
    key: raw.key ?? '',
    title: titleOf(raw),
    ...(raw.data?.filename ? { filename: raw.data.filename } : {}),
    ...(raw.data?.contentType ? { contentType: raw.data.contentType } : {}),
    isPdf: isPdf(raw),
  }
}

async function listCollections(base: URL, signal: AbortSignal): Promise<ZoteroCollection[]> {
  const query = new URLSearchParams({ limit: '1000', sort: 'title', direction: 'asc' })
  const { body } = await requestJson<RawItem[]>(base, '/users/0/collections', query, signal)
  if (!Array.isArray(body)) return []
  return body.flatMap((raw) => {
    if (!raw.key) return []
    const data = raw.data ?? {}
    const parent = (data as RawData & { parentCollection?: string | false }).parentCollection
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
    itemType: '-annotation',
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
  const childResult = await requestJson<RawItem[]>(base, `/users/0/items/${encodeURIComponent(key)}/children`, new URLSearchParams({ limit: '100', itemType: '-annotation' }), signal).catch(() => ({ body: [] as RawItem[], total: 0 }))
  const children = Array.isArray(childResult.body) ? childResult.body : []
  const detail = summaryOf(body, children)
  return {
    ...detail,
    ...(body.data.url ? { url: body.data.url } : {}),
    collections: body.data.collections ?? [],
    attachments: children.filter((child) => child.data?.itemType === 'attachment').map(attachmentOf),
    notes: children.filter((child) => child.data?.itemType === 'note').length,
  }
}

async function getFile(base: URL, key: string, signal: AbortSignal): Promise<Response> {
  const response = await fetch(apiUrl(base, `/users/0/items/${encodeURIComponent(key)}/file`), {
    headers: { Accept: 'application/pdf, application/octet-stream', 'Zotero-API-Version': '3' },
    redirect: 'error',
    cache: 'no-store',
    signal: AbortSignal.any([signal, AbortSignal.timeout(30_000)]),
  })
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
    }
  } catch (error) {
    return { connected: false, message: error instanceof Error ? error.message : 'Zotero is unavailable' }
  }
}

export function applyZoteroRoute(ctx: Context, baseUrl = ZOTERO_DEFAULT_BASE_URL): void {
  let base: URL
  try {
    base = loopbackBase(baseUrl)
  } catch {
    base = loopbackBase(ZOTERO_DEFAULT_BASE_URL)
  }
  ctx.inject(['connection'], (child) => {
    const connection = child.get('connection') as Connection | undefined
    if (!connection?.fetch?.register) return
    connection.fetch.register({
      path: ZOTERO_ROUTE,
      methods: ['GET'],
      requestBody: 'buffered',
      async fetch(request) {
        const params = new URL(request.url).searchParams
        const action = params.get('action') ?? 'status'
        try {
          if (action === 'status') return ok(await status(base, request.signal))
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
          if (action === 'file') {
            const key = params.get('key') ?? ''
            if (!ITEM_KEY.test(key)) throw new InputError('Invalid Zotero attachment key')
            return await getFile(base, key, request.signal)
          }
          throw new InputError('Unknown Zotero action')
        } catch (error) {
          const statusCode = error instanceof InputError ? 400 : request.signal.aborted ? 499 : 502
          return fail(error instanceof InputError ? 'INVALID_INPUT' : 'ZOTERO_UNAVAILABLE', error instanceof Error ? error.message : 'Zotero request failed', statusCode)
        }
      },
    })
  })
}
