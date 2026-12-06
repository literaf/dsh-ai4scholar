/** Paper identity and reading actions precede secondary metadata and editing. */
export const LIBRARY_DETAIL_CSS = `
.ai4s-zotero .ai4s-zotero-detail{scrollbar-width:thin;overscroll-behavior:contain}
.ai4s-zotero .ai4s-zotero-detail h2{margin:0 0 10px;font-size:18px;line-height:1.5;font-weight:550;overflow-wrap:anywhere}
.ai4s-zotero .ai4s-zotero-detail h3{display:flex;align-items:center;gap:7px;margin:0 0 10px;color:var(--wb-muted);font-size:12px;font-weight:500;line-height:1.6;letter-spacing:0;text-transform:none}
.ai4s-zotero .ai4s-zotero-detail h3 small{font-size:11px;font-weight:400}
.ai4s-zotero-authors{margin:0 0 5px;font-size:13px;line-height:1.7;overflow-wrap:anywhere}
.ai4s-zotero .ai4s-zotero-detail-meta{margin:0 0 16px;color:var(--wb-muted);font-size:12px;line-height:1.7;overflow-wrap:anywhere}
.ai4s-zotero .ai4s-zotero-detail-actions{display:flex;align-items:center;gap:7px;flex-wrap:wrap;margin:0}
.ai4s-zotero .ai4s-zotero-detail-actions button{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:32px;padding:6px 10px;border:1px solid var(--wb-border);border-radius:7px;background:transparent;color:var(--wb-text);font:inherit;font-size:12px;line-height:1.4;white-space:normal;cursor:pointer}
.ai4s-zotero .ai4s-zotero-detail-actions button:first-child{background:transparent;border-color:var(--wb-border);color:var(--wb-text)}
.ai4s-zotero .ai4s-zotero-detail-actions button.ai4s-zotero-read-action{background:var(--wb-text);border-color:var(--wb-text);color:var(--wb-bg);font-weight:550}
.ai4s-zotero-detail-actions button>svg{flex:none}
.ai4s-zotero-detail-actions button:disabled{opacity:.5;cursor:wait}
.ai4s-zotero .ai4s-zotero-detail-secondary{display:flex;align-items:center;gap:7px 14px;flex-wrap:wrap;margin:12px 0 0}
.ai4s-zotero .ai4s-zotero-detail-secondary button{display:inline-flex;align-items:center;gap:5px;min-height:24px;padding:0;border:0;background:transparent;color:var(--wb-muted);font:inherit;font-size:11px;line-height:1.5;cursor:pointer}
.ai4s-zotero .ai4s-zotero-detail-secondary button:hover{color:var(--wb-text)}
.ai4s-zotero .ai4s-zotero-detail-body>section{margin-top:24px;padding-top:20px;border-top:1px solid var(--wb-rule)}
.ai4s-zotero .ai4s-zotero-detail-body>.ai4s-zotero-ask{margin-top:10px;padding:10px;border:1px solid var(--wb-border);border-radius:8px;background:var(--wb-panel)}
.ai4s-zotero-ask-actions{display:flex;flex-wrap:wrap;gap:6px}
.ai4s-zotero-ask-actions button{min-height:30px;text-align:left;white-space:normal}
.ai4s-zotero .ai4s-zotero-abstract{margin:0 0 8px;font-size:13px;line-height:1.85;white-space:pre-wrap;overflow-wrap:anywhere}
.ai4s-zotero-info{display:grid;grid-template-columns:50px minmax(0,1fr);gap:8px 10px;margin:0;font-size:12px;line-height:1.7}
.ai4s-zotero-info dt{color:var(--wb-muted)}
.ai4s-zotero-info dd{margin:0;min-width:0;overflow-wrap:anywhere}
.ai4s-zotero-info a{color:inherit;text-decoration:none}
.ai4s-zotero-info a:hover{text-decoration:underline;text-underline-offset:3px}
.ai4s-zotero-info a svg{display:inline-block;width:12px;height:12px;margin-left:5px;vertical-align:middle;color:var(--wb-muted)}
.ai4s-zotero .ai4s-zotero-attachments{margin:0;padding:0;list-style:none}
.ai4s-zotero .ai4s-zotero-attachments li{margin:5px 0;padding:0;border:0;border-radius:7px;background:var(--wb-panel)}
.ai4s-zotero .ai4s-zotero-attachment-button{display:flex;align-items:center;gap:10px;width:100%;min-width:0;min-height:40px;padding:7px 10px;border:1px solid transparent;border-radius:7px;background:transparent;color:var(--wb-text);font-size:12px;text-align:left;cursor:pointer}
.ai4s-zotero .ai4s-zotero-attachment-button:hover{border-color:var(--wb-border);background:var(--wb-hover)}
.ai4s-zotero .ai4s-zotero-attachment-button>span.is-pdf{flex:none;padding:4px 5px;border-radius:4px;background:var(--ws-accent-soft,var(--wb-hover));color:var(--ws-accent,var(--wb-text));font-size:9px;font-weight:600}
.ai4s-zotero .ai4s-zotero-attachment-button>span:nth-child(2){flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ai4s-zotero-attachment-button>svg{flex:none;width:13px;height:13px;color:var(--wb-muted)}
.ai4s-zotero-chip-list{display:flex;align-items:center;flex-wrap:wrap;gap:6px}
.ai4s-zotero-chip-list>span:not(.ai4s-zotero-muted),.ai4s-zotero-chip-list>button{display:inline-flex;align-items:center;gap:5px;max-width:100%;padding:3px 7px;border:1px solid var(--wb-border);border-radius:5px;background:transparent;color:var(--wb-muted);font:inherit;font-size:11px;line-height:1.5;overflow-wrap:anywhere;text-align:left}
.ai4s-zotero-chip-list>button{cursor:pointer}
.ai4s-zotero-chip-list>button:hover{background:var(--wb-hover);color:var(--wb-text)}
.ai4s-zotero-chip-list svg{flex:none}
.ai4s-zotero-edit-section{margin-top:8px}
.ai4s-zotero-edit-section>summary{width:fit-content;color:var(--wb-muted);font-size:11px;cursor:pointer;padding:3px 0}
.ai4s-zotero-edit-section[open]>summary{margin-bottom:7px}
.ai4s-zotero-edit-section>.ai4s-zotero-secondary-action{margin-top:8px}
.ai4s-zotero-note-section{margin-top:18px;padding-top:16px;border-top:1px solid var(--wb-rule)}
.ai4s-zotero-note-section>summary{cursor:pointer;color:var(--wb-muted);font-size:12px;line-height:1.7}
.ai4s-zotero-note-section[open]>summary{margin-bottom:12px}
.ai4s-zotero .ai4s-zotero-reader{display:flex;flex-direction:column;gap:0;padding:16px 20px;overflow:auto}
.ai4s-zotero .ai4s-zotero-reader-head{flex:none;display:flex;flex-direction:column;align-items:stretch;gap:12px;margin:0 0 14px}
.ai4s-zotero .ai4s-zotero-reader-head h2{font-size:16px;line-height:1.5;margin:0;overflow-wrap:anywhere}
.ai4s-zotero-reader-controls{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.ai4s-zotero .ai4s-zotero-reader-controls select{flex:1;min-width:120px;max-width:100%;font-size:12px}
.ai4s-zotero-reader-controls button{display:inline-flex;align-items:center;gap:6px;min-height:30px}
.ai4s-zotero .ai4s-zotero-reader-pdf{flex:none;min-height:360px;height:65vh;margin-bottom:12px;border-radius:6px;border:1px solid var(--wb-border)}
.ai4s-zotero-excerpt-tabs{display:flex;gap:18px;flex:none;border-bottom:1px solid var(--wb-rule)}
.ai4s-zotero-excerpt-tabs button{display:inline-flex;align-items:center;gap:6px;padding:9px 0;border:0;border-bottom:2px solid transparent;background:transparent;color:var(--wb-muted);font:inherit;font-size:12px;cursor:pointer}
.ai4s-zotero-excerpt-tabs button[aria-current=page]{border-bottom-color:var(--ws-accent,var(--wb-text));color:var(--wb-text)}
.ai4s-zotero-excerpt-tabs small{font-size:10px;font-variant-numeric:tabular-nums}
.ai4s-zotero .ai4s-zotero-reader-section{flex:1;min-height:0;margin:0;padding:16px 0;border:0;border-radius:0;background:transparent}
.ai4s-zotero .ai4s-zotero-fulltext{max-height:none;margin:16px 0 0;padding:0;border:0;border-radius:0;background:transparent;font:13px/1.85 var(--dsw-font-family,system-ui,sans-serif);overflow-wrap:anywhere}
.ai4s-zotero-excerpt-empty{padding:30px 0;text-align:center;font-size:13px}
.ai4s-reading-badge{display:inline-block;width:fit-content;margin-top:4px;font-size:10px;line-height:1.5;color:var(--wb-muted)}
.ai4s-reading-badge[data-reading=reading]{color:var(--ws-accent,var(--wb-text))}
.ai4s-reading-badge[data-reading=read]::before{content:'✓ ';}
.ai4s-reading-badge[data-reading=reading]::before{content:'◐ ';}
.ai4s-reading-control{display:flex;align-items:center;gap:8px;font-size:12px;color:var(--wb-muted)}
.ai4s-zotero select.ai4s-reading-filter{flex:none;height:26px;padding:0 6px!important;color:var(--wb-muted)!important}
.ai4s-zotero select.ai4s-reading-filter,.ai4s-zotero .ai4s-reading-control select{width:auto;min-width:0;padding:4px 8px;font:inherit;font-size:12px;border:1px solid var(--wb-border);border-radius:6px;background:var(--wb-panel);color:var(--wb-text)}
/* Keep the underlying library at its original width and scroll position. */
.ai4s-zotero{position:relative;isolation:isolate}
.ai4s-zotero-content{display:flex;flex-direction:column;flex:1;min-width:0;min-height:0;overflow:hidden}
.ai4s-zotero-detail-backdrop{position:absolute;inset:0;z-index:4;display:flex;align-items:center;justify-content:center;box-sizing:border-box;padding:24px;background:#0005;backdrop-filter:blur(2px)}
.ai4s-zotero .ai4s-zotero-detail-backdrop .ai4s-zotero-detail{position:relative;inset:auto;display:flex;flex-direction:column;box-sizing:border-box;width:100%;max-width:780px;max-height:100%;min-height:0;margin:0;padding:0;overflow:hidden;border:1px solid var(--wb-border);border-radius:14px;background:var(--wb-bg);box-shadow:0 20px 64px #0004;animation:ai4s-detail-enter 160ms ease-out}
.ai4s-zotero .ai4s-zotero-detail-backdrop .ai4s-zotero-detail-head{position:static;flex:none;margin:0;padding:12px 18px 12px 24px;background:var(--wb-bg)}
.ai4s-zotero .ai4s-zotero-detail-close{width:32px;height:32px}
.ai4s-zotero-detail-body{min-height:0;overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-gutter:stable;padding:24px 28px 28px}
.ai4s-zotero .ai4s-zotero-detail-body h2{font-size:22px;line-height:1.45;margin-bottom:14px;text-wrap:pretty}
.ai4s-zotero-detail-body .ai4s-zotero-authors{font-size:14px}
.ai4s-zotero .ai4s-zotero-detail-body .ai4s-zotero-detail-meta{font-size:13px;margin-bottom:20px}
.ai4s-zotero .ai4s-zotero-detail-body .ai4s-zotero-abstract{font-size:14px;line-height:1.9;white-space:pre-line}
.ai4s-zotero-detail-body .ai4s-zotero-info{font-size:13px}
.ai4s-zotero-detail-body>.ai4s-zotero-write-message,.ai4s-zotero-detail-body>.ai4s-zotero-inline-error{margin:0 0 16px}
.ai4s-zotero-metadata-strip,.ai4s-zotero-detail-resources{display:flex;align-items:center;flex-wrap:wrap;gap:8px 14px;min-width:0}
.ai4s-zotero-metadata-strip{margin:-8px 0 18px}
.ai4s-zotero-detail-resources{margin-top:12px}
.ai4s-zotero-compact-disclosure{min-width:0;max-width:100%;font-size:12px;color:var(--wb-muted)}
.ai4s-zotero-compact-disclosure>summary{display:flex;align-items:center;gap:6px;max-width:100%;min-height:28px;cursor:pointer;list-style:none}
.ai4s-zotero-compact-disclosure>summary::-webkit-details-marker{display:none}
.ai4s-zotero-compact-disclosure>summary::after{content:'⌄';flex:none;margin-left:2px}
.ai4s-zotero-compact-disclosure[open]>summary::after{transform:rotate(180deg)}
.ai4s-zotero-compact-disclosure>summary svg{width:14px;height:14px;flex:none}
.ai4s-zotero-meta-preview{max-width:260px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ai4s-zotero-meta-count{font-variant-numeric:tabular-nums}
.ai4s-zotero-compact-disclosure[open]{flex-basis:100%}
.ai4s-zotero-compact-content{padding:10px 12px;margin:4px 0 6px;border:1px solid var(--wb-border);border-radius:7px;background:var(--wb-panel);color:var(--wb-text)}
.ai4s-zotero-detail-resources>a{display:inline-flex;align-items:center;gap:4px;color:var(--wb-muted);font-size:12px;text-decoration:none}
.ai4s-zotero-detail-resources>a:hover{text-decoration:underline}
.ai4s-zotero-detail-resources>a>svg{width:12px;height:12px}
.ai4s-zotero .ai4s-zotero-detail-resources>.ai4s-zotero-link-button{font-size:12px;color:var(--wb-muted);padding:0;min-height:28px}
@container ai4s-library (max-width:600px){
  .ai4s-zotero-detail-backdrop{padding:8px}
  .ai4s-zotero .ai4s-zotero-detail-backdrop .ai4s-zotero-detail{border-radius:10px}
  .ai4s-zotero .ai4s-zotero-detail-backdrop .ai4s-zotero-detail-head{padding:8px 12px 8px 18px}
  .ai4s-zotero-detail-body{padding:18px}
  .ai4s-zotero .ai4s-zotero-detail-body h2{font-size:20px}
}
@keyframes ai4s-detail-enter{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}
@media(prefers-reduced-motion:reduce){.ai4s-zotero .ai4s-zotero-detail-backdrop .ai4s-zotero-detail{animation:none}}
`
