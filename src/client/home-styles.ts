/** Discover layout; palette tokens come from the selected reading theme. */
export const HOME_CSS = `
.ai4s-wb-home .ai4s-workspace-nav{box-shadow:inset 0 1px var(--home-sheen);border-color:var(--ws-edge)}
.ai4s-wb-home .ai4s-workspace-nav button[aria-current=page]{background:var(--wb-text);color:var(--ws-canvas)}
.ai4s-wb-home .ai4s-wb-header-actions .ai4s-wb-button,
.ai4s-wb-home .ai4s-wb-header-actions>.ai4s-wb-icon-button{background:transparent;border-color:var(--ws-edge)}
.ai4s-wb-home .ai4s-wb-assistant-trigger[aria-expanded=true]{background:var(--ws-accent-soft);color:var(--ws-accent)}
.ai4s-wb-home .ai4s-main-column>.ai4s-wb-start{max-width:1160px;padding:18px 26px 32px;gap:26px}
.ai4s-wb-home .ai4s-wb-search-box{
  padding:24px;border-radius:20px;border:1px solid var(--ws-edge);
  background:linear-gradient(130deg,var(--home-sheen),transparent 65%),var(--wb-bg);
  box-shadow:inset 0 1px var(--home-sheen),var(--home-shadow);
}
.ai4s-wb-home .ai4s-wb-search-box:focus-within{border-color:var(--ws-edge);box-shadow:inset 0 1px var(--home-sheen),var(--home-shadow)}
.ai4s-wb-home .ai4s-wb-sources-row{gap:14px;margin-bottom:22px}
.ai4s-search-heading{display:flex;align-items:center;gap:12px;min-width:0}
.ai4s-search-heading h1{font-size:25px;line-height:1.35;font-weight:450;letter-spacing:-.6px}
.ai4s-search-emblem{display:grid;place-items:center;flex:none;width:38px;height:38px;border-radius:12px;background:var(--ws-accent-soft);color:var(--ws-accent);box-shadow:inset 0 1px var(--home-sheen)}
.ai4s-wb-home .ai4s-source-picker select{min-height:32px;border:1px solid var(--wb-border);background:transparent;font-size:12px;padding-left:11px;border-radius:9px}
.ai4s-wb-home .ai4s-wb-query-field{border:1px solid var(--wb-rule);border-radius:12px;background:var(--home-input);transition:border-color .18s,box-shadow .18s}
.ai4s-wb-home .ai4s-wb-query-field input{height:62px;padding:17px 42px 17px 18px;font-size:16px;line-height:1.5}
.ai4s-wb-home .ai4s-wb-query-field input::placeholder{opacity:1}
.ai4s-wb-home .ai4s-wb-query-field:focus-within{border-color:var(--ws-accent);box-shadow:0 0 0 3px color-mix(in srgb,var(--ws-accent) 12%,transparent)}
.ai4s-wb-home .ai4s-wb-query-row{gap:12px}
.ai4s-wb-home .ai4s-wb-search-actions{gap:6px}
.ai4s-wb-home .ai4s-wb-cost{font-size:12px}
.ai4s-wb-home .ai4s-wb-submit{min-width:86px;height:36px;border-radius:10px;font-size:13px;box-shadow:inset 0 1px #ffffff12}
.ai4s-wb-home .ai4s-wb-submit:disabled{background:var(--wb-hover);color:var(--wb-muted)!important;opacity:1}
.ai4s-wb-home .ai4s-wb-examples{margin-top:17px;padding-top:0;border:0;gap:6px}
.ai4s-wb-home .ai4s-wb-examples button{min-height:28px;padding:4px 9px;border:1px solid var(--wb-rule);background:transparent;border-radius:7px;font-size:12px}
.ai4s-wb-home .ai4s-wb-examples button:hover{border-color:var(--wb-border);background:var(--wb-panel)}

.ai4s-recent{margin:0}
.ai4s-section-heading{display:flex;align-items:center;justify-content:space-between;margin:0 0 14px;padding:0 2px}
.ai4s-section-heading h2{font-size:15px;line-height:1.5;font-weight:550;letter-spacing:-.2px}
.ai4s-recent-grid{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(0,1fr);grid-template-rows:auto 1fr;gap:18px 22px;align-items:start}
.ai4s-recent-card{min-width:0;display:flex;flex-direction:column}
.ai4s-recent-card>header{display:flex;align-items:center;gap:8px;min-height:32px;padding:0 0 10px;color:var(--wb-muted)}
.ai4s-recent-card>header>svg{width:16px;height:16px;flex:none}
.ai4s-recent-card>header h3{font-size:13px;font-weight:550;color:var(--wb-text)}
.ai4s-recent-card>header>button{display:grid;place-items:center;flex:none;width:28px;height:28px;margin-left:auto;padding:0;border:0;border-radius:8px;background:transparent;color:var(--wb-muted);transition:background .15s,color .15s}
.ai4s-recent-card>header>button:hover{background:var(--wb-hover);color:var(--ws-accent)}
.ai4s-recent-card ul{list-style:none;margin:0;padding:0}
.ai4s-recent-card li{min-width:0}
.ai4s-recent-card li>button{display:flex;align-items:center;gap:14px;width:100%;min-width:0;padding:14px 0;border:0;border-radius:10px;text-align:left;background:transparent;color:var(--wb-text);transition:background .15s}
.ai4s-recent-card li>button:hover{background:var(--wb-panel)}
.ai4s-recent-card li>button:focus-visible{outline-offset:0}
.ai4s-recent-card li>button>svg:last-child{flex:none;margin-left:auto;color:var(--wb-muted);width:14px;height:14px}
.ai4s-home-item-copy{display:flex;flex:1;flex-direction:column;gap:5px;min-width:0}
.ai4s-home-item-copy strong{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font-size:14px;line-height:1.55;font-weight:500;overflow-wrap:anywhere}
.ai4s-home-item-meta{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12px;line-height:1.6;color:var(--wb-muted)}
.ai4s-reading-card{grid-row:span 2;border:1px solid var(--ws-edge);border-radius:16px;background:var(--wb-bg);box-shadow:inset 0 1px var(--home-sheen),var(--home-shadow);overflow:hidden}
.ai4s-reading-card>header{padding:14px 18px 8px}
.ai4s-reading-card ul{padding:0 12px 10px}
.ai4s-reading-card li+li{border-top:1px solid var(--wb-rule)}
.ai4s-reading-card li>button{padding:16px 8px;min-height:92px}
.ai4s-paper-mark{position:relative;display:grid;place-items:center;flex:none;width:44px;height:56px;color:var(--ws-accent)}
.ai4s-paper-sheet{position:relative;z-index:1;display:flex;flex-direction:column;gap:4px;width:36px;height:48px;padding:10px 7px;border:1px solid var(--wb-border);border-radius:4px;background:var(--home-raised);box-shadow:0 3px 7px #00000008;transform:rotate(-5deg)}
.ai4s-paper-sheet>span{height:6px;width:12px;background:var(--ws-accent);opacity:.65;border-radius:1px;margin-bottom:3px}
.ai4s-paper-sheet>i{height:1px;width:100%;background:currentColor;opacity:.22}
.ai4s-paper-sheet>i:last-child{width:65%}
.ai4s-paper-mark.is-stacked{width:96px;height:104px}
.ai4s-paper-mark.is-stacked::before,.ai4s-paper-mark.is-stacked::after{content:'';position:absolute;width:54px;height:72px;border:1px solid var(--wb-border);border-radius:5px;background:var(--wb-panel);transform:rotate(12deg) translate(7px,1px)}
.ai4s-paper-mark.is-stacked::after{transform:rotate(-14deg) translate(-5px,1px);background:var(--ws-accent-soft)}
.ai4s-paper-mark.is-stacked .ai4s-paper-sheet{width:54px;height:72px;padding:14px 11px;gap:6px;transform:rotate(-2deg)}
.ai4s-paper-mark.is-stacked .ai4s-paper-sheet>span{height:10px;width:19px;margin-bottom:5px}
.ai4s-home-empty{padding:8px 0}
.ai4s-home-empty p{font-size:13px;line-height:1.6;font-weight:400;color:var(--wb-muted)}
.ai4s-home-empty button{display:inline-flex;align-items:center;gap:6px;border:0;background:transparent;color:var(--ws-accent);font-size:13px;font-weight:500;padding:3px 0;margin-top:9px;border-radius:4px}
.ai4s-home-empty button:hover{text-decoration:underline;text-underline-offset:4px}
.ai4s-reading-empty{display:flex;align-items:center;justify-content:center;gap:22px;min-height:178px;padding:20px}
.ai4s-library-status{display:flex;align-items:center;gap:7px;padding:11px 18px;border-top:1px solid var(--wb-rule);font-size:12px;line-height:1.6;color:var(--wb-muted)}
.ai4s-library-status>span{width:5px;height:5px;border-radius:50%;background:var(--wb-muted);flex:none}
.ai4s-library-status>span.is-connected{background:var(--ws-accent)}
.ai4s-research-card{padding:2px 0 0}
.ai4s-research-card ul{display:flex;flex-direction:column;gap:8px}
.ai4s-research-card li>button{gap:12px;padding:13px 14px;border:1px solid var(--ws-edge);border-radius:12px;background:var(--wb-bg);box-shadow:inset 0 1px var(--home-sheen)}
.ai4s-folder-mark{flex:none;width:48px;height:40px;color:var(--ws-accent)}
.ai4s-folder-back{fill:var(--home-folder-back)}
.ai4s-folder-paper{fill:var(--home-raised)}
.ai4s-folder-front{fill:var(--home-folder);stroke:color-mix(in srgb,var(--ws-accent) 16%,transparent)}
.ai4s-sets-empty{display:flex;align-items:center;gap:16px;padding:16px;border:1px solid var(--ws-edge);border-radius:12px;background:var(--wb-bg)}
.ai4s-search-card{padding-top:14px;border-top:1px solid var(--ws-edge)}
.ai4s-search-card>header{padding-bottom:6px}
.ai4s-search-card ul{padding:0}
.ai4s-search-card li>button{padding:9px 8px;margin:0 -8px;width:calc(100% + 16px)}
.ai4s-search-card .ai4s-home-item-copy{gap:2px}
.ai4s-search-card .ai4s-home-item-copy strong{font-size:13px;font-weight:400;-webkit-line-clamp:1}
.ai4s-search-card .ai4s-home-item-meta{font-size:12px}
.ai4s-search-card .ai4s-home-empty{padding:3px 0 9px}

@container ai4s-main (max-width:760px){
  .ai4s-wb-home .ai4s-main-column>.ai4s-wb-start{padding:12px 18px 24px;gap:22px}
  .ai4s-wb-home .ai4s-wb-search-box{padding:20px}
  .ai4s-recent-grid{gap:18px;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr)}
  .ai4s-reading-empty{gap:8px;padding:20px 14px}
  .ai4s-paper-mark.is-stacked{width:76px}
}
@container ai4s-main (max-width:640px){
  .ai4s-recent-grid{grid-template-columns:minmax(0,1fr);grid-template-rows:auto}
  .ai4s-reading-card{grid-row:auto}
  .ai4s-reading-empty{min-height:140px;gap:20px}
  .ai4s-research-card ul{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}
  .ai4s-research-card li>button{height:100%}
  .ai4s-search-heading{flex:initial}
  .ai4s-search-heading h1{font-size:23px}
}
@container ai4s-main (max-width:460px){
  .ai4s-wb-home .ai4s-main-column>.ai4s-wb-start{padding:10px 14px 22px}
  .ai4s-wb-home .ai4s-wb-search-box{padding:17px;border-radius:16px}
  .ai4s-wb-home .ai4s-wb-sources-row{gap:14px;margin-bottom:16px}
  .ai4s-search-heading{flex:1 0 100%}
  .ai4s-search-emblem{width:34px;height:34px;border-radius:10px}
  .ai4s-wb-home .ai4s-wb-query-field input{height:56px;font-size:14px;padding-left:13px}
  .ai4s-research-card ul{grid-template-columns:minmax(0,1fr)}
}
`
