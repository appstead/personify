// Snapshots of everything Personify can change: taken before each big step, so it can be undone, and by the user, with a name.
import { isRecord, str } from './json';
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
    const theme = isRecord(r.theme) ? { value: str(r.theme.value) || null } : null;
    return [{ id: id as SnapshotId, at: r.at, reason, named: r.named === true, theme, settings: { user: level('user'), workspace: level('workspace') }, keybindings: savedKeybindings(r.keybindings) }];
  });
}
