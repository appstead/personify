// Shapes shared by the host and the webview. Plain data only: the webview loads none of the host's modules.

export type Scope = 'user' | 'workspace';
export type ThemeMode = 'all' | 'current';
export type Tab = 'hotkeys' | 'appearance' | 'syntax' | 'palette' | 'profiles';

export interface Prefs {
  readonly scope: Scope;
  readonly themeMode: ThemeMode;
}

/** Where a write goes: user or workspace settings, nested under "[Theme name]" when `theme` is set. */
export interface Target {
  readonly scope: Scope;
  readonly theme: string | null;
}

/** A value written elsewhere that wins over the one at the target. */
export interface Override {
  readonly scope: Scope;
  /** The key of the theme block it is in, e.g. `[Monokai]`; null for the values of all themes. */
  readonly block: string | null;
  /** False for a block that Save to and Apply to cannot name, e.g. `[*Dark*]`. */
  readonly reachable: boolean;
  /** null when it has no color, or when a workspace list only replaces the user's. */
  readonly value: string | null;
}

export interface Overrides {
  /** By color or setting key. */
  readonly appearance: Readonly<Record<string, Override>>;
  /** By `langId/itemId`. */
  readonly syntax: Readonly<Record<string, Override>>;
}

/** How much Personify has set for one theme; null: for all of them. */
export interface CustomizedTheme {
  readonly theme: string | null;
  readonly count: number;
}

/** What the catalog's settings hold: numbers, enum strings, font names and booleans. */
export type SettingValue = string | number | boolean;

/** Why the active theme's syntax colors are not known; null when they are. */
export type ThemeProblem = 'notFound' | 'tmTheme' | 'unreadable' | null;

export interface SettingState {
  /** Written at the current scope; null when not set there. */
  value: SettingValue | null;
  /** What applies right now, from any level. */
  effective: SettingValue | null;
  def: SettingValue | null;
}

export interface AppearanceState {
  colors: Record<string, string>;
  settings: Record<string, SettingState>;
}

/** `fontStyle: ''` is a style too: it clears the theme's bold or italic. null leaves it to the theme. */
export interface TokenStyle {
  fg: string | null;
  fontStyle: string | null;
}

export interface CustomRule extends TokenStyle {
  id: string;
  /** Comma-separated TextMate scopes, as typed. */
  scope: string;
}

/** `editor.semanticHighlighting.enabled`; null where the theme decides. */
export interface SemanticState {
  /** Written at the current scope. */
  value: boolean | null;
  /** What applies right now, from any level. */
  effective: boolean | null;
}

export interface SyntaxState {
  /** By `langId/itemId`. */
  items: Record<string, TokenStyle>;
  custom: CustomRule[];
  semanticHighlighting: SemanticState;
}

export interface SyntaxChange {
  readonly langId: string;
  readonly itemId: string;
  /** null resets the token to the theme. */
  readonly style: TokenStyle | null;
}

/** An entry of keybindings.json as it was when the panel got the list. */
export interface EntryRef {
  readonly index: number;
  /** Its key, command, `when` and arguments (`entryId`): tells whether another entry is at `index` by now. */
  readonly id: string;
}

interface RowBase {
  /** Unique within one keybindings message. */
  readonly id: string;
  readonly command: string;
  readonly title: string;
  readonly key: string;
  /** Empty: always. */
  readonly when: string;
  readonly args: unknown;
  /** The `-command` entry that switches this shortcut off; null while it is on. */
  readonly removal: EntryRef | null;
}

export interface DefaultRow extends RowBase {
  readonly source: 'default';
}

export interface UserRow extends RowBase {
  readonly source: 'user';
  readonly entry: EntryRef;
}

export type KeybindingRow = DefaultRow | UserRow;

export interface CommandInfo {
  readonly id: string;
  readonly title: string;
}

/** VS Code's profiles as a choice of the keybindings.json to edit; null when there is only one to edit. */
export interface ProfileChoice {
  readonly options: readonly { readonly id: string; readonly name: string }[];
  /** The one being edited; null for a file that belongs to none. */
  readonly current: string | null;
  /** The profile this window seems to use, when its file is not the one being edited. */
  readonly suggested: string | null;
}

/** A shortcut of an imported file, and what adding it would do. */
export interface ImportShortcut {
  /** Its place in the file. */
  readonly index: number;
  readonly key: string;
  readonly command: string;
  readonly title: string;
  readonly when: string;
  /** It switches the command's shortcut off instead of adding one. */
  readonly off: boolean;
  /** As JSON; null when it has none. */
  readonly args: string | null;
  /** `unclear`: its keys could not be converted without guessing. */
  readonly status: 'new' | 'present' | 'taken' | 'unclear';
  /** The command that has these keys now. */
  readonly by: string | null;
  /** Whether it is ticked to begin with. */
  readonly suggested: boolean;
}

export interface KeybindingsState {
  readonly rows: KeybindingRow[];
  readonly commands: CommandInfo[];
  readonly file: string;
  /** Why keybindings.json could not be read; null when it was. */
  readonly error: string | null;
  /** False when VS Code's own defaults were unavailable and only extension shortcuts are listed. */
  readonly defaultsFromVscode: boolean;
  /** VS Code profiles with a keybindings.json of their own; null when there are none. */
  readonly profiles: ProfileChoice | null;
}

/** A change to keybindings.json. Edits of an `entry` check that it is still there, in case the file changed meanwhile. */
export type KeybindingEdit =
  | { readonly op: 'add'; readonly command: string; readonly key: string; readonly when: string; readonly args: unknown }
  | { readonly op: 'update'; readonly entry: EntryRef; readonly command: string; readonly key: string; readonly when: string; readonly args: unknown }
  | { readonly op: 'remove'; readonly entry: EntryRef; readonly command: string }
  | { readonly op: 'disableDefault'; readonly command: string; readonly key: string; readonly when: string }
  | { readonly op: 'replaceDefault'; readonly command: string; readonly oldKey: string; readonly oldWhen: string; readonly key: string; readonly when: string; readonly args: unknown }
  /** Removes the `-command` entry, which brings back the shortcuts it switched off. */
  | { readonly op: 'restore'; readonly entry: EntryRef; readonly command: string }
  | { readonly op: 'resetCommand'; readonly command: string };
