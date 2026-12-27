import * as vscode from 'vscode';
import * as path from 'path';
import { themeSource } from './core/activeTheme';
import { isRecord, records, str } from './core/json';
import { loadTheme } from './core/themeSyntax';
import type { ThemeKind, ThemeSource } from './core/activeTheme';
import type { LoadedTheme, ThemeFile, ThemeFiles } from './core/themeSyntax';

const NOT_FOUND: LoadedTheme = { tokens: { rules: [], semantic: {}, semanticHighlighting: false }, colors: {}, problem: 'notFound' };

const files: ThemeFiles = {
  read: async (file) => new TextDecoder().decode(await vscode.workspace.fs.readFile(vscode.Uri.file(file))),
};

const setting = (key: string): unknown => vscode.workspace.getConfiguration().get<unknown>(key);

const KINDS: Readonly<Record<vscode.ColorThemeKind, ThemeKind>> = {
  [vscode.ColorThemeKind.Light]: 'light',
  [vscode.ColorThemeKind.Dark]: 'dark',
  [vscode.ColorThemeKind.HighContrast]: 'hcDark',
  [vscode.ColorThemeKind.HighContrastLight]: 'hcLight',
};
/** As `contributes.themes` spells them in `uiTheme`. */
const UI_THEMES: ReadonlyMap<string | null, ThemeKind> = new Map([
  ['vs', 'light'],
  ['vs-dark', 'dark'],
  ['hc-black', 'hcDark'],
  ['hc-light', 'hcLight'],
]);

const source = (): ThemeSource => themeSource({ kind: KINDS[vscode.window.activeColorTheme.kind], setting, kindOf: (name) => installedThemes().find((t) => t.name === name)?.kind ?? null });

/** The setting that lets the system choose the theme, so that `workbench.colorTheme` does nothing; null when the user chooses. */
export const followsSystem = (): string | null => source().follows;

/** The name of the active color theme, as `[…]` blocks spell it; empty when it is not known. */
export const activeTheme = (): string => str(setting(source().key)) ?? '';

export interface InstalledTheme extends ThemeFile {
  /** Its id, or its label when it has none: the name settings use. */
  readonly name: string;
  readonly label: string;
  readonly kind: ThemeKind | null;
}

export function installedThemes(): InstalledTheme[] {
  const found: InstalledTheme[] = [];
  for (const ext of vscode.extensions.all) {
    // packageJSON is whatever the extension ships, so it is narrowed here.
    const pkg: unknown = ext.packageJSON;
    const contributes = isRecord(pkg) ? pkg.contributes : undefined;
    for (const t of records(isRecord(contributes) ? contributes.themes : undefined)) {
      const file = str(t.path);
      const label = str(t.label);
      const name = str(t.id) ?? label;
      if (file && name) found.push({ name, label: label ?? name, file: path.join(ext.extensionPath, file), root: ext.extensionPath, kind: UI_THEMES.get(str(t.uiTheme)) ?? null });
    }
  }
  return found;
}

/** The colors of the installed theme `theme`, read once per theme until extensions change. */
export class ThemeReader implements vscode.Disposable {
  private readonly cache = new Map<string, Promise<LoadedTheme>>();
  private readonly listener = vscode.extensions.onDidChange(() => this.cache.clear());

  read(theme: string): Promise<LoadedTheme> {
    let found = this.cache.get(theme);
    if (!found) {
      const installed = installedThemes().find((t) => t.name === theme);
      found = installed ? loadTheme(installed, files) : Promise.resolve(NOT_FOUND);
      this.cache.set(theme, found);
    }
    return found;
  }

  dispose(): void {
    this.listener.dispose();
    this.cache.clear();
  }
}
