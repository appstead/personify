// Which of the places a value can be written to wins, so the panel can say why an edit changes nothing on screen.
import { isRecord, records, str } from './json';
import type { JsonObject } from './json';
import type { Override, Scope, Target } from './types';

/** One block of a theme-aware setting, null for the values of all themes, at both levels. Later layers win. */
interface Layer {
  readonly block: string | null;
  readonly user: JsonObject;
  readonly workspace: JsonObject;
}

const blockName = (theme: string): string => `[${theme}]`;

/** Whether a key like `[Monokai]`, `[Dark+][Light+]` or `[*Dark*]` applies to `theme`, by VS Code's rules. */
export function blockMatches(key: string, theme: string): boolean {
  if (!/^\[.*\]$/.test(key)) return false;
  return [...key.matchAll(/\[(.*?)\]/g)].some(([, name = '']) => {
    const open = name.startsWith('*');
    const close = name.endsWith('*');
    if (open && close) return theme.includes(name.slice(1, -1));
    if (open) return theme.endsWith(name.slice(1));
    return close ? theme.startsWith(name.slice(0, -1)) : name === theme;
  });
}

export interface ThemeAware {
  /** The setting's object in the user settings and in the workspace's. */
  readonly user: unknown;
  readonly workspace: unknown;
  /** The active theme. */
  readonly theme: string;
}

function layersOf({ user, workspace, theme }: ThemeAware, target: Target): Layer[] {
  const u = isRecord(user) ? user : {};
  const w = isRecord(workspace) ? workspace : {};
  const at = (root: JsonObject, key: string): JsonObject => {
    const value = root[key];
    return isRecord(value) ? value : {};
  };
  const own = target.theme === null ? [] : [blockName(target.theme)];
  // VS Code merges the workspace's object into the user's, so the user's keys come first. The target's block counts even before it exists.
  const keys = new Set([...Object.keys(u), ...(target.scope === 'user' ? own : []), ...Object.keys(w), ...own]);
  const blocks = [...keys].filter((k) => blockMatches(k, theme));
  return [{ block: null, user: u, workspace: w }, ...blocks.map((block) => ({ block, user: at(u, block), workspace: at(w, block) }))];
}

function found(layer: Layer, { scope, theme, value }: { scope: Scope; theme: string; value: string | null }): Override {
  return { scope, block: layer.block, reachable: layer.block === null || layer.block === blockName(theme), value };
}

/** What wins over a color written at `target`; null when that color would be the one on screen. */
export function colorOverride(setting: ThemeAware, target: Target, key: string): Override | null {
  const block = target.theme === null ? null : blockName(target.theme);
  for (const layer of layersOf(setting, target).reverse()) {
    for (const scope of ['workspace', 'user'] as const) {
      if (scope === target.scope && layer.block === block) return null;
      const value = str(layer[scope][key]);
      if (value) return found(layer, { scope, theme: setting.theme, value });
    }
  }
  return null;
}

/**
 * The same for a TextMate rule by its name. A list of rules in the workspace replaces the user's list of that block
 * as a whole, so a user rule can be switched off without being mentioned there: `value` is null then.
 */
export function ruleOverride(setting: ThemeAware, target: Target, name: string): Override | null {
  const block = target.theme === null ? null : blockName(target.theme);
  const rule = (blk: JsonObject): JsonObject | undefined => records(blk.textMateRules).find((r) => r.name === name);
  const color = (r: JsonObject): string | null => (isRecord(r.settings) ? str(r.settings.foreground) : null);
  for (const layer of layersOf(setting, target).reverse()) {
    const here = layer.block === block;
    if (here && target.scope === 'workspace') return null;
    const replaced = Array.isArray(layer.workspace.textMateRules);
    const winner = rule(replaced ? layer.workspace : layer.user);
    if (here && !replaced) return null;
    if (winner) return found(layer, { scope: replaced ? 'workspace' : 'user', theme: setting.theme, value: color(winner) });
    if (here) return rule(layer.user) ? found(layer, { scope: 'workspace', theme: setting.theme, value: null }) : null;
  }
  return null;
}
