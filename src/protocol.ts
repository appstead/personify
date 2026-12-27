import { isRecord, records, settingValue, str } from './core/json';
import type { Area, Language } from './catalog/types';
import type { JsonObject } from './core/json';
import type { ProfileDiff } from './core/profile';
import type { SetupId, SetupInfo } from './core/setups';
import type { SnapshotId, SnapshotInfo } from './core/snapshots';
import type { AppearanceState, CustomRule, CustomizedTheme, EntryRef, ImportShortcut, KeybindingEdit, KeybindingsState, Overrides, Prefs, Scope, SettingValue, SyntaxChange, SyntaxState, Tab, ThemeMode, ThemeProblem, TokenStyle } from './core/types';

export interface PrefsView extends Prefs {
  /** The active color theme. */
  readonly theme: string;
  readonly hasWorkspace: boolean;
}

export type ToastKind = 'info' | 'success' | 'error';

export interface UndoInfo {
  readonly id: number;
  /** e.g. "Editor › Background". */
  readonly label: string;
}

/** Changes of several kinds that are one edit, and one step for Undo. null resets. */
export interface Batch {
  readonly colors: Record<string, string | null>;
  readonly settings: Record<string, SettingValue | null>;
  readonly syntax: readonly SyntaxChange[];
  /** Every custom rule, when any of them changes. */
  readonly custom: readonly CustomRule[] | null;
}

/** What copying colors to another theme would change. */
export interface CopyPreview {
  /** null: all themes. */
  readonly to: string | null;
  readonly diff: ProfileDiff;
}

/** The colors of an installed theme, for taking some of them. */
export interface ThemePreview {
  readonly theme: string;
  /** By `langId/itemId`. */
  readonly items: Readonly<Record<string, TokenStyle>>;
  /** The ANSI colors the theme sets, by key. */
  readonly terminal: Readonly<Record<string, string>>;
  /** Of its editor; null when it does not say. */
  readonly background: string | null;
  readonly foreground: string | null;
  readonly problem: ThemeProblem;
}

/** An installed color theme. */
export interface ThemeInfo {
  /** As settings spell it. */
  readonly name: string;
  readonly label: string;
}

/** What an import would do, for the panel to confirm before anything is written. */
export interface ImportPreview {
  /** The file's name. */
  readonly file: string;
  readonly merge: ProfileDiff;
  readonly replace: ProfileDiff;
  readonly shortcuts: readonly ImportShortcut[];
  /** The same with the keys rewritten for this system; null when the file was made on one like it. */
  readonly converted: readonly ImportShortcut[] | null;
}

export type HostMessage =
  | { type: 'init'; tab: Tab | null; platform: string; catalog: { areas: readonly Area[]; languages: readonly Language[] } }
  | { type: 'focusTab'; tab: Tab }
  | { type: 'state'; prefs: PrefsView; appearance: AppearanceState; syntax: SyntaxState; overrides: Overrides; customizedThemes: readonly CustomizedTheme[]; /** The color of this workspace; null when it has none. */ projectColor: string | null }
  | { type: 'themes'; list: readonly ThemeInfo[] }
  | { type: 'copyPreview'; preview: CopyPreview }
  | { type: 'themePreview'; preview: ThemePreview }
  /** What Reset would remove, from the settings that Save to names. */
  | { type: 'resetPreview'; diff: ProfileDiff }
  | ({ type: 'keybindings' } & KeybindingsState)
  | { type: 'setups'; list: readonly SetupInfo[] }
  | { type: 'snapshots'; list: readonly SnapshotInfo[]; sessionStart: number }
  /** What the active theme (plus the user's own token colors) gives each catalog token, by `langId/itemId`. */
  | { type: 'themeSyntax'; theme: string; items: Readonly<Record<string, TokenStyle>>; problem: ThemeProblem }
  | { type: 'importPreview'; preview: ImportPreview }
  /** What Undo would undo now. */
  | { type: 'undo'; step: UndoInfo | null }
  /** `undo`: the step the toast offers to undo. */
  | { type: 'toast'; text: string; kind: ToastKind; undo: number | null };

export type ClientMessage =
  | { type: 'ready' }
  | ({ type: 'prefs' } & Prefs)
  | { type: 'setColors'; changes: Record<string, string | null> }
  | { type: 'setSettings'; changes: Record<string, SettingValue | null> }
  /** null leaves it to the theme. */
  | { type: 'setSemanticHighlighting'; value: boolean | null }
  | { type: 'setSyntax'; changes: SyntaxChange[] }
  | { type: 'setCustom'; list: CustomRule[] }
  /** `label` says what was done, e.g. "Sidebar reset to defaults"; the host answers with a toast that offers Undo. */
  | { type: 'batch'; label: string; changes: Batch }
  /** With an id: only when that step is still the last one. */
  | { type: 'undo'; id: number | null }
  /** Between two themes at the current Save to; null: all themes. */
  | { type: 'copyPreview'; from: string | null; to: string | null }
  | { type: 'copyTheme'; from: string | null; to: string | null; move: boolean }
  | { type: 'clearTheme'; theme: string | null }
  | { type: 'themePreview'; theme: string }
  /** Always written to the workspace; null takes the color away. */
  | { type: 'projectColor'; color: string | null }
  | { type: 'kb'; edit: KeybindingEdit }
  | { type: 'kbRefresh' }
  /** Edit the keybindings.json of this VS Code profile from now on. */
  | { type: 'useProfile'; id: string }
  | { type: 'openKeybindingsJson' }
  | { type: 'openSettingsJson'; scope: Scope }
  | { type: 'openSample'; langId: string }
  | { type: 'inspectScope'; langId: string }
  | { type: 'export'; includeKeybindings: boolean }
  | { type: 'import' }
  /** Applies the import the host last previewed. */
  | { type: 'importApply'; replace: boolean; /** Places in the file of the ones to add. */ shortcuts: number[]; convert: boolean }
  | { type: 'importCancel' }
  | { type: 'resetPreview' }
  /** Confirmed in the panel; the host takes a snapshot first. */
  | { type: 'resetAll' }
  | { type: 'revertSession' }
  | { type: 'restoreSnapshot'; id: SnapshotId }
  | { type: 'deleteSnapshot'; id: SnapshotId }
  | { type: 'saveSnapshot'; name: string }
  /** Replaces the setup of that name, if there is one. */
  | { type: 'saveSetup'; name: string }
  | { type: 'applySetup'; id: SetupId }
  | { type: 'deleteSetup'; id: SetupId };

const SCOPES: readonly Scope[] = ['user', 'workspace'];
const THEME_MODES: readonly ThemeMode[] = ['all', 'current'];

/** Saved or posted prefs; anything unknown falls back to user settings and all themes. */
export function parsePrefs(raw: unknown): Prefs {
  const r = isRecord(raw) ? raw : {};
  return { scope: SCOPES.find((s) => s === r.scope) ?? 'user', themeMode: THEME_MODES.find((m) => m === r.themeMode) ?? 'all' };
}

const index = (v: unknown): number | null => (typeof v === 'number' && Number.isInteger(v) && v >= 0 ? v : null);

function entryRef(raw: unknown): EntryRef | null {
  if (!isRecord(raw)) return null;
  const at = index(raw.index);
  const id = str(raw.id);
  return at !== null && id !== null ? { index: at, id } : null;
}

const style = (v: unknown): TokenStyle => (isRecord(v) ? { fg: str(v.fg) || null, fontStyle: str(v.fontStyle) } : { fg: null, fontStyle: null });

function record<T extends SettingValue | null>(raw: unknown, value: (v: unknown) => T): Record<string, T> {
  const out: Record<string, T> = {};
  if (isRecord(raw)) for (const [k, v] of Object.entries(raw)) out[k] = value(v);
  return out;
}

function syntaxChange(r: JsonObject): SyntaxChange[] {
  const langId = str(r.langId);
  const itemId = str(r.itemId);
  if (langId === null || itemId === null) return [];
  return [{ langId, itemId, style: r.style === null ? null : style(r.style) }];
}

function customRule(r: JsonObject): CustomRule[] {
  const id = str(r.id);
  return id === null ? [] : [{ id, scope: str(r.scope) ?? '', ...style(r) }];
}

function keybindingEdit(raw: unknown): KeybindingEdit | null {
  if (!isRecord(raw)) return null;
  const command = str(raw.command);
  const key = str(raw.key) ?? '';
  const when = str(raw.when) ?? '';
  const at = entryRef(raw.entry);
  if (command === null) return null;
  switch (raw.op) {
    case 'add':
      return { op: 'add', command, key, when, args: raw.args };
    case 'update':
      return at === null ? null : { op: 'update', entry: at, command, key, when, args: raw.args };
    case 'remove':
      return at === null ? null : { op: 'remove', entry: at, command };
    case 'disableDefault':
      return { op: 'disableDefault', command, key, when };
    case 'replaceDefault':
      return { op: 'replaceDefault', command, oldKey: str(raw.oldKey) ?? '', oldWhen: str(raw.oldWhen) ?? '', key, when, args: raw.args };
    case 'restore':
      return at === null ? null : { op: 'restore', entry: at, command };
    case 'resetCommand':
      return { op: 'resetCommand', command };
    default:
      return null;
  }
}

/** What the webview posted, narrowed once at the edge; null for anything that is not a known message. */
export function parseClientMessage(raw: unknown): ClientMessage | null {
  if (!isRecord(raw)) return null;
  switch (raw.type) {
    case 'ready':
    case 'kbRefresh':
    case 'openKeybindingsJson':
    case 'import':
    case 'importCancel':
    case 'resetAll':
    case 'revertSession':
      return { type: raw.type };
    case 'importApply':
      return { type: 'importApply', replace: raw.replace === true, convert: raw.convert === true, shortcuts: (Array.isArray(raw.shortcuts) ? raw.shortcuts : []).flatMap((v) => index(v) ?? []) };
    case 'restoreSnapshot':
    case 'deleteSnapshot': {
      const id = str(raw.id);
      return id ? { type: raw.type, id: id as SnapshotId } : null;
    }
    case 'applySetup':
    case 'deleteSetup': {
      const id = str(raw.id);
      return id ? { type: raw.type, id: id as SetupId } : null;
    }
    case 'saveSnapshot':
    case 'saveSetup': {
      const name = str(raw.name)?.trim().slice(0, 80);
      return name ? { type: raw.type, name } : null;
    }
    case 'openSettingsJson':
      return { type: 'openSettingsJson', scope: parsePrefs(raw).scope };
    case 'prefs':
      return { type: 'prefs', ...parsePrefs(raw) };
    case 'setColors':
      return { type: 'setColors', changes: record(raw.changes, (v) => str(v) || null) };
    case 'setSettings':
      return { type: 'setSettings', changes: record(raw.changes, settingValue) };
    case 'setSemanticHighlighting':
      return { type: 'setSemanticHighlighting', value: typeof raw.value === 'boolean' ? raw.value : null };
    case 'setSyntax':
      return { type: 'setSyntax', changes: records(raw.changes).flatMap(syntaxChange) };
    case 'batch': {
      const changes = isRecord(raw.changes) ? raw.changes : {};
      const colors = record(changes.colors, (v) => str(v) || null);
      return { type: 'batch', label: str(raw.label) ?? '', changes: { colors, settings: record(changes.settings, settingValue), syntax: records(changes.syntax).flatMap(syntaxChange), custom: Array.isArray(changes.custom) ? records(changes.custom).flatMap(customRule) : null } };
    }
    case 'resetPreview':
      return { type: 'resetPreview' };
    case 'copyPreview':
      return { type: 'copyPreview', from: str(raw.from) || null, to: str(raw.to) || null };
    case 'copyTheme':
      return { type: 'copyTheme', from: str(raw.from) || null, to: str(raw.to) || null, move: raw.move === true };
    case 'themePreview': {
      const theme = str(raw.theme);
      return theme ? { type: 'themePreview', theme } : null;
    }
    case 'projectColor':
      return { type: 'projectColor', color: str(raw.color) || null };
    case 'clearTheme':
      return { type: 'clearTheme', theme: str(raw.theme) || null };
    case 'undo':
      return { type: 'undo', id: index(raw.id) };
    case 'setCustom':
      return { type: 'setCustom', list: records(raw.list).flatMap(customRule) };
    case 'kb': {
      const edit = keybindingEdit(raw.edit);
      return edit && { type: 'kb', edit };
    }
    case 'useProfile': {
      const id = str(raw.id);
      return id === null ? null : { type: 'useProfile', id };
    }
    case 'openSample':
    case 'inspectScope': {
      const langId = str(raw.langId);
      return langId === null ? null : { type: raw.type, langId };
    }
    case 'export':
      return { type: 'export', includeKeybindings: raw.includeKeybindings === true };
    default:
      return null;
  }
}
