type ReadingPalette = {
  canvas: string; surface: string; text: string; muted: string;
  panel: string; hover: string; border: string; rule: string;
  accent: string; soft: string; input: string; folder: string; folderBack: string;
}

/** Shared by the workbench and conversation panels; brightness follows the host theme. */
export const READING_THEMES = [
  {
    id: 'neutral', label: 'wsThemeNeutral',
    light: {
      canvas: '#f5f5f7', surface: '#ffffff', text: '#25262b', muted: '#63666f',
      panel: '#f0f0f3', hover: '#e9e9ee', border: '#dbdce2', rule: '#ebebef',
      accent: '#4c5362', soft: '#e9ecf1', input: '#f6f6f8', folder: '#dce1e9', folderBack: '#b9c1cf',
    },
    dark: {
      canvas: '#171719', surface: '#222225', text: '#eeedf0', muted: '#adaab2',
      panel: '#2b2b30', hover: '#34343b', border: '#414147', rule: '#34343a',
      accent: '#d6d5df', soft: '#33333e', input: '#1c1c20', folder: '#50515e', folderBack: '#3a3b48',
    },
  },
  {
    id: 'paper', label: 'wsThemePaper',
    light: {
      canvas: '#f6f2e9', surface: '#fffcf6', text: '#3b342b', muted: '#706352',
      panel: '#f2ece1', hover: '#ece3d5', border: '#e1d7c7', rule: '#eee6da',
      accent: '#815a35', soft: '#f2e6d3', input: '#f7f2e9', folder: '#ecd6b4', folderBack: '#d2b58b',
    },
    dark: {
      canvas: '#1e1b18', surface: '#2a2520', text: '#f1e9da', muted: '#b9aa95',
      panel: '#342d26', hover: '#40362c', border: '#4b4034', rule: '#3c332a',
      accent: '#ddbb90', soft: '#443527', input: '#231e1a', folder: '#695037', folderBack: '#4c3b2b',
    },
  },
  {
    id: 'blue', label: 'wsThemeBlue',
    light: {
      canvas: '#f1f4f8', surface: '#fcfdff', text: '#263445', muted: '#596a7e',
      panel: '#eaf0f6', hover: '#e0e9f3', border: '#d4deea', rule: '#e5ebf3',
      accent: '#436690', soft: '#e3edf9', input: '#f0f4f9', folder: '#ccdff3', folderBack: '#a4c1df',
    },
    dark: {
      canvas: '#151b23', surface: '#1f2833', text: '#e7edf5', muted: '#a1b1c4',
      panel: '#273342', hover: '#304053', border: '#3a4b60', rule: '#303d4e',
      accent: '#a8c5eb', soft: '#2b3b52', input: '#19212b', folder: '#3e5a7a', folderBack: '#2e415a',
    },
  },
  {
    id: 'violet', label: 'wsThemeViolet',
    light: {
      canvas: '#f5f2f8', surface: '#fefcff', text: '#382f43', muted: '#6c5e79',
      panel: '#f0eaf5', hover: '#e9e0f0', border: '#dfd5e7', rule: '#ede5f3',
      accent: '#73568f', soft: '#eee3f7', input: '#f5f0f9', folder: '#e0cdef', folderBack: '#bda5d2',
    },
    dark: {
      canvas: '#1b1820', surface: '#28232f', text: '#ede7f4', muted: '#b5a7c1',
      panel: '#332b3d', hover: '#40354c', border: '#4b3e59', rule: '#3b3147',
      accent: '#cdb3e5', soft: '#40304f', input: '#211c28', folder: '#624774', folderBack: '#473454',
    },
  },
] as const satisfies readonly { id: string; label: string; light: ReadingPalette; dark: ReadingPalette }[]

export type ReadingTheme = typeof READING_THEMES[number]['id']
export const READING_THEME_KEY = 'ai4scholar:reading-theme'
export function readingTheme(value: string | null): ReadingTheme {
  return READING_THEMES.find(theme => theme.id === value)?.id ?? 'neutral'
}

const paletteVariables = (palette: ReadingPalette): string => `
  --wb-bg:${palette.surface};--wb-text:${palette.text};--wb-muted:${palette.muted};
  --wb-panel:${palette.panel};--wb-hover:${palette.hover};--wb-border:${palette.border};--wb-rule:${palette.rule};
  --ws-canvas:${palette.canvas};--ws-edge:${palette.border};--ws-accent:${palette.accent};--ws-accent-soft:${palette.soft};
  --home-input:${palette.input};--home-raised:${palette.surface};--home-folder:${palette.folder};--home-folder-back:${palette.folderBack};
`
export const READING_THEME_CSS = `
.ai4s-wb-shell{--home-sheen:#ffffff80;--home-shadow:0 2px 3px #00000003,0 12px 30px #00000006}
body[data-ds-dark-theme] .ai4s-wb-shell{--home-sheen:#ffffff05;--home-shadow:0 2px 4px #00000010,0 12px 30px #00000012}
${READING_THEMES.map(theme => {
  const selectors = [`.ai4s-wb-shell[data-reading-theme="${theme.id}"]`, `.ai4s-conversation-panel[data-reading-theme="${theme.id}"]`, `.ai4s-wb-shell .ai4s-theme-preview[data-theme="${theme.id}"]`]
  return `${selectors.join(',')}{${paletteVariables(theme.light)}}
${selectors.map(selector => `body[data-ds-dark-theme] ${selector}`).join(',')}{${paletteVariables(theme.dark)}}`
}).join('\n')}
.ai4s-workbench-stage>.ai4s-wb-header{position:relative;z-index:40}
.ai4s-wb-shell .ai4s-wb-header-actions{position:relative}
.ai4s-theme-picker{display:flex;align-items:center}
.ai4s-wb-shell .ai4s-wb-header-actions .ai4s-theme-trigger{width:36px;height:36px;border:1px solid var(--wb-border);border-radius:12px;background:var(--wb-bg)}
.ai4s-wb-home .ai4s-wb-header-actions .ai4s-theme-trigger{background:transparent;border-color:var(--ws-edge)}
.ai4s-account-menu{display:flex;align-items:center}
.ai4s-wb-shell .ai4s-wb-header-actions .ai4s-account-trigger{gap:7px;white-space:nowrap}
.ai4s-wb-shell .ai4s-wb-header-actions .ai4s-account-trigger.is-signed-in{width:36px;height:36px;border:1px solid var(--wb-border);border-radius:12px;background:var(--wb-bg)}
.ai4s-wb-home .ai4s-wb-header-actions .ai4s-account-trigger{background:transparent;border-color:var(--ws-edge)}
.ai4s-account-avatar{display:grid;place-items:center;width:24px;height:24px;border-radius:50%;background:var(--ws-accent,var(--wb-text));color:var(--wb-bg);font-size:12px;font-weight:600;line-height:1}
.ai4s-account-dot{width:7px;height:7px;flex:none;border-radius:50%;background:var(--ws-accent,var(--wb-text))}
.ai4s-account-dot[data-state=expired]{background:#d7a03b}
.ai4s-account-dot[data-state=pending]{background:#d7a03b;animation:ai4s-zotero-pulse 1s infinite}
.ai4s-account-popover{width:288px}
.ai4s-account-popover p{margin:0 3px 8px}
.ai4s-account-email{font-size:13px;font-weight:550;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ai4s-account-hint{font-size:12px;line-height:1.6;color:var(--wb-muted)}
.ai4s-account-hint.is-error{color:#c44949}
.ai4s-account-code{font:600 20px/1.4 ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.14em}
.ai4s-account-actions{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 8px}
.ai4s-account-actions .ai4s-wb-button{min-height:30px;font-size:12px;text-decoration:none}
.ai4s-account-link{display:block;margin:0 3px 6px;font-size:12px;color:var(--ws-accent,var(--wb-text));text-decoration:none}
.ai4s-account-signout,.ai4s-account-settings{display:block;width:100%;padding:8px 3px 0;border:0;border-top:1px solid var(--wb-rule);background:transparent;color:var(--wb-muted);font:inherit;font-size:12px;text-align:left;cursor:pointer}
.ai4s-account-signout{margin-top:4px;padding-bottom:8px}
.ai4s-account-signout:hover,.ai4s-account-settings:hover{color:var(--wb-text)}
.ai4s-theme-chip{width:16px;height:16px;border-radius:50%;border:1px solid var(--wb-border);background:linear-gradient(135deg,var(--wb-bg) 50%,var(--ws-accent) 50%)}
.ai4s-theme-popover{position:absolute;z-index:50;top:calc(100% + 9px);right:0;width:264px;max-width:calc(100cqw - 36px);padding:12px;border:1px solid var(--wb-border);border-radius:16px;background:var(--wb-bg);color:var(--wb-text);box-shadow:0 8px 30px #00000020}
.ai4s-theme-popover>header{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:0 0 8px;padding-left:3px}
.ai4s-theme-popover h2{font-size:13px;font-weight:550}
.ai4s-theme-options{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.ai4s-theme-option{position:relative;display:flex;flex-direction:column;gap:7px;min-width:0;padding:7px;border:1px solid transparent;border-radius:10px;cursor:pointer}
.ai4s-theme-option:hover{background:var(--wb-panel)}
.ai4s-theme-option:has(input:checked){background:var(--ws-accent-soft);border-color:var(--ws-accent)}
.ai4s-theme-option:has(input:focus-visible){outline:2px solid var(--ws-accent);outline-offset:2px}
.ai4s-theme-option input{position:absolute;width:1px;height:1px;opacity:0;margin:0}
.ai4s-theme-option-name{display:flex;align-items:center;justify-content:space-between;gap:4px;padding:0 2px;font-size:12px;line-height:18px}
.ai4s-theme-option-name>svg{opacity:0}
.ai4s-theme-option input:checked~.ai4s-theme-option-name>svg{opacity:1}
.ai4s-theme-preview{position:relative;display:block;height:48px;border:1px solid var(--wb-border);border-radius:6px;background:var(--ws-canvas);overflow:hidden}
.ai4s-theme-preview::before{content:'';position:absolute;inset:8px 10px;border:1px solid var(--wb-border);border-radius:4px;background:var(--wb-bg)}
.ai4s-theme-preview::after{content:'';position:absolute;top:15px;left:17px;width:24px;height:3px;border-radius:2px;background:var(--ws-accent);box-shadow:0 7px var(--wb-border),12px 7px var(--wb-border)}
`
