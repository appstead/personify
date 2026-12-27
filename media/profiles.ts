// The Profiles page: setups, snapshots, files and Reset.
import { openDialog } from './dialog.js';
import { $, $opt, esc, targetOf, toast } from './dom.js';
import { S, flushPending, openSettings, send } from './state.js';
import { renderThemeColors, themeColorsHtml, wireThemeColors } from './themeColors.js';

export interface SetupCounts {
  hotkeys: number;
  appearance: number;
  syntax: number;
}
let setup: SetupCounts = { hotkeys: 0, appearance: 0, syntax: 0 };

export function wireProfiles(): void {
  const root = $('#tab-profiles');
  root.innerHTML = `
    <div class="content wide">
      <div class="content-head">
        <div><h2>Profiles & backup</h2><p>Save your setup to a file, move it to another machine, or roll back.</p></div>
        <div class="actions"><button class="btn secondary" data-p="import">Import…</button><button class="btn" data-p="export">Export profile…</button></div>
      </div>
      <section class="card setup-card">
        <h3>Your setup</h3>
        <p class="muted" id="setup-line"></p>
        <div class="setup-bar" id="setup-bar"><span class="seg-hotkeys"></span><span class="seg-appearance"></span><span class="seg-syntax"></span></div>
        <div class="setup-foot">
          <div class="setup-legend" id="setup-legend"></div>
          <label class="check"><input type="checkbox" id="exp-kb" checked> Export includes keybindings.json</label>
        </div>
      </section>
      <section class="card">
        <div class="card-head"><h3>Setups <small>Looks to switch between: the VS Code theme, colors, fonts and syntax colors from your user settings.</small></h3><button class="btn secondary" data-p="save-setup">Save as setup…</button></div>
        <div id="setup-list"></div>
      </section>
      ${themeColorsHtml}
      <div class="profiles-grid">
        <section class="card">
          <div class="card-head"><h3>Snapshots <small>Taken before anything that changes a lot, so it can be undone.</small></h3><button class="btn secondary" data-p="save-snapshot">Take snapshot…</button></div>
          <div class="timeline" id="snap-list"></div>
        </section>
        <div class="profiles-side">
          <section class="card files-card">
            <h3>Where things are stored</h3>
            <div class="file-row"><div><code>settings.json</code><small>Colors, fonts and syntax colors. Save to picks user settings or this workspace's <code>.vscode/settings.json</code>.</small></div><button class="btn ghost" data-p="settings">Open ↗</button></div>
            <div class="file-row"><div><code>keybindings.json</code><small>Hotkeys, always user-wide. A copy is kept next to it as <code>keybindings.json.personify-backup</code> before the first change of a session.</small></div><button class="btn ghost" data-p="keybindings">Open ↗</button></div>
          </section>
          <section class="card danger-card">
            <h3>Reset Personify customizations</h3>
            <p>Removes every color, font and syntax rule Personify wrote to the target in the top bar. A snapshot is taken first, so this can be undone.</p>
            <button class="btn danger" data-p="reset">Reset…</button>
          </section>
        </div>
      </div>
    </div>`;
  root.addEventListener('click', (e) => {
    const t = targetOf(e);
    const restore = t?.closest<HTMLElement>('[data-restore]');
    if (restore) {
      const snap = S.snapshots.find((s) => s.id === restore.dataset.restore);
      return snap && send({ type: 'restoreSnapshot', id: snap.id });
    }
    const remove = t?.closest<HTMLElement>('[data-delete-snapshot]');
    const snapshot = remove && S.snapshots.find((s) => s.id === remove.dataset.deleteSnapshot);
    if (snapshot) return confirmDelete('snapshot', snapshot.reason, () => send({ type: 'deleteSnapshot', id: snapshot.id }));
    const row = t?.closest<HTMLElement>('[data-setup]');
    const action = t?.closest<HTMLElement>('[data-setup-action]')?.dataset.setupAction;
    const setup = S.setups.find((s) => s.id === row?.dataset.setup);
    if (setup && action === 'apply') return send({ type: 'applySetup', id: setup.id });
    if (setup && action === 'delete') return confirmDelete('setup', setup.name, () => send({ type: 'deleteSetup', id: setup.id }));
    const b = t?.closest<HTMLElement>('[data-p]');
    if (!b) return;
    switch (b.dataset.p) {
      case 'export':
        return send({ type: 'export', includeKeybindings: $<HTMLInputElement>('#exp-kb').checked });
      case 'import':
        return send({ type: 'import' });
      case 'save-setup':
        return openNameDialog({ title: 'Save as setup', placeholder: 'e.g. Work, Presentation, Evening', taken: S.setups.map((s) => s.name), save: (name) => send({ type: 'saveSetup', name }) });
      case 'save-snapshot':
        return openNameDialog({ title: 'Take a snapshot', placeholder: 'e.g. Before the redesign', taken: [], save: (name) => send({ type: 'saveSnapshot', name }) });
      case 'revert':
        return send({ type: 'revertSession' });
      case 'reset':
        return openResetDialog();
      case 'settings':
        return openSettings();
      case 'keybindings':
        return send({ type: 'openKeybindingsJson' });
    }
  });
  wireThemeColors(root);
  renderSnapshots();
  renderSetups();
  renderThemeColors();
}

export function renderSetup(counts: SetupCounts): void {
  setup = counts;
  const line = $opt('#setup-line');
  if (!line) return;
  const total = counts.hotkeys + counts.appearance + counts.syntax;
  const parts: readonly (readonly [keyof SetupCounts, string])[] = [
    ['hotkeys', 'Hotkeys'],
    ['appearance', 'Appearance'],
    ['syntax', 'Syntax colors'],
  ];
  line.textContent = total ? `${total} customization${total === 1 ? '' : 's'} across ${parts.filter(([k]) => counts[k]).length} area${parts.filter(([k]) => counts[k]).length === 1 ? '' : 's'}` : 'Nothing customized yet: your theme decides everything.';
  for (const [key] of parts) $(`#setup-bar .seg-${key}`).style.flexGrow = String(counts[key]);
  $('#setup-bar').classList.toggle('empty', !total);
  $('#setup-legend').innerHTML = parts.map(([key, label]) => `<span class="legend-item"><i class="dot-${key}"></i>${label} <b>${counts[key]}</b></span>`).join('');
}

const DAY = 86_400_000;
/** "Today, 09:14", "Yesterday, 18:40" or "Oct 24". */
function when(at: number): string {
  const d = new Date(at);
  const time = d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (at >= today.getTime()) return `Today, ${time}`;
  if (at >= today.getTime() - DAY) return `Yesterday, ${time}`;
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function renderSnapshots(): void {
  const box = $opt('#snap-list');
  if (!box) return;
  type Entry = { at: number; html: string };
  const entries: Entry[] = S.snapshots.map((s) => ({
    at: s.at,
    html: `<div class="tl-item"><span class="tl-dot"></span><div class="tl-text"><b>${esc(s.named ? s.reason : when(s.at))}</b><small>${esc(s.named ? when(s.at) : s.reason)}</small></div><button class="btn secondary" data-restore="${esc(s.id)}">Restore</button>${s.named ? `<button class="icon-btn" data-delete-snapshot="${esc(s.id)}" title="Delete this snapshot">✕</button>` : ''}</div>`,
  }));
  if (S.sessionStart) {
    entries.push({
      at: S.sessionStart,
      html: `<div class="tl-item"><span class="tl-dot"></span><div class="tl-text"><b>${esc(when(S.sessionStart))}</b><small>This session started</small></div><button class="btn secondary" data-p="revert">Revert to this</button></div>`,
    });
  }
  entries.sort((a, b) => b.at - a.at);
  box.innerHTML = `<div class="tl-item now"><span class="tl-dot"></span><div class="tl-text"><b>Now</b><small>Your current setup</small></div><span class="badge badge-live">Live</span></div>${entries.map((e) => e.html).join('')}${S.snapshots.length ? '' : '<div class="tl-note muted small">Snapshots appear here before an import, a reset, a revert or a restore.</div>'}`;
}

export function renderSetups(): void {
  const box = $opt('#setup-list');
  if (!box) return;
  box.innerHTML = S.setups.length
    ? S.setups
        .map((s) => `<div class="file-row" data-setup="${esc(s.id)}"><div><b>${esc(s.name)}</b><small>${esc(s.theme ?? 'Any theme')} · saved ${esc(when(s.at))}</small></div><button class="btn secondary" data-setup-action="apply">Switch</button><button class="icon-btn" data-setup-action="delete" title="Delete this setup">✕</button></div>`)
        .join('') + '<div class="muted small setup-tip">The command <b>Personify: Switch Setup</b> does the same without this panel, and can have a shortcut.</div>'
    : '<div class="muted small setup-tip">No setups yet. Save the look you have now, change it, save another, and switch between them in one click.</div>';
}

interface NameDialog {
  title: string;
  placeholder: string;
  /** Names that saving would replace. */
  taken: readonly string[];
  save: (name: string) => void;
}

function openNameDialog({ title, placeholder, taken, save }: NameDialog): void {
  const dialog = openDialog({
    title,
    body: `<label class="field"><span>Name</span><input type="text" class="text" id="dlg-name" maxlength="80" placeholder="${esc(placeholder)}" spellcheck="false"></label>
      <div class="modal-actions"><button class="btn secondary" data-d="cancel">Cancel</button><button class="btn" data-d="save" id="dlg-save" disabled>Save</button></div>`,
    onAction: () => {
      // What was typed a moment ago belongs in it.
      flushPending();
      save(input.value.trim());
    },
  });
  const input = $<HTMLInputElement>('#dlg-name', dialog);
  const button = $<HTMLButtonElement>('#dlg-save', dialog);
  input.addEventListener('input', () => {
    const name = input.value.trim();
    button.disabled = !name;
    button.textContent = taken.some((t) => t.toLowerCase() === name.toLowerCase()) ? 'Replace' : 'Save';
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !button.disabled) button.click();
  });
  input.focus();
}

function confirmDelete(what: 'setup' | 'snapshot', name: string, run: () => void): void {
  openDialog({
    title: `Delete the ${what} ${name}?`,
    tone: 'danger',
    body: `<p class="muted">This cannot be undone. Your settings stay as they are.</p>
      <div class="modal-actions"><button class="btn secondary" data-d="cancel">Cancel</button><button class="btn danger" data-d="delete">Delete</button></div>`,
    onAction: run,
  });
}

function openResetDialog(): void {
  const n = setup.appearance + setup.syntax;
  if (!n) return toast('Nothing to reset: Personify has not changed anything here');
  const p = S.prefs;
  const target = p ? `${p.scope === 'workspace' ? 'workspace' : 'user'} settings${p.themeMode === 'current' ? ` for “${p.theme}”` : ''}` : 'settings';
  openDialog({
    title: 'Reset Personify customizations?',
    tone: 'danger',
    body: `<p class="muted">This removes what Personify wrote to ${esc(target)}.</p>
      <div class="dlg-list">
        <div class="dlg-row"><span>Appearance<small>colors and fonts</small></span><b class="err-text">${setup.appearance}</b></div>
        <div class="dlg-row"><span>Syntax colors<small>tokens and custom scopes</small></span><b class="err-text">${setup.syntax}</b></div>
        <div class="dlg-row"><span>Shortcuts<small>keybindings.json is not touched</small></span><b class="muted">0</b></div>
      </div>
      <div class="dlg-note ok">↺ <b>A snapshot is taken first.</b> Undo it any time from Profiles & backup → Snapshots.</div>
      <div class="modal-actions"><button class="btn secondary" data-d="cancel">Cancel</button><button class="btn danger" data-d="reset">Reset ${n} customization${n === 1 ? '' : 's'}</button></div>`,
    onAction: (action) => {
      if (action === 'reset') send({ type: 'resetAll' });
    },
  });
}
