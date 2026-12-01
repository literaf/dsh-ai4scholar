// @vitest-environment jsdom
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { describe, expect, it, vi } from 'vitest'
import { editableNoteHtml, serializeNoteEditor, ZoteroNoteEditor } from '../src/client/ZoteroNoteEditor.js'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
describe('Zotero rich note editing', () => {
  it('preserves Zotero citation and annotation payloads when surrounding text changes', async () => {
    const element = document.createElement('div'), root = createRoot(element), changed = vi.fn()
    const note = '<div data-schema-version="9"><p><strong>Original</strong> <span class="citation" data-citation="{&quot;id&quot;:1}">[1]</span></p><blockquote data-annotation="{&quot;key&quot;:&quot;ANN00001&quot;}">Evidence</blockquote></div>'
    try {
      await act(async () => root.render(createElement(ZoteroNoteEditor, { note, label: 'Note', onChange: changed })))
      const editor = element.querySelector<HTMLElement>('[role="textbox"]')!
      expect(editor.querySelector('[data-citation]')!.getAttribute('contenteditable')).toBe('false')
      editor.querySelector('strong')!.textContent = 'Updated'
      await act(async () => editor.dispatchEvent(new Event('input', { bubbles: true })))
      const value = changed.mock.calls[0]![0]
      const parsed = new DOMParser().parseFromString(value, 'text/html')
      expect(parsed.querySelector('strong')!.textContent).toBe('Updated')
      expect(parsed.querySelector('[data-citation]')!.getAttribute('data-citation')).toBe('{"id":1}')
      expect(parsed.querySelector('[data-annotation]')!.getAttribute('data-annotation')).toBe('{"key":"ANN00001"}')
      expect(parsed.querySelector('[data-schema-version]')).not.toBeNull()
      expect(value).not.toContain('data-ai4s-protected')
      expect(value).not.toContain('contenteditable')
    } finally { await act(async () => root.unmount()) }
  })
  it('does not render executable HTML or unsafe URLs', () => {
    const editor = document.createElement('div')
    editor.innerHTML = editableNoteHtml('<script>alert(1)</script><a href="javascript:alert(1)" onclick="alert(1)">text</a><img src="x" onerror="alert(1)"><p style="position:fixed;background-image:url(https://example.com);font-weight:bold">Note</p>')
    expect(editor.querySelector('script')).toBeNull()
    expect(editor.querySelector('[onclick],[onerror],[href],[src]')).toBeNull()
    expect(serializeNoteEditor(editor)).not.toContain('position')
    expect(serializeNoteEditor(editor)).toContain('font-weight: bold')
  })
})
