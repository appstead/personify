// Colors, settings and rules from a profile file or from storage: values that VS Code could not use are dropped.
import * as catalog from '../catalog';
import { SEMANTIC_ENABLED } from './customizations';
import { isRecord, records, settingValue, str, strings } from './json';
import type { SettingItem } from '../catalog/types';
import type { Customization } from './customizations';
import type { JsonObject } from './json';
import type { SettingValue } from './types';

const SETTINGS: ReadonlyMap<string, SettingItem> = new Map(catalog.AREAS.flatMap((a) => a.groups.flatMap((g) => g.items.flatMap((i) => (i.kind === 'setting' ? [[i.key, i] as const] : [])))));
/** What VS Code takes besides what the panel offers, so that a value set by hand survives an export or a setup. */
const ALSO: Readonly<Record<string, string>> = {
  'editor.fontLigatures': 'string',
  'editor.fontWeight': 'number',
  'terminal.integrated.fontWeight': 'number',
  'terminal.integrated.fontWeightBold': 'number',
};
const FLAGS = ['bold', 'italic', 'underline', 'strikethrough'];

/** #rgb, #rgba, #rrggbb, #rrggbbaa: the only spelling VS Code reads in settings. */
const hex = (v: unknown): string | null => (typeof v === 'string' && /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(v) ? v : null);

// Only the type: VS Code clamps numbers itself, and a newer one may know more names than the catalog.
function fits(item: SettingItem, value: SettingValue): boolean {
  if (typeof value === ALSO[item.key]) return true;
  switch (item.type) {
    case 'number':
    case 'boolean':
      return typeof value === item.type;
    case 'font':
      return typeof value === 'string';
    case 'enum':
      return item.options.some((o) => typeof o === typeof value);
    default: {
      const unknownType: never = item;
      return unknownType;
    }
  }
}

function colorsOf(raw: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, v] of Object.entries(isRecord(raw) ? raw : {})) {
    // "default" is VS Code's own word for the color without the theme.
    const color = v === 'default' ? v : hex(v);
    if (color) out[key] = color;
  }
  return out;
}

function settingsOf(raw: unknown): Record<string, SettingValue> {
  const out: Record<string, SettingValue> = {};
  for (const [key, v] of Object.entries(isRecord(raw) ? raw : {})) {
    const item = SETTINGS.get(key);
    const value = settingValue(v);
    if (value === null) continue;
    if (item ? fits(item, value) : key === SEMANTIC_ENABLED && typeof value === 'boolean') out[key] = value;
  }
  return out;
}

/** A TextMate rule with nothing but what Personify writes in one. */
function ruleOf(raw: JsonObject): JsonObject[] {
  const name = str(raw.name);
  const scope = typeof raw.scope === 'string' ? raw.scope : strings(raw.scope);
  if (!name || !scope.length) return [];
  const from = isRecord(raw.settings) ? raw.settings : {};
  const foreground = hex(from.foreground);
  const fontStyle = str(from.fontStyle);
  if (!foreground && fontStyle === null) return [];
  return [{ name, scope, settings: { ...(foreground && { foreground }), ...(fontStyle !== null && { fontStyle }) } }];
}

function semanticOf(raw: unknown): JsonObject {
  const out: JsonObject = {};
  for (const [selector, v] of Object.entries(isRecord(raw) ? raw : {})) {
    if (hex(v)) out[selector] = v;
    if (!isRecord(v)) continue;
    const foreground = hex(v.foreground);
    const fontStyle = str(v.fontStyle);
    const flags = FLAGS.flatMap((f) => (typeof v[f] === 'boolean' ? [[f, v[f]] as const] : []));
    const style: JsonObject = { ...(foreground && { foreground }), ...(fontStyle !== null && { fontStyle }), ...Object.fromEntries(flags) };
    if (Object.keys(style).length) out[selector] = style;
  }
  return out;
}

export function parseCustomization(raw: JsonObject): Customization {
  return { colors: colorsOf(raw.colors), settings: settingsOf(raw.settings), textMateRules: records(raw.textMateRules).flatMap(ruleOf), semanticRules: semanticOf(raw.semanticRules) };
}
