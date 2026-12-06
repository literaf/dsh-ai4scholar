import { readingState, READING_STATES } from './shared/zotero-reading.js'
/** Shared local-library reads and transport for the workbench and Agent tools. */
import type {
  ZoteroAttachment,
  ZoteroAnnotation,
  ZoteroCollection,
  ZoteroFulltext,
  ZoteroItemDetail,
  ZoteroItemSummary,
  ZoteroItemsResult,
  ZoteroNote,
} from './shared/zotero.js'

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
  extra?: string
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

export interface RawItem {
  key?: string
  version?: number
  meta?: { parsedDate?: string; numChildren?: number; numItems?: number }
  links?: { enclosure?: { length?: number; href?: string }; attachment?: { href?: string; attachmentType?: string } }
  data?: RawData
}

export class InputError extends Error {}
export class ZoteroRequestError extends Error {
  constructor(readonly status: number, message: string, readonly code = 'ZOTERO_UNAVAILABLE') {
    super(message)
  }
}

export const ITEM_KEY = /^[A-Za-z0-9]{8}$/u

export function loopbackBase(raw: string): URL {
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

export function apiUrl(base: URL, path: string, query?: URLSearchParams): string {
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

export async function requestJson<T>(base: URL, path: string, query: URLSearchParams, signal: AbortSignal): Promise<{ body: T; total: number }> {
  const response = await fetch(apiUrl(base, path, query), {
    headers: { Accept: 'application/json', 'Zotero-API-Version': '3' },
    redirect: 'error',
    cache: 'no-store',
    signal: AbortSignal.any([signal, AbortSignal.timeout(10_000)]),
  })
  if (!response.ok) {
    const detail = (await response.text().catch(() => '')).slice(0, 300)
    throw new ZoteroRequestError(response.status, `Zotero Local API returned ${response.status}${detail ? `: ${detail}` : ''}`)
  }
  const totalHeader = response.headers.get('total-results')
  const parsed = totalHeader === null ? undefined : Number.parseInt(totalHeader, 10)
  return { body: (await response.json()) as T, total: Number.isFinite(parsed) ? parsed! : 0 }
}

export async function requestWrite<T>(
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
    hasPdf: isPdf(raw) || attachments.some(isPdf) || raw.links?.attachment?.attachmentType === 'application/pdf',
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

export async function listCollections(base: URL, signal: AbortSignal): Promise<ZoteroCollection[]> {
  const rows: RawItem[] = []
  for (;;) {
    const query = new URLSearchParams({ start: String(rows.length), limit: '1000', sort: 'title', direction: 'asc' })
    const { body, total } = await requestJson<RawItem[]>(base, '/users/0/collections', query, signal)
    if (!Array.isArray(body)) throw new Error('Zotero returned invalid collections')
    rows.push(...body)
    if (total > 0 ? rows.length >= total : body.length < 1000) break
    if (!body.length || rows.length >= 10000) throw new Error('Zotero collection listing is incomplete')
  }
  return rows.flatMap((raw) => {
    if (!raw.key) return []
    const data = raw.data ?? {}
    const parent = data.parentCollection
    return [{
      key: raw.key,
      name: data.name?.trim() || 'Untitled collection',
      ...(typeof parent === 'string' && parent !== '' ? { parentKey: parent } : {}),
      itemCount: raw.meta?.numItems ?? raw.meta?.numChildren ?? 0,
    }]
  })
}

export async function listItems(base: URL, params: URLSearchParams, signal: AbortSignal): Promise<ZoteroItemsResult> {
  const collection = params.get('collection')
  if (collection && !ITEM_KEY.test(collection)) throw new InputError('Invalid Zotero collection key')
  const path = collection
    ? `/users/0/collections/${encodeURIComponent(collection)}/items/top`
    : '/users/0/items/top'
  const query = new URLSearchParams({
    limit: params.get('limit') ?? '40',
    start: params.get('offset') ?? '0',
    sort: 'dateModified',
    direction: 'desc',
  })
  const reading = params.get('reading') || 'all'
  if (reading !== 'all' && !READING_STATES.some(value => value === reading)) throw new InputError('Invalid reading status')
  const search = params.get('q')?.trim()
  if (search) {
    query.set('q', search)
    query.set('qmode', 'titleCreatorYear')
  }
  if (reading !== 'all') {
    // Local API tag exclusions can broaden /top to attachments and notes.
    // Scan the actual scoped top-level feed before filtering and pagination.
    const matches: ZoteroItemSummary[] = []
    let start = 0
    while (true) {
      signal.throwIfAborted()
      query.set('limit', '100'); query.set('start', String(start))
      const { body, total } = await requestJson<RawItem[]>(base, path, query, signal)
      if (!Array.isArray(body)) throw new Error('Zotero returned invalid items')
      for (const raw of body) {
        if (!raw.key || ['annotation', 'attachment', 'note'].includes(raw.data?.itemType ?? '')) continue
        const item = summaryOf(raw)
        if (readingState(item.tags) === reading) matches.push(item)
      }
      start += body.length
      if (!body.length || start >= total) break
    }
    const offset = Number.parseInt(params.get('offset') ?? '0', 10)
    const limit = Number.parseInt(params.get('limit') ?? '40', 10)
    return { items: matches.slice(offset, offset + limit), total: matches.length, offset, limit }
  }
  const { body, total } = await requestJson<RawItem[]>(base, path, query, signal)
  if (!Array.isArray(body)) throw new Error('Zotero returned invalid items')
  const raws = body.filter((raw) => raw.data?.itemType !== 'annotation' && raw.key)
  // The listing includes Zotero's best attachment. Load children on demand;
  // loading a page must not fan out into 40 serial attachment requests.
  const items = raws.map(raw => summaryOf(raw))
  return {
    items,
    total: total || items.length,
    offset: Number.parseInt(params.get('offset') ?? '0', 10),
    limit: Number.parseInt(params.get('limit') ?? '40', 10),
  }
}

export async function getItem(base: URL, key: string, signal: AbortSignal, includeFulltext = true): Promise<ZoteroItemDetail> {
  if (!ITEM_KEY.test(key)) throw new InputError('Invalid Zotero item key')
  const warnings: string[] = []
  const missing = (label: string, error: unknown) => {
    signal.throwIfAborted()
    warnings.push(`${label}: ${error instanceof Error ? error.message : String(error)}`)
  }
  const query = new URLSearchParams()
  const { body } = await requestJson<RawItem>(base, `/users/0/items/${encodeURIComponent(key)}`, query, signal)
  if (!body.key || !body.data) throw new Error('Zotero returned an invalid item')
  const childResult = await requestJson<RawItem[]>(base, `/users/0/items/${encodeURIComponent(key)}/children`, new URLSearchParams({ limit: '1000', itemType: '-annotation' }), signal).catch(error => { missing('Children unavailable', error); return { body: [] as RawItem[], total: 0 } })
  const children = Array.isArray(childResult.body) ? childResult.body : []
  if (childResult.total > children.length) warnings.push(`Children truncated: loaded ${children.length} of ${childResult.total}`)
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
      if (result.total > result.body.length) warnings.push(`Annotations truncated for ${attachment.key}: loaded ${result.body.length} of ${result.total}`)
      return (Array.isArray(result.body) ? result.body : []).flatMap((raw) => {
        const annotation = annotationOf(raw, attachment.key!)
        return annotation === undefined ? [] : [annotation]
      })
    } catch (error) {
      missing(`Annotations unavailable for ${attachment.key}`, error)
      return [] as ZoteroAnnotation[]
    }
  }))
  const firstPdf = attachments.find(isPdf)
  const fulltext = !includeFulltext || firstPdf?.key === undefined ? undefined : await getFulltext(base, firstPdf.key, signal).catch(error => { missing('Full text unavailable', error); return undefined })
  return {
    ...detail,
    ...(warnings.length ? { warnings } : {}),
    ...(body.data.url ? { url: body.data.url } : {}),
    collections: body.data.collections ?? [],
    attachments: attachments.map(attachmentOf),
    notes,
    annotations: annotationLists.flat().sort((a, b) => a.sortIndex.localeCompare(b.sortIndex)),
    ...(fulltext === undefined ? {} : { fulltext }),
  }
}

export async function getFulltext(base: URL, key: string, signal: AbortSignal): Promise<ZoteroFulltext> {
  if (!ITEM_KEY.test(key)) throw new InputError('Invalid Zotero attachment key')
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

