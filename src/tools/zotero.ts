import type { JsonValue } from '../paper.js'
import type { Context } from '@deepseek-ai/cordis'
import { defineTool } from '@deepseek-ai/dsh-tools'
import { getFulltext, getItem, ITEM_KEY, listCollections, listItems, loopbackBase } from '../zotero-library.js'
import { noteText, retrieveLocalEvidence } from '../zotero-evidence.js'
import { ZOTERO_DEFAULT_BASE_URL } from '../shared/zotero.js'
import type { ZoteroFulltext } from '../shared/zotero.js'

const string = { type: 'string' } as const
const strings = { type: 'array', items: string } as const
const itemSchema = { type: 'object', additionalProperties: true, properties: {
  key: { ...string, required: true }, title: { ...string, required: true }, creators: strings, year: string, doi: string,
} } as const
// Tool values are JSON records; normalize optional fields before publication.
const json = (value: unknown): Record<string, JsonValue> => JSON.parse(JSON.stringify(value)) as Record<string, JsonValue>
const render = (_: unknown, value: unknown) => [{ type: 'text' as const, text: JSON.stringify(value, null, 2) }]
function integer(value: number | undefined, fallback: number, min: number, max: number): number {
  const result = value ?? fallback
  if (!Number.isSafeInteger(result) || result < min || result > max) throw new Error(`Expected an integer between ${min} and ${max}`)
  return result
}

/** Namespaced to coexist with other Zotero plugins; no credentials or paid API calls. */
export function applyZoteroTools(ctx: Context, timeoutMs: number, baseUrl = ZOTERO_DEFAULT_BASE_URL): void {
  const base = loopbackBase(baseUrl)
  const common = { timeoutMs, isConcurrencySafe: () => true }
  ctx.tools.register(defineTool({
    ...common, name: 'ai4s_zotero_browse',
    description: 'Browse collections in the user’s local Zotero personal library. Zotero must be running with Local API enabled. Read-only, no AI4Scholar key or credits. Use collection keys with ai4s_zotero_search.',
    parameters: { offset: { type: 'integer' }, limit: { type: 'integer' } },
    output: { schema: { type: 'object', additionalProperties: true, properties: { collections: { type: 'array', items: { type: 'object', additionalProperties: true, properties: { key: string, name: string, parentKey: string, itemCount: { type: 'integer' } } } }, total: { type: 'integer' }, nextOffset: { type: 'integer' } } }, render },
    async execute(args, exec) {
      const offset = integer(args.offset, 0, 0, 10000), limit = integer(args.limit, 50, 1, 100)
      const all = await listCollections(base, exec.signal)
      return json({ collections: all.slice(offset, offset + limit), total: all.length, ...(offset + limit < all.length ? { nextOffset: offset + limit } : {}) })
    },
  }))
  ctx.tools.register(defineTool({
    ...common, name: 'ai4s_zotero_search',
    description: 'Search the local Zotero personal library by title, author or year, optionally inside a collection. Returns item keys and metadata, newest modifications first. This is metadata search, not PDF body search. Read-only and free.',
    parameters: { query: string, collection: string, offset: { type: 'integer' }, limit: { type: 'integer' } },
    output: { schema: { type: 'object', additionalProperties: true, properties: { items: { type: 'array', items: itemSchema }, total: { type: 'integer' }, offset: { type: 'integer' }, limit: { type: 'integer' } } }, render },
    async execute(args, exec) {
      if (args.query && args.query.length > 500) throw new Error('Query is too long (maximum 500 characters)')
      const params = new URLSearchParams({ q: args.query ?? '', collection: args.collection ?? '', offset: String(integer(args.offset, 0, 0, 1_000_000)), limit: String(integer(args.limit, 20, 1, 50)) })
      return json(await listItems(base, params, exec.signal))
    },
  }))
  ctx.tools.register(defineTool({
    ...common, name: 'ai4s_zotero_get_items',
    description: 'Read up to 10 known local Zotero item keys, including metadata, attachments, notes and annotations. Per-item failures are explicit. Long notes and annotation lists are bounded and marked; use ai4s_zotero_read to retrieve evidence. Read-only and free.',
    parameters: { keys: { type: 'array', items: string, required: true } },
    output: { schema: { type: 'object', additionalProperties: true, properties: { items: { type: 'array', items: { type: 'object', additionalProperties: true, properties: { key: string, error: string, title: string, truncated: { type: 'boolean' } } } } } }, render },
    async execute(args, exec) {
      if (!args.keys.length || args.keys.length > 10 || args.keys.some(key => !ITEM_KEY.test(key))) throw new Error('Provide 1–10 valid Zotero item keys')
      const keys = [...new Set(args.keys)]
      const items: Array<Record<string, unknown> & { key: string }> = []
      for (let offset = 0; offset < keys.length; offset += 3) {
        items.push(...await Promise.all(keys.slice(offset, offset + 3).map(async key => {
          try {
            const detail = await getItem(base, key, exec.signal, false)
            let remaining = 6000
            let truncated = detail.notes.length > 20 || detail.annotations.length > 30 || !!detail.warnings?.some(warning => warning.includes('truncated'))
            const take = (value: string) => { const text = value.slice(0, remaining); remaining -= text.length; if (text.length < value.length) truncated = true; return text }
            return { ...detail, abstract: take(detail.abstract ?? ''),
              notes: detail.notes.slice(0, 20).map(note => ({ key: note.key, text: take(noteText(note.note)) })),
              annotations: detail.annotations.slice(0, 30).map(annotation => ({ key: annotation.key, attachmentKey: annotation.attachmentKey, pageLabel: annotation.pageLabel, text: take(annotation.text), comment: take(annotation.comment) })),
              truncated,
            }
          } catch (error) { exec.signal.throwIfAborted(); return { key, error: error instanceof Error ? error.message : String(error) } }
        })))
      }
      return json({ items })
    },
  }))
  ctx.tools.register(defineTool({
    ...common, name: 'ai4s_zotero_read',
    description: 'Read a local Zotero paper’s indexed PDF text in bounded character windows, or provide query for lexical matching passages from abstract, notes, annotations and PDF text. No matches does not establish absence of evidence. Pass an item key from search/get_items; optional attachment_key must belong to it. Annotation field=text is an excerpt; field=comment is a user comment. Only annotations have verified page labels; full-text offsets are characters, never page numbers. Missing indexes are reported; no OCR or network PDF download is started. Read-only and free.',
    parameters: { key: { ...string, required: true }, attachment_key: string, query: string, offset: { type: 'integer' }, max_chars: { type: 'integer' } },
    output: { schema: { type: 'object', additionalProperties: true, properties: { key: string, title: string, mode: string, attachmentKey: string, text: string, totalChars: { type: 'integer' }, nextOffset: { type: 'integer' }, warnings: strings, passages: { type: 'array', items: { type: 'object', additionalProperties: true, properties: { sourceKey: string, kind: string, text: string } } } } }, render },
    async execute(args, exec) {
      const maxChars = integer(args.max_chars, 12000, 1200, 30000)
      const offset = integer(args.offset, 0, 0, 100_000_000)
      if (args.query && args.query.length > 500) throw new Error('Query is too long (maximum 500 characters)')
      if (args.query && offset !== 0) throw new Error('offset is only available when reading full text without a query')
      const detail = await getItem(base, args.key, exec.signal, false)
      const attachment = args.attachment_key ? detail.attachments.find(row => row.key === args.attachment_key) : detail.attachments.find(row => row.isPdf)
      if (args.attachment_key && !attachment) throw new Error('The attachment does not belong to this item')
      const warnings = [...(detail.warnings ?? [])]
      let fulltext: ZoteroFulltext | undefined
      if (attachment) {
        try { fulltext = await getFulltext(base, attachment.key, exec.signal) }
        catch (error) { exec.signal.throwIfAborted(); warnings.push(`Full text unavailable: ${error instanceof Error ? error.message : String(error)}`) }
      } else warnings.push('No PDF attachment is available')
      const result = { key: detail.key, title: detail.title, warnings, ...(attachment ? { attachmentKey: attachment.key } : {}) }
      if (args.query?.trim()) return json({ ...result, mode: 'evidence', passages: retrieveLocalEvidence(detail, fulltext, args.query, maxChars) })
      if (!fulltext) return json({ ...result, mode: 'unavailable' })
      if (offset > fulltext.content.length) throw new Error('offset exceeds the indexed text length')
      const end = Math.min(offset + maxChars, fulltext.content.length)
      return json({ ...result, mode: 'fulltext', text: fulltext.content.slice(offset, end), offset, totalChars: fulltext.content.length,
        ...(end < fulltext.content.length ? { nextOffset: end } : {}) })
    },
  }))
}
