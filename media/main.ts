// Personify webview. Structure is rendered once per view; incoming state only syncs values in place
// so typing and color dragging never lose focus. This module is the shell around the pages, and the messages.
import { renderAppearance, showSettingRow, syncAppearance, wireAppearance } from './appearance.js';
import { updateCounts } from './counts.js';
import { mergeCustom, renderCustomRows } from './customScopes.js';
import { $, $$, $opt, esc, targetOf, toast } from './dom.js';
import { computeKb, renderKbFile, renderKbRows, showCommand, wireHotkeys } from './hotkeys.js';
import { openImportDialog } from './importDialog.js';
import { wirePalette } from './palette.js';
import { openResetDialog, renderSetups, renderSnapshots, wireProfiles } from './profiles.js';
import { targetChip } from './rows.js';
import { searchFieldHtml, wireSearch } from './search.js';
import type { Place } from './search.js';
import { S, TABS, flushPending, isMac, openSettings, persist, send, toTab } from './state.js';
import { renderSyntax, showTokenRow, syncSyntax, wireSyntax } from './syntax.js';
import { showThemePreview } from './takeTheme.js';
import { renderThemeColors, showCopyPreview } from './themeColors.js';
import { currentLang } from './tokenStyle.js';

const app = $('#app');
const WHEN = ['editorTextFocus', 'editorFocus', '!editorReadonly', 'editorHasSelection', 'terminalFocus', 'explorerViewletFocus', 'filesExplorerFocus', 'sideBarFocus', 'panelFocus', 'inputFocus', 'textInputFocus', 'inQuickOpen', 'suggestWidgetVisible', 'findWidgetVisible', "editorLangId == 'typescript'", "editorLangId == 'javascript'", "editorLangId == 'go'"];

// ---------- shell ----------

/** Every TextMate scope the catalog knows, bare and inside its language, for the custom scope field. */
function catalogScopes(): string[] {
  const all = S.catalog.languages.flatMap((lang) => lang.groups.flatMap((g) => g.items.flatMap((i) => i.scopes.flatMap((s) => [s, ...lang.roots.map((r) => `${r} ${s}`)]))));
  return [...new Set(all)].sort();
}

/** One rail entry; a group with sub-pages opens a flyout when the rail is collapsed. */
function navGroupHtml(tab: Tab, subs: readonly (readonly [string, string])[]): string {
  const t = TABS.find((x) => x.id === tab);
  if (!t) return '';
  const kids = subs
    .map(([id, label]) => `<button class="nav-sub-item" data-nav="${tab}" data-sub="${esc(id)}"><span>${esc(label)}</span><span class="nav-count" data-count="${tab}:${esc(id)}"></span></button>`)
    .join('');
  return `<div class="nav-group" data-group="${tab}">
    <button class="nav-item" data-nav="${tab}" title="${esc(t.label)}"><span class="nav-icon">${esc(t.icon)}</span><span class="nav-text">${esc(t.label)}</span><span class="nav-badge" data-count="${tab}"></span></button>
    ${kids ? `<div class="nav-sub"><div class="flyout-title">${esc(t.label)}</div>${kids}</div>` : ''}
  </div>`;
}

function renderShell(): void {
  const areas = S.catalog.areas.map((a) => [a.id, a.title] as const);
  const langs = [...S.catalog.languages.map((l) => [l.id, l.title] as const), ['custom', 'Custom scopes'] as const];
  app.innerHTML = `
    <div class="layout">
      <aside class="rail">
        <div class="brand"><div class="logo">P</div><div class="brand-text"><b>Personify</b><small>Make VS Code yours</small></div></div>
        <div class="nav-label">Customize</div>
        <nav class="nav">
          ${navGroupHtml('hotkeys', [])}
          ${navGroupHtml('appearance', areas)}
          ${navGroupHtml('syntax', langs)}
          ${navGroupHtml('palette', [])}
          ${navGroupHtml('profiles', [])}
        </nav>
        <div class="session" id="session" title="Everything Personify has set">
          <div class="session-head"><span class="session-dot"></span><span id="session-title">Theme defaults</span></div>
          <div class="session-line" id="session-count"></div>
          <div class="session-sub" id="session-target"></div>
          <button class="btn secondary" data-session="revert" title="Undo every change made since this panel was opened">↺ Revert session</button>
        </div>
      </aside>
      <div class="main">
        <header class="topbar">
          <div class="crumbs" id="crumbs"></div>
          ${searchFieldHtml()}
          <button class="btn secondary undo-btn" id="undo" disabled>↶ Undo</button>
          <div class="scope-bar">
            <div class="scope-field" title="Where settings are written">
              <span>Save to</span>
              <div class="seg" id="scope"><button data-val="user">User</button><button data-val="workspace">Workspace</button></div>
            </div>
            <div class="scope-field" title="Colors can apply to every theme or only to the active one">
              <span>Apply to</span>
              <div class="seg" id="themeMode"><button data-val="all">All themes</button><button data-val="current">Current theme</button></div>
            </div>
            <span class="scope-note">ⓘ Shortcuts always save to user keybindings.json</span>
          </div>
        </header>
        <main>
          ${TABS.map((t) => `<section class="tab-panel" id="tab-${t.id}" role="tabpanel"></section>`).join('')}
        </main>
      </div>
    </div>
    <datalist id="when-list">${WHEN.map((w) => `<option value="${esc(w)}">`).join('')}</datalist>
    <datalist id="scope-list">${catalogScopes().map((s) => `<option value="${esc(s)}">`).join('')}</datalist>
    <datalist id="used-colors"></datalist>
    <datalist id="cmd-list"></datalist>`;

  $('.rail', app).addEventListener('click', (e) => {
    const t = targetOf(e);
    if (t?.closest('[data-session="revert"]')) return send({ type: 'revertSession' });
    const item = t?.closest<HTMLElement>('[data-nav]');
    if (item) navigate(toTab(item.dataset.nav), item.dataset.sub);
  });
  $('.scope-bar', app).addEventListener('click', (e) => {
    const b = targetOf(e)?.closest<HTMLButtonElement>('.seg button');
    const p = S.prefs;
    if (!b || b.disabled || !p) return;
    if (b.closest('#scope')) sendPrefs({ scope: b.dataset.val === 'workspace' ? 'workspace' : 'user', themeMode: p.themeMode });
    else sendPrefs({ scope: p.scope, themeMode: b.dataset.val === 'current' ? 'current' : 'all' });
  });
  $('#undo').addEventListener('click', () => undo(null));
  document.addEventListener('keydown', (e) => {
    const mod = isMac() ? e.metaKey : e.ctrlKey;
    if (!mod || e.shiftKey || e.altKey || e.code !== 'KeyZ' || typesText(e.target) || $opt('.modal-backdrop')) return;
    e.preventDefault();
    undo(null);
  });
  $('main', app).addEventListener('click', (e) => {
    const goto = targetOf(e)?.closest<HTMLElement>('[data-goto-scope]')?.dataset;
    if (goto) return sendPrefs({ scope: goto.gotoScope === 'workspace' ? 'workspace' : 'user', themeMode: goto.gotoTheme === 'current' ? 'current' : 'all' });
    const open = targetOf(e)?.closest<HTMLElement>('[data-open-settings]')?.dataset.openSettings;
    if (open) openSettings(open === 'workspace' ? 'workspace' : 'user');
  });
  wireAppearance();
  wireSyntax();
  wireHotkeys(updateCounts);
  wirePalette(openPlace);
  wireProfiles();
  wireSearch(openPlace);
  showTab(S.tab);
}

/** Text fields keep their own undo. */
const typesText = (el: EventTarget | null): boolean => el instanceof HTMLInputElement && ['text', 'search', 'number'].includes(el.type);

function undo(id: number | null): void {
  // A write still queued is the newest edit, so it goes out first and is what gets undone.
  flushPending();
  send({ type: 'undo', id });
}

function syncUndo(): void {
  const button = $<HTMLButtonElement>('#undo');
  button.disabled = !S.undo;
  button.title = S.undo ? `Undo: ${S.undo.label} (${isMac() ? '⌘Z' : 'Ctrl+Z'})` : 'Nothing to undo';
}

/** Opens a page; `sub` picks an appearance area or a syntax language. */
function navigate(tab: Tab, sub?: string): void {
  if (tab === 'appearance' && sub && sub !== S.area) {
    S.area = sub;
    S.filters.appearance = '';
    renderAppearance();
  } else if (tab === 'syntax' && sub && sub !== S.lang) {
    S.lang = sub;
    S.filters.syntax = '';
    renderSyntax();
  }
  showTab(tab);
  window.scrollTo(0, 0);
}

/** Opens the page of a search result and points at it. */
function openPlace(place: Place): void {
  switch (place.tab) {
    case 'appearance':
      navigate('appearance', place.sub);
      return showSettingRow(place.key);
    case 'syntax':
      navigate('syntax', place.sub);
      return showTokenRow(place.itemId);
    case 'hotkeys':
      navigate('hotkeys');
      return showCommand(place.command);
    default: {
      const unknownPlace: never = place;
      return unknownPlace;
    }
  }
}

function showTab(tab: string | undefined): void {
  S.tab = toTab(tab);
  persist();
  $$('.tab-panel', app).forEach((p) => p.classList.toggle('active', p.id === `tab-${S.tab}`));
  app.classList.toggle('hotkeys-mode', S.tab === 'hotkeys');
  const sub = S.tab === 'appearance' ? S.area : S.tab === 'syntax' ? S.lang : '';
  for (const g of $$('.nav-group', app)) {
    const on = g.dataset.group === S.tab;
    g.classList.toggle('open', on);
    $('.nav-item', g).classList.toggle('active', on && !$opt('.nav-sub', g));
    $$('.nav-sub-item', g).forEach((b) => b.classList.toggle('active', on && b.dataset.sub === sub));
  }
  const tabLabel = TABS.find((t) => t.id === S.tab)?.label ?? '';
  const subLabel = S.tab === 'appearance' ? S.catalog.areas.find((a) => a.id === S.area)?.title : S.tab === 'syntax' ? (S.lang === 'custom' ? 'Custom scopes' : currentLang()?.title) : undefined;
  $('#crumbs').innerHTML = subLabel ? `<span>${esc(tabLabel)}</span><span class="crumb-sep">/</span><b>${esc(subLabel)}</b>` : `<b>${esc(tabLabel)}</b>`;
}

function sendPrefs(prefs: { scope: Scope; themeMode: ThemeMode }): void {
  const p = S.prefs;
  if (p && p.scope === prefs.scope && p.themeMode === prefs.themeMode) return;
  // Writes still queued belong to the old target, so they go out before the switch.
  flushPending();
  S.custom = [];
  send({ type: 'prefs', ...prefs });
}

function syncPrefs(): void {
  const p = S.prefs;
  if (!p) return;
  const scope = $('#scope');
  $$('button', scope).forEach((b) => b.classList.toggle('active', b.dataset.val === p.scope));
  const workspace = $<HTMLButtonElement>('[data-val="workspace"]', scope);
  workspace.disabled = !p.hasWorkspace && p.scope !== 'workspace';
  workspace.title = p.hasWorkspace ? 'This workspace only (.vscode/settings.json)' : 'Open a folder first: workspace settings live in its .vscode/settings.json';
  const tm = $('#themeMode');
  $$('button', tm).forEach((b) => b.classList.toggle('active', b.dataset.val === p.themeMode));
  const current = $('[data-val="current"]', tm);
  current.textContent = p.theme;
  current.title = `Only "${p.theme}"`;
  $$('.target-chip', app).forEach((el) => (el.innerHTML = targetChip()));
  $$('.theme-note', app).forEach((el) => el.classList.toggle('hidden', p.themeMode !== 'current'));
  $('#session-target').textContent = `${p.scope === 'workspace' ? 'Workspace' : 'User'} settings · ${p.themeMode === 'current' ? p.theme : 'All themes'}`;
}

// ---------- messages ----------

// Keep local values for keys whose write is still queued.
function keepPending<T extends string | TokenStyle>(prefix: string, local: Record<string, T>, incoming: Record<string, T>): void {
  for (const key of S.pending) {
    if (!key.startsWith(prefix)) continue;
    const k = key.slice(prefix.length);
    const value = local[k];
    if (value === undefined) delete incoming[k];
    else incoming[k] = value;
  }
}

window.addEventListener('message', (event: MessageEvent<HostMessage>) => {
  const msg = event.data;
  switch (msg.type) {
    case 'init':
      S.catalog = msg.catalog;
      S.platform = msg.platform;
      if (msg.tab) S.tab = msg.tab;
      renderShell();
      return;
    case 'focusTab':
      return showTab(msg.tab);
    case 'state': {
      const first = !S.appearance;
      if (S.appearance) {
        keepPending('c:', S.appearance.colors, msg.appearance.colors);
        for (const key of S.pending) {
          if (!key.startsWith('s:')) continue;
          const local = S.appearance.settings[key.slice(2)];
          if (local) msg.appearance.settings[key.slice(2)] = local;
        }
      }
      if (S.syntax) keepPending('t:', S.syntax.items, msg.syntax.items);
      S.prefs = msg.prefs;
      S.appearance = msg.appearance;
      S.syntax = msg.syntax;
      S.overrides = msg.overrides;
      S.customizedThemes = msg.customizedThemes;
      S.projectColor = msg.projectColor;
      renderThemeColors();
      const customBefore = S.custom.map((c) => c.id).join();
      mergeCustom(msg.syntax.custom);
      syncPrefs();
      if (first) {
        renderAppearance();
        renderSyntax();
      } else {
        syncAppearance();
        if (S.lang === 'custom' && customBefore !== S.custom.map((c) => c.id).join()) renderCustomRows();
        syncSyntax();
      }
      return;
    }
    case 'keybindings':
      S.kb = msg;
      renderKbFile(msg);
      computeKb(msg);
      renderKbRows();
      return;
    case 'snapshots':
      S.snapshots = msg.list;
      S.sessionStart = msg.sessionStart;
      return renderSnapshots();
    case 'setups':
      S.setups = msg.list;
      return renderSetups();
    case 'themes':
      S.themes = msg.list;
      return;
    case 'resetPreview':
      return openResetDialog(msg.diff);
    case 'copyPreview':
      return showCopyPreview(msg.preview);
    case 'themePreview':
      return showThemePreview(msg.preview);
    case 'themeSyntax':
      S.themeSyntax = { theme: msg.theme, items: msg.items, problem: msg.problem };
      return syncSyntax();
    case 'importPreview':
      return openImportDialog(msg.preview);
    case 'undo':
      S.undo = msg.step;
      return syncUndo();
    case 'toast': {
      const id = msg.undo;
      return toast(msg.text, msg.kind, id === null ? undefined : { label: 'Undo', run: () => undo(id) });
    }
    default: {
      const unknownMessage: never = msg;
      return unknownMessage;
    }
  }
});

send({ type: 'ready' });
