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
  title: string
  filename?: string
  contentType?: string
  isPdf: boolean
}

export interface ZoteroItemDetail extends ZoteroItemSummary {
  url?: string
  collections: string[]
  attachments: ZoteroAttachment[]
  notes: number
}

export interface ZoteroItemsResult {
  items: ZoteroItemSummary[]
  total: number
  offset: number
  limit: number
}

export type ZoteroResponse<T> =
  | { ok: true; value: T }
  | { ok: false; code: string; error: string }
