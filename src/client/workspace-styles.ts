import { HOME_CSS } from './home-styles.js'
import { READING_THEME_CSS } from './reading-themes.js'
import { LIBRARY_BROWSE_CSS } from './library-browse-styles.js'
import { CONVERSATION_PANEL_CSS } from './conversation-panel-styles.js'

/** The full workbench shell; keep native conversation sidebars compact. */
export const WORKSPACE_CSS = `
/* The host reserves window controls horizontally; no extra titlebar-height inset. */
/* Keep toolbar/popover stacking inside the workbench, below the host's sidebar controls. */
.ai4s-wb-shell{isolation:isolate}
.ai4s-wb-shell{--wb-bg:var(--dsw-alias-bg-layer-2,var(--dsw-alias-bg-layer-1,#fff));--ws-accent:var(--wb-text);--ws-accent-soft:color-mix(in srgb,var(--wb-text) 5%,var(--wb-bg));--ws-canvas:var(--dsw-alias-bg-base,color-mix(in srgb,var(--wb-text) 2%,var(--wb-bg)));--ws-shadow:0 2px 4px #00000003,0 8px 24px #00000004;--ws-edge:color-mix(in srgb,var(--wb-text) 10%,transparent);position:relative;flex-direction:row;background:var(--ws-canvas);padding:0;overflow:hidden;font-family:var(--dsw-font-family,var(--dsh-font-family-content,system-ui,sans-serif));-webkit-font-smoothing:antialiased}
.ai4s-workbench-stage{display:flex;flex-direction:column;flex:1;min-width:0;min-height:0;container:ai4s-stage / inline-size}
.ai4s-workbench-stage>.ai4s-wb-header{gap:12px;flex-wrap:nowrap;padding:14px 18px 12px max(18px,var(--dsh-frame-leading-clearance,0px));margin:0;min-height:66px}
.ai4s-wb-shell .ai4s-wb-header-actions{justify-content:flex-end;gap:8px}
.ai4s-workspace-nav{display:flex;gap:2px;padding:4px;border:1px solid var(--wb-border);border-radius:16px;background:var(--wb-bg);box-shadow:var(--ws-shadow)}
.ai4s-workspace-nav button{border:0;background:transparent;color:var(--wb-muted);border-radius:12px;padding:0 13px;height:32px;white-space:nowrap;font-size:13px;line-height:32px}
.ai4s-workspace-nav button:hover{background:var(--wb-hover);color:var(--wb-text)}
.ai4s-workspace-nav button[aria-current=page]{background:var(--wb-text);color:var(--wb-bg);font-weight:500}
.ai4s-wb-shell .ai4s-wb-header-actions .ai4s-wb-button{min-height:36px;font-size:13px;border-radius:12px;background:var(--wb-bg)}
.ai4s-wb-shell .ai4s-wb-header-actions>.ai4s-wb-icon-button{width:36px;height:36px;border:1px solid var(--wb-border);border-radius:12px;background:var(--wb-bg)}
.ai4s-wb-assistant-trigger[aria-expanded=true]{color:var(--wb-muted)}
.ai4s-wb-shell input[type=checkbox]{accent-color:var(--ws-accent)}
.ai4s-workbench-body{display:flex;flex:1;min-width:0;min-height:0}
.ai4s-main-column{display:flex;flex:1;flex-direction:column;min-width:0;min-height:0;overflow:auto;container:ai4s-main / inline-size;scrollbar-width:thin}
.ai4s-main-column>.ai4s-wb-workspace{padding:12px 18px 24px}
.ai4s-main-column>.ai4s-wb-start{justify-content:flex-start;max-width:1160px;margin:0 auto;padding:18px 24px 24px;gap:22px}
.ai4s-wb-shell .ai4s-wb-hero{position:relative;text-align:left;margin:0;padding:0}
.ai4s-wb-shell .ai4s-wb-hero h1{font-size:28px;line-height:1.35;font-weight:400;letter-spacing:-.6px}
.ai4s-wb-shell .ai4s-wb-search-box{padding:20px;border-radius:16px;background:var(--wb-bg);border-color:var(--ws-edge);box-shadow:var(--ws-shadow)}
.ai4s-wb-shell .ai4s-wb-sources-row{margin:0 0 16px;gap:16px;justify-content:space-between;flex-wrap:wrap}
.ai4s-source-picker{display:flex;align-items:center;gap:7px;font-size:12px;color:var(--wb-muted);min-width:0}
.ai4s-source-select{display:inline-flex;position:relative;min-width:0}
.ai4s-source-select>svg{position:absolute;right:9px;top:50%;transform:translateY(-50%);pointer-events:none}
.ai4s-source-picker select{appearance:none;-webkit-appearance:none;border:1px solid transparent;background:var(--wb-hover);border-radius:7px;color:var(--wb-text);font:inherit;font-size:12px;max-width:210px;padding:5px 26px 5px 9px;min-height:28px}
.ai4s-source-picker select:hover:not(:disabled){border-color:var(--wb-border)}
.ai4s-source-picker option{background:var(--wb-bg);color:var(--wb-text)}
.ai4s-wb-shell .ai4s-wb-query-field{background:color-mix(in srgb,var(--wb-text) 2%,var(--wb-bg));border:1px solid var(--wb-rule);border-radius:12px}
.ai4s-wb-shell .ai4s-wb-query-field input{padding:16px 40px 16px 16px;height:56px;font-size:15px;text-overflow:ellipsis}
.ai4s-wb-shell .ai4s-wb-query-field:focus-within{box-shadow:none}
.ai4s-wb-shell .ai4s-wb-query-row{gap:12px}
.ai4s-wb-shell .ai4s-wb-submit{border-radius:20px;width:auto;min-width:76px;height:34px;padding:0 14px;gap:7px;font-size:12px;box-shadow:inset 0 1px 0 #ffffff30,0 2px 3px #00000010}
.ai4s-wb-shell .ai4s-wb-submit:not(:disabled){background:var(--ws-accent);color:var(--wb-bg)}
.ai4s-wb-shell .ai4s-wb-examples{justify-content:flex-start;margin:16px 0 0;padding:12px 0 0;border-top:1px dashed var(--wb-border);gap:5px 8px;flex-wrap:wrap}
.ai4s-wb-shell .ai4s-wb-examples button{padding:5px 8px;min-height:28px;border:0;background:var(--wb-hover);font-size:12px;border-radius:6px}
.ai4s-wb-shell .ai4s-wb-examples button svg{width:12px;height:12px}
/* Keep the dock at its reading width while the stage makes room. Staying mounted
   preserves drafts and lets a rapid toggle reverse the current transition. */
.ai4s-inline-assistant{--ws-assistant-width:320px;--ws-dock-duration:.45s;--ws-dock-ease:cubic-bezier(.2,.8,.2,1);position:relative;display:flex;flex-direction:column;flex:0 0 var(--ws-assistant-width);width:var(--ws-assistant-width);min-width:0;min-height:0;border-left:1px solid var(--wb-border);margin:0;padding:0;overflow:hidden;background:var(--wb-bg);opacity:1;visibility:visible;transform:translateX(0);transition:margin-right var(--ws-dock-duration) var(--ws-dock-ease),transform var(--ws-dock-duration) var(--ws-dock-ease),opacity .25s var(--ws-dock-ease),visibility 0s}
.ai4s-inline-assistant[data-open=false]{margin-right:calc(-1 * var(--ws-assistant-width));opacity:0;visibility:hidden;pointer-events:none;transition-delay:0s,0s,0s,var(--ws-dock-duration)}
.ai4s-inline-assistant .ai4s-assistant{flex:1;min-height:0;gap:0;padding:0;background:none}
.ai4s-inline-assistant .ai4s-assistant-head{flex:none;min-height:66px;padding:18px 46px 12px 18px;flex-direction:column;gap:4px;align-items:flex-start;justify-content:center}
.ai4s-inline-assistant .ai4s-assistant-title h1{font-size:14px;line-height:20px;font-weight:600}
.ai4s-inline-assistant .ai4s-assistant-title small,.ai4s-inline-assistant .ai4s-assistant-icon{display:none}
.ai4s-inline-assistant .ai4s-assistant-model{margin:0;font-size:12px;border:0;padding:0;min-height:0;max-width:100%;text-align:left;line-height:18px}
.ai4s-inline-assistant .ai4s-assistant-body{flex:1;min-height:0;overflow:auto;padding:12px 18px;gap:0;scrollbar-width:thin;overscroll-behavior:contain}
.ai4s-inline-assistant .ai4s-assistant-context{padding:12px;background:var(--wb-panel);border:0;border-radius:12px;flex-direction:column;align-items:flex-start;gap:6px;font-size:12px}
.ai4s-inline-assistant .ai4s-assistant-context strong{font-size:13px;line-height:1.6;white-space:normal;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.ai4s-inline-assistant .ai4s-assistant-suggestions{margin:0;gap:4px}
.ai4s-inline-assistant .ai4s-assistant-context+.ai4s-assistant-suggestions{margin-top:16px}
.ai4s-inline-assistant .ai4s-assistant-suggestions button{font-size:13px;line-height:1.65;min-height:40px;padding:9px 6px;border:0;border-radius:8px;background:transparent;transform:none}
.ai4s-inline-assistant .ai4s-assistant-compose{flex-shrink:0;margin:12px;padding:12px;border-radius:18px;box-shadow:var(--ws-shadow)}
.ai4s-inline-assistant .ai4s-assistant-compose textarea{font:inherit;font-size:13px;line-height:1.7;min-height:44px;height:64px;max-height:160px;padding:2px;border-radius:0;background:transparent}
.ai4s-inline-assistant .ai4s-assistant-compose-foot{display:flex;flex-wrap:wrap;gap:8px;align-items:center;border:0;padding-top:4px}
.ai4s-inline-assistant .ai4s-assistant-compose-foot button{flex:none;margin-left:auto;font-size:12px;min-height:32px}
.ai4s-inline-assistant .ai4s-assistant-receipt[data-visible]{flex-shrink:0;margin:0 18px 12px;font-size:12px}
.ai4s-inline-assistant .ai4s-assistant-receipt:not([data-visible]){display:none}
.ai4s-assistant-collapse{position:absolute;right:12px;top:14px;z-index:1}
.ai4s-settings-toolbar{display:flex;align-items:center;justify-content:space-between;padding:20px 0}
.ai4s-settings-toolbar h1{font-size:22px}
.ai4s-workspace-library{display:flex;flex-direction:column;flex:1;min-height:0;padding:0 18px 18px}
.ai4s-workspace-library>.ai4s-zotero{flex:1;min-height:0;height:auto;overflow:hidden;border:1px solid var(--ws-edge);border-radius:14px;box-shadow:var(--ws-shadow)}
.ai4s-workspace-library .ai4s-zotero-heading{display:none}
.ai4s-workspace-library .ai4s-zotero-head{padding:10px 14px;justify-content:flex-end}
.ai4s-workspace-library .ai4s-zotero-status,.ai4s-workspace-library .ai4s-zotero-authorize,.ai4s-workspace-library .ai4s-zotero-authorized{font-size:12px}
.ai4s-workspace-library .ai4s-zotero-sets{display:grid;grid-template-columns:170px minmax(0,1fr);grid-template-rows:auto minmax(0,1fr);align-content:start;gap:20px;padding:22px;overflow:auto}
.ai4s-workspace-library .ai4s-zotero-create-set{grid-column:1 / -1;margin:0}
.ai4s-workspace-library .ai4s-zotero-sets>.ai4s-zotero-write-message{grid-column:1 / -1}
.ai4s-workspace-library .ai4s-zotero-set-list{flex-direction:column;margin:0;overflow:auto;gap:8px}
.ai4s-workspace-library .ai4s-zotero-set-row{flex-shrink:0}
.ai4s-workspace-library .ai4s-zotero-set-detail{min-width:0;overflow:auto;border-left:1px solid var(--wb-rule);padding:0 0 0 20px}
.ai4s-workspace-library .ai4s-zotero-set-row{min-width:170px;padding:12px;font-size:13px;border-radius:10px}
.ai4s-workspace-library .ai4s-zotero-set-row>span{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere;text-align:left}
.ai4s-workspace-library .ai4s-zotero-set-row small{font-size:12px}
.ai4s-workspace-library .ai4s-zotero-set-detail h2{font-size:22px}
.ai4s-workspace-library .ai4s-zotero-evidence-list strong{font-size:13px}
.ai4s-workspace-library .ai4s-zotero-evidence-list p{font-size:13px;line-height:1.8}
.ai4s-zotero-back{border:0;border-bottom:1px solid var(--wb-rule);background:transparent;text-align:left;padding:9px 14px;font-size:13px;color:var(--wb-muted)}
.ai4s-wb-shell .ai4s-wb-hero h1>span{color:var(--wb-text)}
.ai4s-inline-assistant .ai4s-assistant-suggestions button{display:flex;justify-content:space-between;align-items:center;gap:10px}
.ai4s-inline-assistant .ai4s-assistant-suggestions button::after{content:'+';font-size:16px;font-weight:400;color:var(--ws-accent)}
.ai4s-inline-assistant .ai4s-assistant-suggestions button:hover{background:var(--wb-hover)}
.ai4s-inline-assistant .ai4s-assistant-suggestions button:focus-visible{outline-offset:-2px}
.ai4s-wb-shell .ai4s-wb-primary{background:var(--wb-text);border-color:var(--wb-text);color:var(--wb-bg);border-radius:20px;box-shadow:inset 0 1px 0 #ffffff24,0 2px 3px #0000000a}
.ai4s-wb-shell .ai4s-wb-primary:hover:not(:disabled){background:var(--ws-accent);filter:brightness(1.08)}
.ai4s-wb-shell button:focus-visible,.ai4s-wb-shell select:focus-visible,.ai4s-wb-shell a:focus-visible{outline:2px solid var(--ws-accent);outline-offset:3px}
.ai4s-wb-shell .ai4s-wb-search-box:focus-within,.ai4s-wb-shell .ai4s-assistant-compose:focus-within{border-color:var(--ws-accent);box-shadow:0 0 0 3px color-mix(in srgb,var(--ws-accent) 9%,transparent)}
.ai4s-workspace-library .ai4s-zotero-head{background:var(--wb-bg)}
.ai4s-workspace-library .ai4s-zotero-collection-row.is-selected{background:var(--ws-accent-soft);color:var(--ws-accent);font-weight:600}
.ai4s-workspace-library .ai4s-zotero-item{padding:11px 10px;border-radius:10px;gap:6px}
.ai4s-workspace-library .ai4s-zotero-item-title{white-space:normal;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;line-height:1.55;font-size:13px}
.ai4s-workspace-library .ai4s-zotero-item.is-selected,.ai4s-workspace-library .ai4s-zotero-set-row.is-selected{border-color:color-mix(in srgb,var(--ws-accent) 32%,transparent);background:var(--ws-accent-soft)}
.ai4s-workspace-library .ai4s-zotero-collection-chevron,.ai4s-workspace-library .ai4s-zotero-doi,.ai4s-workspace-library .ai4s-zotero-link-button{color:var(--ws-accent)}
.ai4s-workspace-library .ai4s-zotero-badge:not(.ai4s-zotero-badge-muted){background:var(--ws-accent-soft);color:var(--ws-accent)}
.ai4s-workspace-library .ai4s-zotero-primary-action,.ai4s-workspace-library .ai4s-zotero-authorize,.ai4s-workspace-library .ai4s-zotero-detail-actions button:first-child{border-color:color-mix(in srgb,var(--ws-accent) 30%,transparent);background:var(--ws-accent-soft);color:var(--ws-accent)}
.ai4s-workspace-library .ai4s-zotero-detail{background:var(--wb-bg);container:ai4s-detail / inline-size}
.ai4s-workspace-library .ai4s-zotero-detail-actions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}
.ai4s-workspace-library .ai4s-zotero-detail-actions button{min-width:0;white-space:normal;line-height:1.5}
@container ai4s-detail (min-width:440px){.ai4s-zotero-detail-actions{grid-template-columns:repeat(4,minmax(0,1fr))!important}}
.ai4s-workspace-library .ai4s-zotero-abstract{font-size:13px;line-height:1.8}
.ai4s-workspace-library .ai4s-zotero-head-actions{width:100%}
.ai4s-workspace-library .ai4s-zotero-status{margin-right:auto}
.ai4s-workspace-library .ai4s-zotero-refresh{display:grid;place-items:center;width:30px;height:30px;border:0}
.ai4s-workspace-library .ai4s-zotero-refresh:hover:not(:disabled){background:var(--wb-hover)}
.ai4s-workspace-library .ai4s-zotero-search{gap:8px;padding:0 4px 0 10px}
.ai4s-workspace-library .ai4s-zotero-search input{height:34px;font-size:13px;text-overflow:ellipsis}
.ai4s-workspace-library .ai4s-zotero-search button{display:grid;place-items:center;width:28px;height:28px;border-radius:5px}
.ai4s-workspace-library .ai4s-zotero-search button:hover{background:var(--wb-hover);color:var(--wb-text)}
.ai4s-workspace-library .ai4s-zotero-create-set input,.ai4s-workspace-library .ai4s-zotero-create-collection input{font-size:12px;min-height:32px}
.ai4s-workspace-library .ai4s-zotero-create-set button,.ai4s-workspace-library .ai4s-zotero-create-collection button,.ai4s-workspace-library .ai4s-zotero-detail-actions button,.ai4s-workspace-library .ai4s-zotero-primary-action{font-size:12px;min-height:32px;padding:6px 10px}
.ai4s-workspace-library .ai4s-zotero-pagination button{min-height:28px;padding:4px 6px;border-radius:5px}
.ai4s-workspace-library .ai4s-zotero-pagination button:hover:not(:disabled){background:var(--wb-hover)}
.ai4s-workspace-library .ai4s-zotero-item:focus-visible,.ai4s-workspace-library .ai4s-zotero-collection:focus-visible{outline-offset:-2px}
.ai4s-workspace-library .ai4s-zotero-detail-actions button:hover:not(:disabled){border-color:var(--wb-muted)}
.ai4s-workspace-library .ai4s-zotero-search:focus-within{border-color:var(--ws-accent)}
.ai4s-workspace-library .ai4s-zotero-reader{padding:20px}
.ai4s-workspace-library .ai4s-zotero-reader-head h2{font-size:18px;line-height:1.5}
.ai4s-workspace-library .ai4s-zotero-reader-pdf{height:clamp(420px,58vh,800px);border-radius:10px;border:1px solid var(--wb-border)}
.ai4s-workspace-library .ai4s-zotero-reader-section{padding:16px;border:1px solid var(--wb-border);border-radius:12px;background:var(--ws-canvas)}
.ai4s-workspace-library .ai4s-zotero-set-detail>header{padding:0 0 16px;border-bottom:1px solid var(--wb-rule);margin-bottom:16px}
.ai4s-set-empty{display:flex;flex-direction:column;align-items:center;text-align:center;gap:12px;margin:28px auto;padding:24px;max-width:380px;color:var(--wb-muted)}
.ai4s-set-empty svg{width:100px;color:var(--ws-accent)}
.ai4s-set-empty p{font-size:13px;line-height:1.8}
.ai4s-set-empty button{margin-top:4px}
.ai4s-wb-shell.ai4s-wb-has-results .ai4s-wb-search-box{padding:12px;border-radius:14px}
.ai4s-wb-shell.ai4s-wb-has-results .ai4s-wb-sources-row{margin-bottom:10px}
.ai4s-wb-shell.ai4s-wb-has-results .ai4s-wb-query-field input{height:40px;font-size:13px;padding:8px 36px 8px 10px}
.ai4s-wb-shell .ai4s-wb-list,.ai4s-wb-shell .ai4s-wb-detail{background:var(--wb-bg);border:1px solid var(--ws-edge);box-shadow:var(--ws-shadow)}
/* Keep the collection tree stable and give the paper list the remaining width. */
.ai4s-zotero{container:ai4s-library / inline-size}
.ai4s-zotero .ai4s-zotero-workspace{position:relative;grid-template-columns:clamp(196px,23%,248px) minmax(0,1fr);grid-template-rows:minmax(0,1fr);overflow:hidden}
.ai4s-zotero .ai4s-zotero-workspace.has-detail{grid-template-columns:clamp(196px,21%,240px) minmax(260px,1fr) clamp(300px,34%,400px)}
.ai4s-zotero .ai4s-zotero-collections{padding:12px 10px;scrollbar-gutter:stable}
.ai4s-zotero .ai4s-zotero-section-title{padding:0 8px;margin-bottom:10px}
.ai4s-zotero .ai4s-zotero-tree{margin-top:10px}
.ai4s-zotero .ai4s-zotero-collection-row{display:grid;grid-template-columns:22px minmax(0,1fr);align-items:center;min-height:32px;border-radius:6px;color:var(--wb-muted)}
.ai4s-zotero .ai4s-zotero-collection-row:hover{background:var(--wb-hover)}
.ai4s-zotero .ai4s-zotero-collection{display:grid;grid-template-columns:minmax(0,1fr) auto;justify-content:stretch;gap:10px;min-width:0;width:100%;min-height:32px;padding:5px 8px 5px 2px;margin:0;border:0;background:transparent;color:inherit;text-align:left;font-size:12px;font-weight:inherit}
.ai4s-zotero .ai4s-zotero-collection-name{display:block;width:100%;text-align:left}
.ai4s-zotero .ai4s-zotero-collection small{margin:0;text-align:right;font-size:11px;font-variant-numeric:tabular-nums;color:var(--wb-muted)}
.ai4s-zotero .ai4s-zotero-collection-children{padding-left:14px}
.ai4s-zotero .ai4s-zotero-collection-children[hidden]{display:none}
.ai4s-zotero .ai4s-zotero-collection-toggle,.ai4s-zotero .ai4s-zotero-collection-spacer{display:grid;place-items:center;width:22px;min-width:0;height:28px;margin:0;padding:0;border:0;border-radius:4px;background:transparent;color:inherit}
.ai4s-zotero .ai4s-zotero-collection-toggle:hover{background:var(--wb-hover)}
.ai4s-zotero .ai4s-zotero-collection-toggle:focus-visible{outline-offset:-2px}
.ai4s-zotero .ai4s-zotero-detail{padding:0 16px 20px}
.ai4s-zotero-detail-head{position:sticky;top:0;z-index:1;display:flex;align-items:center;justify-content:space-between;gap:12px;margin:0 -16px 12px;padding:10px 12px 10px 16px;border-bottom:1px solid var(--wb-rule);background:var(--wb-bg);color:var(--wb-muted);font-size:12px}
.ai4s-zotero .ai4s-zotero-detail-close{display:grid;place-items:center;width:28px;height:28px;min-width:0;padding:0;border:0;border-radius:6px;background:transparent;color:var(--wb-muted)}
.ai4s-zotero .ai4s-zotero-detail-close:hover{background:var(--wb-hover);color:var(--wb-text)}
@container ai4s-library (max-width:960px){
  .ai4s-zotero .ai4s-zotero-workspace.has-detail{grid-template-columns:clamp(196px,23%,248px) minmax(0,1fr)}
  .ai4s-zotero .ai4s-zotero-detail{position:absolute;inset:0 0 0 auto;z-index:3;box-sizing:border-box;width:min(420px,100%);border-left:1px solid var(--wb-border);box-shadow:-12px 0 32px #0000001a}
}
@container ai4s-library (max-width:600px){
  .ai4s-zotero .ai4s-zotero-workspace,.ai4s-zotero .ai4s-zotero-workspace.has-detail{grid-template-columns:clamp(144px,34%,188px) minmax(0,1fr)}
  .ai4s-zotero .ai4s-zotero-collections{padding:10px 6px}
  .ai4s-zotero .ai4s-zotero-detail{width:100%}
}
.ai4s-workspace-library .ai4s-zotero-item-meta,.ai4s-workspace-library .ai4s-zotero-detail-meta,.ai4s-workspace-library .ai4s-zotero-doi{font-size:12px;line-height:1.6}
.ai4s-workspace-library .ai4s-zotero-list-toolbar,.ai4s-workspace-library .ai4s-zotero-section-title,.ai4s-workspace-library .ai4s-zotero-pagination,.ai4s-workspace-library .ai4s-zotero-pagination button{font-size:11px}
.ai4s-workspace-library .ai4s-zotero-detail h2{font-size:18px;font-weight:550;line-height:1.5}
.ai4s-workspace-library .ai4s-zotero-detail h3{font-size:12px}
.ai4s-workspace-library .ai4s-zotero-items{padding:4px 8px}
.ai4s-workspace-library .ai4s-zotero-item{border-radius:8px;border-bottom-color:var(--wb-rule)}
/* Editing controls use the same readable scale as library metadata. */
.ai4s-workspace-library .ai4s-zotero-inline-input,.ai4s-workspace-library .ai4s-zotero-note-form textarea,.ai4s-workspace-library .ai4s-zotero-notes textarea{font:inherit;font-size:12px;line-height:1.7}
.ai4s-workspace-library .ai4s-zotero-link-button,.ai4s-workspace-library .ai4s-zotero-note-form button,.ai4s-workspace-library .ai4s-zotero-collection-checks label,.ai4s-workspace-library .ai4s-zotero-muted{font-size:12px;line-height:1.6}
.ai4s-workspace-library .ai4s-zotero-notes p{font-size:13px;line-height:1.7}
.ai4s-main-column>.ai4s-wb-settings{padding:0 24px 24px}
body[data-ds-dark-theme] .ai4s-wb-shell{color-scheme:dark}
@media (prefers-reduced-motion:reduce){.ai4s-wb-shell button,.ai4s-wb-shell a{transition:none}}
@container ai4s-main (max-width:700px){
  .ai4s-main-column>.ai4s-wb-start{padding:14px 18px 20px;gap:18px}
  .ai4s-wb-shell .ai4s-wb-hero h1{font-size:26px}
}
@container ai4s-main (max-width:560px){
  .ai4s-wb-shell .ai4s-wb-search-box{padding:16px}
  .ai4s-search-heading{flex:1 0 100%}
  .ai4s-source-picker{margin-left:0}
  .ai4s-wb-shell .ai4s-wb-hero{padding-right:0}
  .ai4s-workspace-library .ai4s-zotero-set-detail>header{flex-direction:column}
  .ai4s-workspace-library .ai4s-zotero-sets{display:flex;flex-direction:column;padding:16px}
  .ai4s-workspace-library .ai4s-zotero-set-list{flex-direction:row;flex-shrink:0}
  .ai4s-workspace-library .ai4s-zotero-set-detail{border-left:0;padding:12px 0 0;overflow:visible}
}
@container ai4s-stage (max-width:620px){
  .ai4s-workbench-stage>.ai4s-wb-header{flex-wrap:wrap;gap:8px;padding-top:12px;padding-bottom:10px}
  .ai4s-workspace-nav button{padding:0 10px}
  .ai4s-wb-shell .ai4s-wb-header-actions{gap:6px}
  .ai4s-wb-shell .ai4s-wb-assistant-trigger{font-size:12px;padding:6px 8px}
}
@container ai4s-workbench (max-width:1000px){
  .ai4s-inline-assistant{--ws-assistant-width:288px}
}
@container ai4s-workbench (max-width:760px){
  .ai4s-inline-assistant{--ws-assistant-width:min(336px,100%);position:absolute;inset:0 0 0 auto;z-index:45;box-shadow:-12px 0 32px #00000018}
  .ai4s-inline-assistant[data-open=false]{margin-right:0;transform:translateX(100%)}
  .ai4s-workspace-library>.ai4s-zotero{min-height:0}
}
${HOME_CSS}
${READING_THEME_CSS}
${LIBRARY_BROWSE_CSS}
${CONVERSATION_PANEL_CSS}
`
