// The dialog that takes the syntax or the terminal colors of another installed theme.
import { takeSyntax } from '../src/core/takeTheme.js';
import { openDialog } from './dialog.js';
import { $, $$, esc } from './dom.js';
import { paintToken, sampleHtml } from './sample.js';
import { S, flushPending, send } from './state.js';

export type ThemePart = 'syntax' | 'terminal';

/** Set while the dialog is open: takes the preview the host sends. */
let onPreview: ((preview: ThemePreview) => void) | null = null;
export const showThemePreview = (preview: ThemePreview): void => onPreview?.(preview);

const PROBLEMS: Record<Exclude<ThemeProblem, null>, string> = {
  tmTheme: 'This is an older .tmTheme file, which Personify cannot read.',
  notFound: 'The file of this theme could not be found.',
  unreadable: 'The file of this theme could not be read.',
};

interface Take {
  colors: Record<string, string>;
  syntax: SyntaxChange[];
}

export function openTakeDialog(part: ThemePart, lang: Language): void {
  flushPending();
  const themes = S.themes.filter((t) => t.name !== S.prefs?.theme).sort((a, b) => a.label.localeCompare(b.label));
  let take: Take = { colors: {}, syntax: [] };
  const what = part === 'syntax' ? 'syntax colors' : 'terminal colors';
  const dialog = openDialog({
    title: `Take the ${what} of a theme`,
    body: `<label class="field"><span>Theme</span><select class="select" id="take-theme">${themes.map((t) => `<option value="${esc(t.name)}">${esc(t.label)}</option>`).join('')}</select></label>
      <div class="take-preview" id="take-preview">${part === 'syntax' ? `<pre>${sampleHtml(lang)}</pre>` : '<div class="take-chips"></div>'}</div>
      <p class="muted small" id="take-note"></p>
      <p class="muted small">${part === 'syntax' ? 'Applies to every language on the Syntax page.' : 'Applies to the 16 ANSI colors.'} Your theme and everything else stay as they are.</p>
      <div class="modal-actions"><button class="btn secondary" data-d="cancel">Cancel</button><button class="btn" data-d="take" id="take-go" disabled>Apply</button></div>`,
    onAction: () => {
      const label = select.selectedOptions[0]?.textContent ?? select.value;
      send({ type: 'batch', label: `${part === 'syntax' ? 'Syntax' : 'Terminal'} colors taken from ${label}`, changes: { colors: take.colors, settings: {}, syntax: take.syntax, custom: null } });
    },
    onClose: () => (onPreview = null),
  });
  const select = $<HTMLSelectElement>('#take-theme', dialog);
  const box = $('#take-preview', dialog);
  const ask = (): void => {
    if (select.value) send({ type: 'themePreview', theme: select.value });
  };
  onPreview = (preview) => {
    // An answer for a theme that is no longer chosen.
    if (preview.theme !== select.value) return;
    const own = S.appearance?.colors ?? {};
    take =
      part === 'syntax'
        ? { colors: {}, syntax: takeSyntax({ wanted: preview.items, active: S.themeSyntax?.items ?? {}, own: S.syntax?.items ?? {} }) }
        : { colors: Object.fromEntries(Object.entries(preview.terminal).filter(([key, color]) => own[key]?.toLowerCase() !== color.toLowerCase())), syntax: [] };
    box.style.background = preview.background ?? '';
    box.style.color = preview.foreground ?? '';
    for (const el of $$('.tok', box)) paintToken(el, preview.items[`${lang.id}/${el.dataset.item ?? ''}`]);
    const chips = box.querySelector('.take-chips');
    if (chips) {
      chips.innerHTML = Object.keys(preview.terminal).map((key) => `<span class="pv-chip" data-key="${esc(key)}" title="${esc(key.replace('terminal.ansi', ''))}"></span>`).join('');
      for (const chip of $$('.pv-chip', box)) chip.style.background = preview.terminal[chip.dataset.key ?? ''] ?? '';
    }
    const count = take.syntax.length + Object.keys(take.colors).length;
    const found = part === 'syntax' ? preview.problem === null : Object.keys(preview.terminal).length > 0;
    $('#take-note', dialog).textContent = preview.problem ? PROBLEMS[preview.problem] : !found ? 'This theme does not set terminal colors.' : count ? `${count} color${count === 1 ? '' : 's'} will change.` : 'You already have these colors.';
    $<HTMLButtonElement>('#take-go', dialog).disabled = !count || preview.problem !== null;
  };
  select.addEventListener('change', ask);
  ask();
}
