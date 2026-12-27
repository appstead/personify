// The dialog that shows what an imported profile would change, and lets the user choose.
import { openDialog } from './dialog.js';
import { $, $$, $opt, esc, targetOf } from './dom.js';
import { keyHtml } from './keyLabels.js';
import { isMac, send } from './state.js';

function statusText({ status, by }: ImportShortcut): string {
  switch (status) {
    case 'new':
      return '';
    case 'present':
      return 'You have it';
    case 'taken':
      return `Takes over from ${by ?? ''}`;
    case 'unclear':
      return 'Check the keys: converting them was a guess';
    default: {
      const unknownStatus: never = status;
      return unknownStatus;
    }
  }
}

function shortcutHtml(s: ImportShortcut, checked: boolean): string {
  const details = [s.when && `when ${s.when}`, s.args !== null && `args ${s.args}`].filter(Boolean).join(' · ');
  const status = statusText(s);
  return `<label class="imp-shortcut ${s.status}">
    <input type="checkbox" data-shortcut="${s.index}" ${checked ? 'checked' : ''} ${s.status === 'present' ? 'disabled' : ''}>
    <span class="imp-key">${keyHtml(s.key)}</span>
    <span class="imp-cmd">${s.off ? 'Switch off ' : ''}<b>${esc(s.title)}</b> <code>${esc(s.command)}</code>${details ? `<small>${esc(details)}</small>` : ''}${status ? `<small class="imp-status">${esc(status)}</small>` : ''}</span>
  </label>`;
}

const ICON: Record<string, string> = { added: '+', changed: '~', removed: '−' };
/** What a change of many settings would do, line by line. */
export const diffListHtml = (diff: ProfileDiff, { none, max = 12 }: { none: string; max?: number }): string => {
  const shown = diff.entries.slice(0, max);
  const rows = shown
    .map((e) => `<div class="diff-row ${e.kind}"><i>${ICON[e.kind] ?? ''}</i><span class="diff-label">${esc(e.label)}</span><span class="diff-value">${e.from === null ? '' : `<code>${esc(e.from)}</code>`}${e.from !== null && e.to !== null ? ' → ' : ''}${e.to === null ? '' : `<code>${esc(e.to)}</code>`}</span></div>`)
    .join('');
  const more = diff.entries.length - shown.length;
  return `${rows}${more > 0 ? `<div class="diff-row muted"><i></i>and ${more} more</div>` : ''}${diff.same ? `<div class="diff-row same"><i>=</i>${diff.same} item${diff.same === 1 ? '' : 's'} already match</div>` : ''}${!diff.entries.length && !diff.same ? `<div class="diff-row muted">${esc(none)}</div>` : ''}`;
};

export function openImportDialog(preview: ImportPreview): void {
  let replace = false;
  let applied = false;
  let convert = preview.converted !== null;
  let chosen = new Set<number>();
  const summary = (diff: ProfileDiff): string => {
    const by = (k: string): number => diff.entries.filter((e) => e.kind === k).length;
    return `${by('added')} added · ${by('changed')} changed · ${by('removed')} removed`;
  };
  const list = (): readonly ImportShortcut[] => (convert && preview.converted ? preview.converted : preview.shortcuts);
  const addable = list().filter((s) => s.status !== 'present').length;
  const kb = preview.shortcuts.length
    ? `<label class="check dlg-kb"><input type="checkbox" id="imp-kb" ${addable ? '' : 'disabled'}> ${addable ? `Also add shortcuts: the file has ${addable} that you don't` : `You already have the file's ${preview.shortcuts.length} shortcuts`}</label>
       <div class="hidden" id="imp-kb-box">
         ${preview.converted ? `<label class="check"><input type="checkbox" id="imp-convert" checked> Convert keys from ${isMac() ? 'Windows / Linux (Ctrl → Cmd)' : 'macOS (Cmd → Ctrl)'}</label>` : ''}
         <div class="imp-shortcuts" id="imp-shortcuts"></div>
         <div class="dlg-note warn">A shortcut can run any command. Add them only from a file you trust.</div>
       </div>`
    : '';
  const dialog = openDialog({
    title: `Import ${preview.file}`,
    body: `<div class="dlg-mode"><span class="muted">How</span><div class="seg" id="imp-mode"><button data-mode="merge" class="active">Merge with mine</button><button data-mode="replace">Replace mine</button></div></div>
      <div class="dlg-sub">What changes</div>
      <div class="diff-list" id="imp-list"></div>
      <div class="dlg-summary"><b id="imp-summary"></b><span class="muted">A snapshot of your current setup is taken first.</span></div>
      ${kb}
      <div class="modal-actions"><button class="btn secondary" data-d="cancel">Cancel</button><button class="btn" data-d="import" id="imp-go"></button></div>`,
    onAction: (action) => {
      if (action !== 'import') return;
      applied = true;
      send({ type: 'importApply', replace, convert, shortcuts: withShortcuts() ? [...chosen] : [] });
    },
    onClose: () => {
      if (!applied) send({ type: 'importCancel' });
    },
  });
  const withShortcuts = (): boolean => $opt<HTMLInputElement>('#imp-kb', dialog)?.checked === true;
  const renderShortcuts = (): void => {
    const box = $opt('#imp-shortcuts', dialog);
    if (!box) return;
    chosen = new Set(list().flatMap((s) => (s.suggested ? [s.index] : [])));
    box.innerHTML = list().map((s) => shortcutHtml(s, chosen.has(s.index))).join('');
  };
  const sync = (): void => {
    const diff = replace ? preview.replace : preview.merge;
    $('#imp-list', dialog).innerHTML = diffListHtml(diff, { none: 'The file has no colors, fonts or syntax rules.' });
    $('#imp-summary', dialog).textContent = summary(diff);
    $$('#imp-mode button', dialog).forEach((b) => b.classList.toggle('active', (b.dataset.mode === 'replace') === replace));
    $opt('#imp-kb-box', dialog)?.classList.toggle('hidden', !withShortcuts());
    const k = withShortcuts() ? chosen.size : 0;
    const n = diff.entries.length;
    const go = $<HTMLButtonElement>('#imp-go', dialog);
    go.disabled = !n && !k;
    const parts = [n ? `${n} change${n === 1 ? '' : 's'}` : '', k ? `${k} shortcut${k === 1 ? '' : 's'}` : ''].filter(Boolean);
    go.textContent = parts.length ? `Import ${parts.join(' and ')}` : 'Nothing to import';
  };
  dialog.addEventListener('click', (e) => {
    const mode = targetOf(e)?.closest<HTMLElement>('[data-mode]');
    if (!mode) return;
    replace = mode.dataset.mode === 'replace';
    sync();
  });
  dialog.addEventListener('change', (e) => {
    const t = e.target;
    if (!(t instanceof HTMLInputElement)) return;
    if (t.id === 'imp-convert') {
      convert = t.checked;
      renderShortcuts();
    } else if (t.dataset.shortcut) {
      if (t.checked) chosen.add(Number(t.dataset.shortcut));
      else chosen.delete(Number(t.dataset.shortcut));
    }
    sync();
  });
  renderShortcuts();
  sync();
}
