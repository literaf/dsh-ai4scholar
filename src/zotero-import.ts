import { WORKBENCH_SOURCES } from './shared/workbench.js'
import type { WorkbenchItem } from './shared/workbench.js'
import { InputError, requestJson } from './zotero-library.js'
import type { RawItem } from './zotero-library.js'

function text(value: unknown, field: string, max: number, required = false): string | undefined {
  if (value === undefined && !required) return undefined
  if (typeof value !== 'string' || value.trim().length > max || (required && !value.trim())) throw new InputError(`Invalid ${field}`)
  return value.trim() || undefined
}
function url(value: unknown): string | undefined {
  const valueText = text(value, 'URL', 4000)
  if (!valueText) return undefined
  let parsed: URL
  try { parsed = new URL(valueText) } catch { throw new InputError('Invalid paper URL') }
  if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password) throw new InputError('Paper URL must be HTTP(S) without credentials')
  return parsed.href
}
export function normalizedDoi(value: string | undefined): string {
  return (value ?? '').trim().replace(/^https?:\/\/(?:dx\.)?doi\.org\//iu, '').replace(/^doi:\s*/iu, '').toLowerCase()
}
export function importPaper(value: unknown): WorkbenchItem {
  if (!value || typeof value !== 'object') throw new InputError('Missing paper')
  const row = value as Record<string, unknown>
  if (row.kind !== 'paper' || !WORKBENCH_SOURCES.includes(row.source as never)) throw new InputError('Only complete paper records can be saved')
  if (!Array.isArray(row.authors) || row.authors.length > 200) throw new InputError('Invalid paper authors')
  const authors = row.authors.map(value => text(value, 'author', 400, true)!)
  const doi = normalizedDoi(text(row.doi, 'DOI', 1000))
  if (doi && !/^10\.\d{4,9}\/\S+$/u.test(doi)) throw new InputError('Invalid DOI')
  const year = row.year
  if (year !== undefined && (typeof year !== 'number' || !Number.isInteger(year) || year < 1000 || year > 9999)) throw new InputError('Invalid year')
  const paperUrl = url(row.url), pdfUrl = url(row.pdfUrl)
  const venue = text(row.venue, 'venue', 1000), abstract = text(row.abstract, 'abstract', 50000)
  return { kind: 'paper', source: row.source as WorkbenchItem['source'], id: text(row.id, 'paper ID', 500, true)!, title: text(row.title, 'title', 2000, true)!, authors,
    ...(doi ? { doi } : {}), ...(year === undefined ? {} : { year }), ...(paperUrl ? { url: paperUrl } : {}), ...(pdfUrl ? { pdfUrl } : {}),
    ...(venue ? { venue } : {}), ...(abstract ? { abstract } : {}),
  }
}

function normalizedTitle(value: string): string { return value.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '') }
function normalizedAuthor(value: string): string { return value.normalize('NFKC').toLowerCase().match(/[\p{L}\p{N}]+/gu)?.sort().join(' ') ?? '' }
function marker(paper: WorkbenchItem): string { return `AI4Scholar: ${paper.source}:${paper.id.replace(/[\r\n]/gu, ' ')}` }

export function samePaper(raw: RawItem, paper: WorkbenchItem): boolean {
  if (!raw.key || ['attachment', 'annotation', 'note'].includes(raw.data?.itemType ?? '')) return false
  const doi = normalizedDoi(raw.data?.DOI)
  if (doi && paper.doi) return doi === paper.doi
  if ((raw.data?.extra ?? '').split('\n').includes(marker(paper))) return true
  if (normalizedTitle(raw.data?.title ?? '') !== normalizedTitle(paper.title)) return false
  const creator = raw.data?.creators?.[0]
  const firstAuthor = creator?.name || [creator?.firstName, creator?.lastName].filter(Boolean).join(' ')
  const year = (raw.meta?.parsedDate ?? raw.data?.date ?? '').match(/\d{4}/u)?.[0]
  return !!paper.authors[0] && !!firstAuthor && !!paper.year && year === String(paper.year)
    && normalizedAuthor(firstAuthor) === normalizedAuthor(paper.authors[0])
}

/** Refuse an incomplete duplicate scan instead of pretending an item is new. */
export async function findExistingPaper(base: URL, paper: WorkbenchItem, signal: AbortSignal): Promise<RawItem[]> {
  const matches = new Map<string, RawItem>()
  for (const query of [...new Set([paper.doi, paper.title].filter((value): value is string => !!value))]) {
    for (let offset = 0; offset < 1000; offset += 100) {
      const result = await requestJson<RawItem[]>(base, '/users/0/items/top', new URLSearchParams({ q: query, qmode: query === paper.doi ? 'everything' : 'titleCreatorYear', limit: '100', start: String(offset) }), signal)
      if (!Array.isArray(result.body)) throw new Error('Invalid Zotero duplicate-check response')
      for (const raw of result.body) if (samePaper(raw, paper)) matches.set(raw.key!, raw)
      if (result.body.length < 100 || offset + 100 >= result.total && result.total > 0) break
      if (offset === 900) throw new Error('Too many duplicate candidates; narrow or verify this paper in Zotero before saving')
    }
    if (matches.size) break
  }
  return [...matches.values()]
}

export function paperItemData(paper: WorkbenchItem, collection: string | undefined): Record<string, unknown> {
  return {
    itemType: 'journalArticle', title: paper.title,
    creators: paper.authors.map(name => ({ creatorType: 'author', name })),
    ...(paper.year ? { date: String(paper.year) } : {}), ...(paper.doi ? { DOI: paper.doi } : {}),
    ...(paper.venue ? { publicationTitle: paper.venue } : {}), ...(paper.abstract ? { abstractNote: paper.abstract } : {}),
    url: paper.url ?? (paper.doi ? `https://doi.org/${paper.doi}` : paper.pdfUrl ?? ''),
    extra: [marker(paper), ...(paper.pdfUrl ? [`PDF URL: ${paper.pdfUrl}`] : [])].join('\n'),
    collections: collection ? [collection] : [], tags: [],
  }
}
