// What the panel knows, and how it talks to the host. Every page reads `S` and writes through `send` or `queueSend`.

const vscode = acquireVsCodeApi();
export const send = (msg: ClientMessage): void => vscode.postMessage(msg);
/** The settings.json that Save to names, unless told which. */
export const openSettings = (scope?: Scope): void => send({ type: 'openSettingsJson', scope: scope ?? S.prefs?.scope ?? 'user' });

export const TABS: readonly { id: Tab; label: string; icon: string }[] = [
  { id: 'hotkeys', label: 'Hotkeys', icon: '⌘' },
  { id: 'appearance', label: 'Appearance', icon: 'Aa' },
  { id: 'syntax', label: 'Syntax colors', icon: '{}' },
  { id: 'palette', label: 'My palette', icon: '◐' },
  { id: 'profiles', label: 'Profiles & backup', icon: '↕' },
];

export type KbFilter = 'all' | 'changed' | 'conflicts' | 'allConflicts' | 'removed' | 'unbound';
export const KB_FILTERS: readonly (readonly [KbFilter, string])[] = [
  ['all', 'All'],
  ['changed', 'Changed by me'],
  ['conflicts', 'My conflicts'],
  ['removed', 'Removed'],
  ['unbound', 'Without shortcut'],
  ['allConflicts', 'All conflicts'],
];
export type FilterTab = 'appearance' | 'syntax';

/** A shortcut being changed in its row. */
export interface KbEdit {
  rowId: string;
  chords: string[];
  when: string;
  /** The first key pressed replaces the old shortcut instead of extending it into a chord. */
  fresh: boolean;
}

export const toTab = (v: string | undefined): Tab => TABS.find((t) => t.id === v)?.id ?? 'appearance';

interface State {
  tab: Tab;
  area: string;
  /** A language id, or `custom`. */
  lang: string;
  catalog: { areas: readonly Area[]; languages: readonly Language[] };
  platform: string;
  prefs: PrefsView | null;
  appearance: AppearanceState | null;
  syntax: SyntaxState | null;
  custom: CustomRule[];
  /** Values written elsewhere that win over the ones shown. */
  overrides: Overrides;
  kb: KeybindingsState | null;
  kbFilter: KbFilter;
  kbQuery: string;
  kbLimit: number;
  kbRecordSearch: boolean;
  /** The shortcut being changed in its row; null when none is. */
  kbEdit: KbEdit | null;
  snapshots: readonly SnapshotInfo[];
  setups: readonly SetupInfo[];
  /** Installed color themes. */
  themes: readonly ThemeInfo[];
  customizedThemes: readonly CustomizedTheme[];
  /** The color of this workspace; null when it has none. */
  projectColor: string | null;
  /** The active theme's colors for each catalog token; null until the host sends them. */
  themeSyntax: { theme: string; items: Readonly<Record<string, TokenStyle>>; problem: ThemeProblem } | null;
  /** What Undo would undo; null when there is nothing. */
  undo: UndoInfo | null;
  /** When the panel opened, in epoch milliseconds; 0 until the host says. */
  sessionStart: number;
  filters: Record<FilterTab, string>;
  /** Debounce keys whose write is still queued. */
  pending: Set<string>;
}

const saved = vscode.getState() ?? {};
export const S: State = {
  tab: toTab(saved.tab),
  area: saved.area ?? 'sidebar',
  lang: saved.lang ?? 'jsts',
  catalog: { areas: [], languages: [] },
  platform: 'darwin',
  prefs: null,
  appearance: null,
  syntax: null,
  custom: [],
  overrides: { appearance: {}, syntax: {} },
  kb: null,
  kbFilter: 'all',
  kbQuery: '',
  kbLimit: 200,
  kbRecordSearch: false,
  kbEdit: null,
  snapshots: [],
  setups: [],
  themes: [],
  customizedThemes: [],
  projectColor: null,
  themeSyntax: null,
  undo: null,
  sessionStart: 0,
  filters: { appearance: '', syntax: '' },
  pending: new Set(),
};
export const persist = (): void => vscode.setState({ tab: S.tab, area: S.area, lang: S.lang });
export const isMac = (): boolean => S.platform === 'darwin';

const timers = new Map<string, { timer: ReturnType<typeof setTimeout>; run: () => void }>();
export function debounce(key: string, fn: () => void, ms = 180): void {
  const old = timers.get(key);
  if (old) clearTimeout(old.timer);
  const run = (): void => {
    timers.delete(key);
    fn();
  };
  timers.set(key, { timer: setTimeout(run, ms), run });
}
// Like debounce, but the key stays "pending" so stale state echoes don't overwrite local edits.
export function queueSend(key: string, fn: () => void, ms?: number): void {
  S.pending.add(key);
  debounce(
    key,
    () => {
      S.pending.delete(key);
      fn();
    },
    ms
  );
}
/** Sends every queued write now: the host writes it to the target it has when the message arrives. */
export function flushPending(): void {
  for (const key of [...S.pending]) {
    const t = timers.get(key);
    if (!t) continue;
    clearTimeout(t.timer);
    t.run();
  }
}
/** Drops a queued write; true when there was one. */
export function cancelPending(key: string): boolean {
  const t = timers.get(key);
  if (t) clearTimeout(t.timer);
  timers.delete(key);
  return S.pending.delete(key);
}
