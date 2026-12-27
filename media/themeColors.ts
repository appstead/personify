// The card that lists which themes have colors of their own, and copies them from one theme to another.
import { diffListHtml } from './importDialog.js';
import { openDialog } from './dialog.js';
import { $, $opt, esc, targetOf } from './dom.js';
import { S, flushPending, send } from './state.js';

const nameOf = (theme: string | null): string => theme ?? 'All themes';
/** The value of an option; no theme has an empty name. */
const toTheme = (value: string): string | null => value || null;

export const themeColorsHtml = `
  <section class="card">
    <div class="card-head"><h3>Colors per theme <small>Colors and syntax colors you keep for one theme or for all of them, in the settings that Save to names.</small></h3></div>
    <div id="theme-colors"></div>
  </section>`;

export function renderThemeColors(): void {
  const box = $opt('#theme-colors');
  if (!box) return;
  const rows = S.customizedThemes.map(({ theme, count }) => {
    const id = esc(theme ?? '');
    return `<div class="file-row" data-theme="${id}"><div><b>${esc(nameOf(theme))}</b><small>${count} color${count === 1 ? '' : 's'}${theme !== null && theme === S.prefs?.theme ? ' · the theme you use now' : ''}</small></div><button class="btn secondary" data-theme-action="copy">Copy to…</button><button class="btn ghost" data-theme-action="clear">Clear</button></div>`;
  });
  box.innerHTML = rows.join('') || '<div class="muted small setup-tip">No colors changed yet.</div>';
}

export function wireThemeColors(root: HTMLElement): void {
  root.addEventListener('click', (e) => {
    const b = targetOf(e)?.closest<HTMLElement>('[data-theme-action]');
    const row = b?.closest<HTMLElement>('[data-theme]');
    if (!b || !row) return;
    const theme = toTheme(row.dataset.theme ?? '');
    if (b.dataset.themeAction === 'copy') return openCopyDialog(theme);
    flushPending();
    send({ type: 'clearTheme', theme });
  });
}

/** Set while the dialog is open: takes the preview the host sends. */
let onPreview: ((preview: CopyPreview) => void) | null = null;
export const showCopyPreview = (preview: CopyPreview): void => onPreview?.(preview);

function openCopyDialog(from: string | null): void {
  flushPending();
  const names = new Map(S.themes.map((t) => [t.name, t.label]));
  for (const { theme } of S.customizedThemes) if (theme !== null && !names.has(theme)) names.set(theme, theme);
  names.delete(from ?? '');
  const active = S.prefs?.theme ?? '';
  const options = [...(from === null ? [] : [['', 'All themes'] as const]), ...[...names].sort((a, b) => a[1].localeCompare(b[1]))];
  const start = names.has(active) ? active : (options[0]?.[0] ?? '');
  const dialog = openDialog({
    title: `Copy the colors of ${nameOf(from)}`,
    body: `<label class="field"><span>To</span><select class="select" id="copy-to">${options.map(([value, label]) => `<option value="${esc(value)}" ${value === start ? 'selected' : ''}>${esc(label)}${value && value === active ? ' (in use)' : ''}</option>`).join('')}</select></label>
      <label class="check"><input type="checkbox" id="copy-move"> Move them: remove from ${esc(nameOf(from))}</label>
      <div class="dlg-sub">What changes</div>
      <div class="diff-list" id="copy-list"></div>
      <p class="muted small">Fonts and sizes are not copied: they do not depend on the theme.</p>
      <div class="modal-actions"><button class="btn secondary" data-d="cancel">Cancel</button><button class="btn" data-d="copy" id="copy-go" disabled>Copy</button></div>`,
    onAction: () => send({ type: 'copyTheme', from, to: toTheme(select.value), move: move.checked }),
    onClose: () => (onPreview = null),
  });
  const select = $<HTMLSelectElement>('#copy-to', dialog);
  const move = $<HTMLInputElement>('#copy-move', dialog);
  const go = $<HTMLButtonElement>('#copy-go', dialog);
  let changes = 0;
  const sync = (): void => {
    go.textContent = move.checked ? 'Move' : 'Copy';
    go.disabled = !changes && !move.checked;
  };
  const ask = (): void => send({ type: 'copyPreview', from, to: toTheme(select.value) });
  onPreview = (preview) => {
    // An answer for a theme that is no longer chosen.
    if (preview.to !== toTheme(select.value)) return;
    changes = preview.diff.entries.length;
    $('#copy-list', dialog).innerHTML = diffListHtml(preview.diff, { none: 'Nothing to copy.' });
    sync();
  };
  select.addEventListener('change', ask);
  move.addEventListener('change', sync);
  ask();
}
