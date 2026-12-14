import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const installDir = process.argv[2]
assert.ok(installDir, 'Pass the isolated installation directory.')
const installed = createRequire(resolve(installDir, 'package.json'))
const pluginPath = installed.resolve('dsh-ai4scholar')

// Use the SDK peers resolved for the packed plugin.
const pluginRequire = createRequire(pluginPath)
const importPeer = (name) => import(pathToFileURL(pluginRequire.resolve(name)).href)
const plugin = await import(pathToFileURL(pluginPath).href)
const { Context } = await importPeer('@deepseek-ai/cordis')
const { SystemPrompt } = await importPeer('@deepseek-ai/dsh-system-prompt')
const { ToolRuntime } = await importPeer('@deepseek-ai/dsh-tools')

const ctx = new Context()
const usesRootRegistry = typeof ToolRuntime.prototype.setRoot === 'function'
if (usesRootRegistry) {
  // Harness 0.3's prompt service registers its per-session projection at startup.
  const { SessionDataService } = await importPeer('@deepseek-ai/dsh-session-data')
  const { SessionProjectionRegistry } = await importPeer('@deepseek-ai/dsh-session-projection')
  await ctx.plugin(SessionDataService, {})
  await ctx.plugin(SessionProjectionRegistry, {})
}
await ctx.plugin(SystemPrompt, {})
await ctx.plugin(ToolRuntime, {})
if (usesRootRegistry) {
  const { NativeToolRegistry } = await importPeer('@deepseek-ai/dsh-tools/pipeline')
  ctx.tools.setRoot(new NativeToolRegistry())
}
const tools = () => usesRootRegistry ? ctx.tools.getAll() : ctx.tools.schemas()
const fiber = await ctx.plugin(plugin, {})
try {
  const names = tools().map(({ name }) => name)
  assert.ok(names.includes('search_semantic'), 'Paper search was not registered.')
  assert.ok(names.includes('ai4s_zotero_read'), 'Zotero reading was not registered.')
  const assembly = await ctx.systemPrompt.assemble()
  assert.ok(assembly.tools.some(({ name }) => name === 'search_semantic'))
  assert.ok(assembly.sections.some(({ name }) => name === 'tool:ai4scholar'))
} finally {
  await fiber.dispose()
}
assert.equal(tools().length, 0)
console.log(`Installed AI4Scholar registered and unloaded its tools on ${process.version}.`)
