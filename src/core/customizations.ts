// What Personify writes to settings: colors, plain settings and syntax rules, read and changed at one target.
import * as catalog from '../catalog';
import { isRecord, settingValue, str } from './json';
import { colorOverride, ruleOverride } from './overrides';
import { hasStyle } from './style';
import { sameValue } from './undo';
import type { JournaledSettings } from './edits';
import type { JsonObject } from './json';
import type { ThemeAware } from './overrides';
import type { AppearanceState, CustomRule, CustomizedTheme, Override, Overrides, Scope, SettingState, SettingValue, SyntaxChange, SyntaxState, Target, TokenStyle } from './types';
import type { SettingChange } from './undo';

export const COLORS = 'workbench.colorCustomizations';
export const TOKENS = 'editor.tokenColorCustomizations';
export const SEMANTIC = 'editor.semanticTokenColorCustomizations';
export const THEME = 'workbench.colorTheme';
export const SEMANTIC_ENABLED = 'editor.semanticHighlighting.enabled';
export const RULE_PREFIX = 'personify:';
export const CUSTOM_PREFIX = 'personify:custom:';
const STYLES = ['bold', 'italic', 'underline', 'strikethrough'];
const SCOPES: readonly Scope[] = ['user', 'workspace'];
// The webview and profiles may write these and nothing else.
const COLOR_KEYS: ReadonlySet<string> = new Set(catalog.COLOR_KEYS);
const SETTING_KEYS: ReadonlySet<string> = new Set(catalog.SETTING_KEYS);
const bool = (v: unknown): boolean | null => (typeof v === 'boolean' ? v : null);

/** VS Code settings, as far as Personify needs them. */
export interface Config {
  /** The value written at that level; undefined when it is not set there. */
  read(key: string, scope: Scope): unknown;
  /** What applies right now, from any level. */
  effective(key: string): unknown;
  defaultValue(key: string): unknown;
  /** undefined removes the setting from that level. */
  write(key: string, value: unknown, scope: Scope): Promise<void>;
  /** Tells the open project (a folder or a workspace file) from the others; null when none is open. */
  project(): string | null;
}

/** What a profile file carries besides keybindings. Only what the catalog knows is used: its colors, settings and semantic selectors, and rules named `personify:…`. */
export interface Customization {
  readonly colors: Readonly<Record<string, string>>;
  readonly settings: Readonly<Record<string, SettingValue>>;
  readonly textMateRules: readonly JsonObject[];
  /** By semantic selector. */
  readonly semanticRules: Readonly<JsonObject>;
}

/** Raw values of every key Personify touches, at both levels, so a session can be reverted. */
export interface Snapshot extends Readonly<Record<Scope, Readonly<Record<string, unknown>>>> {
  /** The keys it covers: one without a value was unset. A key that is not here was not known then, and is left alone. */
  readonly keys: readonly string[];
  /** Whose the `workspace` values are; null when no project was open, or it is not known. */
  readonly project: string | null;
}

/** The plain settings a customization holds. */
export const PLAIN_KEYS: readonly string[] = [...catalog.SETTING_KEYS, SEMANTIC_ENABLED];
const IMPORTED_KEYS: ReadonlySet<string> = new Set(PLAIN_KEYS);

/** Everything a customization can hold besides the rules named `personify:…`. */
export const MANAGED_KEYS: readonly string[] = [...catalog.COLOR_KEYS, ...PLAIN_KEYS, ...catalog.SEMANTIC_SELECTORS];

interface ImportOptions {
  /** Clear first what the data does not have. Otherwise only add or overwrite. */
  replace: boolean;
  /** What `replace` may clear, when the data comes from a version that knew fewer keys. */
  known?: readonly string[];
}

/** The entries of `record` whose key is in `keys`. */
function only<T>(record: Readonly<Record<string, T>>, keys: ReadonlySet<string>): Record<string, T> {
  return Object.fromEntries(Object.entries(record).filter(([k]) => keys.has(k)));
}

const clone = (v: unknown): unknown => (v === undefined ? undefined : (JSON.parse(JSON.stringify(v)) as unknown));
const rulesOf = (blk: JsonObject): unknown[] => (Array.isArray(blk.textMateRules) ? blk.textMateRules : []);
const nameOf = (rule: unknown): string | null => (isRecord(rule) ? str(rule.name) : null);
const ruleName = (langId: string, itemId: string): string => `${RULE_PREFIX}${langId}/${itemId}`;
const scopeList = (v: unknown): string[] => (typeof v === 'string' ? [v] : Array.isArray(v) ? v.filter((s): s is string => typeof s === 'string') : []);

function setRules(blk: JsonObject, rules: unknown[]): void {
  if (rules.length) blk.textMateRules = rules;
  else delete blk.textMateRules;
}

function setSemanticRules(blk: JsonObject, rules: JsonObject): void {
  if (Object.keys(rules).length) blk.rules = rules;
  else delete blk.rules;
}

// A theme set → values live under "[Theme Name]" inside the setting object.
export function block(root: JsonObject, theme: string | null, create: boolean): JsonObject {
  if (!theme) return root;
  const key = `[${theme}]`;
  const existing = root[key];
  if (isRecord(existing)) return existing;
  const fresh: JsonObject = {};
  if (create) root[key] = fresh;
  return fresh;
}

/** The setting object to write back: the theme block dropped when it is empty, undefined when nothing is left. */
export function pruned(root: JsonObject, theme: string | null): JsonObject | undefined {
  if (theme) {
    const key = `[${theme}]`;
    const blk = root[key];
    if (isRecord(blk) && !Object.keys(blk).length) delete root[key];
  }
  return Object.keys(root).length ? root : undefined;
}

export function tmSettings(style: TokenStyle): JsonObject {
  const out: JsonObject = {};
  if (style.fg) out.foreground = style.fg;
  if (style.fontStyle !== null) out.fontStyle = style.fontStyle;
  return out;
}

export function semanticStyle(style: TokenStyle): JsonObject {
  const out: JsonObject = {};
  if (style.fg) out.foreground = style.fg;
  if (style.fontStyle !== null) {
    const set = style.fontStyle.split(/\s+/);
    for (const s of STYLES) out[s] = set.includes(s);
  }
  return out;
}

/** A customization of nothing: replacing with it is a reset. */
export const EMPTY: Customization = { colors: {}, settings: {}, textMateRules: [], semanticRules: {} };

export class Customizations implements JournaledSettings {
  // Settings are read-modify-write; serializing writes keeps fast UI changes from overwriting each other.
  private queue: Promise<void> = Promise.resolve();
  private journal: SettingChange[] = [];
  private switches = 0;

  constructor(private readonly config: Config) {}

  private enqueue(task: () => Promise<void>): Promise<void> {
    const run = this.queue.then(task);
    this.queue = run.catch(() => undefined);
    return run;
  }

  private readAt(key: string, scope: Scope): unknown {
    return clone(this.config.read(key, scope));
  }

  /** The object of `key` at the target, for reading; empty when nothing is set. */
  private blockAt(key: string, target: Target): JsonObject {
    const root = this.readAt(key, target.scope);
    return isRecord(root) ? block(root, target.theme, false) : {};
  }

  // Every write changes settings.json and wakes every listener, so an unchanged value is not written.
  private async writeIfChanged(key: string, value: unknown, scope: Scope): Promise<void> {
    const before = this.readAt(key, scope);
    if (sameValue(before, value)) return;
    await this.config.write(key, value, scope);
    this.journal.push({ scope, key, before, after: clone(value) });
  }

  takeChanges(): readonly SettingChange[] {
    const taken = this.journal;
    this.journal = [];
    return taken;
  }

  checkUnchanged(changes: readonly SettingChange[]): void {
    const moved = changes.find((c) => !sameValue(this.readAt(c.key, c.scope), c.after));
    if (moved) throw new Error(`${moved.key} was changed outside Personify since then, so this step cannot be undone.`);
  }

  revert(changes: readonly SettingChange[]): Promise<void> {
    return this.enqueue(async () => {
      this.checkUnchanged(changes);
      for (const c of [...changes].reverse()) await this.writeIfChanged(c.key, c.before, c.scope);
    });
  }

  private async updateObject(key: string, target: Target, mutate: (blk: JsonObject) => void): Promise<void> {
    const root = this.readAt(key, target.scope);
    const obj = isRecord(root) ? root : {};
    mutate(block(obj, target.theme, true));
    await this.writeIfChanged(key, pruned(obj, target.theme), target.scope);
  }

  // ---------- theme ----------

  /** The VS Code color theme written in user settings; null when none is. */
  savedTheme(): string | null {
    return str(this.config.read(THEME, 'user')) || null;
  }

  /** How many times Personify has switched the theme. */
  get themeSwitches(): number {
    return this.switches;
  }

  /** For setups, and for what brings an earlier theme back; null removes the setting. */
  setTheme(theme: string | null): Promise<void> {
    return this.enqueue(async () => {
      if (this.savedTheme() === theme) return;
      this.switches++;
      await this.writeIfChanged(THEME, theme ?? undefined, 'user');
    });
  }

  // ---------- appearance ----------

  /** The catalog's colors written at `target`. */
  colorsAt(target: Target): Record<string, string> {
    const blk = this.blockAt(COLORS, target);
    const colors: Record<string, string> = {};
    for (const key of catalog.COLOR_KEYS) {
      const value = blk[key];
      if (typeof value === 'string') colors[key] = value;
    }
    return colors;
  }

  /** The rules named `personify:…` written at `target`. */
  private rulesAt(target: Target): JsonObject[] {
    return rulesOf(this.blockAt(TOKENS, target)).filter((r): r is JsonObject => isRecord(r) && !!nameOf(r)?.startsWith(RULE_PREFIX));
  }

  appearanceState(target: Target): AppearanceState {
    const settings: Record<string, SettingState> = {};
    for (const key of catalog.SETTING_KEYS) {
      settings[key] = {
        value: settingValue(this.config.read(key, target.scope)),
        effective: settingValue(this.config.effective(key)),
        def: settingValue(this.config.defaultValue(key)),
      };
    }
    return { colors: this.colorsAt(target), settings };
  }

  /** A null or empty color removes it. Keys outside the catalog are ignored. */
  setColors(target: Target, changes: Readonly<Record<string, string | null>>): Promise<void> {
    return this.enqueue(() =>
      this.updateObject(COLORS, target, (blk) => {
        for (const [key, value] of Object.entries(only(changes, COLOR_KEYS))) {
          if (value) blk[key] = value;
          else delete blk[key];
        }
      })
    );
  }

  /** A null or empty value removes the setting. Keys outside the catalog are ignored. */
  setSettings(target: Target, changes: Readonly<Record<string, SettingValue | null>>): Promise<void> {
    return this.enqueue(async () => {
      for (const [key, value] of Object.entries(only(changes, SETTING_KEYS))) {
        await this.writeIfChanged(key, value === null || value === '' ? undefined : value, target.scope);
      }
    });
  }

  // ---------- syntax ----------

  syntaxState(target: Target): SyntaxState {
    const items: Record<string, TokenStyle> = {};
    const custom: CustomRule[] = [];
    for (const rule of rulesOf(this.blockAt(TOKENS, target))) {
      const name = nameOf(rule);
      if (!isRecord(rule) || !name?.startsWith(RULE_PREFIX)) continue;
      const s = isRecord(rule.settings) ? rule.settings : {};
      const style: TokenStyle = { fg: str(s.foreground), fontStyle: str(s.fontStyle) };
      if (name.startsWith(CUSTOM_PREFIX)) custom.push({ id: name.slice(CUSTOM_PREFIX.length), scope: scopeList(rule.scope).join(', '), ...style });
      else items[name.slice(RULE_PREFIX.length)] = style;
    }
    const semanticHighlighting = { value: bool(this.config.read(SEMANTIC_ENABLED, target.scope)), effective: bool(this.config.effective(SEMANTIC_ENABLED)) };
    return { items, custom, semanticHighlighting };
  }

  /** null removes the setting at the target's scope. It is not per theme: VS Code has no such block for it. */
  setSemanticHighlighting(target: Target, value: boolean | null): Promise<void> {
    return this.enqueue(() => this.writeIfChanged(SEMANTIC_ENABLED, value ?? undefined, target.scope));
  }

  setSyntax(target: Target, changes: readonly SyntaxChange[]): Promise<void> {
    return this.enqueue(async () => {
      const resolved = changes.flatMap((c) => {
        const found = catalog.findItem(c.langId, c.itemId);
        return found ? [{ ...c, ...found }] : [];
      });
      if (!resolved.length) return;

      await this.updateObject(TOKENS, target, (blk) => {
        const names = new Set(resolved.map((c) => ruleName(c.langId, c.itemId)));
        const rules = rulesOf(blk).filter((r) => !names.has(nameOf(r) ?? ''));
        for (const c of resolved) {
          if (!c.style || !hasStyle(c.style) || !c.item.scopes.length) continue;
          rules.push({ name: ruleName(c.langId, c.itemId), scope: catalog.textMateScopes(c.lang, c.item), settings: tmSettings(c.style) });
        }
        setRules(blk, rules);
      });

      if (!resolved.some((c) => c.item.semantic.length)) return;
      await this.updateObject(SEMANTIC, target, (blk) => {
        const rules = isRecord(blk.rules) ? blk.rules : {};
        for (const c of resolved) {
          for (const sel of catalog.semanticSelectors(c.lang, c.item)) {
            if (c.style && hasStyle(c.style)) rules[sel] = semanticStyle(c.style);
            else delete rules[sel];
          }
        }
        setSemanticRules(blk, rules);
      });
    });
  }

  /** Replaces every custom rule with `list`; rules without a scope or a style are left out. */
  setCustom(target: Target, list: readonly CustomRule[]): Promise<void> {
    return this.enqueue(() =>
      this.updateObject(TOKENS, target, (blk) => {
        const rules = rulesOf(blk).filter((r) => !nameOf(r)?.startsWith(CUSTOM_PREFIX));
        for (const c of list) {
          const scope = c.scope
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean);
          if (!scope.length || !hasStyle(c)) continue;
          rules.push({ name: `${CUSTOM_PREFIX}${c.id}`, scope, settings: tmSettings(c) });
        }
        setRules(blk, rules);
      })
    );
  }

  // ---------- what wins ----------

  /** Values that win over what is or would be written at `target` while `theme` is active. */
  overrides(target: Target, theme: string): Overrides {
    const both = (key: string): ThemeAware => ({ user: this.config.read(key, 'user'), workspace: this.config.read(key, 'workspace'), theme });
    const own = this.colorsAt(target);
    const appearance: Record<string, Override> = {};
    const colors = both(COLORS);
    for (const key of catalog.COLOR_KEYS) {
      const o = colorOverride(colors, target, key);
      if (o && o.value !== own[key]) appearance[key] = o;
    }
    if (target.scope === 'user') {
      for (const key of catalog.SETTING_KEYS) {
        const value = settingValue(this.config.read(key, 'workspace'));
        if (value !== null && value !== settingValue(this.config.read(key, target.scope))) appearance[key] = { scope: 'workspace', block: null, reachable: true, value: String(value) };
      }
    }
    const syntax: Record<string, Override> = {};
    const tokens = both(TOKENS);
    for (const lang of catalog.LANGUAGES) {
      for (const item of lang.groups.flatMap((g) => g.items)) {
        const o = ruleOverride(tokens, target, ruleName(lang.id, item.id));
        if (o) syntax[`${lang.id}/${item.id}`] = o;
      }
    }
    return { appearance, syntax };
  }

  // ---------- colors of one theme or another ----------

  private colorCount(target: Target): number {
    return Object.keys(this.colorsAt(target)).length + this.rulesAt(target).length;
  }

  /** All themes first, then each theme that has colors of its own at `scope`. Blocks for several themes at once are left out: the panel cannot write them. */
  customizedThemes(scope: Scope): CustomizedTheme[] {
    const names = [COLORS, TOKENS].flatMap((key) => {
      const root = this.config.read(key, scope);
      return Object.keys(isRecord(root) ? root : {}).flatMap((k) => /^\[([^[\]*]+)\]$/.exec(k)?.[1] ?? []);
    });
    return [null, ...[...new Set(names)].sort()].flatMap((theme) => {
      const count = this.colorCount({ scope, theme });
      return count ? [{ theme, count }] : [];
    });
  }

  /** The colors and rules at `target`, without the plain settings, which belong to no theme. */
  exportColors(target: Target): Customization {
    return { ...this.exportState(target), settings: {} };
  }

  copyColors(from: Target, to: Target): Promise<void> {
    return this.importState(to, this.exportColors(from), { replace: false });
  }

  clearColors(target: Target): Promise<void> {
    return this.importState(target, { ...EMPTY, settings: this.exportState(target).settings }, { replace: true });
  }

  // ---------- export / import / reset ----------

  exportState(target: Target): Customization {
    const semBlk = this.blockAt(SEMANTIC, target);
    const semanticRules: JsonObject = {};
    for (const [sel, value] of Object.entries(isRecord(semBlk.rules) ? semBlk.rules : {})) if (catalog.SEMANTIC_SELECTORS.has(sel)) semanticRules[sel] = value;

    const plainSettings: Record<string, SettingValue> = {};
    for (const key of catalog.SETTING_KEYS) {
      const value = settingValue(this.config.read(key, target.scope));
      if (value !== null) plainSettings[key] = value;
    }
    const semanticHighlighting = bool(this.config.read(SEMANTIC_ENABLED, target.scope));
    if (semanticHighlighting !== null) plainSettings[SEMANTIC_ENABLED] = semanticHighlighting;

    return {
      colors: this.colorsAt(target),
      settings: plainSettings,
      textMateRules: this.rulesAt(target),
      semanticRules,
    };
  }

  importState(target: Target, data: Customization, { replace, known = MANAGED_KEYS }: ImportOptions): Promise<void> {
    const clearable = new Set(replace ? known : []);
    return this.enqueue(async () => {
      await this.updateObject(COLORS, target, (blk) => {
        for (const key of catalog.COLOR_KEYS) if (clearable.has(key)) delete blk[key];
        Object.assign(blk, only(data.colors, COLOR_KEYS));
      });
      const settings: Record<string, SettingValue | undefined> = only(data.settings, IMPORTED_KEYS);
      for (const key of PLAIN_KEYS) if (clearable.has(key) && !(key in settings)) settings[key] = undefined;
      for (const [key, value] of Object.entries(settings)) await this.writeIfChanged(key, value, target.scope);

      const incoming = data.textMateRules.filter((r) => nameOf(r)?.startsWith(RULE_PREFIX));
      await this.updateObject(TOKENS, target, (blk) => {
        const drop = new Set(incoming.map(nameOf));
        const rules = rulesOf(blk).filter((r) => {
          const name = nameOf(r);
          return name === null || !(replace ? name.startsWith(RULE_PREFIX) : drop.has(name));
        });
        rules.push(...incoming);
        setRules(blk, rules);
      });
      await this.updateObject(SEMANTIC, target, (blk) => {
        const rules = isRecord(blk.rules) ? blk.rules : {};
        for (const sel of catalog.SEMANTIC_SELECTORS) if (clearable.has(sel)) delete rules[sel];
        Object.assign(rules, only(data.semanticRules, catalog.SEMANTIC_SELECTORS));
        setSemanticRules(blk, rules);
      });
    });
  }

  resetAll(target: Target): Promise<void> {
    return this.importState(target, EMPTY, { replace: true });
  }

  private static snapshotKeys(): string[] {
    return [COLORS, TOKENS, SEMANTIC, SEMANTIC_ENABLED, ...catalog.SETTING_KEYS];
  }

  snapshot(): Snapshot {
    const keys = Customizations.snapshotKeys();
    const level = (scope: Scope): Record<string, unknown> => Object.fromEntries(keys.map((key) => [key, this.readAt(key, scope)]));
    return { user: level('user'), workspace: level('workspace'), keys, project: this.config.project() };
  }

  /** Whether the workspace values of `snap` belong to the open project. */
  ownsWorkspace(snap: Snapshot): boolean {
    return snap.project !== null && snap.project === this.config.project();
  }

  /** The workspace level is put back only in the project it was taken in: another one has settings of its own. */
  restoreSnapshot(snap: Snapshot): Promise<void> {
    return this.enqueue(async () => {
      const known = new Set(snap.keys);
      const scopes = this.ownsWorkspace(snap) ? SCOPES : (['user'] as const);
      for (const scope of scopes) {
        for (const key of Customizations.snapshotKeys()) if (known.has(key)) await this.writeIfChanged(key, snap[scope][key], scope);
      }
    });
  }
}
