import type { ResearchEvidence, ResearchSet } from './research-sets.js'

export function researchSetName(set: ResearchSet, defaultName: string): string {
  return set.name === 'Current research' ? defaultName : set.name
}

interface EvidenceView {
  body: string
  byline: string
  source: string
  links: Array<{ kind: 'doi' | 'source'; href: string; title: string }>
}

function webUrl(value: string): string | undefined {
  try {
    const url = new URL(value)
    return ['https:', 'http:'].includes(url.protocol) ? url.href : undefined
  } catch { return undefined }
}

/** Format the two item-text layouts we save today, without rewriting saved evidence or prompts.
 * Unknown layouts and all user-authored notes remain plain text.
 */
export function researchEvidenceView(entry: ResearchEvidence): EvidenceView {
  const view: EvidenceView = { body: entry.text, byline: '', source: '', links: [] }
  if (entry.kind !== 'item') return view
  const lines = entry.text.split('\n')
  if (lines[0]?.trim() !== entry.title.trim()) return view
  lines.shift()
  view.body = lines.join('\n').trim()

  if (entry.sourceKey.startsWith('external:')) {
    // External papers serialize title, authors, year, venue, DOI, URL, then abstract.
    // Only recognize the metadata block when an explicit DOI or URL marks its end.
    let end = -1
    for (let i = 0; i < Math.min(lines.length, 5); i++) {
      const line = lines[i]!.trim()
      const doi = /^DOI: (10\.\d{4,9}\/\S+)$/i.exec(line)?.[1]
      if (doi) {
        view.links.push({ kind: 'doi', href: `https://doi.org/${encodeURI(doi).replace(/[?#]/g, encodeURIComponent)}`, title: doi })
        end = i
        const nextUrl = webUrl(lines[i + 1]?.trim() ?? '')
        if (nextUrl) { view.links.push({ kind: 'source', href: nextUrl, title: lines[i + 1]! }); end++ }
        break
      }
      const url = webUrl(line)
      if (url) { view.links.push({ kind: 'source', href: url, title: line }); end = i; break }
    }
    if (end < 0) return view
    const metadata = lines.slice(0, end + 1).filter(line => !/^DOI: /i.test(line) && !webUrl(line))
    const year = metadata.findIndex(line => /^\d{4}$/.test(line))
    if (year >= 0) {
      view.byline = metadata.slice(0, year).join(' · ')
      view.source = [...metadata.slice(year + 1), metadata[year]].join(' · ')
    } else view.byline = metadata.join(' · ')
    view.body = lines.slice(end + 1).join('\n').trim()
  } else if (lines[0]?.includes(' · ')) {
    // Zotero itemText uses one compact bibliographic line before the abstract.
    view.byline = lines.shift()!
    view.body = lines.join('\n').trim()
  }
  return view
}
