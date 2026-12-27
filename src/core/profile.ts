// The file that Export writes and Import reads: { personify: 1, exportedAt, platform?, colors, settings, textMateRules, semanticRules, keybindings? }.
import * as catalog from '../catalog';
import { CUSTOM_PREFIX, PLAIN_KEYS, RULE_PREFIX } from './customizations';
import { isRecord, records, str } from './json';
import { settingLabel, tokenLabel } from './labels';
import { parseCustomization } from './parseCustomization';
import type { Customization } from './customizations';
import type { JsonObject } from './json';
import type { KeySystem } from './keys';
import type { SettingValue } from './types';

export type DiffKind = 'added' | 'changed' | 'removed';

/** One thing an import would change, in words the panel can show. */
export interface DiffEntry {
  readonly kind: DiffKind;
  /** e.g. "Editor › Background" or "JS/TS › Function calls". */
  readonly label: string;
  readonly from: string | null;
  readonly to: string | null;
}

export interface ProfileDiff {
  readonly entries: readonly DiffEntry[];
  /** Items the file has that are already set the same way. */
  readonly same: number;
}

function ruleLabel(name: string, rule: JsonObject): string {
  if (name.startsWith(CUSTOM_PREFIX)) {
    const scope = Array.isArray(rule.scope) ? rule.scope.filter((s): s is string => typeof s === 'string').join(', ') : str(rule.scope);
    return `Custom scope ${scope ?? ''}`.trim();
  }
  const [langId = '', itemId = ''] = name.slice(RULE_PREFIX.length).split('/');
  return tokenLabel(langId, itemId) ?? name;
}

function ruleStyle(rule: JsonObject): string {
  const s = isRecord(rule.settings) ? rule.settings : {};
  return [str(s.foreground), str(s.fontStyle)].filter(Boolean).join(' ') || 'theme';
}

/** Semantic selector → the tokens it is written for: the name of their TextMate rule and their label. */
const TOKENS_OF: ReadonlyMap<string, readonly { readonly rule: string; readonly label: string }[]> = (() => {
  const out = new Map<string, { rule: string; label: string }[]>();
  for (const lang of catalog.LANGUAGES) {
    for (const item of lang.groups.flatMap((g) => g.items)) {
      const token = { rule: `${RULE_PREFIX}${lang.id}/${item.id}`, label: `${lang.short} › ${item.label}` };
      for (const selector of catalog.semanticSelectors(lang, item)) out.set(selector, [...(out.get(selector) ?? []), token]);
    }
  }
  return out;
})();

const shown = (v: SettingValue): string => (typeof v === 'boolean' ? (v ? 'on' : 'off') : String(v));

/**
 * What importing `incoming` over `current` would change, with the same rules as Customizations.importState:
 * Merge adds and overwrites, Replace also removes what the file does not have. A semantic rule that travels with
 * the TextMate rule of its token is not listed twice.
 */
export function diffProfile(current: Customization, incoming: Customization, { replace }: { replace: boolean }): ProfileDiff {
  const entries: DiffEntry[] = [];
  let same = 0;
  interface Compare<T> {
    cur: ReadonlyMap<string, T>;
    next: ReadonlyMap<string, T>;
    label: (key: string, value: T) => string;
    text: (value: T) => string;
  }
  const compare = <T extends SettingValue | JsonObject>({ cur, next, label, text }: Compare<T>): void => {
    for (const [key, value] of next) {
      const old = cur.get(key);
      if (old === undefined) entries.push({ kind: 'added', label: label(key, value), from: null, to: text(value) });
      else if (JSON.stringify(old) !== JSON.stringify(value)) entries.push({ kind: 'changed', label: label(key, value), from: text(old), to: text(value) });
      else same++;
    }
    if (replace) for (const [key, value] of cur) if (!next.has(key)) entries.push({ kind: 'removed', label: label(key, value), from: text(value), to: null });
  };
  const known = <T>(record: Readonly<Record<string, T>>, keys: readonly string[]): Map<string, T> => new Map(Object.entries(record).filter(([k]) => keys.includes(k)));
  compare({ cur: known(current.colors, catalog.COLOR_KEYS), next: known(incoming.colors, catalog.COLOR_KEYS), label: settingLabel, text: (v) => String(v) });
  compare({ cur: known(current.settings, PLAIN_KEYS), next: known(incoming.settings, PLAIN_KEYS), label: settingLabel, text: shown });
  const rules = (list: readonly JsonObject[]): Map<string, JsonObject> =>
    new Map(list.flatMap((r) => {
      const name = str(r.name);
      return name?.startsWith(RULE_PREFIX) ? [[name, r] as const] : [];
    }));
  const [curRules, nextRules] = [rules(current.textMateRules), rules(incoming.textMateRules)];
  compare({ cur: curRules, next: nextRules, label: ruleLabel, text: ruleStyle });
  const alone = (record: Readonly<JsonObject>): Map<string, SettingValue | JsonObject> =>
    new Map(Object.entries(record).flatMap(([selector, v]) => {
      const owners = TOKENS_OF.get(selector) ?? [];
      const listed = owners.some((o) => curRules.has(o.rule) || nextRules.has(o.rule));
      return owners.length && !listed && (typeof v === 'string' || isRecord(v)) ? [[selector, v] as const] : [];
    }));
  compare({ cur: alone(current.semanticRules), next: alone(incoming.semanticRules), label: (selector) => `${TOKENS_OF.get(selector)?.[0]?.label ?? selector} (semantic)`, text: (v) => (isRecord(v) ? ruleStyle({ settings: v }) : String(v)) });
  return { entries, same };
}

export interface Profile extends Customization {
  /** keybindings.json entries as exported. */
  readonly keybindings: readonly JsonObject[];
  /** The system its shortcuts were made on; null when the file does not tell. */
  readonly system: KeySystem | null;
}

interface ProfileFileArgs {
  state: Customization;
  /** null leaves shortcuts out. */
  keybindings: readonly unknown[] | null;
  now: Date;
  /** Node's `process.platform`. */
  platform: string;
}

export const systemOf = (platform: string): KeySystem => (platform === 'darwin' ? 'mac' : 'other');

/** Files of older versions do not name the system, but only macOS has a Cmd key. */
function profileSystem(platform: string | null, keybindings: readonly JsonObject[]): KeySystem | null {
  if (platform) return systemOf(platform);
  return keybindings.some((kb) => /\bcmd\+/i.test(str(kb.key) ?? '')) ? 'mac' : null;
}

export function profileFile({ state, keybindings, now, platform }: ProfileFileArgs): JsonObject {
  const data: JsonObject = { personify: 1, exportedAt: now.toISOString(), platform, ...state };
  if (keybindings) data.keybindings = keybindings;
  return data;
}

/** A profile from a file the user picked; null when it is not one. */
export function parseProfile(raw: unknown): Profile | null {
  if (!isRecord(raw) || raw.personify !== 1) return null;
  const keybindings = records(raw.keybindings).filter((kb) => typeof kb.command === 'string' && typeof kb.key === 'string');
  return { ...parseCustomization(raw), keybindings, system: profileSystem(str(raw.platform), keybindings) };
}

/** The profile in the text of a file; null when it is not one, or not JSON at all. */
export function readProfile(text: string): Profile | null {
  try {
    return parseProfile(JSON.parse(text));
  } catch {
    return null;
  }
}
