// The colors the user has picked, wherever they are used. The panel page loads this module too.
import type { CustomRule, TokenStyle } from './types';

/** One place a color is set in. */
export type ColorUse =
  | { readonly kind: 'color'; readonly key: string }
  /** `langId/itemId`. */
  | { readonly kind: 'token'; readonly key: string }
  | { readonly kind: 'custom'; readonly id: string; readonly scope: string };

export interface UsedColor {
  readonly color: string;
  readonly uses: readonly ColorUse[];
}

interface Customized {
  readonly colors: Readonly<Record<string, string>>;
  readonly items: Readonly<Record<string, TokenStyle>>;
  readonly custom: readonly CustomRule[];
}

/** The same spelling for the same color: `#ABC` is `#aabbcc`, and a full alpha says nothing. */
export function canonicalColor(color: string): string {
  const c = color.trim().toLowerCase();
  const long = /^#[0-9a-f]{3,4}$/.test(c) ? `#${[...c.slice(1)].map((d) => d + d).join('')}` : c;
  return /^#[0-9a-f]{6}ff$/.test(long) ? long.slice(0, 7) : long;
}

/** Every color in use, the most used first. */
export function usedColors({ colors, items, custom }: Customized): UsedColor[] {
  const found = new Map<string, ColorUse[]>();
  const add = (color: string | null, use: ColorUse): void => {
    if (!color) return;
    const key = canonicalColor(color);
    const uses = found.get(key);
    if (uses) uses.push(use);
    else found.set(key, [use]);
  };
  for (const [key, color] of Object.entries(colors)) add(color, { kind: 'color', key });
  for (const [key, style] of Object.entries(items)) add(style.fg, { kind: 'token', key });
  for (const { id, scope, fg } of custom) add(fg, { kind: 'custom', id, scope });
  return [...found].map(([color, uses]) => ({ color, uses })).sort((a, b) => b.uses.length - a.uses.length || a.color.localeCompare(b.color));
}
