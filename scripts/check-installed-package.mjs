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
await ctx.plugin(SystemPrompt, {})
await ctx.plugin(ToolRuntime, {})
const fiber = await ctx.plugin(plugin, {})
try {
  const names = ctx.tools.schemas().map(({ name }) => name)
  assert.ok(names.includes('search_semantic'), 'Paper search was not registered.')
  assert.ok(names.includes('ai4s_zotero_read'), 'Zotero reading was not registered.')
} finally {
  await fiber.dispose()
}
assert.equal(ctx.tools.schemas().length, 0)
console.log(`Installed AI4Scholar registered and unloaded its tools on ${process.version}.`)
