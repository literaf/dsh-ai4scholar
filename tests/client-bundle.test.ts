// @vitest-environment jsdom
/**
 * Loads the BUILT browser bundle (`lib/client.js`) exactly the way the dsh web
 * shell does — as a classic script that hands a CommonJS factory to
 * `window.__ModuleLoader__.load` — resolves its platform requires to the real
 * React, mounts it on a fake client context, and drives the rendered card
 * through open → type → save with a scripted credentials API. Requires
 * `pnpm build` first (package.json `pretest`).
 */
import { readFileSync, existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { act } from 'react'
import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ConfigFormPort } from '../src/client/search-controller.js'
import { fakeForm } from './settings-fixture.js'

// jsdom rewrites import.meta.url to the page origin, so anchor on the project root instead.
// React's act() checks this flag; without it every act() call logs a warning.
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const BUNDLE = resolve(process.cwd(), 'lib/client.js')
const require = createRequire(resolve(process.cwd(), 'package.json'))

interface LoadedBundle {
  id: string
  exports: {
    inject: string[]
    apply(ctx: unknown): void
    API_KEY_REF: string
  }
  required: string[]
}

/** Execute the bundle like the module host: capture the factory, then materialize it with a platform `require`. */
function loadBundle(): LoadedBundle {
  const code = readFileSync(BUNDLE, 'utf8')
  let captured: { id: string; factory: (req: (id: string) => unknown) => unknown } | undefined
  const win = {
    __ModuleLoader__: { load(entry: typeof captured) { captured = entry } },
    addEventListener: window.addEventListener.bind(window),
    removeEventListener: window.removeEventListener.bind(window),
  }
  // The bundle is a classic script referencing the global `window`.
  new Function('window', code)(win)
  if (captured === undefined) throw new Error('bundle did not register a factory')
  const required: string[] = []
  const platformRequire = (id: string): unknown => {
    required.push(id)
    if (id === 'react') return require('react')
    if (id === 'react/jsx-runtime') return require('react/jsx-runtime')
    throw new Error(`module table cannot answer require(${id})`)
  }
  const exports = captured.factory(platformRequire) as LoadedBundle['exports']
  return { id: captured.id, exports, required }
}

/** What the fake context recorded. */
interface FakeClientContext {
  ctx: unknown
  effects: Array<() => void>
  registrations: Array<{ options: Record<string, unknown>; component: (props: Record<string, unknown>) => unknown }>
  locales: Record<string, Record<string, Record<string, string>>>
  remoteHandlers: Record<string, (arg: string) => void>
  api: { calls: Array<{ method: string; payload: unknown }>; state: { configured: boolean; source?: string | undefined; writable: boolean } }
  declare(name: string): void
  dispose(): void
}

const clients: FakeClientContext[] = []

function fakeClientContext(initial: { configured?: boolean; source?: string; writable?: boolean; host?: 'stable' | 'desktop'; slots?: 'legacy' | 'modern' | 'late'; form?: ConfigFormPort } = {}): FakeClientContext {
  const effects: Array<() => void> = []
  const registrations: FakeClientContext['registrations'] = []
  const locales: FakeClientContext['locales'] = {}
  const remoteHandlers: FakeClientContext['remoteHandlers'] = {}
  const state: FakeClientContext['api']['state'] = { configured: initial.configured ?? false, source: initial.source, writable: initial.writable ?? true }
  const calls: FakeClientContext['api']['calls'] = []
  const ok = <T,>(value: T) => ({ rpcId: 'r', result: { ok: true, value } })
  /**
   * Which dsh this emulation is: `stable` (≤0.1.1-rc.2, the hosted web app) puts
   * credentials on `connection.api`; `desktop` is 0.1.2-alpha as DSH Desktop
   * 2.0.4 ships it — no `connection.api` at all, credentials on `ctx.remote`,
   * positional arguments, a bare envelope, and void writes.
   */
  const host = initial.host ?? 'stable'
  /** The view both contracts report; identical payload, different envelope. */
  const view = (ref: string) => [ref, { configured: state.configured, ...(state.source !== undefined ? { source: state.source } : {}), writable: state.writable }] as const
  const api = {
    credentials: {
      async describe(payload: { refs: string[] }) {
        calls.push({ method: 'describe', payload })
        return ok({ credentials: Object.fromEntries(payload.refs.map(view)) })
      },
      async set(payload: { ref: string; value: string }) {
        calls.push({ method: 'set', payload })
        state.configured = true
        state.source = 'file'
        return ok({})
      },
      async unset(payload: { ref: string }) {
        calls.push({ method: 'unset', payload })
        state.configured = false
        delete state.source
        return ok({})
      },
    },
  }
  const remoteCredentials = {
    async describe(refs: string[]) {
      calls.push({ method: 'describe', payload: refs })
      return { ok: true, value: Object.fromEntries(refs.map(view)) }
    },
    async set(ref: string, value: string) {
      calls.push({ method: 'set', payload: { ref, value } })
      state.configured = true
      state.source = 'file'
    },
    async unset(ref: string) {
      calls.push({ method: 'unset', payload: { ref } })
      state.configured = false
      delete state.source
    },
  }
  const declared = new Set(initial.slots === 'late' ? [] : [
    'settings.section', 'conversation.chat.commandview',
    ...(initial.slots === 'modern' ? ['plugins.bundle.config', 'plugins.row.config'] : ['settings.plugin.item']),
  ])
  const waiting = new Map<string, Set<() => void>>()
  const ctx = {
    effect(fn: () => (() => void) | void, _label?: string) {
      const dispose = fn()
      if (typeof dispose === 'function') effects.push(dispose)
      return () => undefined
    },
    get(name: string) {
      // On the desktop build the handle is still provided — it simply has no
      // `api`. That is the shape that produced "Cannot read properties of
      // undefined (reading 'credentials')", so it is emulated exactly.
      if (name === 'connection') return host === 'desktop' ? { isLoopback: true, rpc: {} } : { api }
      // The alpha credentials domain is a *flat store entry* under a dotted
      // name, reachable only through `ctx.get()`. Serving it here rather than as
      // a property of `remote` is what the real host does; see the throwing
      // proxy below for the other half of that shape.
      if (name === 'remote.credentials' && host === 'desktop') return remoteCredentials
      if (name === 'configForms' && initial.form !== undefined) return { get: () => initial.form }
      return undefined
    },
    locale: {
      register(ns: string, dicts: Record<string, Record<string, string>>) {
        locales[ns] = dicts
        return () => { delete locales[ns] }
      },
      bind(ns: string) {
        return (key: string, params?: Record<string, unknown>) => {
          const template = locales[ns]?.en?.[key] ?? key
          return params ? template.replace(/\{(\w+)\}/g, (m, name) => name in params ? String(params[name]) : m) : template
        }
      },
    },
    // `remote` is a cordis Service on a real host, so its traceable proxy
    // rewrites `.credentials` into a guarded `Reflect.get(ctx,
    // "remote.credentials")` and throws without that name injected. A plain
    // object with a nested `credentials` would let the bundle pass here while
    // every save failed on the desktop app — that is how the guard bug shipped —
    // so the guard is emulated instead of the nesting.
    remote: new Proxy({
      $on(event: string, handler: (arg: string) => void) {
        remoteHandlers[event] = handler
        return () => { delete remoteHandlers[event] }
      },
    } as Record<string, unknown>, {
      get(target, prop, receiver) {
        if (prop === 'credentials') throw new Error('cannot get property "remote.credentials" without inject')
        return Reflect.get(target, prop, receiver)
      },
    }),
    slots: {
      inject(name: string, callback: () => (() => void) | Iterable<() => void>) {
        let active: Array<() => void> = []
        const activate = () => {
          const out = callback()
          active = typeof out === 'function' ? [out] : [...out]
        }
        if (declared.has(name)) activate()
        else {
          if (!waiting.has(name)) waiting.set(name, new Set())
          waiting.get(name)!.add(activate)
        }
        const dispose = () => {
          waiting.get(name)?.delete(activate)
          for (const d of active.splice(0).reverse()) d()
        }
        effects.push(dispose)
        return dispose
      },
      register(options: Record<string, unknown>, component: FakeClientContext['registrations'][number]['component']) {
        if (!declared.has(String(options.name))) throw new Error(`undeclared slot ${options.name}`)
        const entry = { options, component }
        registrations.push(entry)
        return () => {
          const index = registrations.indexOf(entry)
          if (index !== -1) registrations.splice(index, 1)
        }
      },
    },
  }
  const fake = {
    ctx, effects, registrations, locales, remoteHandlers,
    api: { calls, state },
    declare(name: string) {
      if (declared.has(name)) return
      declared.add(name)
      for (const activate of waiting.get(name) ?? []) activate()
      waiting.delete(name)
    },
    dispose() { for (const d of effects.splice(0).reverse()) d() },
  }
  clients.push(fake)
  return fake
}

/** Bind the registered entry's inject face into component props like the slot renderer does. */
function propsFor(entry: FakeClientContext['registrations'][number], t: (k: string, p?: Record<string, unknown>) => string) {
  const face = (entry.options.inject as () => Record<string, unknown>)()
  const hooks = face.hooks as Record<string, { getSnapshot(): unknown; subscribe(fn: () => void): () => void }>
  const props: Record<string, unknown> = { t }
  for (const [key, value] of Object.entries(face)) if (key !== 'hooks') props[key] = value
  for (const [name, source] of Object.entries(hooks)) {
    const hookName = `use${name.charAt(0).toUpperCase()}${name.slice(1)}`
    props[hookName] = (selector: (s: unknown) => unknown) => {
      // A real selector hook subscribes; for the test, subscribe through React's useSyncExternalStore.
      const { useSyncExternalStore } = require('react') as typeof import('react')
      return useSyncExternalStore(source.subscribe, () => selector(source.getSnapshot()))
    }
  }
  return props
}

const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 0)) })

let root: Root | undefined
let container: HTMLElement | undefined
afterEach(() => {
  if (root !== undefined) act(() => { root!.unmount() })
  container?.remove()
  root = undefined
  container = undefined
  for (const client of clients.splice(0)) client.dispose()
  vi.unstubAllGlobals()
})

describe.skipIf(!existsSync(BUNDLE))('built client bundle in a module-host emulation', () => {
  it('offers Seedream in the built settings page, adjusts 4K to 2K, and saves a supported resolution', async () => {
    const host = fakeForm({ drawModel: 'pro', drawImageSize: '4K' })
    const fake = fakeClientContext({ host: 'desktop', slots: 'modern', form: host.form })
    loadBundle().exports.apply(fake.ctx)
    await flush()
    const entry = fake.registrations.find((r) => r.options.name === 'plugins.bundle.config')!
    const t = (fake.ctx as { locale: { bind(ns: string): (k: string) => string } }).locale.bind('ai4scholar')
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
    await act(async () => { root!.render(createElement(entry.component as never, { ...propsFor(entry, t), view: 'page' } as never)) })
    const model = [...container.querySelectorAll('select')].find((select) => select.querySelector('option[value="seedream55"]'))!
    expect(model.querySelector('option[value="seedream55"]')?.textContent).toBe('Seedream 5.5 (up to 2K)')
    await act(async () => {
      model.value = 'seedream55'
      model.dispatchEvent(new Event('change', { bubbles: true }))
    })
    const size = (value: string) => [...container!.querySelectorAll<HTMLButtonElement>('button[role="radio"]')].find((button) => button.textContent === value)!
    expect(size('4K').disabled).toBe(true)
    expect(size('2K').getAttribute('aria-checked')).toBe('true')
    expect(size('1K').disabled).toBe(false)
    await act(async () => { size('1K').click() })
    await act(async () => { [...container!.querySelectorAll('button')].filter((button) => button.textContent === 'Save').at(-1)!.click() })
    expect(host.user()).toMatchObject({ drawModel: 'seedream55', drawImageSize: '1K' })
    expect(model.value).toBe('seedream55')
    expect(size('1K').getAttribute('aria-checked')).toBe('true')
  })

  it('saves the rendered search controls, rejects an invalid count, and restores defaults', async () => {
    const host = fakeForm()
    const fake = fakeClientContext({ host: 'desktop', slots: 'modern', form: host.form })
    loadBundle().exports.apply(fake.ctx)
    await flush()
    const entry = fake.registrations.find((r) => r.options.name === 'plugins.bundle.config')!
    const t = (fake.ctx as { locale: { bind(ns: string): (k: string) => string } }).locale.bind('ai4scholar')
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
    await act(async () => { root!.render(createElement(entry.component as never, { ...propsFor(entry, t), view: 'page' } as never)) })
    expect(container.querySelectorAll('[role="checkbox"]')).toHaveLength(5)
    expect(container.querySelector('input[aria-label="Results from Chinese literature"]')).not.toBeNull()
    const buttons = () => [...container!.querySelectorAll('button')]
    const save = () => buttons().filter((b) => b.textContent === 'Save').at(-1)!
    const count = container.querySelector('input[aria-label="Results from Google Scholar"]') as HTMLInputElement
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
    const edit = async (value: string) => act(async () => {
      setter.call(count, value)
      count.dispatchEvent(new Event('input', { bubbles: true }))
    })
    await edit('11')
    expect(count.getAttribute('aria-invalid')).toBe('true')
    expect(save().disabled).toBe(true)
    await edit('5')
    await act(async () => { buttons().find((b) => b.getAttribute('role') === 'checkbox' && b.textContent?.includes('PubMed'))!.click() })
    await act(async () => { save().click() })
    expect(host.user()).toEqual({ searchSources: ['semantic-scholar', 'pubmed'], resultsPerSource: { 'google-scholar': 5 } })
    expect(container.textContent).toContain('Saved. New conversations')
    expect(save().disabled).toBe(true)
    await act(async () => { buttons().find((b) => b.textContent === 'Restore defaults')!.click() })
    expect(host.user()).toEqual({})
    expect(count.value).toBe('10')
    expect(container.textContent).toContain('Defaults restored.')
  })

  it.each([
    ['plugins.bundle.config', 'dsh-ai4scholar'],
    ['plugins.row.config', 'dsh-ai4scholar#ai4scholar'],
    ['settings.section', 'ai4scholar'],
  ])('keeps the manual key under advanced settings in %s on a host without the legacy slot', async (slot, key) => {
    vi.stubGlobal('fetch', vi.fn(async (input: string) => new Response(JSON.stringify(input === '/ai4scholar/account' ? { ok: true, value: { available: true, status: 'signed_out' } } : { ok: true, totalAvailable: 125, permanent: 125, memberMonthlyRemaining: 0 }))))
    const fake = fakeClientContext({ host: 'desktop', slots: 'modern' })
    loadBundle().exports.apply(fake.ctx)
    await flush()
    expect(fake.registrations.some((r) => r.options.name === 'settings.plugin.item')).toBe(false)
    const entry = fake.registrations.find((r) => r.options.name === slot)!
    expect(entry.options.key ?? entry.options.id).toBe(key)
    const t = (fake.ctx as { locale: { bind(ns: string): (k: string) => string } }).locale.bind('ai4scholar')
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
    await act(async () => { root!.render(createElement(entry.component as never, { ...propsFor(entry, t), view: 'page' } as never)) })
    expect(container.textContent).toContain('Sign in to Ai4Scholar')
    const advanced = container.querySelector('details')!
    expect(advanced.open).toBe(false)
    await act(async () => { advanced.querySelector('summary')!.click() })
    expect(advanced.open).toBe(true)
    const input = container.querySelector('input[type="password"]') as HTMLInputElement
    expect(input).not.toBeNull()
    expect(container.querySelector('button[aria-expanded]')).toBeNull()
    expect(container.querySelector('label')?.htmlFor).toBe(input.id)
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
    await act(async () => {
      setter.call(input, 'sk-new-desktop')
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
    expect(container.querySelector('.ai4s-key-state')?.textContent).toContain('New key has not been saved')
    const button = (text: string) => [...container!.querySelectorAll('button')].find((b) => b.textContent === text)!
    await act(async () => { button('Save').click() })
    await flush()
    expect(fake.api.calls).toContainEqual({ method: 'set', payload: { ref: 'AI4SCHOLAR_API_KEY', value: 'sk-new-desktop' } })
    expect(input.value).toBe('')
    expect(container.querySelector('.ai4s-key-state')?.textContent).toContain('Key configured')
    // The page shows the balance as a number with its unit beside it.
    const balance = () => container!.querySelector('.ai4s-balance')?.textContent
    expect(balance()).toBe('125.00credits available')
    expect(container.textContent).toContain('Credit balance')
    await act(async () => { button('Refresh').click() })
    expect(vi.mocked(fetch).mock.calls.filter(([url]) => url === '/ai4scholar/balance')).toHaveLength(2)
    await act(async () => { button('Remove').click() })
    await flush()
    expect(fake.api.calls).toContainEqual({ method: 'unset', payload: { ref: 'AI4SCHOLAR_API_KEY' } })
    expect(container.querySelector('.ai4s-key-state')?.textContent).toContain('No API key configured')
    expect(balance()).toBeUndefined()
  })

  it('reveals a saved key only on click, keeps it local to the row, and clears it on hide, blur and credential changes', async () => {
    const fetcher = vi.fn(async (input: string) => new Response(JSON.stringify(input === '/ai4scholar/account' ? { ok: true, value: { available: true, status: 'signed_out' } } : { ok: true, key: 'sk-reveal-fixture' })))
    vi.stubGlobal('fetch', fetcher)
    const fake = fakeClientContext({ host: 'desktop', slots: 'modern', configured: true, source: 'file' })
    loadBundle().exports.apply(fake.ctx)
    await flush()
    const t = (fake.ctx as { locale: { bind(ns: string): (k: string) => string } }).locale.bind('ai4scholar')
    const entries = fake.registrations.filter((r) => ['settings.section', 'plugins.bundle.config'].includes(String(r.options.name)))
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
    await act(async () => {
      root!.render(createElement('div', {}, ...entries.map((entry, key) => createElement(entry.component as never, { ...propsFor(entry, t), key, view: 'page' } as never))))
    })
    const rows = [...container.querySelectorAll('.ai4s-key-state')]
    const toggle = rows[0]!.querySelector('button')!
    const masked = () => expect(container!.textContent).not.toContain('sk-reveal-fixture')
    masked()
    expect(fetcher.mock.calls.filter(([url]) => url === '/api/ai4scholar/key/reveal')).toHaveLength(0)
    await act(async () => { toggle.click() })
    expect(rows[0]!.textContent).toContain('sk-reveal-fixture')
    expect(rows[1]!.textContent).not.toContain('sk-reveal-fixture')
    expect(fetcher).toHaveBeenLastCalledWith('/api/ai4scholar/key/reveal', expect.objectContaining({ method: 'POST', credentials: 'same-origin', cache: 'no-store' }))
    await act(async () => { toggle.click() })
    masked()
    await act(async () => { toggle.click() })
    expect(fetcher.mock.calls.filter(([url]) => url === '/api/ai4scholar/key/reveal')).toHaveLength(2)
    await act(async () => { window.dispatchEvent(new Event('blur')) })
    masked()
    await act(async () => { toggle.click() })
    await act(async () => { fake.remoteHandlers['credentials/reference-updated']!('AI4SCHOLAR_API_KEY') })
    await flush()
    masked()

    let finish!: (response: Response) => void
    const pending = new Promise<Response>((resolve) => { finish = resolve })
    fetcher.mockImplementationOnce(() => pending)
    await act(async () => { toggle.click() })
    const call = (fetcher.mock.calls as unknown as Array<[string, RequestInit]>).at(-1)!
    await act(async () => { toggle.click() })
    expect(call[1].signal?.aborted).toBe(true)
    await act(async () => { finish(new Response(JSON.stringify({ ok: true, key: 'sk-reveal-fixture' }))) })
    masked()

    fetcher.mockRejectedValueOnce(new Error('provider internals must stay hidden'))
    await act(async () => { toggle.click() })
    expect(container.textContent).toContain('Could not show the key')
    expect(container.textContent).not.toContain('provider internals')
    masked()

    fetcher.mockImplementationOnce(() => new Promise<Response>(() => {}))
    await act(async () => { toggle.click() })
    const last = (fetcher.mock.calls as unknown as Array<[string, RequestInit]>).at(-1)!
    await act(async () => { root!.unmount() })
    root = undefined
    expect(last[1].signal?.aborted).toBe(true)
  })

  it('shares credential state between the native page and settings, with distinct input labels', async () => {
    const fake = fakeClientContext({ host: 'desktop', slots: 'modern', configured: true, source: 'file' })
    loadBundle().exports.apply(fake.ctx)
    await flush()
    const t = (fake.ctx as { locale: { bind(ns: string): (k: string) => string } }).locale.bind('ai4scholar')
    const entries = fake.registrations.filter((r) => ['settings.section', 'plugins.bundle.config'].includes(String(r.options.name)))
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
    await act(async () => {
      root!.render(createElement('div', {}, ...entries.map((entry, key) => createElement(entry.component as never, { ...propsFor(entry, t), key, view: 'page' } as never))))
    })
    const inputs = [...container.querySelectorAll('input')]
    expect(inputs).toHaveLength(2)
    expect(new Set(inputs.map((input) => input.id)).size).toBe(2)
    expect(inputs.every((input) => input.value === '')).toBe(true)
    expect([...container.querySelectorAll('.ai4s-key-state')].every((status) => status.textContent?.includes('Key configured'))).toBe(true)
    expect([...container.querySelectorAll('.ai4s-key-state-title')].every((status) => status.getAttribute('title') === 'Configured via credentials file')).toBe(true)
    fake.api.state.configured = false
    delete fake.api.state.source
    await act(async () => { fake.remoteHandlers['credentials/reference-updated']!('AI4SCHOLAR_API_KEY') })
    await flush()
    expect([...container.querySelectorAll('.ai4s-key-state')].every((status) => status.textContent === 'No API key configured')).toBe(true)
  })

  it('waits for late page declarations and cancels pending registrations on unload', async () => {
    const fake = fakeClientContext({ slots: 'late' })
    loadBundle().exports.apply(fake.ctx)
    expect(fake.registrations).toHaveLength(0)
    fake.declare('plugins.bundle.config')
    expect(fake.registrations).toHaveLength(1)
    fake.dispose()
    fake.declare('settings.section')
    fake.declare('plugins.row.config')
    expect(fake.registrations).toHaveLength(0)
    await flush()
  })

  it('registers a CommonJS factory under the package id and requires only platform modules', () => {
    const bundle = loadBundle()
    expect(bundle.id).toBe('dsh-ai4scholar')
    expect(bundle.required.sort()).toEqual(['react', 'react/jsx-runtime'])
    expect(bundle.exports.inject).toEqual(['slots', 'locale', 'remote'])
    expect(bundle.exports.API_KEY_REF).toBe('AI4SCHOLAR_API_KEY')
  })

  it('mounts: dictionaries, stylesheet, both credential hooks, and one settings.plugin.item card', async () => {
    const bundle = loadBundle()
    const fake = fakeClientContext()
    bundle.exports.apply(fake.ctx)
    expect(Object.keys(fake.locales)).toEqual(['ai4scholar'])
    expect(fake.locales.ai4scholar?.zh?.title).toBe('Ai4Scholar')
    expect(document.head.querySelector('style[data-plugin="dsh-ai4scholar"]')).not.toBeNull()
    // Both event names: dsh renamed this to `credentials/reference-updated` in
    // 0.1.2-alpha, and only one of the two is forwarded on any given host.
    // Subscribing to a name a host never emits is inert.
    expect(Object.keys(fake.remoteHandlers)).toEqual(['credentials/updated', 'credentials/reference-updated'])
    expect(fake.registrations.map((r) => r.options.name).sort()).toEqual(['conversation.chat.commandview', 'conversation.chat.commandview', 'settings.plugin.item', 'settings.section'])
    expect(fake.registrations.find((r) => r.options.name === 'settings.plugin.item')!.options).toMatchObject({ id: 'ai4scholar', key: 'ai4scholar', order: 100, locale: 'ai4scholar' })
    // Both identity fields, deliberately: dsh ≤rc.6 declares the slot as a
    // list (register throws without `id`), rc.7 declares it keyed by the
    // settings namespace (throws without `key`, which is how #user-report
    // "failed to apply loader entry … requires options.key" happened).
    await flush()
    expect(fake.api.calls[0]).toEqual({ method: 'describe', payload: { refs: ['AI4SCHOLAR_API_KEY'] } })

    // Unloading withdraws everything (effects), including the style tag.
    fake.dispose()
    expect(document.head.querySelector('style[data-plugin="dsh-ai4scholar"]')).toBeNull()
    expect(fake.registrations).toHaveLength(0)
    expect(Object.keys(fake.locales)).toEqual([])
  })

  it('renders the card, opens it, saves a typed key through the credentials domain, and reflects the new state', async () => {
    // The saved key is auto-tested through the Node half's balance route (same-origin fetch).
    const originalFetch = globalThis.fetch
    const balanceCalls: string[] = []
    globalThis.fetch = (async (input: string | URL | Request) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url
      if (url === '/api/ai4scholar/account') return Response.json({ ok: true, value: { available: false, status: 'signed_out' } })
      balanceCalls.push(url)
      return new Response(JSON.stringify({ ok: true, totalAvailable: 89419, permanent: 89419, memberMonthlyRemaining: 0, keyCreditsUsed: 7472 }), { status: 200, headers: { 'Content-Type': 'application/json' } })
    }) as typeof fetch
    const bundle = loadBundle()
    const fake = fakeClientContext()
    bundle.exports.apply(fake.ctx)
    await flush()
    const entry = fake.registrations.find((r) => r.options.name === 'settings.plugin.item')!
    const t = (fake.ctx as { locale: { bind(ns: string): (k: string, p?: Record<string, unknown>) => string } }).locale.bind('ai4scholar')

    container = document.createElement('ul')
    document.body.appendChild(container)
    root = createRoot(container)
    await act(async () => { root!.render(createElement(entry.component as never, propsFor(entry, t) as never)) })

    const header = container.querySelector('button[aria-expanded]') as HTMLButtonElement
    expect(header).not.toBeNull()
    expect(container.textContent).toContain('Ai4Scholar')
    expect(container.textContent).toContain('Not configured')
    expect(container.querySelector('input')).toBeNull() // collapsed

    await act(async () => { header.click() })
    await flush()
    const input = container.querySelector('input[type="password"]') as HTMLInputElement
    expect(input).not.toBeNull()
    expect(input.type).toBe('password')
    const buttons = [...container.querySelectorAll('button')].filter((b) => b !== header)
    const save = buttons.find((b) => b.textContent === 'Save')!
    const remove = buttons.find((b) => b.textContent === 'Remove')!
    expect(save.disabled).toBe(true)
    expect(remove.disabled).toBe(true)

    // Type a key (React reads the input value through its tracked setter).
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
    await act(async () => {
      setter.call(input, 'sk-user-test-123')
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
    expect(save.disabled).toBe(false)
    await act(async () => { save.click() })
    await flush()
    await flush()
    expect(fake.api.calls.filter((c) => c.method === 'set')).toEqual([{ method: 'set', payload: { ref: 'AI4SCHOLAR_API_KEY', value: 'sk-user-test-123' } }])
    expect(container.textContent).toContain('Key saved.')
    expect(container.textContent).toContain('Configured via credentials file')
    expect((container.querySelector('input[type="password"]') as HTMLInputElement).value).toBe('')
    expect(remove.disabled).toBe(false)
    // Auto-test after save: the balance route was called and its answer is shown with a refresh link.
    await flush()
    expect(balanceCalls).toEqual(['/ai4scholar/balance'])
    expect(container.textContent).toContain('✓ Key works · 89,419.00 credits available · 7,472 spent by this key')
    const refresh = [...container.querySelectorAll('button')].find((b) => b.textContent === 'Refresh')!
    await act(async () => { refresh.click() })
    await flush()
    expect(balanceCalls).toHaveLength(2)
    globalThis.fetch = originalFetch

    // A key change on another surface reaches the card through the forwarded event.
    fake.api.state.configured = false
    delete fake.api.state.source
    await act(async () => { fake.remoteHandlers['credentials/updated']!('AI4SCHOLAR_API_KEY') })
    await flush()
    expect(container.textContent).toContain('Not configured')
  })

  it('saves a key on a desktop-shaped host, where connection.api does not exist', async () => {
    // The reported failure, reproduced through the built bundle: on DSH Desktop
    // 2.0.4 (dsh 0.1.2-alpha.1) the connection handle has no `api`, so the card
    // read `undefined.credentials` and every Save showed
    // "保存失败: Cannot read properties of undefined (reading 'credentials')".
    const originalFetch = globalThis.fetch
    globalThis.fetch = (async () => new Response(JSON.stringify({ ok: true, totalAvailable: 100, permanent: 100, memberMonthlyRemaining: 0 }), { status: 200, headers: { 'Content-Type': 'application/json' } })) as typeof fetch
    const bundle = loadBundle()
    const fake = fakeClientContext({ host: 'desktop' })
    bundle.exports.apply(fake.ctx)
    await flush()

    // Positional refs, not { refs: [...] } — the alpha calling convention.
    expect(fake.api.calls[0]).toEqual({ method: 'describe', payload: ['AI4SCHOLAR_API_KEY'] })

    const entry = fake.registrations.find((r) => r.options.name === 'settings.plugin.item')!
    const t = (fake.ctx as { locale: { bind(ns: string): (k: string, p?: Record<string, unknown>) => string } }).locale.bind('ai4scholar')
    container = document.createElement('ul')
    document.body.appendChild(container)
    root = createRoot(container)
    await act(async () => { root!.render(createElement(entry.component as never, propsFor(entry, t) as never)) })

    const header = container.querySelector('button[aria-expanded]') as HTMLButtonElement
    await act(async () => { header.click() })
    await flush()
    const input = container.querySelector('input[type="password"]') as HTMLInputElement
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
    await act(async () => {
      setter.call(input, 'sk-desktop-test')
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
    const save = [...container.querySelectorAll('button')].find((b) => b.textContent === 'Save')!
    await act(async () => { save.click() })
    await flush()
    await flush()

    expect(fake.api.calls.filter((c) => c.method === 'set')).toEqual([{ method: 'set', payload: { ref: 'AI4SCHOLAR_API_KEY', value: 'sk-desktop-test' } }])
    expect(container.textContent).toContain('Key saved.')
    expect(container.textContent).toContain('Configured via credentials file')
    expect(container.textContent).not.toContain('undefined')

    // The renamed event is the one this host forwards.
    fake.api.state.configured = false
    delete fake.api.state.source
    await act(async () => { fake.remoteHandlers['credentials/reference-updated']!('AI4SCHOLAR_API_KEY') })
    await flush()
    expect(container.textContent).toContain('Not configured')
    globalThis.fetch = originalFetch
  })

  it('registers a keyed /ai4scholar command card and renders balance, error, and pending states', async () => {
    const bundle = loadBundle()
    const fake = fakeClientContext()
    // The fake slot table must know the commandview declaration too.
    ;(fake as unknown as { declare(name: string): void }).declare?.('conversation.chat.commandview')
    bundle.exports.apply(fake.ctx)
    const entry = fake.registrations.find((r) => r.options.name === 'conversation.chat.commandview' && r.options.key === 'ai4scholar')!
    expect(entry).toBeDefined()
    expect(entry.options).toMatchObject({ key: 'ai4scholar', locale: 'ai4scholar' })
    const t = (fake.ctx as { locale: { bind(ns: string): (k: string) => string } }).locale.bind('ai4scholar')
    const face = (entry.options.inject as () => Record<string, unknown>)()
    const render = async (outcome: unknown) => {
      if (root !== undefined) await act(async () => { root!.unmount() })
      container?.remove()
      container = document.createElement('div')
      document.body.appendChild(container)
      root = createRoot(container)
      const node = { kind: 'command', seq: 1, time: 0, commandId: 'c', name: 'ai4scholar', args: '', outcome }
      await act(async () => { root!.render(createElement(entry.component as never, { t, node, ...face } as never)) })
      return container.textContent ?? ''
    }
    expect(await render(null)).toContain('Checking…')
    expect(await render({ kind: 'error', text: 'AI4Scholar API key is not configured.' })).toContain('AI4Scholar API key is not configured.')
    expect(await render({ kind: 'error', text: 'HTTP 402: INSUFFICIENT_CREDITS' })).toContain('Insufficient Ai4Scholar credits.')
    expect(container!.querySelector('a[href="https://ai4scholar.net/pricing?src=dsh_ai4scholar"]')).not.toBeNull()
    expect(container!.querySelector('a[href*="apiTab=redeem"]')).not.toBeNull()
    const text = await render({ kind: 'success', text: 'Credits available: 89,419\nPermanent: 89,419\nMember monthly remaining: 0\nAPI key spent in total: 7,472\nSession spent: 0\nAPI key: configured (…33b7)' })
    expect(text).toContain('89,419')
    expect(text).toContain('credits available')
    expect(text).toContain('Spent this session')
    expect(text).toContain('Configured (…33b7)')
    expect(container!.querySelector('a[href="https://ai4scholar.net/pricing?src=dsh_ai4scholar"]')).not.toBeNull()
    expect(container!.querySelector('pre')).toBeNull()
    expect(text).not.toContain('Member monthly')
    expect(text).not.toContain('Permanent')
    await render({ kind: 'success', text: 'Credits available: 89,419\nSession spent: 5\nAPI key spent in total: 51\n默认检索来源：semantic-scholar\n默认条数：semantic-scholar 10 篇\n/ai4s-google  Google Scholar 论文\n例如：输入自然语言' })
    expect(container!.textContent).toContain('Semantic Scholar 10 篇')
    const help = container!.querySelector('details')!
    expect(help.open).toBe(false)
    expect(help.querySelector('code')?.textContent).toBe('/ai4s-google')
    await act(async () => { help.querySelector('summary')!.click() })
    expect(help.open).toBe(true)
    const other = await render({ kind: 'success', text: 'plain text from an older plugin' })
    expect(container!.querySelector('pre')?.textContent).toBe('plain text from an older plugin')
    expect(other).toContain('Ai4Scholar')
  })

  it('renders read-only when the environment supplies the key', async () => {
    const bundle = loadBundle()
    const fake = fakeClientContext({ configured: true, source: 'env', writable: false })
    bundle.exports.apply(fake.ctx)
    await flush()
    const entry = fake.registrations.find((r) => r.options.name === 'settings.plugin.item')!
    const t = (fake.ctx as { locale: { bind(ns: string): (k: string) => string } }).locale.bind('ai4scholar')
    container = document.createElement('ul')
    document.body.appendChild(container)
    root = createRoot(container)
    await act(async () => { root!.render(createElement(entry.component as never, propsFor(entry, t) as never)) })
    expect(container.textContent).toContain('Configured via environment')
    await act(async () => { (container!.querySelector('button[aria-expanded]') as HTMLButtonElement).click() })
    await flush()
    expect(container.textContent).toContain('comes from the launching environment')
    expect((container.querySelector('input') as HTMLInputElement).disabled).toBe(true)
  })
})
