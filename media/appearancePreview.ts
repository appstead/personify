// The live preview of the Appearance page.
import { $, $$, $opt, esc } from './dom.js';
import { PV_PROPS, themeVar } from './previews.js';
import { paintToken } from './sample.js';
import { S } from './state.js';
import { shownStyle, styleKey } from './tokenStyle.js';

/** The effective value of a setting: what is set here, else what applies, else the default. */
function settingNow(key: string): SettingValue | null {
  const st = S.appearance?.settings[key];
  return st ? (st.value ?? st.effective ?? st.def) : null;
}

function applyFont(el: HTMLElement, prefix: 'editor' | 'terminal.integrated'): void {
  const fallback = (key: string): SettingValue | null => settingNow(`${prefix}.${key}`) ?? (prefix === 'terminal.integrated' ? settingNow(`editor.${key}`) : null);
  const family = fallback('fontFamily');
  const size = Number(fallback('fontSize')) || 13;
  const lh = Number(settingNow(`${prefix}.lineHeight`)) || 0;
  // The editor takes pixels (0 = automatic, under 8 = a factor); the terminal takes a factor.
  const lineHeight = prefix === 'editor' ? (lh === 0 ? '1.5' : lh < 8 ? String(lh) : `${lh}px`) : String(lh || 1.2);
  el.style.fontFamily = family ? String(family) : '';
  el.style.fontSize = `${size}px`;
  el.style.lineHeight = lineHeight;
  el.style.letterSpacing = `${Number(settingNow(`${prefix}.letterSpacing`)) || 0}px`;
  el.style.fontWeight = String(settingNow(`${prefix}.fontWeight`) ?? 'normal');
  if (prefix === 'editor') el.style.fontVariantLigatures = settingNow('editor.fontLigatures') === true ? 'normal' : 'none';
}

export function syncPreview(): void {
  const root = $opt('#tab-appearance .pv');
  const state = S.appearance;
  if (!root || !state) return;
  for (const el of [root, ...$$<HTMLElement>('[data-pv]', root)]) {
    for (const part of (el.dataset.pv ?? '').split(/\s+/)) {
      const [kind, key] = part.split(':');
      const prop = kind ? PV_PROPS[kind] : undefined;
      if (!prop || !key) continue;
      // Borders and outlines must not fall back to the text color when the theme leaves them unset.
      el.style.setProperty(prop, state.colors[key] ?? themeVar(key, kind === 'fg' ? '' : ', transparent'));
    }
  }
  const code = $opt('.pv-code', root);
  if (code) {
    // Line numbers share the editor font, so they stay level with their lines.
    applyFont($('.pv-body', root), 'editor');
    root.classList.toggle('cursor-block', String(settingNow('editor.cursorStyle')).startsWith('block'));
    root.classList.toggle('cursor-underline', String(settingNow('editor.cursorStyle')).startsWith('underline'));
    root.dataset.lineHighlight = String(settingNow('editor.renderLineHighlight') ?? 'line');
    root.classList.toggle('no-minimap', settingNow('editor.minimap.enabled') === false);
    root.classList.toggle('no-brackets', settingNow('editor.bracketPairColorization.enabled') === false);
    root.classList.toggle('no-inlay', String(settingNow('editor.inlayHints.enabled')).startsWith('off'));
    for (const span of $$('.pt', code)) paintToken(span, shownStyle(styleKey('jsts', span.dataset.item ?? '')));
  }
  const term = $$('.pv-term', root);
  for (const t of term) applyFont(t, 'terminal.integrated');
  if (term.length) root.classList.toggle('cursor-line', String(settingNow('terminal.integrated.cursorStyle')) === 'line');
  if (term.length) root.classList.toggle('cursor-underline', String(settingNow('terminal.integrated.cursorStyle')) === 'underline');
  if ($opt('.pv-tree', root)) {
    root.style.setProperty('--pv-indent', `${Number(settingNow('workbench.tree.indent')) || 8}px`);
    root.dataset.guides = String(settingNow('workbench.tree.renderIndentGuides') ?? 'onHover');
    root.classList.toggle('compact', settingNow('explorer.compactFolders') !== false);
    root.classList.toggle('side-right', settingNow('workbench.sideBar.location') === 'right');
  }
}

/** Outlines where a setting shows up in the preview, and says so under it. */
export function highlightPreview(key: string): void {
  const root = $opt('#tab-appearance .pv');
  if (!root) return;
  let hits = 0;
  for (const el of [root, ...$$('[data-pv]', root)]) {
    const on = Boolean(key) && (el.dataset.pv ?? '').split(/\s+/).some((p) => p.endsWith(`:${key}`));
    el.classList.toggle('pv-hl', on && el !== root);
    if (on) hits++;
  }
  const item = S.catalog.areas.flatMap((a) => a.groups.flatMap((g) => g.items)).find((i) => i.kind !== 'note' && i.key === key);
  const label = item && item.kind !== 'note' ? item.label : '';
  $('#pv-caption').innerHTML = !key
    ? 'Hover a setting to see where it lands. Click the preview to find its setting.'
    : hits
      ? `<b>${esc(label)}</b> · <code class="key">${esc(key)}</code>`
      : `<b>${esc(label)}</b> is not shown in the preview.`;
}
