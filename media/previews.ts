// The live previews on the Appearance page.
// Each preview element names what drives it: data-pv="bg:editor.background fg:editor.foreground".
// A customized color is used as is, anything else reads the live theme variable, so the preview is the user's real setup.
// `~:key` only marks the element as where that setting shows up.
import { esc } from './dom.js';

export const PV_PROPS: Record<string, string> = {
  bg: 'background-color',
  fg: 'color',
  bc: 'border-color',
  bt: 'border-top-color',
  bb: 'border-bottom-color',
  bl: 'border-left-color',
  br: 'border-right-color',
  ol: 'outline-color',
  ul: 'text-decoration-color',
};
export const themeVar = (key: string, fallback: string): string => `var(--vscode-${key.replace(/\./g, '-')}${fallback})`;
const pvTok = (itemId: string, text: string): string => `<span class="pt" data-item="${itemId}">${esc(text)}</span>`;
interface PvOpts {
  /** What drives the element, e.g. `bg:editor.background fg:editor.foreground`. */
  spec: string;
  cls?: string;
  tag?: 'div' | 'span';
}
const pv = ({ spec, cls = '', tag = 'div' }: PvOpts, html: string): string => `<${tag} class="${cls}" data-pv="${spec}">${html}</${tag}>`;

function editorPreview(): string {
  const ln = (n: number, active = false): string => pv({ spec: active ? 'fg:editorLineNumber.activeForeground' : 'fg:editorLineNumber.foreground', cls: 'pv-ln', tag: 'span' }, String(n));
  const guide = (active = false): string => pv({ spec: active ? 'bl:editorIndentGuide.activeBackground1' : 'bl:editorIndentGuide.background1', cls: 'pv-guide', tag: 'span' }, '  ');
  // The first bracket of each level; the levels below repeat them.
  const bracket = (level: number, text: string): string => pv({ spec: `fg:editorBracketHighlight.foreground${level}`, cls: 'pv-bracket', tag: 'span' }, text);
  const lines: readonly string[] = [
    `${pvTok('kw.import', 'import')} ${bracket(1, '{')} createServer ${bracket(1, '}')} ${pvTok('kw.import', 'from')} ${pvTok('lit.string', "'node:http'")};`,
    '',
    `${pvTok('kw.decl', 'const')} ${pvTok('id.const', 'PORT')} = ${pvTok('lit.number', '8080')};`,
    '',
    `${pvTok('kw.import', 'export')} ${pvTok('kw.func', 'function')} ${pvTok('fn.decl', 'start')}(${pvTok('id.param', 'name')}: ${pvTok('type.primitive', 'string')}) ${pv({ spec: 'bg:editorBracketMatch.background', cls: 'pv-mark', tag: 'span' }, '{')}`,
    `${guide(true)}${pvTok('kw.decl', 'const')} ${pvTok('id.var', 'server')} = ${pvTok('fn.call', 'createServer')}${bracket(2, '(')}${bracket(3, '(')}req, res${bracket(3, ')')} ${pvTok('kw.arrow', '=>')} ${bracket(3, '{')}${pv({ spec: 'bg:editorCursor.foreground', cls: 'pv-cursor', tag: 'span' }, '')}`,
    `${guide(true)}${guide()}res.${pvTok('fn.call', 'end')}(\`${pv({ spec: 'bg:editor.selectionBackground', cls: 'pv-mark', tag: 'span' }, 'Hello')}, \${${pv({ spec: 'bg:editor.wordHighlightBackground', cls: 'pv-mark', tag: 'span' }, 'name')}}\`);`,
    `${guide(true)}${bracket(3, '}')}${bracket(2, ')')};`,
    `${guide(true)}${pv({ spec: 'fg:editorWhitespace.foreground ~:editor.renderWhitespace', cls: 'pv-ws', tag: 'span' }, '··')}${pvTok('cmt', '// listen on the shared port')}`,
    `${guide(true)}${pv({ spec: 'ul:editorWarning.foreground', cls: 'pv-squiggle', tag: 'span' }, 'server')}.${pvTok('fn.call', 'listen')}(${pv({ spec: 'fg:editorInlayHint.foreground bg:editorInlayHint.background ~:editor.inlayHints.enabled', cls: 'pv-inlay', tag: 'span' }, 'port:')}${pv({ spec: 'bg:editor.findMatchBackground', cls: 'pv-mark', tag: 'span' }, 'PORT')});`,
    `${pv({ spec: 'bg:editorBracketMatch.background', cls: 'pv-mark', tag: 'span' }, '}')}`,
  ];
  const CURRENT = 5;
  const body = lines
    .map((html, i) => {
      const cls = i === CURRENT ? 'pv-line pv-current' : 'pv-line';
      const spec = i === CURRENT ? 'bg:editor.lineHighlightBackground ol:editor.lineHighlightBorder ~:editor.renderLineHighlight' : '';
      return `<div class="${cls}" data-pv="${spec}">${html || ' '}</div>`;
    })
    .join('')
    // The other match of the search for PORT.
    .replace(`${pvTok('id.const', 'PORT')}`, pv({ spec: 'bg:editor.findMatchHighlightBackground', cls: 'pv-mark', tag: 'span' }, 'PORT'));
  return pv({ spec: 'bg:editor.background fg:editor.foreground', cls: 'pv pv-editor' }, `${pv({ spec: 'bg:editorGroupHeader.tabsBackground bb:tab.border', cls: 'pv-tabs' }, `${pv({ spec: 'bg:tab.activeBackground fg:tab.activeForeground bt:tab.activeBorderTop br:tab.border', cls: 'pv-tab active' }, 'server.ts')}${pv({ spec: 'bg:tab.inactiveBackground fg:tab.inactiveForeground br:tab.border', cls: 'pv-tab' }, 'routes.ts')}`)}
    <div class="pv-body">
      ${pv({ spec: 'bg:editorGutter.background', cls: 'pv-gutter' }, lines.map((_, i) => ln(i + 1, i === CURRENT)).join(''))}
      ${pv({ spec: '~:editor.fontFamily ~:editor.fontSize ~:editor.fontWeight ~:editor.lineHeight ~:editor.letterSpacing ~:editor.fontLigatures ~:editor.cursorStyle ~:editor.cursorBlinking ~:editor.bracketPairColorization.enabled', cls: 'pv-code' }, body)}
      ${pv({ spec: 'bl:editorRuler.foreground', cls: 'pv-ruler', tag: 'span' }, '')}
      ${pv({ spec: 'bg:minimap.background ~:editor.minimap.enabled', cls: 'pv-minimap' }, '<i></i><i></i><i></i><i></i><i></i><i></i>')}
    </div>
    ${pv({ spec: 'bg:editorSuggestWidget.background ~:editorWidget.background', cls: 'pv-widget' }, `${pv({ spec: 'bg:editorSuggestWidget.selectedBackground', cls: 'pv-suggest active' }, 'createServer')}<div class="pv-suggest">createSecureServer</div>`)}
    ${pv({ spec: 'bg:editorHoverWidget.background', cls: 'pv-hover' }, '<b>function</b> createServer(): Server')}`);
}

function sidebarPreview(): string {
  interface TreeNode {
    depth: number;
    label: string;
    spec?: string;
    cls?: string;
    /** The git status letter shown on the right. */
    git?: string;
  }
  const GUIDE = '<span class="pv-tguide" data-pv="bc:tree.indentGuidesStroke ~:workbench.tree.renderIndentGuides ~:workbench.tree.indent"></span>';
  const node = ({ depth, label, spec = '', cls = '', git = '' }: TreeNode): string =>
    `<div class="pv-node d${depth} ${cls}" data-pv="${spec}">${GUIDE.repeat(depth)}<span class="pv-label">${esc(label)}</span>${git ? `<span class="pv-git">${esc(git)}</span>` : ''}</div>`;
  const status = (name: string): string => `fg:gitDecoration.${name}ResourceForeground`;
  const tree = [
    node({ depth: 0, label: '▾ src', cls: 'pv-expanded' }),
    node({ depth: 1, label: '▾ core', cls: 'pv-expanded' }),
    node({ depth: 0, label: '▾ src/core', cls: 'pv-compact', spec: '~:explorer.compactFolders' }),
    node({ depth: 2, label: 'customizations.ts', spec: status('modified'), git: 'M' }),
    node({ depth: 2, label: 'profile.ts', spec: status('untracked'), git: 'U' }),
    node({ depth: 2, label: 'merge.ts', spec: status('conflicting'), git: '!' }),
    node({ depth: 1, label: 'panel.ts', spec: `${status('modified')} bg:list.hoverBackground`, git: 'M' }),
    node({ depth: 0, label: '▾ media' }),
    node({ depth: 1, label: 'main.ts', spec: 'bg:list.activeSelectionBackground fg:list.activeSelectionForeground ol:list.focusOutline ~:list.inactiveSelectionBackground', cls: 'pv-selected' }),
    node({ depth: 1, label: 'theme.css', spec: status('added'), git: 'A' }),
    node({ depth: 0, label: '▸ dist', spec: status('ignored') }),
    node({ depth: 0, label: 'CHANGELOG.md', spec: status('deleted'), cls: 'pv-deleted', git: 'D' }),
  ].join('');
  const act = (glyph: string, spec: string, extra = ''): string => `<span class="pv-act ${extra}" data-pv="${spec}">${glyph}</span>`;
  return pv({ spec: '~:workbench.sideBar.location ~:window.zoomLevel', cls: 'pv pv-workbench' }, `${pv({ spec: 'bg:activityBar.background', cls: 'pv-activity' }, `${act('⧉', 'fg:activityBar.foreground bl:activityBar.activeBorder', 'active')}${act('⌕', 'fg:activityBar.inactiveForeground')}${act('⑂', 'fg:activityBar.inactiveForeground', 'with-badge')}${pv({ spec: 'bg:activityBarBadge.background fg:activityBarBadge.foreground', cls: 'pv-badge', tag: 'span' }, '3')}${act('▷', 'fg:activityBar.inactiveForeground')}`)}
    ${pv({ spec: 'bg:sideBar.background fg:sideBar.foreground br:sideBar.border', cls: 'pv-side' }, `${pv({ spec: 'fg:sideBarTitle.foreground', cls: 'pv-side-title' }, 'EXPLORER')}${pv({ spec: 'bg:sideBarSectionHeader.background fg:sideBarSectionHeader.foreground', cls: 'pv-section' }, '▾ PERSONIFY')}<div class="pv-tree">${tree}</div>`)}
    <div class="pv-editor-stub"></div>`);
}

function terminalPreview(): string {
  const a = (color: string, text: string): string => pv({ spec: `fg:terminal.ansi${color}`, tag: 'span' }, esc(text));
  const prompt = `${a('Green', 'you')} ${a('Blue', '~/project')} ${a('Magenta', 'main')} $ `;
  const lines = [
    `${prompt}git status -s`,
    `${a('Yellow', ' M')} src/panel.ts`,
    `${a('Red', ' D')} CHANGELOG.md`,
    `${a('BrightGreen', '??')} src/core/profile.ts`,
    `${prompt}npm test`,
    `${a('BrightBlack', '> personify@0.1.0 test')}`,
    `${a('Green', '  ✔')} parses keybindings.json`,
    `${a('Red', '  ✖')} exports a profile ${a('Cyan', '(3 ≠ 4)')}`,
    `${a('BrightYellow', '  ⚠')} 1 test skipped`,
    `${prompt}${pv({ spec: 'bg:terminal.selectionBackground', cls: 'pv-mark', tag: 'span' }, 'npm run build')}${pv({ spec: 'bg:terminalCursor.foreground fg:terminalCursor.background ~:terminal.integrated.cursorStyle ~:terminal.integrated.cursorBlinking', cls: 'pv-tcursor', tag: 'span' }, ' ')}`,
  ];
  const names = ['Black', 'Red', 'Green', 'Yellow', 'Blue', 'Magenta', 'Cyan', 'White'];
  const palette = ['', 'Bright']
    .map((b) => `<div class="pv-palette">${names.map((n) => pv({ spec: `bg:terminal.ansi${b}${n}`, cls: 'pv-chip', tag: 'span' }, '')).join('')}</div>`)
    .join('');
  return pv({ spec: 'bg:panel.background bt:panel.border', cls: 'pv pv-panel' }, `<div class="pv-ptabs">${pv({ spec: 'fg:panelTitle.inactiveForeground', cls: 'pv-ptab', tag: 'span' }, 'PROBLEMS')}${pv({ spec: 'fg:panelTitle.inactiveForeground', cls: 'pv-ptab', tag: 'span' }, 'OUTPUT')}${pv({ spec: 'fg:panelTitle.activeForeground bb:panelTitle.activeBorder', cls: 'pv-ptab active', tag: 'span' }, 'TERMINAL')}</div>
    <div class="pv-term-wrap">
      ${pv({ spec: 'bg:terminal.background fg:terminal.foreground ~:terminal.integrated.fontFamily ~:terminal.integrated.fontSize ~:terminal.integrated.fontWeight ~:terminal.integrated.fontWeightBold ~:terminal.integrated.lineHeight ~:terminal.integrated.letterSpacing ~:terminal.integrated.minimumContrastRatio', cls: 'pv-term' }, `${lines.map((l) => `<div class="pv-tline">${l}</div>`).join('')}${palette}`)}
      ${pv({ spec: 'bg:terminal.background fg:terminal.foreground bl:terminal.border', cls: 'pv-term pv-split' }, `<div class="pv-tline">${a('BrightBlack', 'zsh')}</div>`)}
    </div>`);
}

function windowPreview(): string {
  const line = (text: string): string => `<div class="pv-wline">${text}</div>`;
  return pv({ spec: 'bg:editor.background fg:editor.foreground', cls: 'pv pv-window' }, `${pv({ spec: 'bg:titleBar.activeBackground fg:titleBar.activeForeground bb:titleBar.border', cls: 'pv-title' }, `<span class="pv-lights">● ● ●</span>${pv({ spec: 'bg:commandCenter.background fg:commandCenter.foreground bc:commandCenter.border', cls: 'pv-center', tag: 'span' }, '⌕ my-project')}`)}
    <div class="pv-wbody">
      ${pv({ spec: 'bg:quickInput.background fg:quickInput.foreground', cls: 'pv-quick' }, `${pv({ spec: 'bg:input.background fg:input.foreground bc:focusBorder', cls: 'pv-field' }, '&gt;format')}${line(`Format Document ${pv({ spec: 'bg:badge.background fg:badge.foreground', cls: 'pv-wbadge', tag: 'span' }, '2')}`)}${line('Format Selection')}`)}
      <div class="pv-form">
        ${pv({ spec: 'bg:input.background fg:input.placeholderForeground bc:input.border', cls: 'pv-field' }, 'Search settings')}
        ${pv({ spec: 'bg:dropdown.background fg:dropdown.foreground bc:input.border', cls: 'pv-field' }, 'User ▾')}
      </div>
      ${pv({ spec: 'bg:notifications.background fg:notifications.foreground bc:notifications.border', cls: 'pv-notice' }, `<div>ⓘ Do you want to save the changes?</div><div class="pv-buttons">${pv({ spec: 'bg:button.background fg:button.foreground ~:button.hoverBackground', cls: 'pv-btn', tag: 'span' }, 'Save')}${pv({ spec: 'bg:button.secondaryBackground fg:button.secondaryForeground', cls: 'pv-btn', tag: 'span' }, "Don't Save")}</div>`)}
    </div>
    ${pv({ spec: 'bg:statusBar.background fg:statusBar.foreground bt:statusBar.border', cls: 'pv-status' }, `${pv({ spec: 'bg:statusBarItem.remoteBackground fg:statusBarItem.remoteForeground', cls: 'pv-remote', tag: 'span' }, '&gt;&lt;')} ⎇ main  ✖ 1  ⚠ 1`)}`);
}

export const PREVIEWS: Record<string, () => string> = { editor: editorPreview, sidebar: sidebarPreview, terminal: terminalPreview, window: windowPreview };
