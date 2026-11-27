// Each published plugin is self-contained; no dependency on another installed plugin.
import { readdir, readFile, mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { resolve, dirname } from 'node:path'
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const source = resolve(root, 'src/account')
const check = process.argv.includes('--check')
for (const name of ['dsh-plotfig', 'dsh-fulltext']) {
  const target = resolve(root, '..', name, 'src/account')
  if (!check) await mkdir(target, { recursive: true })
  for (const file of await readdir(source)) {
    const data = await readFile(resolve(source, file))
    if (check) {
      if (!data.equals(await readFile(resolve(target, file)))) throw new Error(`${name}/src/account/${file} differs from canonical source`)
    } else await writeFile(resolve(target, file), data)
  }
}
console.log(check ? 'Shared account modules match.' : 'Shared account modules synced.')
