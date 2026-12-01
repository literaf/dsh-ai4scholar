/** The host owns the tab bar; conversation panels use the remaining space. */
export const CONVERSATION_PANEL_CSS = `
.ai4s-wb.ai4s-conversation-panel{height:100%;min-height:0;padding:0;overflow:hidden;isolation:isolate;font-family:var(--dsw-font-family,var(--dsh-font-family-content,system-ui,sans-serif));-webkit-font-smoothing:antialiased}
.ai4s-conversation-panel .ai4s-zotero{flex:1;min-height:0}
.ai4s-conversation-panel .ai4s-zotero-head{flex:none;min-height:38px;padding:5px 14px;gap:8px;background:var(--wb-bg)}
.ai4s-zotero-compact-brand{color:var(--wb-muted);font-size:12px;font-weight:550}
.ai4s-conversation-panel .ai4s-zotero-status{font-size:11px}
.ai4s-conversation-panel .ai4s-zotero-head-actions{gap:8px;flex-wrap:wrap;justify-content:flex-end}
.ai4s-conversation-panel .ai4s-zotero-authorize{font-size:11px;border-color:var(--wb-border);color:var(--wb-muted);background:transparent}
.ai4s-conversation-panel .ai4s-zotero-authorized{font-size:11px;color:var(--wb-muted)}
.ai4s-conversation-panel .ai4s-zotero-refresh{display:grid;place-items:center;border:0}
.ai4s-conversation-panel .ai4s-zotero-tabs{flex:none;gap:4px;min-height:44px;padding:5px 12px;background:var(--wb-bg)}
.ai4s-conversation-panel .ai4s-zotero-tabs button{min-height:30px;padding:5px 12px;font-size:12px}
.ai4s-conversation-panel .ai4s-zotero-tabs button.is-selected{background:var(--wb-panel);color:var(--wb-text);font-weight:550}
.ai4s-conversation-panel .ai4s-zotero-tabs small{background:var(--wb-hover);color:var(--wb-muted);font-size:10px}
.ai4s-conversation-panel .ai4s-zotero-workspace,.ai4s-conversation-panel .ai4s-zotero-workspace.has-detail{grid-template-columns:minmax(0,1fr)}
.ai4s-conversation-panel .ai4s-zotero-workspace>[hidden]{display:none}
.ai4s-conversation-panel .ai4s-zotero-collections{border:0;padding:12px 12px 0}
.ai4s-conversation-panel .ai4s-zotero-section-title{justify-content:flex-start;font-size:12px;gap:8px}
.ai4s-conversation-panel .ai4s-zotero-collection{font-size:12px;grid-template-columns:16px minmax(0,1fr) auto;gap:7px}
.ai4s-conversation-panel .ai4s-zotero-collection-footer{margin:0 -12px;padding:8px 12px}
.ai4s-conversation-panel .ai4s-zotero-collections-close{display:grid;place-items:center;width:26px;height:26px;margin-left:-4px;padding:0;border:0;border-radius:5px;background:transparent;color:var(--wb-muted)}
.ai4s-conversation-panel .ai4s-zotero-collections-close:hover{background:var(--wb-hover);color:var(--wb-text)}
.ai4s-conversation-panel .ai4s-zotero-browse-head{gap:8px;padding:10px 14px 8px}
.ai4s-zotero-collections-trigger{display:inline-flex;align-items:center;justify-content:center;gap:5px;flex:none;min-height:28px;padding:3px 7px;border:1px solid var(--wb-border);border-radius:6px;background:var(--wb-bg);color:var(--wb-muted);font:inherit;font-size:11px}
.ai4s-zotero-collections-trigger:hover{background:var(--wb-hover);color:var(--wb-text)}
.ai4s-conversation-panel .ai4s-zotero-search{margin-left:14px;margin-right:14px}
.ai4s-conversation-panel .ai4s-zotero-badge{background:var(--wb-panel);color:var(--wb-muted)}
.ai4s-conversation-panel .ai4s-zotero-item-title{font-size:13px;font-weight:550}
.ai4s-conversation-panel .ai4s-zotero-detail{position:relative;inset:auto;width:auto;min-height:0;border:0;box-shadow:none;background:var(--wb-bg)}
.ai4s-conversation-panel .ai4s-zotero-detail h2{font-size:17px;line-height:1.5;font-weight:550}
.ai4s-conversation-panel .ai4s-zotero-detail h3{font-size:12px;line-height:1.6;text-transform:none;letter-spacing:0}
.ai4s-conversation-panel .ai4s-zotero-detail-meta,.ai4s-conversation-panel .ai4s-zotero-doi,.ai4s-conversation-panel .ai4s-zotero-muted{font-size:12px;line-height:1.6;overflow-wrap:anywhere}
.ai4s-conversation-panel .ai4s-zotero-abstract{font-size:13px;line-height:1.8}
.ai4s-conversation-panel .ai4s-zotero-detail-actions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}
.ai4s-conversation-panel .ai4s-zotero-detail-actions button{min-height:30px;font-size:11px;white-space:normal}
.ai4s-conversation-panel .ai4s-zotero-detail-actions button:first-child{border-color:var(--wb-border);background:var(--wb-panel);color:var(--wb-text)}
.ai4s-conversation-panel .ai4s-zotero-primary-action{border-color:var(--wb-text);background:var(--wb-text);color:var(--wb-bg);font-size:12px}
.ai4s-conversation-panel .ai4s-zotero-secondary-action{border-color:var(--wb-border);background:var(--wb-bg);color:var(--wb-text);font-size:12px}
.ai4s-conversation-panel .ai4s-zotero-link-button{font-size:12px;line-height:1.6;color:var(--ws-accent)}
.ai4s-conversation-panel .ai4s-zotero-inline-input,.ai4s-conversation-panel .ai4s-zotero-note-form textarea,.ai4s-conversation-panel .ai4s-zotero-collection-checks label{font-size:12px;line-height:1.6}
.ai4s-zotero-reader-empty{flex:1;flex-direction:column;gap:14px;padding:32px;line-height:1.7}
.ai4s-zotero-reader-empty>svg{width:28px;height:28px;opacity:.6}
.ai4s-zotero-reader-empty>p{max-width:300px}
.ai4s-zotero-reader-empty>button{min-height:32px}
.ai4s-conversation-panel .ai4s-zotero-reader,.ai4s-conversation-panel .ai4s-zotero-sets{padding:16px}
.ai4s-conversation-panel .ai4s-zotero-reader-head{flex-direction:column;gap:10px}
.ai4s-conversation-panel .ai4s-zotero-reader-head>div{min-width:0}
.ai4s-conversation-panel .ai4s-zotero-reader-head h2{font-size:16px;line-height:1.5;overflow-wrap:anywhere}
.ai4s-conversation-panel .ai4s-zotero-reader-head select{width:100%;max-width:100%;font-size:12px}
.ai4s-conversation-panel .ai4s-zotero-reader-pdf{height:clamp(320px,55vh,700px);border-color:var(--wb-border);border-radius:8px}
.ai4s-conversation-panel .ai4s-zotero-reader-section{padding-top:14px;border-top:1px solid var(--wb-rule)}
.ai4s-conversation-panel .ai4s-zotero-reader-section h3{font-size:12px}
.ai4s-conversation-panel .ai4s-zotero-fulltext{font-size:12px;line-height:1.7}
.ai4s-conversation-panel .ai4s-zotero-create-set input{min-width:0;font-size:12px}
.ai4s-conversation-panel .ai4s-zotero-create-set button{flex:none;font-size:12px}
.ai4s-conversation-panel .ai4s-zotero-set-row{font-size:12px}
.ai4s-conversation-panel .ai4s-zotero-set-row small{font-size:11px}
.ai4s-conversation-panel .ai4s-zotero-set-row.is-selected{background:var(--ws-accent-soft);border-color:var(--ws-accent)}
.ai4s-conversation-panel .ai4s-zotero-set-detail>header{flex-direction:column}
.ai4s-conversation-panel .ai4s-zotero-evidence-list strong{font-size:13px}
.ai4s-conversation-panel .ai4s-zotero-evidence-list p{font-size:12px;line-height:1.7}
.ai4s-conversation-panel .ai4s-assistant{flex:1;height:100%;min-height:0;gap:0;padding:0;background:var(--wb-bg)}
.ai4s-conversation-panel .ai4s-assistant-head{flex:none;min-height:52px;align-items:center;flex-wrap:wrap;gap:6px 12px;padding:12px 16px;border-bottom:1px solid var(--wb-rule)}
.ai4s-conversation-panel .ai4s-assistant-title small,.ai4s-conversation-panel .ai4s-assistant-icon{display:none}
.ai4s-conversation-panel .ai4s-assistant-title h1{font-size:14px;font-weight:550}
.ai4s-conversation-panel .ai4s-assistant-model{padding:2px 0;border:0;background:none;color:var(--wb-muted);font-size:11px}
.ai4s-conversation-panel .ai4s-assistant-body{flex:1;min-height:0;overflow:auto;padding:16px;display:flex;flex-direction:column;gap:18px}
.ai4s-conversation-panel .ai4s-assistant-context{margin:0;padding:12px;background:var(--wb-panel);border-color:var(--wb-rule)}
.ai4s-conversation-panel .ai4s-assistant-context strong{font-size:13px;line-height:1.6}
.ai4s-conversation-panel .ai4s-assistant-suggestions{gap:8px}
.ai4s-conversation-panel .ai4s-assistant-suggestions button{min-height:38px;padding:9px 11px;border-color:var(--wb-border);border-radius:8px;background:transparent;color:var(--wb-text);font-size:12px;line-height:1.6;text-align:left}
.ai4s-conversation-panel .ai4s-assistant-suggestions button:hover{background:var(--wb-panel)}
.ai4s-conversation-panel .ai4s-assistant-compose{flex:none;margin:0 16px;padding:8px;border:1px solid var(--wb-border);border-radius:10px;background:var(--wb-bg)}
.ai4s-conversation-panel .ai4s-assistant-compose textarea{min-height:100px;max-height:200px;font:inherit;font-size:13px;line-height:1.7;resize:vertical}
.ai4s-conversation-panel .ai4s-assistant-compose-foot .ai4s-wb-primary{min-height:32px;background:var(--wb-text);border-color:var(--wb-text);color:var(--wb-bg);font-size:12px}
.ai4s-conversation-panel .ai4s-assistant-receipt{flex:none;min-height:28px;padding:5px 16px;font-size:11px}
@container ai4s-library (max-width:360px){
  .ai4s-conversation-panel .ai4s-zotero-collections-trigger span{display:none}
  .ai4s-conversation-panel .ai4s-zotero-head{padding-left:12px;padding-right:12px}
  .ai4s-conversation-panel .ai4s-zotero-head-actions{gap:5px}
}
`
