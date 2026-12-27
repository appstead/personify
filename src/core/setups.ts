// Setups: a named look to switch to, made of the VS Code theme and what Personify adds to it in user settings.
import { isRecord, str, strings } from './json';
import { MANAGED_KEYS } from './customizations';
import { parseCustomization } from './parseCustomization';
import type { Customization, Customizations } from './customizations';

export type SetupId = string & { readonly __brand: 'SetupId' };

export interface Look {
  /** The VS Code color theme; null when it was not known. */
  readonly theme: string | null;
  /** What applies to every theme, with the plain settings. */
  readonly base: Customization;
  /** What applies to `theme` only. */
  readonly themed: Customization;
  /** What the catalog had when it was saved: a key that is not here is left alone. */
  readonly known: readonly string[];
}

export interface Setup extends Look {
  readonly id: SetupId;
  readonly name: string;
  /** Epoch milliseconds. */
  readonly at: number;
}

/** What the Profiles page and the command list. */
export interface SetupInfo {
  readonly id: SetupId;
  readonly name: string;
  readonly at: number;
  readonly theme: string | null;
}

export const MAX_SETUPS = 30;

/** The look of the user settings while `theme` is active. */
export function captureLook(customizations: Customizations, theme: string | null): Look {
  return { theme, base: customizations.exportState({ scope: 'user', theme: null }), themed: customizations.exportState({ scope: 'user', theme }), known: MANAGED_KEYS };
}

/** Replaces the look of the user settings. The theme goes first, so its colors are not painted over the old one. */
export async function applyLook(customizations: Customizations, look: Look, { withTheme }: { withTheme: boolean }): Promise<void> {
  if (withTheme && look.theme) await customizations.setTheme(look.theme);
  await customizations.importState({ scope: 'user', theme: null }, look.base, { replace: true, known: look.known });
  if (look.theme) await customizations.importState({ scope: 'user', theme: look.theme }, look.themed, { replace: true, known: look.known });
}

const sameName = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase();

/** The list with `setup` in it, by name; one with the same name is replaced and keeps its place. Throws when the list is full. */
export function withSetup(list: readonly Setup[], setup: Setup): Setup[] {
  const at = list.findIndex((s) => sameName(s.name, setup.name));
  if (at >= 0) return list.map((s, i) => (i === at ? { ...setup, id: s.id } : s));
  if (list.length >= MAX_SETUPS) throw new Error(`There are ${MAX_SETUPS} setups already. Delete one to make room.`);
  return [...list, setup].sort((a, b) => a.name.localeCompare(b.name));
}

export const setupInfo = (list: readonly Setup[]): SetupInfo[] => list.map(({ id, name, at, theme }) => ({ id, name, at, theme }));

/** Setups read back from extension storage; anything malformed is dropped. */
export function parseSetups(raw: unknown): Setup[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((r): Setup[] => {
    if (!isRecord(r) || !isRecord(r.base) || !isRecord(r.themed)) return [];
    const id = str(r.id);
    const name = str(r.name);
    if (!id || !name || typeof r.at !== 'number' || !Number.isFinite(r.at)) return [];
    const known = Array.isArray(r.known) ? strings(r.known) : MANAGED_KEYS;
    return [{ id: id as SetupId, name, at: r.at, theme: str(r.theme) || null, base: parseCustomization(r.base), themed: parseCustomization(r.themed), known }];
  });
}
