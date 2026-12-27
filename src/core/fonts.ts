// The value of a font setting. The panel page loads this module too.

/** The names in a font-family value, without quotes: `"Fira Code", Menlo` → Fira Code, Menlo. */
export const fontFamilies = (value: string): string[] => [...value.matchAll(/"([^"]*)"|'([^']*)'|([^,"']+)/g)].map((m) => (m[1] ?? m[2] ?? m[3] ?? '').trim()).filter(Boolean);
