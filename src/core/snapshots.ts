// Snapshots of everything Personify can change: taken before each big step, so it can be undone, and by the user, with a name.
import { COLORS, SEMANTIC, SEMANTIC_ENABLED, TOKENS } from './customizations';
import { isRecord, str, strings } from './json';
import type { Snapshot } from './customizations';
import type { Scope } from './types';

export type SnapshotId = string & { readonly __brand: 'SnapshotId' };

export interface SavedKeybindings {
  readonly file: string;
  readonly text: string;
}

export interface SnapshotRecord {
  readonly id: SnapshotId;
  /** Epoch milliseconds. */
  readonly at: number;
  /** What was about to happen, e.g. "Before importing work.json", or the name the user gave it. */
  readonly reason: string;
  /** The user made it: it stays until they delete it. */
  readonly named: boolean;
  readonly settings: Snapshot;
  /** The color theme in user settings, null when unset there. No record at all: restoring leaves the theme alone. */
  readonly theme: { readonly value: string | null } | null;
  /** keybindings.json as it was; null when it could not be read. */
  readonly keybindings: SavedKeybindings | null;
}

/** What the Profiles page lists. */
export interface SnapshotInfo {
  readonly id: SnapshotId;
  readonly at: number;
  readonly reason: string;
  readonly named: boolean;
}

export const MAX_SNAPSHOTS = 10;
export const MAX_NAMED = 20;

/** What Personify 0.2.0 covered: its snapshots do not say it themselves. */
const FIRST_KEYS: readonly string[] = [
  COLORS,
  TOKENS,
  SEMANTIC,
  SEMANTIC_ENABLED,
  'workbench.tree.indent',
  'workbench.tree.renderIndentGuides',
  'explorer.compactFolders',
  'workbench.sideBar.location',
  'window.zoomLevel',
  'editor.fontFamily',
  'editor.fontSize',
  'editor.fontWeight',
  'editor.lineHeight',
  'editor.letterSpacing',
  'editor.fontLigatures',
  'editor.cursorStyle',
  'editor.cursorBlinking',
  'editor.renderLineHighlight',
  'editor.minimap.enabled',
  'editor.bracketPairColorization.enabled',
  'terminal.integrated.fontFamily',
  'terminal.integrated.fontSize',
  'terminal.integrated.fontWeight',
  'terminal.integrated.fontWeightBold',
  'terminal.integrated.lineHeight',
  'terminal.integrated.letterSpacing',
  'terminal.integrated.cursorStyle',
  'terminal.integrated.cursorBlinking',
  'terminal.integrated.minimumContrastRatio',
];

/** The list with `record` added, newest first; the oldest fall off past `max`, but never the user's own. */
export function withSnapshot(list: readonly SnapshotRecord[], record: SnapshotRecord, max = MAX_SNAPSHOTS): SnapshotRecord[] {
  let automatic = 0;
  return [record, ...list.filter((s) => s.id !== record.id)].filter((s) => s.named || ++automatic <= max);
}

/** The list with one the user made. Throws when there is no room: theirs are not dropped silently. */
export function withNamed(list: readonly SnapshotRecord[], record: SnapshotRecord, max = MAX_NAMED): SnapshotRecord[] {
  if (list.filter((s) => s.named).length >= max) throw new Error(`There are ${max} snapshots of yours already. Delete one to make room.`);
  return [record, ...list];
}

export const snapshotInfo = (list: readonly SnapshotRecord[]): SnapshotInfo[] => list.map(({ id, at, reason, named }) => ({ id, at, reason, named }));

function savedKeybindings(raw: unknown): SavedKeybindings | null {
  if (!isRecord(raw)) return null;
  const file = str(raw.file);
  const text = str(raw.text);
  return file !== null && text !== null ? { file, text } : null;
}

/** Snapshots read back from extension storage, which an older version may have written; anything malformed is dropped. */
export function parseSnapshots(raw: unknown): SnapshotRecord[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((r): SnapshotRecord[] => {
    if (!isRecord(r)) return [];
    const id = str(r.id);
    const reason = str(r.reason);
    const settings = r.settings;
    if (!id || reason === null || typeof r.at !== 'number' || !Number.isFinite(r.at) || !isRecord(settings)) return [];
    const level = (scope: Scope): Record<string, unknown> => {
      const values = settings[scope];
      return isRecord(values) ? { ...values } : {};
    };
    const user = level('user');
    const workspace = level('workspace');
    const keys = Array.isArray(settings.keys) ? strings(settings.keys) : [...new Set([...FIRST_KEYS, ...Object.keys(user), ...Object.keys(workspace)])];
    const theme = isRecord(r.theme) ? { value: str(r.theme.value) || null } : null;
    return [{ id: id as SnapshotId, at: r.at, reason, named: r.named === true, theme, settings: { user, workspace, keys, project: str(settings.project) }, keybindings: savedKeybindings(r.keybindings) }];
  });
}
