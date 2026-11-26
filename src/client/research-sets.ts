import { createCardStore } from './controller.js'

export type ResearchEvidenceKind = 'item' | 'annotation' | 'note' | 'fulltext'

export interface ResearchEvidence {
  id: string
  kind: ResearchEvidenceKind
  title: string
  text: string
  sourceKey: string
  pageLabel?: string
  createdAt: string
}

export interface ResearchSet {
  id: string
  name: string
  evidence: ResearchEvidence[]
  createdAt: string
  updatedAt: string
}

export interface ResearchSetState {
  ready: boolean
  sets: ResearchSet[]
  activeSetId: string
}

const EMPTY_STATE: ResearchSetState = { ready: false, sets: [], activeSetId: '' }
const MAX_EVIDENCE_CHARS = 50_000

function storageFor(): Storage | undefined {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage
  } catch {
    return undefined
  }
}

function id(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

function normalize(value: unknown): ResearchSetState {
  if (typeof value !== 'object' || value === null) return { ready: true, sets: [], activeSetId: '' }
  const record = value as { sets?: unknown; activeSetId?: unknown }
  const sets = Array.isArray(record.sets) ? record.sets.flatMap((candidate) => {
    if (typeof candidate !== 'object' || candidate === null) return []
    const item = candidate as Partial<ResearchSet>
    if (typeof item.id !== 'string' || typeof item.name !== 'string') return []
    const evidence = Array.isArray(item.evidence) ? item.evidence.flatMap((entry) => {
      if (typeof entry !== 'object' || entry === null) return []
      const e = entry as Partial<ResearchEvidence>
      if (typeof e.id !== 'string' || typeof e.kind !== 'string' || !['item', 'annotation', 'note', 'fulltext'].includes(e.kind) || typeof e.title !== 'string' || typeof e.text !== 'string' || typeof e.sourceKey !== 'string') return []
      return [{
        id: e.id,
        kind: e.kind as ResearchEvidenceKind,
        title: e.title,
        text: e.text,
        sourceKey: e.sourceKey,
        ...(typeof e.pageLabel === 'string' ? { pageLabel: e.pageLabel } : {}),
        createdAt: typeof e.createdAt === 'string' ? e.createdAt : new Date().toISOString(),
      }]
    }) : []
    return [{
      id: item.id,
      name: item.name,
      evidence,
      createdAt: typeof item.createdAt === 'string' ? item.createdAt : new Date().toISOString(),
      updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt : new Date().toISOString(),
    }]
  }) : []
  const activeSetId = typeof record.activeSetId === 'string' && sets.some((set) => set.id === record.activeSetId) ? record.activeSetId : sets[0]?.id ?? ''
  return { ready: true, sets, activeSetId }
}

export class ResearchSetController {
  readonly store = createCardStore<ResearchSetState>(EMPTY_STATE)
  private readonly storageKey: string
  private attached = false

  constructor(sessionId: string) {
    this.storageKey = `ai4scholar:research-sets:${sessionId}`
  }

  attach(): void {
    if (this.attached) return
    this.attached = true
    const storage = storageFor()
    let state = EMPTY_STATE
    try {
      const raw = storage?.getItem(this.storageKey)
      state = raw === null || raw === undefined ? { ready: true, sets: [], activeSetId: '' } : normalize(JSON.parse(raw))
    } catch {
      state = { ready: true, sets: [], activeSetId: '' }
    }
    if (state.sets.length === 0) {
      const now = new Date().toISOString()
      const initial: ResearchSet = { id: id('set'), name: 'Current research', evidence: [], createdAt: now, updatedAt: now }
      state = { ready: true, sets: [initial], activeSetId: initial.id }
    }
    this.store.set(state)
    this.persist()
  }

  private persist(): void {
    const storage = storageFor()
    if (!storage) return
    try { storage.setItem(this.storageKey, JSON.stringify(this.store.getSnapshot())) } catch { /* private browsing or quota: keep session state */ }
  }

  private patch(changes: Partial<ResearchSetState>): void {
    this.store.set({ ...this.store.getSnapshot(), ...changes })
    this.persist()
  }

  create(name: string): ResearchSet | undefined {
    const trimmed = name.trim()
    if (!trimmed) return undefined
    const now = new Date().toISOString()
    const set: ResearchSet = { id: id('set'), name: trimmed, evidence: [], createdAt: now, updatedAt: now }
    this.patch({ sets: [...this.store.getSnapshot().sets, set], activeSetId: set.id })
    return set
  }

  select(setId: string): void {
    if (this.store.getSnapshot().sets.some((set) => set.id === setId)) this.patch({ activeSetId: setId })
  }

  active(): ResearchSet | undefined {
    const state = this.store.getSnapshot()
    return state.sets.find((set) => set.id === state.activeSetId)
  }

  add(evidence: Omit<ResearchEvidence, 'id' | 'createdAt'>): void {
    const state = this.store.getSnapshot()
    const active = state.sets.find((set) => set.id === state.activeSetId)
    const text = evidence.text.trim()
    if (!active || !text) return
    const now = new Date().toISOString()
    const boundedText = text.length > MAX_EVIDENCE_CHARS ? `${text.slice(0, MAX_EVIDENCE_CHARS)}\n[…truncated for the research set]` : text
    if (active.evidence.some((entry) => entry.sourceKey === evidence.sourceKey && entry.kind === evidence.kind && entry.text === boundedText)) return
    const next = state.sets.map((set) => set.id !== active.id ? set : {
      ...set,
      evidence: [...set.evidence, { ...evidence, id: id('evidence'), text: boundedText, createdAt: now }],
      updatedAt: now,
    })
    this.patch({ sets: next })
  }

  remove(evidenceId: string): void {
    const state = this.store.getSnapshot()
    const next = state.sets.map((set) => set.id !== state.activeSetId ? set : { ...set, evidence: set.evidence.filter((entry) => entry.id !== evidenceId), updatedAt: new Date().toISOString() })
    this.patch({ sets: next })
  }

  delete(setId: string): void {
    const state = this.store.getSnapshot()
    if (state.sets.length <= 1) return
    const sets = state.sets.filter((set) => set.id !== setId)
    this.patch({ sets, activeSetId: state.activeSetId === setId ? sets[0]?.id ?? '' : state.activeSetId })
  }

  prompt(setId = this.store.getSnapshot().activeSetId): string {
    const set = this.store.getSnapshot().sets.find((candidate) => candidate.id === setId)
    if (!set) return ''
    const lines = set.evidence.map((entry, index) => `${index + 1}. [${entry.kind}] ${entry.title} (source: ${entry.sourceKey})${entry.pageLabel ? ` (p. ${entry.pageLabel})` : ''}\n${entry.text}`)
    return `Use the following Zotero research set “${set.name}” as evidence. Preserve each source key and distinguish source text from inference.\n\n${lines.join('\n\n')}`
  }
}
