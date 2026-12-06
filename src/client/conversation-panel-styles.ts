/** Fit the conversation's actual pane width, including host split panes. */
export const CONVERSATION_PANEL_CSS = `
.ai4s-wb.ai4s-conversation-panel{height:100%;min-height:0;padding:0;overflow:hidden;isolation:isolate;font-family:var(--dsw-font-family,var(--dsh-font-family-content,system-ui,sans-serif));-webkit-font-smoothing:antialiased}
.ai4s-conversation-panel .ai4s-zotero{flex:1;min-height:0}
.ai4s-conversation-panel .ai4s-zotero-head{flex:none;min-height:46px;padding:4px 12px;gap:8px;background:var(--wb-bg)}
.ai4s-conversation-panel .ai4s-zotero-status{font-size:11px}
.ai4s-conversation-panel .ai4s-zotero-head-actions{flex:none;gap:10px;margin-left:auto}
.ai4s-conversation-panel .ai4s-zotero-refresh{display:grid;place-items:center;border:0}
.ai4s-conversation-panel .ai4s-zotero-tabs{flex:none;gap:4px;min-height:36px;padding:0;border:0;background:transparent}
.ai4s-conversation-panel .ai4s-zotero-tabs button{min-height:30px;padding:5px 10px;font-size:12px}
.ai4s-conversation-panel .ai4s-zotero-tabs button.is-selected{background:var(--wb-hover);color:var(--wb-text);font-weight:550}
.ai4s-conversation-panel .ai4s-zotero-tabs small{background:var(--wb-panel);color:var(--wb-muted);font-size:10px}
.ai4s-conversation-panel .ai4s-zotero .ai4s-zotero-workspace{grid-template-columns:minmax(0,1fr)}
.ai4s-conversation-panel .ai4s-zotero[data-columns="2"] .ai4s-zotero-workspace{grid-template-columns:210px minmax(0,1fr)}
.ai4s-conversation-panel .ai4s-zotero .ai4s-zotero-workspace.choosing-collection{grid-template-columns:minmax(0,1fr)}
.ai4s-conversation-panel .ai4s-zotero-workspace>[hidden]{display:none}
.ai4s-conversation-panel .ai4s-zotero-collections{border:0;padding:12px 12px 0}
.ai4s-conversation-panel .ai4s-zotero[data-columns="2"] .ai4s-zotero-collections{border-right:1px solid var(--wb-rule);padding:12px 8px 0}
.ai4s-conversation-panel .ai4s-zotero-section-title{justify-content:flex-start;font-size:12px;gap:8px}
.ai4s-conversation-panel .ai4s-zotero-collection{font-size:12px;grid-template-columns:16px minmax(0,1fr) auto;gap:7px}
.ai4s-conversation-panel .ai4s-zotero-collection-footer{margin:0 -12px;padding:8px 12px}
.ai4s-conversation-panel .ai4s-zotero-collections-close{display:grid;place-items:center;width:26px;height:26px;margin-left:-4px;padding:0;border:0;border-radius:5px;background:transparent;color:var(--wb-muted)}
.ai4s-conversation-panel .ai4s-zotero-collections-close:hover{background:var(--wb-hover);color:var(--wb-text)}
.ai4s-conversation-panel .ai4s-zotero-browse-head{gap:8px;padding:12px 14px 8px}
.ai4s-zotero-collections-trigger{display:inline-flex;align-items:center;justify-content:center;gap:5px;flex:none;min-height:28px;padding:3px 7px;border:1px solid var(--wb-border);border-radius:6px;background:var(--wb-bg);color:var(--wb-muted);font:inherit;font-size:11px}
.ai4s-zotero-collections-trigger:hover{background:var(--wb-hover);color:var(--wb-text)}
.ai4s-conversation-panel .ai4s-zotero-search{margin-left:14px;margin-right:14px}
.ai4s-conversation-panel .ai4s-zotero-search input{height:34px}
.ai4s-conversation-panel .ai4s-zotero-badge{background:var(--wb-panel);color:var(--wb-muted)}
.ai4s-conversation-panel .ai4s-zotero-item-title{font-size:13px;font-weight:500}
.ai4s-conversation-panel .ai4s-zotero-muted{font-size:12px;line-height:1.6;overflow-wrap:anywhere}
.ai4s-conversation-panel .ai4s-zotero-primary-action{border-color:var(--wb-text);background:var(--wb-text);color:var(--wb-bg);font-size:12px}
.ai4s-conversation-panel .ai4s-zotero-secondary-action{border-color:var(--wb-border);background:var(--wb-bg);color:var(--wb-text);font-size:12px}
.ai4s-conversation-panel .ai4s-zotero-link-button{font-size:12px;line-height:1.6;color:var(--ws-accent)}
.ai4s-conversation-panel .ai4s-zotero-inline-input,.ai4s-conversation-panel .ai4s-zotero-note-form textarea,.ai4s-conversation-panel .ai4s-zotero-collection-checks label{font-size:12px;line-height:1.6}
.ai4s-zotero-reader-empty{flex:1;flex-direction:column;gap:14px;padding:32px;line-height:1.7}
.ai4s-zotero-reader-empty>svg{width:28px;height:28px;opacity:.6}
.ai4s-zotero-reader-empty>p{max-width:300px}
.ai4s-zotero-reader-empty>button{min-height:32px}
@container ai4s-library (max-width:440px){
  .ai4s-conversation-panel .ai4s-zotero-status>span{display:none}
  .ai4s-conversation-panel .ai4s-zotero-head{padding-left:8px;padding-right:8px}
  .ai4s-conversation-panel .ai4s-zotero-head-actions{gap:6px}
}
@container ai4s-library (max-width:360px){
  .ai4s-conversation-panel .ai4s-zotero-collections-trigger span{display:none}
  .ai4s-conversation-panel .ai4s-zotero-tabs button{padding-left:8px;padding-right:8px}
}
`
