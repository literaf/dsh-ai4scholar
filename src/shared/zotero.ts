/** Contract for the standalone Zotero workbench owned by AI4Scholar. */
export const ZOTERO_ROUTE = '/api/ai4scholar/zotero'
export const ZOTERO_TAB_ID = 'dsh-ai4scholar-zotero-library'
export const ZOTERO_TAB_KIND = 'ai4scholar-zotero-library'
export const ZOTERO_DEFAULT_BASE_URL = 'http://127.0.0.1:23119/api'

export function zoteroFileUrl(key: string): string {
  return `${ZOTERO_ROUTE}?action=file&key=${encodeURIComponent(key)}`
}

export interface ZoteroStatus {
  connected: boolean
  apiVersion?: string
  zoteroVersion?: string
  serverId?: string
  writeAuthorized?: boolean
  /** The write key came from "Always Allow" and is kept in DSH's credential store. */
  writeRemembered?: boolean
  /**
   * Why Zotero is unreachable: `not-running` (nothing answers on the port),
   * `api-disabled` (Zotero 7+ with "allow other applications" off) or
   * `unsupported` (an older Zotero without the local API).
   */
  reason?: 'not-running' | 'api-disabled' | 'unsupported' | 'error'
  message?: string
}

export interface ZoteroCollection {
  key: string
  name: string
  parentKey?: string
  itemCount: number
}

export interface ZoteroItemSummary {
  key: string
  version?: number
  title: string
  creators: string[]
  year?: string
  itemType: string
  venue?: string
  doi?: string
  abstract?: string
  tags: string[]
  childCount: number
  hasPdf: boolean
}

export interface ZoteroAttachment {
  key: string
  version?: number
  title: string
  filename?: string
  contentType?: string
  isPdf: boolean
}

export interface ZoteroNote {
  key: string
  version?: number
  title: string
  note: string
  parentItem?: string
  tags: string[]
}

export interface ZoteroAnnotation {
  key: string
  version?: number
  attachmentKey: string
  type: string
  text: string
  comment: string
  color: string
  pageLabel: string
  sortIndex: string
  position?: { pageIndex: number; rects: number[][] }
}

export interface ZoteroFulltext {
  attachmentKey: string
  content: string
  indexedPages?: number
  indexedChars?: number
}

export interface ZoteroItemDetail extends ZoteroItemSummary {
  url?: string
  collections: string[]
  attachments: ZoteroAttachment[]
  notes: ZoteroNote[]
  annotations: ZoteroAnnotation[]
  fulltext?: ZoteroFulltext
  warnings?: string[]
}

export interface ZoteroItemsResult {
  items: ZoteroItemSummary[]
  total: number
  offset: number
  limit: number
}

export interface ZoteroPaperMatch {
  items: Array<{ key: string; title: string }>
}

export interface ZoteroSaveResult {
  kind: 'created' | 'existing'
  key: string
}

export type ZoteroResponse<T> =
  | { ok: true; value: T }
  | { ok: false; code: string; error: string }
