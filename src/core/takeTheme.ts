// Taking the colors of another theme: only what differs from the active one becomes a customization.
import type { SyntaxChange, TokenStyle } from './types';

interface TakeArgs {
  /** What the other theme gives each token, by `langId/itemId`. */
  wanted: Readonly<Record<string, TokenStyle>>;
  /** What the active theme gives without Personify. */
  active: Readonly<Record<string, TokenStyle>>;
  /** What the user has set. */
  own: Readonly<Record<string, TokenStyle>>;
}

const same = (a: TokenStyle | undefined, b: TokenStyle | undefined): boolean => (a?.fg ?? '').toLowerCase() === (b?.fg ?? '').toLowerCase() && (a?.fontStyle ?? '') === (b?.fontStyle ?? '');

/** The changes that make every token look as in the other theme. Tokens it does not color are left as they are. */
export function takeSyntax({ wanted, active, own }: TakeArgs): SyntaxChange[] {
  return Object.entries(wanted).flatMap(([key, style]): SyntaxChange[] => {
    const [langId, itemId] = key.split('/');
    if (!langId || !itemId || !style.fg) return [];
    if (same(style, active[key])) return own[key] ? [{ langId, itemId, style: null }] : [];
    const next = { fg: style.fg, fontStyle: style.fontStyle ?? '' };
    return same(next, own[key]) ? [] : [{ langId, itemId, style: next }];
  });
}

/** The 16 terminal colors of a theme, of those it sets. */
export const terminalColors = (colors: Readonly<Record<string, string>>): Record<string, string> => Object.fromEntries(Object.entries(colors).filter(([key]) => /^terminal\.ansi[A-Z]/.test(key)));
