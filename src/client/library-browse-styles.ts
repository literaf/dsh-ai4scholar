/** Library navigation stays visible while collections and papers scroll independently. */
export const LIBRARY_BROWSE_CSS = `
.ai4s-workspace-library .ai4s-zotero-head{padding:5px 14px;min-height:38px}
.ai4s-zotero .ai4s-zotero-collections{display:flex;flex-direction:column;overflow:hidden;padding:14px 10px 0;scrollbar-gutter:auto;background:color-mix(in srgb,var(--wb-panel) 38%,var(--wb-bg))}
.ai4s-zotero .ai4s-zotero-section-title{display:flex;align-items:center;gap:8px;flex:none;min-height:26px;margin:0 0 10px;padding:0 6px;font-size:12px;letter-spacing:0;text-transform:none}
.ai4s-zotero .ai4s-zotero-section-title small{margin:0;font-size:11px;font-weight:400;color:var(--wb-muted)}
.ai4s-zotero .ai4s-zotero-tree-toggle{display:grid;place-items:center;margin-left:auto;width:26px;height:26px;padding:0;border:0;border-radius:5px;background:transparent;color:var(--wb-muted)}
.ai4s-zotero .ai4s-zotero-tree-toggle:disabled{opacity:.35;cursor:default}
.ai4s-zotero .ai4s-zotero-tree-toggle:hover:not(:disabled){background:var(--wb-hover);color:var(--wb-text)}
.ai4s-zotero .ai4s-zotero-collection-search{display:flex;align-items:center;gap:6px;flex:none;margin:0 4px 12px;padding:0 7px;border:1px solid var(--wb-border);border-radius:7px;background:var(--wb-bg);color:var(--wb-muted)}
.ai4s-zotero .ai4s-zotero-collection-search:focus-within{border-color:var(--ws-accent,var(--wb-text))}
.ai4s-zotero .ai4s-zotero-collection-search>svg{width:13px;height:13px;flex:none}
.ai4s-zotero .ai4s-zotero-collection-search input{width:100%;min-width:0;height:30px;padding:0;border:0;outline:none;background:transparent;color:var(--wb-text);font:inherit;font-size:12px}
.ai4s-zotero input[type=search]::-webkit-search-cancel-button{-webkit-appearance:none}
.ai4s-zotero .ai4s-zotero-collection-search button{display:grid;place-items:center;flex:none;width:22px;height:22px;padding:0;border:0;border-radius:4px;background:transparent;color:var(--wb-muted)}
.ai4s-zotero .ai4s-zotero-collection-search button:hover{background:var(--wb-hover)}
.ai4s-zotero .ai4s-zotero-root{flex:none;margin:0 4px 8px}
.ai4s-zotero .ai4s-zotero-tree{flex:1;min-height:0;overflow:auto;margin:0;padding:0 4px 12px 0;scrollbar-width:thin;overscroll-behavior:contain}
.ai4s-zotero .ai4s-zotero-collection-row{grid-template-columns:18px minmax(0,1fr);min-height:32px}
.ai4s-zotero .ai4s-zotero-collection{grid-template-columns:16px minmax(0,1fr) auto;gap:7px;padding:5px 6px 5px 0;line-height:20px}
.ai4s-zotero .ai4s-zotero-collection>svg{align-self:center;color:var(--wb-muted);opacity:.8}
.ai4s-zotero .ai4s-zotero-collection-name{overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.ai4s-zotero .ai4s-zotero-collection-row.is-selected{background:var(--ws-accent-soft,var(--wb-hover));color:var(--wb-text);font-weight:550}
.ai4s-zotero .ai4s-zotero-collection-row.is-selected .ai4s-zotero-collection>svg{color:var(--ws-accent,var(--wb-text));opacity:1}
.ai4s-zotero .ai4s-zotero-collection-toggle,.ai4s-zotero .ai4s-zotero-collection-spacer{width:18px;height:28px}
.ai4s-zotero .ai4s-zotero-collection-toggle:disabled{opacity:.45;cursor:default}
.ai4s-zotero .ai4s-zotero-collection-children{margin-left:9px;padding-left:10px;border-left:1px solid var(--wb-rule)}
.ai4s-zotero .ai4s-zotero-collection-footer{flex:none;margin:0 -10px;padding:8px 10px;border-top:1px solid var(--wb-rule)}
.ai4s-zotero .ai4s-zotero-new-collection{display:flex;align-items:center;gap:8px;width:100%;min-height:30px;padding:4px 10px;border:0;border-radius:6px;background:transparent;color:var(--wb-muted);font:inherit;font-size:12px;text-align:left}
.ai4s-zotero .ai4s-zotero-new-collection:hover{background:var(--wb-hover);color:var(--wb-text)}
.ai4s-zotero .ai4s-zotero-create-collection{margin:0;padding:0;border:0}
.ai4s-zotero .ai4s-zotero-create-collection>div{display:flex;justify-content:flex-end;gap:6px}
.ai4s-zotero .ai4s-zotero-list-pane{container:ai4s-library-list / inline-size;overflow:hidden}
.ai4s-zotero .ai4s-zotero-browse-head{display:flex;align-items:center;gap:12px;flex:none;padding:12px 16px 8px;min-height:42px}
.ai4s-zotero .ai4s-zotero-breadcrumbs{display:flex;align-items:center;gap:3px;flex:1;min-width:0;overflow-x:auto;scrollbar-width:none;white-space:nowrap}
.ai4s-zotero .ai4s-zotero-breadcrumbs button{display:inline-flex;align-items:center;gap:6px;flex:none;max-width:180px;min-height:26px;padding:3px 5px;border:0;border-radius:5px;background:transparent;color:var(--wb-muted);font:inherit;font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ai4s-zotero .ai4s-zotero-breadcrumbs button:hover{background:var(--wb-hover);color:var(--wb-text)}
.ai4s-zotero .ai4s-zotero-breadcrumbs button[aria-current=page]{color:var(--wb-text);font-weight:550}
.ai4s-zotero .ai4s-zotero-crumb{display:inline-flex;align-items:center;gap:3px;flex:none;min-width:0;color:var(--wb-border)}
.ai4s-zotero .ai4s-zotero-crumb button{display:block}
.ai4s-zotero .ai4s-zotero-total{flex:none;color:var(--wb-muted);font-size:11px;font-variant-numeric:tabular-nums}
.ai4s-zotero .ai4s-zotero-search{flex:none;margin:0 16px 12px;border-radius:8px;background:color-mix(in srgb,var(--wb-panel) 45%,var(--wb-bg))}
.ai4s-zotero .ai4s-zotero-search:focus-within{border-color:var(--ws-accent,var(--wb-text));background:var(--wb-bg)}
.ai4s-zotero .ai4s-zotero-search input{min-width:0;font-size:13px}
.ai4s-zotero .ai4s-zotero-search-summary{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:0 16px 10px;color:var(--wb-muted);font-size:11px}
.ai4s-zotero .ai4s-zotero-search-summary>span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ai4s-zotero .ai4s-zotero-search-summary button{flex:none;padding:2px 0;border:0;background:transparent;color:var(--ws-accent,var(--wb-text));font:inherit}
.ai4s-zotero .ai4s-zotero-column-head,.ai4s-zotero .ai4s-zotero-item{display:grid;grid-template-columns:20px minmax(0,1fr) 44px minmax(88px,20%) 36px;align-items:center;column-gap:12px;padding-left:16px;padding-right:16px}
.ai4s-zotero .ai4s-zotero-column-head{flex:none;min-height:30px;border-top:1px solid var(--wb-rule);border-bottom:1px solid var(--wb-rule);background:color-mix(in srgb,var(--wb-panel) 32%,var(--wb-bg));color:var(--wb-muted);font-size:11px}
.ai4s-zotero .ai4s-zotero-items{flex:1;min-height:0;padding:0;scrollbar-gutter:stable;scrollbar-width:thin;overscroll-behavior:contain}
.ai4s-zotero .ai4s-zotero-item{position:relative;width:100%;margin:0;min-height:64px;row-gap:0;padding-top:11px;padding-bottom:11px;border:0;border-bottom:1px solid var(--wb-rule);border-radius:0;background:transparent;text-align:left}
.ai4s-zotero .ai4s-zotero-item:hover{background:color-mix(in srgb,var(--wb-hover) 62%,var(--wb-bg))}
.ai4s-zotero .ai4s-zotero-item.is-selected{background:var(--ws-accent-soft,var(--wb-hover));box-shadow:inset 2px 0 var(--ws-accent,var(--wb-text))}
.ai4s-zotero .ai4s-zotero-item:focus-visible{outline:2px solid var(--ws-accent,var(--wb-text));outline-offset:-2px}
.ai4s-zotero .ai4s-zotero-item-icon{display:grid;place-items:center;align-self:start;margin-top:3px;color:var(--wb-muted);opacity:.65}
.ai4s-zotero .ai4s-zotero-item-icon svg{width:17px;height:17px}
.ai4s-zotero .ai4s-zotero-item-content{display:flex;flex-direction:column;gap:3px;min-width:0}
.ai4s-zotero .ai4s-zotero-item-title{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px;line-height:20px;font-weight:550;letter-spacing:0}
.ai4s-zotero .ai4s-zotero-item-meta{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:11px;line-height:17px;color:var(--wb-muted)}
.ai4s-zotero .ai4s-zotero-item-year,.ai4s-zotero .ai4s-zotero-item-venue{min-width:0;color:var(--wb-muted);font-size:11px;line-height:17px}
.ai4s-zotero .ai4s-zotero-item-year{font-variant-numeric:tabular-nums}
.ai4s-zotero .ai4s-zotero-item-venue{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}
.ai4s-zotero .ai4s-zotero-item-file{display:flex;justify-content:center;color:var(--wb-muted);font-size:11px}
.ai4s-zotero .ai4s-zotero-item-badges{gap:5px;margin-top:1px;min-height:0}
.ai4s-zotero .ai4s-zotero-badge{font-size:9px;line-height:13px;padding:1px 5px;border-radius:4px}
.ai4s-zotero .ai4s-zotero-badge-muted{max-width:110px;background:color-mix(in srgb,var(--wb-panel) 70%,var(--wb-bg));color:var(--wb-muted)}
.ai4s-zotero .ai4s-zotero-mobile-meta{display:none}
.ai4s-zotero .ai4s-zotero-pagination{flex:none;flex-wrap:wrap;min-height:40px;gap:6px 14px;padding:8px 16px;font-size:11px}
.ai4s-zotero .ai4s-zotero-pagination>div{display:flex;align-items:center;gap:14px;margin-left:auto}
.ai4s-zotero .ai4s-zotero-pagination button{font-size:11px;min-height:24px;padding:2px 4px;border-radius:4px}
.ai4s-zotero .ai4s-zotero-pagination button:hover:not(:disabled){background:var(--wb-hover)}
.ai4s-zotero .ai4s-zotero-range{font-variant-numeric:tabular-nums}
@container ai4s-library-list (max-width:620px){
  .ai4s-zotero .ai4s-zotero-column-head,.ai4s-zotero .ai4s-zotero-item{grid-template-columns:18px minmax(0,1fr) 32px;column-gap:8px;padding-left:12px;padding-right:12px}
  .ai4s-zotero .ai4s-zotero-item-year,.ai4s-zotero .ai4s-zotero-item-venue{display:none}
  .ai4s-zotero .ai4s-zotero-mobile-meta{display:inline}
  .ai4s-zotero .ai4s-zotero-item-title{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;white-space:normal}
  .ai4s-zotero .ai4s-zotero-browse-head{padding:10px 12px 8px;flex-wrap:wrap;gap:4px 8px}
  .ai4s-zotero .ai4s-zotero-search{margin-left:12px;margin-right:12px}
  .ai4s-zotero .ai4s-zotero-pagination{padding-left:12px;padding-right:12px}
  .ai4s-zotero .ai4s-zotero-pagination>div{width:100%;justify-content:space-between;gap:4px;white-space:nowrap}
}
@container ai4s-library (max-width:600px){
  .ai4s-zotero .ai4s-zotero-collections{padding:10px 6px 0}
  .ai4s-zotero .ai4s-zotero-collection-footer{margin:0 -6px;padding:8px 6px}
  .ai4s-zotero .ai4s-zotero-section-title{gap:4px;padding:0 3px}
  .ai4s-zotero .ai4s-zotero-collection{gap:5px;grid-template-columns:14px minmax(0,1fr) auto;font-size:11px}
  .ai4s-zotero .ai4s-zotero-collection>svg{width:13px}
}
`
