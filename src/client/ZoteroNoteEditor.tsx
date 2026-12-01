import { useEffect, useRef } from 'react'

/** Render note HTML without executable content, retaining Zotero citation data. */
export function editableNoteHtml(note: string): string {
  const template = document.createElement('template')
  if (/<[a-z][\s\S]*>/iu.test(note)) template.innerHTML = note
  else template.content.append(document.createTextNode(note))
  template.content.querySelectorAll('script,style,iframe,object,embed,form,input,button,textarea,link,meta,base,svg').forEach(node => node.remove())
  for (const node of template.content.querySelectorAll('*')) {
    for (const attribute of [...node.attributes]) {
      const name = attribute.name.toLowerCase()
      if (name.startsWith('on') || ['srcdoc', 'srcset', 'contenteditable', 'autofocus'].includes(name)) node.removeAttribute(attribute.name)
      if (name === 'href' || name === 'src') {
        const allowed = /^(https?:|zotero:)/iu.test(attribute.value.trim())
          || (node.tagName === 'IMG' && /^data:image\/(png|jpeg|gif|webp);base64,/iu.test(attribute.value))
        if (!allowed) node.removeAttribute(attribute.name)
      }
      // Keep typography while excluding CSS resource loading and overlays.
      if (name === 'style') {
        const style = (node as HTMLElement).style
        for (const property of Array.from(style)) {
          if (!/^(font-(weight|style|size)|text-(decoration|align)|color|background-color|line-height|margin-(left|right|top|bottom))$/u.test(property)) style.removeProperty(property)
        }
      }
    }
    if (node.matches('[data-citation],[data-annotation],.citation,img')) {
      node.setAttribute('contenteditable', 'false')
      node.setAttribute('data-ai4s-protected', '')
    }
  }
  return template.innerHTML
}

export function serializeNoteEditor(editor: HTMLElement): string {
  const copy = editor.cloneNode(true) as HTMLElement
  for (const node of copy.querySelectorAll('[data-ai4s-protected]')) {
    node.removeAttribute('data-ai4s-protected')
    node.removeAttribute('contenteditable')
  }
  return copy.innerHTML
}

/** Initialize once per note; typing must not replace the DOM or move the caret. */
export function ZoteroNoteEditor({ note, label, onChange }: { note: string; label: string; onChange(html: string): void }) {
  const element = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (element.current) element.current.innerHTML = editableNoteHtml(note)
  }, [note])
  return <div ref={element} className="ai4s-zotero-note-editor" contentEditable suppressContentEditableWarning
    role="textbox" aria-multiline="true" aria-label={label}
    onInput={event => onChange(serializeNoteEditor(event.currentTarget))}
    onPaste={event => {
      event.preventDefault()
      const selection = window.getSelection()
      if (!selection?.rangeCount || !event.currentTarget.contains(selection.anchorNode)) return
      const range = selection.getRangeAt(0)
      range.deleteContents()
      const text = document.createTextNode(event.clipboardData.getData('text/plain'))
      range.insertNode(text)
      range.setStartAfter(text); range.collapse(true)
      selection.removeAllRanges(); selection.addRange(range)
      onChange(serializeNoteEditor(event.currentTarget))
    }} />
}
