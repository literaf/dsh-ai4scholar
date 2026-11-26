import { describe, expect, it } from 'vitest'
import { ResearchSetController } from '../src/client/research-sets.js'

describe('research sets', () => {
  it('creates a current set, deduplicates evidence and builds an assistant prompt', () => {
    const controller = new ResearchSetController('session-1')
    controller.attach()
    const initial = controller.active()
    expect(initial?.name).toBe('Current research')

    controller.add({ kind: 'item', title: 'Paper', text: 'A useful abstract', sourceKey: 'ITEM0001' })
    controller.add({ kind: 'item', title: 'Paper', text: 'A useful abstract', sourceKey: 'ITEM0001' })
    expect(controller.active()?.evidence).toHaveLength(1)
    expect(controller.prompt()).toContain('[item] Paper')
    expect(controller.prompt()).toContain('ITEM0001')
  })

  it('switches and removes sets without losing the active selection', () => {
    const controller = new ResearchSetController('session-2')
    controller.attach()
    const created = controller.create('Methods')
    expect(created).toBeDefined()
    controller.add({ kind: 'annotation', title: 'Highlight', text: 'Keep this result', sourceKey: 'ANN00001', pageLabel: '4' })
    expect(controller.active()?.name).toBe('Methods')
    expect(controller.active()?.evidence[0]?.pageLabel).toBe('4')
    controller.delete(created!.id)
    expect(controller.active()?.name).toBe('Current research')
  })
})
