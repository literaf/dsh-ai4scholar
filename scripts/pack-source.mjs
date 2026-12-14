import { copyFile, mkdir } from 'node:fs/promises'

// npm excludes pnpm-lock.yaml even when it is explicitly allowlisted.
// Keep an exact, reproducible copy beside the distributed TypeScript source.
const root = new URL('../', import.meta.url)
await mkdir(new URL('source-build/', root), { recursive: true })
await copyFile(new URL('pnpm-lock.yaml', root), new URL('source-build/pnpm-lock.yaml.txt', root))
