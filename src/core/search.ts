// Finding one thing among everything the panel can change. The panel page loads this module too.

export interface SearchItem {
  readonly title: string;
  /** Where it is, e.g. "Editor". */
  readonly path: string;
  /** The raw VS Code key, scope or command id. */
  readonly key: string;
}

/** Lower is better; null when a word of the query is nowhere in the item. */
function rank({ title, path, key }: SearchItem, query: string, words: readonly string[]): number | null {
  const t = title.toLowerCase();
  const k = key.toLowerCase();
  const all = `${t} ${path.toLowerCase()} ${k}`;
  if (!words.every((w) => all.includes(w))) return null;
  if (k === query || t === query) return 0;
  if (t.startsWith(query)) return 1;
  if (t.split(/[^\p{L}\p{N}]+/u).some((word) => word.startsWith(words[0] ?? ''))) return 2;
  if (t.includes(query)) return 3;
  return k.includes(query) ? 4 : 5;
}

/** The best matches first; items that match equally well keep their order. */
export function search<T extends SearchItem>(items: readonly T[], query: string, limit: number): T[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const words = q.split(/\s+/);
  return items
    .flatMap((item) => {
      const r = rank(item, q, words);
      return r === null ? [] : [{ item, r }];
    })
    .sort((a, b) => a.r - b.r)
    .slice(0, limit)
    .map(({ item }) => item);
}
