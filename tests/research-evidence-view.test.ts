import { describe, expect, it } from 'vitest'
import { researchEvidenceView } from '../src/client/research-evidence-view.js'
import type { ResearchEvidence } from '../src/client/research-sets.js'

const entry = (changes: Partial<ResearchEvidence>): ResearchEvidence => ({
  id: 'entry', kind: 'item', title: 'Migration study', sourceKey: 'external:semantic-scholar:paper',
  text: '', createdAt: '2026-12-03T00:00:00Z', ...changes,
})

describe('saved research evidence presentation', () => {
  it('formats existing search evidence without duplicating its title or changing the saved text', () => {
    const evidence = entry({ text: 'Migration study\nAda, Lin\n2024\nExample Journal\nDOI: 10.1234/example\nhttps://example.org/paper\nFirst paragraph.\n\nLast paragraph.' })
    const original = evidence.text
    expect(researchEvidenceView(evidence)).toEqual({
      byline: 'Ada, Lin', source: 'Example Journal · 2024', body: 'First paragraph.\n\nLast paragraph.',
      links: [{ kind: 'doi', href: 'https://doi.org/10.1234/example', title: '10.1234/example' }, { kind: 'source', href: 'https://example.org/paper', title: 'https://example.org/paper' }],
    })
    expect(evidence.text).toBe(original)
  })

  it('preserves long and multiline Zotero abstracts, including content beyond the old preview cutoff', () => {
    const abstract = `${'Paragraph. '.repeat(200)}\n\nFinal limitation.`
    const view = researchEvidenceView(entry({ sourceKey: 'PAPER001', text: `Migration study\nAda · 2024 · Journal\n${abstract}` }))
    expect(view.byline).toBe('Ada · 2024 · Journal')
    expect(view.body).toBe(abstract)
  })

  it('keeps user notes and unrecognized item content intact and does not expose non-web links', () => {
    const note = entry({ kind: 'note', text: 'Migration study\nDOI: 10.1234/example\nMy own observations.' })
    expect(researchEvidenceView(note).body).toBe(note.text)
    const unknown = entry({ text: 'A custom excerpt without a bibliographic header.\nKeep every line.' })
    expect(researchEvidenceView(unknown).body).toBe(unknown.text)
    const unsafe = researchEvidenceView(entry({ text: 'Migration study\nAda\n2024\nJournal\njavascript:alert(1)\nAn abstract.' }))
    expect(unsafe.links).toEqual([])
    expect(unsafe.body).toContain('An abstract.')
  })

  it('handles DOI-only and URL-only metadata without treating missing optional fields as abstract', () => {
    expect(researchEvidenceView(entry({ text: 'Migration study\n2024\nDOI: 10.1234/example\nAbstract.' }))).toMatchObject({ source: '2024', byline: '', body: 'Abstract.' })
    expect(researchEvidenceView(entry({ text: 'Migration study\nhttps://example.org/paper\nAbstract.' }))).toMatchObject({ source: '', byline: '', body: 'Abstract.' })
  })
})
