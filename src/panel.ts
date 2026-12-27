import * as vscode from 'vscode';
import * as crypto from 'crypto';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as catalog from './catalog';
import { THEME_NAME_KEYS } from './core/activeTheme';
import { EMPTY, RULE_PREFIX, SEMANTIC_ENABLED, TOKENS } from './core/customizations';
import { errorMessage } from './core/json';
import { countLabel, settingLabel, tokenLabel } from './core/labels';
import { importShortcuts, importedEntry } from './core/importShortcuts';
import { diffProfile, profileFile, readProfile, systemOf } from './core/profile';
import { currentProjectColor, projectColorChanges } from './core/projectColor';
import { setupInfo } from './core/setups';
import { snapshotInfo } from './core/snapshots';
import { terminalColors } from './core/takeTheme';
import { customizationRules, itemStyles } from './core/themeSyntax';
import { parseClientMessage, parsePrefs } from './protocol';
import { vscodeConfig } from './settings';
import { ThemeReader, activeTheme, installedThemes } from './themes';
import type { Backups, SessionStart } from './backups';
import type { KeybindingStore } from './keybindings';
import type { Customizations } from './core/customizations';
import type { EditInfo, Edits } from './core/edits';
import type { KeySystem } from './core/keys';
import type { Profile } from './core/profile';
import type { ImportShortcut, Prefs, Tab, Target } from './core/types';
import type { ClientMessage, HostMessage, ToastKind } from './protocol';

const PREFS_KEY = 'personify.prefs';
// What the theme's syntax colors depend on.
const THEME_KEYS = [...THEME_NAME_KEYS, 'editor.tokenColorCustomizations', SEMANTIC_ENABLED];
const WATCHED_KEYS = ['workbench.colorCustomizations', 'editor.tokenColorCustomizations', 'editor.semanticTokenColorCustomizations', ...THEME_NAME_KEYS, SEMANTIC_ENABLED, ...catalog.SETTING_KEYS];

/** Where a project's color is written, whatever Save to says. */
const PROJECT: Target = { scope: 'workspace', theme: null };

type ImportChoice = Pick<Extract<ClientMessage, { type: 'importApply' }>, 'replace' | 'shortcuts' | 'convert'>;

/** What the panel works with; it lives as long as the extension, not the panel. */
export interface PanelServices {
  readonly store: KeybindingStore;
  readonly customizations: Customizations;
  readonly edits: Edits;
  readonly backups: Backups;
}

export class PersonifyPanel {
  private static current: PersonifyPanel | undefined;

  private readonly panel: vscode.WebviewPanel;
  private readonly disposables: vscode.Disposable[] = [];
  private readonly timers = new Map<string, NodeJS.Timeout>();
  private prefs: Prefs;
  /** What Revert session goes back to. */
  private readonly start: SessionStart;
  private watchedFile: string | undefined;
  private disposed = false;
  /** When the panel opened: Revert session goes back to it. */
  private readonly sessionStart = Date.now();
  /** The profile last previewed, until the panel applies or cancels it. */
  private pendingImport: { file: string; data: Profile; convertTo: KeySystem | null } | null = null;
  private readonly themes = new ThemeReader();
  /** The theme syntax colors last sent, so an unrelated settings change does not resend them. */
  private lastThemeSyntax = '';

  static show(context: vscode.ExtensionContext, services: PanelServices, tab?: Tab): void {
    if (PersonifyPanel.current) {
      PersonifyPanel.current.panel.reveal();
      if (tab) PersonifyPanel.current.post({ type: 'focusTab', tab });
      return;
    }
    PersonifyPanel.current = new PersonifyPanel(context, services, tab ?? null);
  }

  /** Closes the open panel, if any; `activate` owns this, so nothing outlives the extension. */
  static readonly owner: vscode.Disposable = { dispose: () => PersonifyPanel.current?.panel.dispose() };

  private constructor(
    private readonly context: vscode.ExtensionContext,
    private readonly services: PanelServices,
    private readonly initialTab: Tab | null
  ) {
    this.prefs = parsePrefs(context.globalState.get<unknown>(PREFS_KEY));
    this.start = services.backups.sessionStart();

    const media = vscode.Uri.joinPath(context.extensionUri, 'media');
    const scripts = vscode.Uri.joinPath(context.extensionUri, 'dist', 'webview');
    this.panel = vscode.window.createWebviewPanel('personify', 'Personify', vscode.ViewColumn.Active, {
      enableScripts: true,
      retainContextWhenHidden: true,
      localResourceRoots: [media, scripts],
    });
    this.panel.iconPath = vscode.Uri.joinPath(media, 'icon.svg');
    this.panel.webview.html = this.html(media, scripts);

    this.panel.onDidDispose(() => this.dispose(), null, this.disposables);
    this.panel.webview.onDidReceiveMessage((raw: unknown) => this.onMessage(raw), null, this.disposables);
    vscode.workspace.onDidChangeConfiguration(
      (e) => {
        if (WATCHED_KEYS.some((k) => e.affectsConfiguration(k))) this.schedule('state', () => this.pushState());
        if (THEME_KEYS.some((k) => e.affectsConfiguration(k))) this.schedule('theme', () => void this.pushThemeSyntax());
        if (e.affectsConfiguration('personify.keybindingsPath')) {
          this.watchKeybindings();
          void this.pushKeybindings();
        }
      },
      null,
      this.disposables
    );
    this.disposables.push({ dispose: services.edits.onChange(() => this.pushUndo()) }, services.backups.onChange(() => this.pushBackups()));
    // Following the system changes the theme without changing a setting.
    vscode.window.onDidChangeActiveColorTheme(
      () => {
        this.schedule('state', () => this.pushState());
        this.schedule('theme', () => void this.pushThemeSyntax());
      },
      null,
      this.disposables
    );
    vscode.extensions.onDidChange(() => this.pushThemes(), null, this.disposables);
    this.watchKeybindings();
  }

  private get store(): KeybindingStore {
    return this.services.store;
  }

  private get customizations(): Customizations {
    return this.services.customizations;
  }

  private dispose(): void {
    this.disposed = true;
    PersonifyPanel.current = undefined;
    if (this.watchedFile) fs.unwatchFile(this.watchedFile);
    for (const timer of this.timers.values()) clearTimeout(timer);
    for (const d of this.disposables) d.dispose();
    this.themes.dispose();
  }

  // fs.watchFile polls, so it also notices a keybindings.json that does not exist yet. It runs only while the panel is open.
  private watchKeybindings(): void {
    if (this.watchedFile) fs.unwatchFile(this.watchedFile);
    this.watchedFile = this.store.file;
    fs.watchFile(this.watchedFile, { interval: 1000 }, () => this.schedule('kb', () => void this.pushIfChanged()));
  }

  // The watcher also sees Personify's own writes, whose state is already pushed.
  private async pushIfChanged(): Promise<void> {
    if (!(await this.store.showsCurrentFile())) await this.pushKeybindings();
  }

  private schedule(name: string, fn: () => void, delay = 150): void {
    clearTimeout(this.timers.get(name));
    this.timers.set(name, setTimeout(fn, delay));
  }

  // VS Code throws on any use of a closed panel's webview, and what was still loading then has nobody to show it to.
  private post(msg: HostMessage): void {
    if (this.disposed) return;
    void this.panel.webview.postMessage(msg);
  }

  private toast(text: string, kind: ToastKind = 'info'): void {
    this.post({ type: 'toast', text, kind, undo: null });
  }

  /** A toast that offers to undo the edit just made. */
  private toastWithUndo(text: string): void {
    this.post({ type: 'toast', text, kind: 'success', undo: this.services.edits.next?.id ?? null });
  }

  private pushUndo(): void {
    const next = this.services.edits.next;
    this.post({ type: 'undo', step: next && { id: next.id, label: next.label } });
  }

  private edit(info: EditInfo, task: () => Promise<void>): Promise<void> {
    return this.services.edits.run(info, task);
  }

  private async undo(id: number | null): Promise<void> {
    const step = await this.services.edits.undo(id);
    if (step) this.toast(`Undone: ${step.label}`);
    else if (id !== null) this.toast('Something else was changed since. Use Undo at the top to go back step by step.');
    if (step?.file) await this.pushKeybindings();
  }

  private get target(): Target {
    return { scope: this.prefs.scope, theme: this.prefs.themeMode === 'current' ? activeTheme() || null : null };
  }

  private pushState(): void {
    const hasWorkspace = Boolean(vscode.workspace.workspaceFolders?.length);
    if (!hasWorkspace && this.prefs.scope === 'workspace') this.prefs = { ...this.prefs, scope: 'user' };
    const target = this.target;
    this.post({
      type: 'state',
      prefs: { ...this.prefs, theme: activeTheme(), hasWorkspace },
      appearance: this.customizations.appearanceState(target),
      syntax: this.customizations.syntaxState(target),
      overrides: this.customizations.overrides(target, activeTheme()),
      customizedThemes: this.customizations.customizedThemes(target.scope),
      projectColor: currentProjectColor(this.customizations.appearanceState(PROJECT).colors),
    });
  }

  /** The theme's syntax colors with the user's own token colors on top, for the panel's code samples. */
  private async pushThemeSyntax(): Promise<void> {
    const theme = activeTheme();
    const { tokens, problem } = await this.themes.read(theme);
    const extra = customizationRules(vscodeConfig.effective(TOKENS), theme, (name) => name.startsWith(RULE_PREFIX));
    // true and false decide; anything else ("configuredByTheme") leaves it to the theme.
    const setting = vscodeConfig.effective(SEMANTIC_ENABLED);
    const semantic = typeof setting === 'boolean' ? setting : tokens.semanticHighlighting;
    const items = itemStyles({ tokens, extra, languages: catalog.LANGUAGES, semantic });
    const sent = JSON.stringify([theme, items, problem]);
    if (sent === this.lastThemeSyntax) return;
    this.lastThemeSyntax = sent;
    this.post({ type: 'themeSyntax', theme, items, problem });
  }

  private async pushKeybindings(force = false): Promise<void> {
    try {
      this.post({ type: 'keybindings', ...(await this.store.state(force)) });
    } catch (e) {
      this.toast(`Could not load keybindings: ${errorMessage(e)}`, 'error');
    }
  }

  private async onMessage(raw: unknown): Promise<void> {
    const msg = parseClientMessage(raw);
    if (!msg) return;
    try {
      await this.handle(msg);
    } catch (e) {
      if (this.disposed) {
        void vscode.window.showErrorMessage(`Personify: ${errorMessage(e)}`);
        return;
      }
      this.toast(errorMessage(e), 'error');
      if (msg.type === 'kb') await this.pushKeybindings();
      else this.pushState();
    }
  }

  private async handle(msg: ClientMessage): Promise<void> {
    // Taken now: an edit that waits for earlier ones still goes where it was made.
    const target = this.target;
    switch (msg.type) {
      case 'ready':
        this.post({
          type: 'init',
          tab: this.initialTab,
          platform: process.platform,
          catalog: { areas: catalog.AREAS, languages: catalog.LANGUAGES },
        });
        this.pushThemes();
        this.pushState();
        this.pushBackups();
        this.pushUndo();
        await this.pushThemeSyntax();
        await this.pushKeybindings();
        return;
      case 'prefs':
        this.prefs = { scope: msg.scope, themeMode: msg.themeMode };
        await this.context.globalState.update(PREFS_KEY, this.prefs);
        this.pushState();
        return;
      case 'setColors': {
        const keys = Object.keys(msg.changes);
        return this.edit({ label: countLabel(keys.map(settingLabel), 'colors'), group: `colors ${keys.join()}` }, () => this.customizations.setColors(target, msg.changes));
      }
      case 'setSettings': {
        const keys = Object.keys(msg.changes);
        return this.edit({ label: countLabel(keys.map(settingLabel), 'settings'), group: `settings ${keys.join()}` }, () => this.customizations.setSettings(target, msg.changes));
      }
      case 'setSemanticHighlighting':
        return this.edit({ label: 'Semantic highlighting' }, () => this.customizations.setSemanticHighlighting(target, msg.value));
      case 'setSyntax': {
        const labels = msg.changes.map((c) => tokenLabel(c.langId, c.itemId) ?? c.itemId);
        return this.edit({ label: countLabel(labels, 'tokens'), group: `syntax ${labels.join()}` }, () => this.customizations.setSyntax(target, msg.changes));
      }
      case 'setCustom':
        return this.edit({ label: 'Custom scopes', group: 'custom' }, () => this.customizations.setCustom(target, msg.list));
      case 'batch': {
        const { colors, settings, syntax, custom } = msg.changes;
        await this.edit({ label: msg.label }, async () => {
          if (Object.keys(colors).length) await this.customizations.setColors(target, colors);
          if (Object.keys(settings).length) await this.customizations.setSettings(target, settings);
          if (syntax.length) await this.customizations.setSyntax(target, syntax);
          if (custom) await this.customizations.setCustom(target, custom);
        });
        return this.toastWithUndo(msg.label);
      }
      case 'copyPreview': {
        const [from, to] = [msg.from, msg.to].map((theme) => this.customizations.exportColors({ ...target, theme }));
        if (from && to) this.post({ type: 'copyPreview', preview: { to: msg.to, diff: diffProfile(to, from, { replace: false }) } });
        return;
      }
      case 'copyTheme': {
        const [from, to] = [{ ...target, theme: msg.from }, { ...target, theme: msg.to }];
        const label = `Colors ${msg.move ? 'moved' : 'copied'} from ${msg.from ?? 'all themes'} to ${msg.to ?? 'all themes'}`;
        await this.edit({ label }, async () => {
          await this.services.backups.takeSnapshot(`Before copying colors to ${msg.to ?? 'all themes'}`);
          await this.customizations.copyColors(from, to);
          if (msg.move) await this.customizations.clearColors(from);
        });
        return this.toastWithUndo(label);
      }
      case 'themePreview': {
        const { tokens, colors, problem } = await this.themes.read(msg.theme);
        const items = itemStyles({ tokens, extra: [], languages: catalog.LANGUAGES, semantic: tokens.semanticHighlighting });
        this.post({
          type: 'themePreview',
          preview: { theme: msg.theme, items, terminal: terminalColors(colors), background: colors['editor.background'] ?? null, foreground: colors['editor.foreground'] ?? null, problem },
        });
        return;
      }
      case 'projectColor': {
        const label = msg.color ? `Project color ${msg.color}` : 'Project color removed';
        const { colors } = this.customizations.appearanceState(PROJECT);
        await this.edit({ label }, () => this.customizations.setColors(PROJECT, projectColorChanges(colors, msg.color)));
        return this.toastWithUndo(label);
      }
      case 'clearTheme': {
        const label = `Colors of ${msg.theme ?? 'all themes'} cleared`;
        await this.edit({ label }, async () => {
          await this.services.backups.takeSnapshot(`Before clearing the colors of ${msg.theme ?? 'all themes'}`);
          await this.customizations.clearColors({ ...target, theme: msg.theme });
        });
        return this.toastWithUndo(label);
      }
      case 'undo':
        return this.undo(msg.id);
      case 'kb':
        await this.edit({ label: `Shortcut of ${this.store.title(msg.edit.command)}` }, () => this.store.apply(msg.edit));
        this.toast('Saved to keybindings.json', 'success');
        await this.pushKeybindings();
        return;
      case 'kbRefresh':
        return this.pushKeybindings(true);
      case 'useProfile':
        // The change of personify.keybindingsPath reloads the list.
        return this.store.useProfile(msg.id);
      case 'openKeybindingsJson':
        await vscode.window.showTextDocument(vscode.Uri.file(this.store.file), { viewColumn: vscode.ViewColumn.Beside });
        return;
      case 'openSettingsJson':
        await vscode.commands.executeCommand(msg.scope === 'workspace' ? 'workbench.action.openWorkspaceSettingsFile' : 'workbench.action.openSettingsJson');
        return;
      case 'openSample':
        return this.openSample(msg.langId);
      case 'inspectScope':
        return this.inspectScope(msg.langId);
      case 'export':
        return this.exportFile(msg.includeKeybindings);
      case 'import':
        return this.importFile();
      case 'importApply':
        return this.applyImport(msg);
      case 'importCancel':
        this.pendingImport = null;
        return;
      case 'resetPreview':
        this.post({ type: 'resetPreview', diff: diffProfile(this.customizations.exportState(target), EMPTY, { replace: true }) });
        return;
      case 'resetAll':
        return this.resetAll();
      case 'revertSession':
        return this.revertSession();
      case 'restoreSnapshot': {
        const leftOut = await this.services.backups.restore(msg.id);
        await this.pushKeybindings();
        return this.toastWithUndo(leftOut ? 'Snapshot restored, except its workspace settings: they may be from another project' : 'Snapshot restored');
      }
      case 'deleteSnapshot':
        return this.services.backups.deleteSnapshot(msg.id);
      case 'saveSnapshot':
        await this.services.backups.takeSnapshot(msg.name, { withTheme: true, named: true });
        return this.toast(`Snapshot ${msg.name} saved`, 'success');
      case 'saveSetup':
        await this.services.backups.saveSetup(msg.name);
        return this.toast(`Setup ${msg.name} saved`, 'success');
      case 'applySetup': {
        const name = await this.services.backups.applySetup(msg.id);
        return name === null ? undefined : this.toastWithUndo(`Switched to ${name}`);
      }
      case 'deleteSetup':
        return this.services.backups.deleteSetup(msg.id);
      default: {
        const unknownMessage: never = msg;
        return unknownMessage;
      }
    }
  }

  private async openSample(langId: string): Promise<void> {
    const lang = catalog.LANGUAGES.find((l) => l.id === langId);
    if (!lang) return;
    const doc = await vscode.workspace.openTextDocument({ language: lang.sampleLanguage, content: catalog.sampleText(lang) });
    await vscode.window.showTextDocument(doc, { viewColumn: vscode.ViewColumn.Beside, preview: true });
  }

  // The scope inspector works on a text editor, so focus one (or open the sample) first.
  private async inspectScope(langId: string): Promise<void> {
    const editor = vscode.window.visibleTextEditors[0];
    if (editor) await vscode.window.showTextDocument(editor.document, editor.viewColumn);
    else await this.openSample(langId);
    await vscode.commands.executeCommand('editor.action.inspectTMScopes');
  }

  private async exportFile(includeKeybindings: boolean): Promise<void> {
    const uri = await vscode.window.showSaveDialog({
      defaultUri: vscode.Uri.file(path.join(os.homedir(), 'personify-profile.json')),
      filters: { 'Personify profile': ['json'] },
    });
    if (!uri) return;
    const keybindings = includeKeybindings ? (await this.store.disk.read()).list : null;
    const data = profileFile({ state: this.customizations.exportState(this.target), keybindings, now: new Date(), platform: process.platform });
    await vscode.workspace.fs.writeFile(uri, new TextEncoder().encode(JSON.stringify(data, null, 2)));
    this.toast(`Exported to ${uri.scheme === 'file' ? uri.fsPath : uri.toString()}`, 'success');
  }

  /** Reads the profile and sends the panel what it would change; nothing is written until the panel confirms. */
  private async importFile(): Promise<void> {
    const [uri] = (await vscode.window.showOpenDialog({ canSelectMany: false, filters: { 'Personify profile': ['json'] } })) ?? [];
    if (!uri) return;
    const data = readProfile(new TextDecoder().decode(await vscode.workspace.fs.readFile(uri)));
    if (!data) throw new Error('This file is not a Personify profile. Choose a file that Export profile… has saved.');
    const file = path.basename(uri.path);
    const here = systemOf(process.platform);
    const convertTo = data.system !== null && data.system !== here ? here : null;
    this.pendingImport = { file, data, convertTo };
    const { rows } = await this.store.state();
    // A keybindings.json that cannot be read is reported when something is added to it.
    const user = await this.store.disk.read().then(({ list }) => list, () => []);
    const shortcuts = (to: KeySystem | null): ImportShortcut[] => importShortcuts({ entries: data.keybindings, convertTo: to, user, rows, title: (id) => this.store.title(id) });
    const current = this.customizations.exportState(this.target);
    this.post({
      type: 'importPreview',
      preview: {
        file,
        merge: diffProfile(current, data, { replace: false }),
        replace: diffProfile(current, data, { replace: true }),
        shortcuts: shortcuts(null),
        converted: convertTo && shortcuts(convertTo),
      },
    });
  }

  private async applyImport({ replace, shortcuts, convert }: ImportChoice): Promise<void> {
    const pending = this.pendingImport;
    this.pendingImport = null;
    if (!pending) return;
    const target = this.target;
    const chosen = pending.data.keybindings.filter((_, i) => shortcuts.includes(i)).map((kb) => importedEntry(kb, convert ? pending.convertTo : null));
    let added = 0;
    await this.edit({ label: `Import of ${pending.file}` }, async () => {
      await this.services.backups.takeSnapshot(`Before importing ${pending.file}`);
      await this.customizations.importState(target, pending.data, { replace });
      if (chosen.length) added = await this.store.addMissing(chosen);
    });
    if (chosen.length) {
      this.toast(added ? `Added ${added} shortcut${added > 1 ? 's' : ''}` : 'Every shortcut was already there');
      await this.pushKeybindings();
    }
    this.toastWithUndo(`Imported ${pending.file}`);
  }

  private async resetAll(): Promise<void> {
    const target = this.target;
    await this.edit({ label: 'Reset of Personify customizations' }, async () => {
      await this.services.backups.takeSnapshot('Before resetting Personify customizations');
      await this.customizations.resetAll(target);
    });
    this.toastWithUndo('Personify customizations removed');
  }

  private async revertSession(): Promise<void> {
    const ok = await vscode.window.showWarningMessage(
      'Undo everything changed since this Personify panel was opened?',
      { modal: true, detail: 'Restores colors, fonts, syntax colors (user and workspace) and keybindings.json. A snapshot is taken first.' },
      'Revert'
    );
    if (!ok) return;
    await this.services.backups.revertTo(this.start);
    await this.pushKeybindings();
    this.toastWithUndo('Reverted to the state when the panel was opened');
  }

  private pushThemes(): void {
    this.post({ type: 'themes', list: installedThemes().map(({ name, label }) => ({ name, label })) });
  }

  private pushBackups(): void {
    const { snapshots, setups } = this.services.backups;
    this.post({ type: 'snapshots', list: snapshotInfo(snapshots), sessionStart: this.sessionStart });
    this.post({ type: 'setups', list: setupInfo(setups) });
  }

  private html(media: vscode.Uri, scripts: vscode.Uri): string {
    const webview = this.panel.webview;
    const nonce = crypto.randomBytes(16).toString('base64');
    const css = webview.asWebviewUri(vscode.Uri.joinPath(media, 'main.css'));
    const js = webview.asWebviewUri(vscode.Uri.joinPath(scripts, 'media', 'main.js'));
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${webview.cspSource}; img-src ${webview.cspSource} data:; script-src 'nonce-${nonce}';">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <link rel="stylesheet" href="${css}">
  <title>Personify</title>
</head>
<body>
  <div id="app"></div>
  <div id="toasts"></div>
  <script type="module" nonce="${nonce}" src="${js}"></script>
</body>
</html>`;
  }
}
