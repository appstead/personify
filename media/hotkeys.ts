// The Hotkeys page: the table of shortcuts, changing one in its row, and the Add dialog.
import { conflictsOf, findConflicts } from '../src/core/conflicts.js';
import { normalizeKey } from '../src/core/keys.js';
import { RUN_COMMANDS, argsText, stepsOf } from '../src/core/sequence.js';
import { wireArgsEditor } from './argsEditor.js';
import { $, $$, $opt, esc, targetOf, toast } from './dom.js';
import { keyFromEvent, keyHtml } from './keyLabels.js';
import { KB_FILTERS, S, debounce, isMac, send } from './state.js';
import type { KbEdit, KbFilter } from './state.js';

/** A keybinding row with what the table derives from it. */
type ViewRow = KeybindingRow & { nk: string; removed: boolean; conflicts: readonly RowConflict[] };
type RowConflict = Conflict<Shortcut & { title: string }>;
/** A command without a shortcut, shown under "Without shortcut". */
interface CommandRow {
  source: 'unbound';
  id: string;
  command: string;
  title: string;
  key: '';
  when: '';
  args: undefined;
}
type ListRow = ViewRow | CommandRow;

const commandRow = (command: string, title: string): CommandRow => ({ source: 'unbound', id: `c:${command}`, command, title, key: '', when: '', args: undefined });

export let kbView: { rows: ViewRow[]; /** Not removed, from the lowest priority to the highest. */ active: ViewRow[]; bound: Set<string>; withDefault: Set<string>; counts: Record<KbFilter, number> } = {
  rows: [],
  active: [],
  bound: new Set(),
  withDefault: new Set(),
  counts: { all: 0, changed: 0, conflicts: 0, allConflicts: 0, removed: 0, unbound: 0 },
};

/** Clashes between two defaults are VS Code's business, and there are many of them. */
const isMyConflict = (r: ViewRow): boolean => r.source === 'user' && r.conflicts.length > 0;

let cmdListHtml = '';

export function computeKb(kb: KeybindingsState): void {
  // As the host sends them: from the lowest priority to the highest.
  const rows = kb.rows.map((r): ViewRow => ({ ...r, nk: normalizeKey(r.key), removed: r.removal !== null, conflicts: [] }));
  const active = rows.filter((r) => !r.removed);
  for (const [row, conflicts] of findConflicts(active)) row.conflicts = conflicts;
  rows.sort((a, b) => a.title.localeCompare(b.title) || a.key.localeCompare(b.key));
  const bound = new Set(rows.filter((r) => !r.removed).map((r) => r.command));
  kbView = {
    rows,
    active,
    bound,
    withDefault: new Set(rows.filter((r) => r.source === 'default').map((r) => r.command)),
    counts: {
      all: rows.length,
      changed: rows.filter((r) => r.source === 'user' || r.removed).length,
      conflicts: rows.filter(isMyConflict).length,
      allConflicts: rows.filter((r) => r.conflicts.length).length,
      removed: rows.filter((r) => r.removed).length,
      unbound: kb.commands.filter((c) => !bound.has(c.id)).length,
    },
  };
  // Thousands of options: rebuilt only when the commands change, not on every edit.
  const options = kb.commands.map((c) => `<option value="${esc(c.id)}">${esc(c.title)}</option>`).join('');
  if (options !== cmdListHtml) {
    cmdListHtml = options;
    $('#cmd-list').innerHTML = options;
  }
}

function kbFiltered(kb: KeybindingsState): ListRow[] {
  const raw = S.kbQuery.trim().toLowerCase();
  const looksLikeKey = /[+]/.test(raw) || S.kbRecordSearch;
  const nq = normalizeKey(raw);
  const matches = (r: ListRow): boolean => {
    if (!raw) return true;
    if (looksLikeKey && r.source !== 'unbound' && r.nk && r.nk.includes(nq)) return true;
    return r.title.toLowerCase().includes(raw) || r.command.toLowerCase().includes(raw) || r.key.toLowerCase().includes(raw) || r.when.toLowerCase().includes(raw);
  };
  const filter = S.kbFilter;
  if (filter === 'unbound') {
    return kb.commands
      .filter((c) => !kbView.bound.has(c.id))
      .map((c) => commandRow(c.id, c.title))
      .filter(matches);
  }
  const pick: Record<Exclude<KbFilter, 'unbound'>, (r: ViewRow) => boolean> = {
    all: () => true,
    changed: (r) => r.source === 'user' || r.removed,
    conflicts: isMyConflict,
    allConflicts: (r) => r.conflicts.length > 0,
    removed: (r) => r.removed,
  };
  return kbView.rows.filter((r) => pick[filter](r) && matches(r));
}

// ---------- recording a shortcut (the row editor and the Add dialog) ----------

type RecordStep = { kind: 'stop' } | { kind: 'clear' } | { kind: 'key'; key: string } | { kind: 'none' };

/** What a key press means while a shortcut is being recorded: plain Esc stops, plain Backspace clears. */
function recordStep(e: KeyboardEvent): RecordStep {
  const plain = !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey;
  if (plain && e.key === 'Escape') return { kind: 'stop' };
  if (plain && e.key === 'Backspace') return { kind: 'clear' };
  const key = keyFromEvent(e);
  return key ? { kind: 'key', key } : { kind: 'none' };
}

/** The chords after a key press: a fresh recording or a finished two-step chord starts over. */
const addChord = (chords: readonly string[], key: string, fresh: boolean): string[] => (fresh || chords.length >= 2 ? [key] : [...chords, key]);

/** The conflicts of a shortcut being recorded: it keeps the place of the row it changes in keybindings.json, or goes to the end. */
function wouldConflict(shortcut: Shortcut, self: ListRow | null): RowConflict[] {
  const at = self?.source === 'user' ? kbView.active.findIndex((r) => r === self) : -1;
  // Changing a default switches the old one off, so it does not count.
  const others = at < 0 ? { below: kbView.active.filter((r) => r !== self), above: [] } : { below: kbView.active.slice(0, at), above: kbView.active.slice(at + 1) };
  return conflictsOf<Shortcut & { title: string }>({ ...shortcut, title: '' }, others);
}

const OUTCOMES: readonly (readonly [RowConflict['outcome'], (names: string) => string])[] = [
  ['loses', (names) => `⚠ Does not run: ${names} comes first`],
  ['depends', (names) => `⚠ Depends on the context: shares keys with ${names}`],
  ['wins', (names) => `Runs instead of ${names}`],
];

/** Which of the shortcuts that share keys runs, one line per outcome. */
function conflictHtml(conflicts: readonly RowConflict[]): string {
  return OUTCOMES.flatMap(([outcome, line]) => {
    const found = conflicts.filter((c) => c.outcome === outcome);
    if (!found.length) return [];
    const names = found.slice(0, 2).map(({ other, chord }) => `<b>${esc(other.title)}</b>${chord ? ` ${keyHtml(other.key)}` : ''}${other.when ? ` <span class="muted">(when ${esc(other.when)})</span>` : ''}`);
    return `<div class="${outcome === 'wins' ? 'muted' : ''}">${line(names.join(', ') + (found.length > 2 ? ` and ${found.length - 2} more` : ''))}</div>`;
  }).join('');
}

// ---------- rows ----------

function badgeFor(r: ListRow): string {
  if (r.source === 'unbound') return '<span class="badge">No shortcut</span>';
  if (r.removed) return '<span class="badge badge-removed">Removed</span>';
  return r.source === 'user' ? '<span class="badge badge-user">Yours</span>' : '<span class="badge">Default</span>';
}

/** A row whose shortcut can be changed in place. */
const editable = (r: ListRow): boolean => r.source === 'unbound' || !r.removed;

/** What a shortcut passes to its command, or the commands it runs one after another. */
function argsHtml(r: ListRow): string {
  if (r.args === undefined) return '';
  const steps = r.command === RUN_COMMANDS ? stepsOf(r.args) : null;
  const text = steps ? steps.map((s) => S.kb?.commands.find((c) => c.id === s.command)?.title ?? s.command).join(' → ') : argsText(r.args);
  return `<div class="kb-id" title="${esc(text)}">${steps ? '' : 'args '}${esc(text)}</div>`;
}

function kbRowHtml(r: ListRow): string {
  if (S.kbEdit?.rowId === r.id) return kbEditHtml(r, S.kbEdit);
  const btn = (action: string, label: string, title: string, cls = ''): string => `<button class="icon-btn ${cls}" data-kb="${action}" data-id="${esc(r.id)}" title="${esc(title)}">${label}</button>`;
  let actions: string;
  if (r.source === 'unbound') {
    actions = btn('edit', '+ Assign', 'Assign a shortcut', 'text-btn');
  } else if (r.removed) {
    actions =
      r.source === 'user'
        ? btn('restore', '↺ Restore', 'Delete the entry that switches this shortcut off', 'text-btn') + btn('remove', '🗑', 'Delete this shortcut')
        : btn('restore', '↺ Restore', 'Bring this default shortcut back', 'text-btn');
  } else if (r.source === 'user') {
    actions = btn('edit', '✎', 'Change shortcut') + btn('add', '＋', 'Add another shortcut for this command') + btn('remove', '🗑', 'Delete this shortcut') + (kbView.withDefault.has(r.command) ? btn('reset', '↺', 'Reset command to defaults') : '');
  } else {
    actions = btn('edit', '✎', 'Change shortcut') + btn('add', '＋', 'Add another shortcut for this command') + btn('remove', '⊘', 'Remove this default shortcut');
  }
  const conflicts = r.source === 'unbound' ? [] : r.conflicts;
  const removed = r.source !== 'unbound' && r.removed;
  const key = editable(r) && r.source !== 'unbound' ? `<button class="kb-keys" data-kb="edit" data-id="${esc(r.id)}" title="Click to change">${keyHtml(r.key)}</button>` : keyHtml(r.key);
  return `<div class="kb-row ${removed ? 'removed' : ''} ${r.source === 'user' ? 'user' : ''}">
    <div class="kb-cmd"><div class="kb-title">${esc(r.title)}</div><div class="kb-id">${esc(r.command)}</div>${argsHtml(r)}</div>
    <div class="kb-key">${key}${conflicts.length ? `<div class="conflict">${conflictHtml(conflicts)}</div>` : ''}</div>
    <div class="kb-when">${r.when ? `<code>${esc(r.when)}</code>` : '<span class="muted">everywhere</span>'}</div>
    <div class="kb-src">${badgeFor(r)}</div>
    <div class="kb-actions">${actions}</div>
  </div>`;
}

/** The row while its shortcut is recorded: keys, when, Cancel and Save. */
function kbEditHtml(r: ListRow, edit: KbEdit): string {
  return `<div class="kb-row editing" data-edit="${esc(r.id)}">
    <div class="kb-cmd"><div class="kb-title">${esc(r.title)}</div><div class="kb-id">${esc(r.command)}</div></div>
    <div class="kb-key">
      <div class="recorder inline recording" tabindex="0" id="kb-rec" aria-label="Press the new shortcut"><span class="rec-keys"></span><span class="rec-hint">press a key…</span><span class="rec-help">Esc cancels · ⌫ clears</span></div>
      <div class="conflict" id="kb-rec-conflicts"></div>
    </div>
    <div class="kb-when"><input type="text" class="text" id="kb-rec-when" list="when-list" placeholder="everywhere" spellcheck="false" value="${esc(edit.when)}" aria-label="When"></div>
    <div class="kb-src">${badgeFor(r)}</div>
    <div class="kb-actions"><button class="btn ghost" data-kb-edit="more" title="Change its arguments or the commands it runs">Args…</button><button class="btn ghost" data-kb-edit="cancel">Cancel</button><button class="btn" data-kb-edit="save">Save</button></div>
  </div>`;
}

/** Shows the recorded keys and their conflicts without re-rendering the table. */
function syncEdit(): void {
  const edit = S.kbEdit;
  const box = $opt('#kb-rec');
  if (!edit || !box) return;
  const key = edit.chords.join(' ');
  $('.rec-keys', box).innerHTML = key ? keyHtml(key) : '';
  box.classList.toggle('has-keys', Boolean(key));
  const row = findKbRow(edit.rowId) ?? null;
  $('#kb-rec-conflicts').innerHTML = row ? conflictHtml(wouldConflict({ key, command: row.command, when: $<HTMLInputElement>('#kb-rec-when').value }, row)) : '';
}

function startEdit(row: ListRow): void {
  flushEditWhen();
  S.kbEdit = { rowId: row.id, chords: row.key ? row.key.trim().split(/\s+/) : [], when: row.when, fresh: true };
  renderKbRows();
  $opt('#kb-rec')?.focus();
}

/** Keeps what was typed in the when field of the row being edited. */
function flushEditWhen(): void {
  const input = $opt<HTMLInputElement>('#kb-rec-when');
  if (S.kbEdit && input && input.closest<HTMLElement>('[data-edit]')?.dataset.edit === S.kbEdit.rowId) S.kbEdit.when = input.value;
}

function endEdit(): void {
  S.kbEdit = null;
  renderKbRows();
}

function saveEdit(): void {
  flushEditWhen();
  const edit = S.kbEdit;
  const row = edit ? findKbRow(edit.rowId) : undefined;
  if (!edit || !row) return endEdit();
  const key = edit.chords.join(' ');
  const when = edit.when.trim();
  if (!key) return toast('Press the new shortcut first', 'error');
  // The host confirms the save, or reports why it failed.
  if (row.source === 'unbound') kbOp({ op: 'add', command: row.command, key, when, args: undefined });
  else if (row.source === 'user') kbOp({ op: 'update', entry: row.entry, command: row.command, key, when, args: row.args });
  else if (key !== row.key || when !== row.when) kbOp({ op: 'replaceDefault', command: row.command, oldKey: row.key, oldWhen: row.when, key, when, args: row.args });
  else toast('Nothing changed');
  endEdit();
}

/** Moves the edit from the row to the dialog, which has room for arguments. */
function editInDialog(): void {
  flushEditWhen();
  const edit = S.kbEdit;
  const row = edit ? findKbRow(edit.rowId) : undefined;
  endEdit();
  if (edit && row) openRecorder({ command: row.command, title: row.title, when: edit.when, args: row.args, chords: edit.chords, row });
}

function renderHotkeysShell(): void {
  $('#tab-hotkeys').innerHTML = `
    <div class="content wide">
      <div class="content-head">
        <div><h2>Keyboard shortcuts</h2><p id="kb-file" class="muted"></p>
          <label class="kb-profile hidden" id="kb-profile"><span class="muted">VS Code profile</span><select class="select"></select></label>
        </div>
        <div class="actions">
          <button class="btn secondary" data-kbtool="json">Open keybindings.json</button>
          <button class="btn secondary" data-kbtool="refresh" title="Reload the list (e.g. after installing an extension)">Reload</button>
          <button class="btn" data-kbtool="add">+ Add shortcut</button>
        </div>
      </div>
      <div id="kb-error" class="banner error hidden"></div>
      <div id="kb-wrong-profile" class="banner warn conflicts-banner hidden"></div>
      <div class="kb-toolbar">
        <div class="search-wrap">
          <input type="search" id="kb-search" class="search" placeholder="Search command, key (cmd+p) or when…" value="${esc(S.kbQuery)}">
          <button class="record-btn ${S.kbRecordSearch ? 'active' : ''}" id="kb-record-search" title="Press keys to search by shortcut"><span class="rec-dot"></span>Record keys</button>
        </div>
        <div class="chips">${KB_FILTERS.map(([id, label]) => `<button class="chip ${S.kbFilter === id ? 'active' : ''}" data-filter-kb="${id}">${label} <span data-kbcount="${id}"></span></button>`).join('')}</div>
      </div>
      <div id="kb-conflicts" class="banner warn conflicts-banner hidden"></div>
      <div class="kb-table">
        <div class="kb-row kb-head"><div>Command</div><div>Shortcut</div><div>When</div><div>Source</div><div></div></div>
        <div id="kb-body"><div class="empty-state">Loading shortcuts…</div></div>
      </div>
      <div class="kb-foot"><span class="muted small" id="kb-shown"></span><div class="kb-more"></div><span class="muted small">Click a shortcut to change it.</span></div>
    </div>`;
}

/** Which keybindings.json is edited, and a warning when this window reads another one. */
export function renderKbFile(kb: KeybindingsState): void {
  $('#kb-file').innerHTML = `Saved to <code>${esc(kb.file)}</code>${kb.defaultsFromVscode ? '' : ' · <span class="warn-text">built-in defaults unavailable, showing extension shortcuts only</span>'}`;
  $('#kb-error').classList.toggle('hidden', !kb.error);
  $('#kb-error').textContent = kb.error ?? '';
  const { profiles } = kb;
  $('#kb-profile').classList.toggle('hidden', !profiles);
  const wrong = $('#kb-wrong-profile');
  const suggested = profiles?.options.find((o) => o.id === profiles.suggested);
  wrong.classList.toggle('hidden', !suggested);
  if (!profiles) return;
  const other = profiles.current === null ? '<option value="" selected>Another file</option>' : '';
  $('#kb-profile select').innerHTML = other + profiles.options.map((o) => `<option value="${esc(o.id)}" ${o.id === profiles.current ? 'selected' : ''}>${esc(o.name)}</option>`).join('');
  if (suggested) {
    wrong.innerHTML = `<span>⚠ <b>This window uses the VS Code profile “${esc(suggested.name)}”.</b> <span class="muted">Shortcuts saved to the file above do not work here.</span></span><button class="link-btn" data-use-profile="${esc(suggested.id)}">Edit “${esc(suggested.name)}” instead →</button>`;
  }
}

export function renderKbRows(): void {
  if (!S.kb) return;
  const list = kbFiltered(S.kb);
  const shown = list.slice(0, S.kbLimit);
  // An edit whose row is gone (filtered out, or the file changed under it) is dropped.
  if (S.kbEdit && !shown.some((r) => r.id === S.kbEdit?.rowId)) S.kbEdit = null;
  const whenFocused = document.activeElement?.id === 'kb-rec-when';
  flushEditWhen();
  $('#kb-body').innerHTML = shown.length ? shown.map(kbRowHtml).join('') : '<div class="empty-state">No shortcuts match.</div>';
  if (S.kbEdit) {
    syncEdit();
    $opt(whenFocused ? '#kb-rec-when' : '#kb-rec')?.focus();
  }
  const more = list.length - shown.length;
  $('#tab-hotkeys .kb-more').innerHTML = more > 0 ? `<button class="btn secondary" data-kbtool="more">Show ${Math.min(more, 200)} more</button>` : '';
  $('#kb-shown').textContent = `Showing ${shown.length} of ${list.length}`;
  const conflicts = kbView.counts.conflicts;
  const banner = $('#kb-conflicts');
  banner.classList.toggle('hidden', !conflicts || S.kbFilter === 'conflicts');
  banner.innerHTML = conflicts
    ? `<span>⚠ <b>${conflicts} of your shortcuts share${conflicts === 1 ? 's' : ''} keys with another command.</b> <span class="muted">The list says which one runs.</span></span><button class="link-btn" data-filter-kb="conflicts">Show →</button>`
    : '';
  for (const [id, n] of Object.entries(kbView.counts)) {
    const el = $opt(`[data-kbcount="${id}"]`);
    if (el) el.textContent = String(n);
  }
  $$('#tab-hotkeys .chip').forEach((c) => c.classList.toggle('active', c.dataset.filterKb === S.kbFilter));
  onCounts();
}

function findKbRow(id: string): ListRow | undefined {
  if (id.startsWith('c:')) {
    const cmd = id.slice(2);
    const c = S.kb?.commands.find((x) => x.id === cmd);
    return commandRow(cmd, c ? c.title : cmd);
  }
  return kbView.rows.find((r) => r.id === id);
}

const kbOp = (edit: KeybindingEdit): void => send({ type: 'kb', edit });

/** Called when the counts of the table change, so the rail can show them. */
let onCounts = (): void => undefined;

/** Lists the shortcuts of one command, or the command itself when it has none. */
export function showCommand(command: string): void {
  S.kbQuery = command;
  S.kbFilter = kbView.bound.has(command) ? 'all' : 'unbound';
  S.kbLimit = 200;
  S.kbRecordSearch = false;
  $('#kb-record-search').classList.remove('active');
  $<HTMLInputElement>('#kb-search').value = command;
  renderKbRows();
}

export function wireHotkeys(countsChanged: () => void): void {
  onCounts = countsChanged;
  renderHotkeysShell();
  const root = $('#tab-hotkeys');
  root.addEventListener('input', (e) => {
    const t = e.target;
    if (t instanceof HTMLInputElement && t.id === 'kb-rec-when') return syncEdit();
    if (!(t instanceof HTMLInputElement) || t.id !== 'kb-search') return;
    S.kbQuery = t.value;
    S.kbLimit = 200;
    debounce('kb-search', renderKbRows, 120);
  });
  root.addEventListener('change', (e) => {
    const t = e.target;
    if (t instanceof HTMLSelectElement && t.closest('#kb-profile') && t.value) send({ type: 'useProfile', id: t.value });
  });
  root.addEventListener('keydown', (e) => {
    const t = e.target;
    const edit = S.kbEdit;
    if (edit && t instanceof HTMLElement && t.id === 'kb-rec') {
      const step = recordStep(e);
      if (step.kind === 'none') return;
      e.preventDefault();
      e.stopPropagation();
      if (step.kind === 'stop') return endEdit();
      edit.chords = step.kind === 'clear' ? [] : addChord(edit.chords, step.key, edit.fresh);
      edit.fresh = step.kind === 'clear';
      return syncEdit();
    }
    if (edit && t instanceof HTMLInputElement && t.id === 'kb-rec-when' && (e.key === 'Enter' || e.key === 'Escape')) {
      e.preventDefault();
      return e.key === 'Enter' ? saveEdit() : endEdit();
    }
    if (!(t instanceof HTMLInputElement) || t.id !== 'kb-search' || !S.kbRecordSearch) return;
    const key = keyFromEvent(e);
    if (!key) return;
    e.preventDefault();
    e.stopPropagation();
    t.value = key;
    S.kbQuery = key;
    renderKbRows();
  });
  root.addEventListener('click', (e) => {
    const t = targetOf(e);
    if (!t) return;
    const recordSearch = t.closest('#kb-record-search');
    if (recordSearch) {
      S.kbRecordSearch = !S.kbRecordSearch;
      recordSearch.classList.toggle('active', S.kbRecordSearch);
      const input = $<HTMLInputElement>('#kb-search');
      input.placeholder = S.kbRecordSearch ? 'Press a key combination…' : 'Search command, key (cmd+p) or when…';
      input.focus();
      return;
    }
    const useProfile = t.closest<HTMLElement>('[data-use-profile]')?.dataset.useProfile;
    if (useProfile) return send({ type: 'useProfile', id: useProfile });
    const editBtn = t.closest<HTMLElement>('[data-kb-edit]');
    if (editBtn) return editBtn.dataset.kbEdit === 'save' ? saveEdit() : editBtn.dataset.kbEdit === 'more' ? editInDialog() : endEdit();
    const chip = t.closest<HTMLElement>('[data-filter-kb]');
    if (chip) {
      S.kbFilter = KB_FILTERS.find(([id]) => id === chip.dataset.filterKb)?.[0] ?? 'all';
      S.kbLimit = 200;
      return renderKbRows();
    }
    const tool = t.closest<HTMLElement>('[data-kbtool]');
    if (tool) {
      switch (tool.dataset.kbtool) {
        case 'add':
          return openRecorder(null);
        case 'json':
          return send({ type: 'openKeybindingsJson' });
        case 'refresh':
          return send({ type: 'kbRefresh' });
        case 'more':
          S.kbLimit += 200;
          return renderKbRows();
      }
    }
    const b = t.closest<HTMLElement>('[data-kb]');
    if (!b) return;
    const row = findKbRow(b.dataset.id ?? '');
    if (!row) return;
    // The list that comes back draws the row again; until then a second click would repeat the change.
    const once = (edit: KeybindingEdit): void => {
      if (b instanceof HTMLButtonElement) b.disabled = true;
      kbOp(edit);
    };
    switch (b.dataset.kb) {
      case 'edit':
        if (editable(row)) startEdit(row);
        return;
      case 'add':
        return openRecorder({ command: row.command, title: row.title, when: row.source === 'unbound' ? '' : row.when, args: row.args, chords: [], row: null });
      case 'remove':
        if (row.source === 'user') once({ op: 'remove', entry: row.entry, command: row.command });
        else if (row.source === 'default') once({ op: 'disableDefault', command: row.command, key: row.key, when: row.when });
        return;
      case 'restore':
        if (row.source !== 'unbound' && row.removal !== null) once({ op: 'restore', entry: row.removal, command: row.command });
        return;
      case 'reset':
        return once({ op: 'resetCommand', command: row.command });
    }
  });
}

/** The command a new shortcut is for; null lets the user type it. */
interface AddSeed {
  command: string;
  title: string;
  when: string;
  args: unknown;
  chords: readonly string[];
  /** The shortcut being changed; null for a new one. */
  row: ListRow | null;
}
/**
 * Dialog to add a shortcut: for a command the user picks, or (with a seed) another one for a known command.
 * It also changes a shortcut together with its arguments; keys alone are changed in the row.
 */
function openRecorder(seed: AddSeed | null): void {
  let chords: string[] = [...(seed?.chords ?? [])];
  // The first key pressed replaces what is there instead of extending it into a chord.
  let fresh = true;
  const wrap = document.createElement('div');
  wrap.className = 'modal-backdrop';
  wrap.innerHTML = `
    <div class="modal" role="dialog" aria-modal="true">
      <h3>${seed?.row ? 'Change shortcut' : 'Add shortcut'}</h3>
      ${!seed
        ? `<label class="field"><span>Command</span><input type="text" class="text" id="rec-command" list="cmd-list" placeholder="Start typing a command id, e.g. workbench.action.files.save" spellcheck="false"></label><label class="check"><input type="checkbox" id="rec-several"> Run several commands, one after another</label>`
        : `<div class="field"><span>Command</span><div class="cmd-display"><b>${esc(seed.title)}</b><code>${esc(seed.command)}</code></div></div>`}
      <div class="field">
        <span>Shortcut</span>
        <div class="recorder" tabindex="0" id="rec-box"><span class="rec-keys"></span><span class="rec-hint">Click here and press keys</span></div>
        <small class="muted">Press a combination. Press a second one to make a chord (e.g. ${isMac() ? '⌘K ⌘S' : 'Ctrl+K Ctrl+S'}). Backspace clears, Esc stops recording.</small>
        <input type="text" class="text" id="rec-manual" placeholder="…or type it, e.g. ${isMac() ? 'cmd+shift+k' : 'ctrl+shift+k'}" spellcheck="false">
      </div>
      <label class="field"><span>When <small class="muted">(optional context, e.g. editorTextFocus)</small></span><input type="text" class="text" id="rec-when" list="when-list" spellcheck="false"></label>
      <div id="rec-args-box"></div>
      <div class="rec-conflicts"></div>
      <div class="modal-actions">
        <button class="btn secondary" data-m="cancel">Cancel</button>
        <button class="btn" data-m="save">Save</button>
      </div>
    </div>`;
  document.body.appendChild(wrap);

  const box = $('#rec-box', wrap);
  const manual = $<HTMLInputElement>('#rec-manual', wrap);
  const when = $<HTMLInputElement>('#rec-when', wrap);
  const cmdInput = $opt<HTMLInputElement>('#rec-command', wrap);
  when.value = seed?.when ?? '';
  const several = $opt<HTMLInputElement>('#rec-several', wrap);
  const args = wireArgsEditor($('#rec-args-box', wrap), { args: seed?.args, sequence: seed?.command === RUN_COMMANDS });
  const command = (): string => (several?.checked ? RUN_COMMANDS : cmdInput ? cmdInput.value.trim() : (seed?.command ?? ''));
  several?.addEventListener('change', () => {
    cmdInput?.closest<HTMLElement>('.field')?.classList.toggle('hidden', several.checked);
    args.setSequence(several.checked);
    update();
  });

  const update = (): void => {
    const key = chords.join(' ');
    $('.rec-keys', box).innerHTML = key ? keyHtml(key) : '';
    box.classList.toggle('has-keys', Boolean(key));
    if (document.activeElement !== manual) manual.value = key;
    const others = conflictHtml(wouldConflict({ key, command: command(), when: when.value }, seed?.row ?? null));
    $('.rec-conflicts', wrap).innerHTML = others ? `<div class="banner warn">${others}</div>` : '';
  };

  box.addEventListener('focus', () => {
    fresh = true;
    box.classList.add('recording');
  });
  box.addEventListener('blur', () => box.classList.remove('recording'));
  box.addEventListener('keydown', (e) => {
    const step = recordStep(e);
    if (step.kind === 'none') return;
    e.preventDefault();
    e.stopPropagation();
    if (step.kind === 'stop') return box.blur();
    chords = step.kind === 'clear' ? [] : addChord(chords, step.key, fresh);
    fresh = step.kind === 'clear';
    update();
  });
  manual.addEventListener('input', () => {
    chords = manual.value.trim() ? manual.value.trim().toLowerCase().split(/\s+/) : [];
    update();
  });
  cmdInput?.addEventListener('input', update);
  when.addEventListener('input', update);

  const close = (): void => {
    wrap.remove();
    document.removeEventListener('keydown', onDocKey, true);
  };
  const onDocKey = (e: KeyboardEvent): void => {
    if (e.key === 'Escape' && document.activeElement !== box) close();
  };
  document.addEventListener('keydown', onDocKey, true);
  wrap.addEventListener('mousedown', (e) => {
    if (e.target === wrap) close();
  });
  wrap.addEventListener('click', (e) => {
    const m = targetOf(e)?.closest<HTMLElement>('[data-m]');
    if (!m) return;
    if (m.dataset.m === 'cancel') return close();
    const key = chords.join(' ');
    const cmd = command();
    const w = when.value.trim();
    if (!cmd) return toast('Choose a command first', 'error');
    if (!key) return toast('Record or type a shortcut first', 'error');
    const parsed = args.read();
    if (!parsed.ok) return toast(parsed.error, 'error');
    // The host confirms the save, or reports why it failed.
    const row = seed?.row;
    if (row?.source === 'user') kbOp({ op: 'update', entry: row.entry, command: cmd, key, when: w, args: parsed.value });
    else if (row?.source === 'default') kbOp({ op: 'replaceDefault', command: cmd, oldKey: row.key, oldWhen: row.when, key, when: w, args: parsed.value });
    else kbOp({ op: 'add', command: cmd, key, when: w, args: parsed.value });
    close();
  });

  update();
  (cmdInput ?? box).focus();
}
