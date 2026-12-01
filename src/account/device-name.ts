// Shared Ai4Scholar account module. AGPL-3.0-only.
import { hostname, platform } from 'node:os'

/** Name the host running DSH; it may be different from the browser's computer. */
export function accountDeviceName(system: string = platform(), name = hostname()): string {
  const os = ({ darwin: 'macOS', win32: 'Windows', linux: 'Linux', freebsd: 'FreeBSD' } as Record<string, string>)[system]
  const host = name.trim().replace(/\.local\.?$/i, '')
  const meaningful = host && !/^(bogon|localhost|localhost\.localdomain|unknown|127\.0\.0\.1|::1)$/i.test(host)
  return ['DSH', os, meaningful ? host : undefined].filter(Boolean).join(' · ').slice(0, 80)
}
