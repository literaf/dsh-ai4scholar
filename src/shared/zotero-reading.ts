/** Explicit user-managed tags; opening a PDF never implies it was read. */
export const READING_STATES = ['unread', 'reading', 'read'] as const
export type ReadingState = typeof READING_STATES[number]
export type ReadingFilter = ReadingState | 'all'
const statusTags = new Set(['/unread', '/reading', '/read'])
export function readingState(tags: readonly string[]): ReadingState {
  return tags.includes('/read') ? 'read' : tags.includes('/reading') ? 'reading' : 'unread'
}
export function withReadingState(tags: readonly string[], state: ReadingState): string[] {
  return [...tags.filter(tag => !statusTags.has(tag)), `/${state}`]
}
