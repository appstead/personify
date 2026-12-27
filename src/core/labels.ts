// Names of what can be edited, in the words of the panel.
import * as catalog from '../catalog';
import { SEMANTIC_ENABLED } from './customizations';

const AREA_LABELS: ReadonlyMap<string, string> = new Map([
  [SEMANTIC_ENABLED, 'Syntax colors › Semantic highlighting'],
  ...catalog.AREAS.flatMap((a) => a.groups.flatMap((g) => g.items.flatMap((i) => (i.kind === 'note' ? [] : [[i.key, `${a.title} › ${i.label}`] as const])))),
]);

/** e.g. "Editor › Background"; the key itself when the catalog does not have it. */
export const settingLabel = (key: string): string => AREA_LABELS.get(key) ?? key;

/** e.g. "JS/TS › Function calls"; null when the catalog does not have it. */
export function tokenLabel(langId: string, itemId: string): string | null {
  const found = catalog.findItem(langId, itemId);
  return found && `${found.lang.short} › ${found.item.label}`;
}

/** What one edit touched: the name of the only thing, or how many there were. */
export const countLabel = (labels: readonly string[], noun: string): string => (labels.length === 1 ? (labels[0] ?? '') : `${labels.length} ${noun}`);
