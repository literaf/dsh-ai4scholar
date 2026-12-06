/** Shared by the full workspace and the conversation panel. */
export const RESEARCH_SETS_CSS = `
.ai4s-zotero .ai4s-research-sets{display:grid;grid-template-columns:200px minmax(0,1fr);grid-template-rows:minmax(0,1fr);align-content:stretch;gap:0;padding:0;overflow:hidden}
.ai4s-sets-sidebar{min-width:0;min-height:0;padding:20px 12px;overflow:auto;border-right:1px solid var(--wb-rule);background:color-mix(in srgb,var(--wb-text) 1.5%,var(--wb-bg));scrollbar-width:thin}
.ai4s-sets-sidebar-heading{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:0 8px 14px}
.ai4s-sets-sidebar-heading h3{margin:0;font-size:12px;font-weight:500;color:var(--wb-muted)}
.ai4s-sets-sidebar-heading .ai4s-sets-new{display:grid;place-items:center;width:28px;height:28px;padding:0;border:1px solid var(--wb-border);border-radius:7px;background:var(--wb-bg);color:var(--wb-muted)}
.ai4s-sets-new:hover{color:var(--wb-text);background:var(--wb-hover)}
.ai4s-research-sets .ai4s-zotero-create-set{display:flex;flex-direction:column;gap:8px;margin:0 4px 16px}
.ai4s-research-sets .ai4s-zotero-create-set input{min-width:0;min-height:34px;flex:none;font-size:12px}
.ai4s-research-sets .ai4s-zotero-create-set>div{display:flex;justify-content:flex-end;gap:6px}
.ai4s-research-sets .ai4s-zotero-create-set button{font-size:11px;min-height:28px}
.ai4s-research-sets .ai4s-zotero-create-set button[type=submit]{background:var(--wb-text);border-color:var(--wb-text);color:var(--wb-bg)}
.ai4s-research-sets .ai4s-zotero-set-list{display:flex;flex-direction:column;gap:5px;margin:0;padding:2px;overflow:visible}
.ai4s-research-sets .ai4s-zotero-set-row{display:flex;flex-direction:row;align-items:flex-start;gap:10px;min-width:0;width:100%;padding:11px 10px;border:1px solid transparent;border-radius:8px;background:transparent;color:var(--wb-muted);font-size:13px;line-height:1.4}
.ai4s-research-sets .ai4s-zotero-set-row>svg{margin-top:2px}
.ai4s-research-sets .ai4s-zotero-set-row>span{display:block;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:left}
.ai4s-research-sets .ai4s-zotero-set-row small{display:block;margin-top:4px;font-size:11px;font-weight:400;color:var(--wb-muted)}
.ai4s-research-sets .ai4s-zotero-set-row:hover{background:var(--wb-hover);color:var(--wb-text)}
.ai4s-research-sets .ai4s-zotero-set-row.is-selected{color:var(--wb-text);font-weight:550;background:var(--ws-accent-soft,var(--wb-hover));border-color:var(--wb-border)}
.ai4s-research-sets .ai4s-zotero-set-detail{min-width:0;min-height:0;overflow:auto;border:0;padding:28px 32px 40px;scrollbar-width:thin}
.ai4s-research-sets .ai4s-zotero-set-detail>header{display:flex;flex-direction:row;align-items:flex-start;justify-content:space-between;gap:16px;max-width:1080px;margin:0 auto 26px;padding:0;border:0}
.ai4s-set-heading{min-width:0}
.ai4s-set-heading>div{display:flex;align-items:center;flex-wrap:wrap;gap:10px}
.ai4s-research-sets .ai4s-zotero-set-detail h2{margin:0;font-size:22px;font-weight:600;letter-spacing:-.4px;overflow-wrap:anywhere}
.ai4s-set-count{color:var(--wb-muted);font-size:11px;white-space:nowrap;border:1px solid var(--wb-border);border-radius:20px;padding:2px 8px;font-variant-numeric:tabular-nums}
.ai4s-set-heading p{margin-top:8px;font-size:12px;line-height:1.6;color:var(--wb-muted)}
.ai4s-research-sets .ai4s-zotero-set-actions{display:flex;flex-direction:column;align-items:flex-end;flex:none;gap:6px}
.ai4s-research-sets .ai4s-zotero-set-actions>.ai4s-zotero-primary-action{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:34px;padding:7px 12px;border:1px solid var(--wb-text);border-radius:8px;background:var(--wb-text);color:var(--wb-bg);font-size:12px;white-space:nowrap}
.ai4s-research-sets .ai4s-zotero-set-actions>.ai4s-zotero-link-button{padding:2px;font-size:11px;color:var(--wb-muted)}
.ai4s-research-sets .ai4s-zotero-write-message{max-width:1080px;margin:0 auto 16px}
.ai4s-sets-receipt{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.ai4s-research-sets .ai4s-zotero-evidence-list{gap:0;max-width:1080px;margin:0 auto;padding:0;border:1px solid var(--wb-border);border-radius:12px;overflow:hidden;list-style:none}
.ai4s-research-sets .ai4s-evidence-row{display:grid;grid-template-columns:32px minmax(0,1fr) 26px;gap:14px;padding:22px 20px;border:0;border-radius:0;background:var(--wb-bg)}
.ai4s-research-sets .ai4s-evidence-row+.ai4s-evidence-row{border-top:1px solid var(--wb-rule)}
.ai4s-evidence-mark{display:grid;place-items:center;align-self:start;height:36px;margin-top:2px;color:var(--ws-accent,var(--wb-muted));background:var(--ws-accent-soft,var(--wb-panel));border:1px solid var(--wb-rule);border-radius:7px}
.ai4s-evidence-content{min-width:0}
.ai4s-evidence-meta{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap;line-height:1.5;color:var(--wb-muted);font-size:11px}
.ai4s-evidence-kind{font-weight:500;color:var(--ws-accent,var(--wb-muted))}
.ai4s-evidence-meta>span+span:before{content:'·';margin-right:8px;opacity:.6}
.ai4s-evidence-content h3{margin:6px 0 0;font-size:15px;font-weight:550;line-height:1.5;overflow-wrap:anywhere}
.ai4s-research-sets .ai4s-evidence-content .ai4s-evidence-byline{margin:5px 0 0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;color:var(--wb-muted);font-size:12px;line-height:1.6}
.ai4s-research-sets .ai4s-evidence-content .ai4s-evidence-byline.is-expanded{white-space:pre-wrap;overflow-wrap:anywhere}
.ai4s-research-sets .ai4s-evidence-content .ai4s-evidence-body{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;margin:12px 0 0;max-width:88ch;overflow:hidden;overflow-wrap:anywhere;white-space:pre-wrap;color:var(--wb-text);font-size:13px;line-height:1.75}
.ai4s-research-sets .ai4s-evidence-content .ai4s-evidence-body.is-expanded{display:block;-webkit-line-clamp:unset}
.ai4s-evidence-footer{display:flex;align-items:center;gap:18px;flex-wrap:wrap;margin-top:12px}
.ai4s-evidence-footer a,.ai4s-evidence-footer button{display:inline-flex;align-items:center;gap:5px;min-height:24px;padding:0;border:0;background:transparent;color:var(--wb-muted);font:inherit;font-size:11px;text-decoration:none}
.ai4s-evidence-footer a:hover,.ai4s-evidence-footer button:hover{color:var(--wb-text);text-decoration:underline;text-underline-offset:3px}
.ai4s-evidence-footer svg{width:12px;height:12px}
.ai4s-evidence-expand[aria-expanded=true] svg{transform:rotate(180deg)}
.ai4s-evidence-row .ai4s-evidence-remove{display:grid;place-items:center;align-self:start;width:26px;height:26px;padding:0;border:0;border-radius:6px;background:transparent;color:var(--wb-muted);opacity:.65}
.ai4s-evidence-remove:hover,.ai4s-evidence-remove:focus-visible{background:var(--wb-hover);color:var(--wb-text);opacity:1}
.ai4s-research-sets .ai4s-set-empty{margin:24px auto;max-width:400px}
.ai4s-research-sets .ai4s-set-empty button{display:inline-flex;align-items:center;gap:8px}
@container ai4s-library (max-width:900px){
  .ai4s-zotero .ai4s-research-sets{grid-template-columns:170px minmax(0,1fr)}
  .ai4s-research-sets .ai4s-zotero-set-detail{padding:22px}
  .ai4s-research-sets .ai4s-zotero-set-detail>header{flex-direction:column;gap:14px}
  .ai4s-research-sets .ai4s-zotero-set-actions{flex-direction:row;align-items:center;flex-wrap:wrap;gap:12px}
}
@container ai4s-library (max-width:640px){
  .ai4s-zotero .ai4s-research-sets{display:flex;flex-direction:column;overflow:auto}
  .ai4s-sets-sidebar{flex:none;padding:12px 14px;border-right:0;border-bottom:1px solid var(--wb-rule);overflow:visible}
  .ai4s-sets-sidebar-heading{margin:0 2px 8px}
  .ai4s-research-sets .ai4s-zotero-set-list{flex-direction:row;overflow:auto;gap:8px;padding-bottom:4px}
  .ai4s-research-sets .ai4s-zotero-set-row{flex:none;width:auto;max-width:220px;padding:8px 10px;font-size:12px}
  .ai4s-research-sets .ai4s-zotero-set-row small{margin-top:2px}
  .ai4s-research-sets .ai4s-zotero-create-set{max-width:320px}
  .ai4s-research-sets .ai4s-zotero-set-detail{flex:none;padding:22px 16px;overflow:visible}
  .ai4s-research-sets .ai4s-zotero-set-detail h2{font-size:20px}
  .ai4s-research-sets .ai4s-zotero-set-detail>header{margin-bottom:20px}
  .ai4s-research-sets .ai4s-evidence-row{grid-template-columns:minmax(0,1fr) 24px;gap:8px;padding:18px 16px}
  .ai4s-evidence-mark{display:none}
  .ai4s-evidence-content h3{font-size:14px}
}
`
