import * as vscode from 'vscode';
import * as path from 'path';
import { isRecord, records, str } from './core/json';
import { loadTheme } from './core/themeSyntax';
import type { LoadedTheme, ThemeFiles } from './core/themeSyntax';

const NOT_FOUND: LoadedTheme = { tokens: { rules: [], semantic: {}, semanticHighlighting: false }, colors: {}, problem: 'notFound' };

const files: ThemeFiles = {
  read: async (file) => new TextDecoder().decode(await vscode.workspace.fs.readFile(vscode.Uri.file(file))),
};

const setting = (key: string): unknown => vscode.workspace.getConfiguration().get<unknown>(key);

/** VS Code picks the light or the dark theme by the system, and `workbench.colorTheme` does nothing. */
export const followsSystemTheme = (): boolean => setting('window.autoDetectColorScheme') === true;

/** What the name of the active theme depends on, besides the system. */
export const THEME_NAME_KEYS: readonly string[] = ['workbench.colorTheme', 'window.autoDetectColorScheme', 'workbench.preferredDarkColorTheme', 'workbench.preferredLightColorTheme'];

/** The name of the active color theme, as `[…]` blocks spell it; empty when it is not known. */
export function activeTheme(): string {
  const { kind } = vscode.window.activeColorTheme;
  const preferred = kind === vscode.ColorThemeKind.Dark ? 'workbench.preferredDarkColorTheme' : kind === vscode.ColorThemeKind.Light ? 'workbench.preferredLightColorTheme' : null;
  return str(setting(followsSystemTheme() && preferred ? preferred : 'workbench.colorTheme')) ?? '';
}

export interface InstalledTheme {
  /** Its id, or its label when it has none: the name settings use. */
  readonly name: string;
  readonly label: string;
  readonly file: string;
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
      if (file && name) found.push({ name, label: label ?? name, file: path.join(ext.extensionPath, file) });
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
      const file = installedThemes().find((t) => t.name === theme)?.file;
      found = file ? loadTheme(file, files) : Promise.resolve(NOT_FOUND);
      this.cache.set(theme, found);
    }
    return found;
  }

  dispose(): void {
    this.listener.dispose();
    this.cache.clear();
  }
}
