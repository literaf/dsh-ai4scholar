import type { ZoteroItemDetail, ZoteroFulltext } from './shared/zotero.js'

export function noteText(html: string): string {
  return html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/giu, '')
    .replace(/<\/(p|div|li|h[1-6])>|<br\s*\/?\s*>/giu, '\n').replace(/<[^>]*>/gu, '')
    .replace(/&(?:amp|lt|gt|quot|apos|nbsp);/gu, token => ({ '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&apos;': "'", '&nbsp;': ' ' })[token]!)
    .trim()
}

export interface LocalPassage {
  kind: 'annotation' | 'note' | 'abstract' | 'fulltext'
  sourceKey: string
  attachmentKey?: string
  pageLabel?: string
  field?: 'text' | 'comment'
  start: number
  end: number
  text: string
}

function chunks(text: string, source: Omit<LocalPassage, 'start' | 'end' | 'text'>): LocalPassage[] {
  const rows: LocalPassage[] = []
  for (let start = 0; start < text.length; start += 1000) {
    const end = Math.min(start + 1200, text.length)
    rows.push({ ...source, start, end, text: text.slice(start, end) })
    if (end === text.length) break
  }
  return rows
}

/** Lexical ranking only: no claim that unmatched wording is semantically absent. */
export function retrieveLocalEvidence(detail: ZoteroItemDetail, fulltext: ZoteroFulltext | undefined, query: string, maxChars: number): LocalPassage[] {
  const words = query.toLocaleLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []
  const terms = [...new Set(words.flatMap(word => /\p{Script=Han}/u.test(word) && word.length > 2
    ? [...word].slice(0, -1).map((letter, i) => letter + word[i + 1]) : [word]))]
  if (!terms.length) throw new Error('Provide search terms for evidence retrieval')
  const passages = [
    ...chunks(detail.abstract ?? '', { kind: 'abstract', sourceKey: detail.key }),
    ...detail.notes.flatMap(note => chunks(noteText(note.note), { kind: 'note', sourceKey: note.key })),
    ...detail.annotations.flatMap(annotation => (['text', 'comment'] as const).flatMap(field => chunks(annotation[field], {
      kind: 'annotation', sourceKey: annotation.key, attachmentKey: annotation.attachmentKey,
      field,
      ...(annotation.pageLabel ? { pageLabel: annotation.pageLabel } : {}),
    }))),
    ...(fulltext ? chunks(fulltext.content, { kind: 'fulltext', sourceKey: fulltext.attachmentKey, attachmentKey: fulltext.attachmentKey }) : []),
  ]
  const ranked = passages.map(passage => {
    const text = passage.text.toLocaleLowerCase()
    const score = terms.reduce((sum, term) => sum + (text.includes(term) ? 1 : 0), 0)
    return { passage, score }
  }).filter(row => row.score > 0).sort((a, b) => b.score - a.score)
  let used = 0
  const selected: LocalPassage[] = []
  for (const { passage } of ranked) {
    if (selected.some(row => row.sourceKey === passage.sourceKey && row.field === passage.field && row.start < passage.end && row.end > passage.start)) continue
    if (used + passage.text.length > maxChars) continue
    selected.push(passage); used += passage.text.length
    if (selected.length === 8) break
  }
  return selected
}
