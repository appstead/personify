import * as vscode from 'vscode';
import { promises as fs } from 'fs';
import * as os from 'os';
import * as path from 'path';
import { addMissing, applyEdit, buildRows, humanize, parseDefaultKeybindings, toBinding } from './core/keybindings';
import { errorMessage, isRecord, str } from './core/json';
import { KeybindingsFile } from './core/keybindingsFile';
import { openProject } from './settings';
import type { Binding } from './core/keybindings';
import type { JsonObject } from './core/json';
import type { FileSystem } from './core/keybindingsFile';
import { DEFAULT_PROFILE, parseVscodeProfiles, profileChoice } from './core/vscodeProfiles';
import type { VscodeProfiles } from './core/vscodeProfiles';
import type { KeybindingEdit, KeybindingsState } from './core/types';

const DEFAULTS_URI = 'vscode://defaultsettings/keybindings.json';
const PLATFORM_KEY = process.platform === 'darwin' ? 'mac' : process.platform === 'win32' ? 'win' : 'linux';

/** Every command and the titles extensions give them; they change only when extensions do. */
interface Commands {
  readonly ids: readonly string[];
  readonly titles: ReadonlyMap<string, string>;
}

interface Defaults {
  readonly list: readonly Binding[];
  /** Commands VS Code lists without a shortcut. */
  readonly unbound: readonly string[];
  readonly fromVscode: boolean;
}

/** A contribution point of an extension's package.json, always as a list. */
function contributed(packageJSON: unknown, point: string): unknown[] {
  const contributes = isRecord(packageJSON) ? packageJSON.contributes : undefined;
  const value = isRecord(contributes) ? contributes[point] : undefined;
  return Array.isArray(value) ? value : value === undefined || value === null ? [] : [value];
}

const nodeFs: FileSystem = {
  readFile: (file) => fs.readFile(file, 'utf8'),
  writeFile: (file, text) => fs.writeFile(file, text),
  rename: (from, to) => fs.rename(from, to),
  remove: (file) => fs.rm(file, { force: true }),
  copyMode: async (from, to) => fs.chmod(to, (await fs.stat(from)).mode),
  copyFile: (from, to) => fs.copyFile(from, to),
  mkdir: async (dir) => {
    await fs.mkdir(dir, { recursive: true });
  },
  realpath: (file) => fs.realpath(file),
};

/** The user's keybindings.json, edited in place, plus the defaults it overrides. */
export class KeybindingStore {
  private defaults: Defaults | undefined;
  private commands: Commands | undefined;
  /** The text the last state was built from; null when the file could not be read. */
  private shownText: string | null = null;
  readonly disk: KeybindingsFile;

  constructor(private readonly globalStorage: vscode.Uri) {
    this.disk = new KeybindingsFile(nodeFs, () => this.file);
  }

  get file(): string {
    // User settings only: a cloned repository's .vscode/settings.json must not choose which file is written.
    const custom = str(vscode.workspace.getConfiguration('personify').inspect<unknown>('keybindingsPath')?.globalValue);
    if (custom) return custom.replace(/^~(?=$|[\\/])/, os.homedir());
    return path.join(this.userDir, 'keybindings.json');
  }

  // globalStorage is <user dir>/globalStorage/<extension id>, in the default profile's <user dir> whichever profile is active.
  private get userDir(): string {
    return path.join(this.globalStorage.fsPath, '..', '..');
  }

  private async vscodeProfiles(): Promise<VscodeProfiles> {
    let raw: unknown = null;
    try {
      raw = JSON.parse(await fs.readFile(path.join(this.userDir, 'globalStorage', 'storage.json'), 'utf8'));
    } catch {
      // Not there or not JSON: then only the default profile is offered.
    }
    return parseVscodeProfiles(raw, this.userDir);
  }

  /** Edits the keybindings.json of a VS Code profile. The setting goes to the settings of the active profile, so each profile keeps its own. */
  async useProfile(id: string): Promise<void> {
    const profile = (await this.vscodeProfiles()).list.find((p) => p.id === id);
    if (!profile) throw new Error('That VS Code profile is gone. Reload the list and choose again.');
    await vscode.workspace.getConfiguration('personify').update('keybindingsPath', id === DEFAULT_PROFILE ? undefined : profile.file, vscode.ConfigurationTarget.Global);
  }

  apply(edit: KeybindingEdit): Promise<void> {
    return this.disk.update(({ text, list }) => applyEdit(text, list, edit));
  }

  /** Adds the entries the file does not have yet, in one write; how many were added. */
  async addMissing(entries: readonly JsonObject[]): Promise<number> {
    let added = 0;
    await this.disk.update(({ text, list }) => {
      const next = addMissing(text, list, entries);
      added = next.added;
      return next.text;
    });
    return added;
  }

  /** Drops what was read from extensions, after one was installed, removed or switched. */
  invalidate(): void {
    this.defaults = undefined;
    this.commands = undefined;
  }

  /** True while the file still holds what the last state showed, e.g. when the watcher sees Personify's own write. */
  async showsCurrentFile(): Promise<boolean> {
    try {
      return this.shownText !== null && (await this.disk.readText()) === this.shownText;
    } catch {
      return false;
    }
  }

  private extensionDefaults(): Binding[] {
    const list: Binding[] = [];
    for (const ext of vscode.extensions.all) {
      for (const kb of contributed(ext.packageJSON, 'keybindings')) {
        if (!isRecord(kb)) continue;
        const binding = toBinding({ key: kb[PLATFORM_KEY] || kb.key, command: kb.command, when: kb.when });
        if (binding) list.push(binding);
      }
    }
    return list;
  }

  private async loadDefaults(force: boolean): Promise<Defaults> {
    if (this.defaults && !force) return this.defaults;
    let parsed: { list: Binding[]; unbound: string[] } = { list: [], unbound: [] };
    try {
      const doc = await vscode.workspace.openTextDocument(vscode.Uri.parse(DEFAULTS_URI));
      parsed = parseDefaultKeybindings(doc.getText());
    } catch {
      // virtual document not available; fall back to extension manifests
    }
    const fromVscode = parsed.list.length > 0;
    this.defaults = { list: fromVscode ? parsed.list : this.extensionDefaults(), unbound: parsed.unbound, fromVscode };
    return this.defaults;
  }

  private async loadCommands(force: boolean): Promise<Commands> {
    if (this.commands && !force) return this.commands;
    const ids = (await vscode.commands.getCommands(true)).filter((c) => !c.startsWith('_'));
    this.commands = { ids, titles: this.commandTitles() };
    return this.commands;
  }

  private commandTitles(): Map<string, string> {
    const titles = new Map<string, string>();
    for (const ext of vscode.extensions.all) {
      for (const c of contributed(ext.packageJSON, 'commands')) {
        if (!isRecord(c)) continue;
        const command = str(c.command);
        const title = str(c.title);
        if (!command || title === null || title.startsWith('%')) continue;
        const category = str(c.category);
        titles.set(command, (category && !category.startsWith('%') ? `${category}: ` : '') + title);
      }
    }
    return titles;
  }

  /** The title an extension gave the command, else one made from its id. */
  title(command: string): string {
    return this.commands?.titles.get(command) || humanize(command);
  }

  async state(force = false): Promise<KeybindingsState> {
    const defaults = await this.loadDefaults(force);
    const known = await this.loadCommands(force);
    let user: unknown[] = [];
    let error: string | null = null;
    try {
      const read = await this.disk.read();
      user = read.list;
      this.shownText = read.text;
    } catch (e) {
      error = errorMessage(e);
      this.shownText = null;
    }
    const rows = buildRows({ defaults: defaults.list, user, title: (id) => this.title(id) });

    const all = new Set([...known.ids, ...defaults.unbound]);
    const commands = [...all].sort().map((id) => ({ id, title: this.title(id) }));
    const profiles = profileChoice(await this.vscodeProfiles(), { file: this.file, workspace: openProject() });
    return { rows, commands, file: this.file, error, defaultsFromVscode: defaults.fromVscode, profiles };
  }
}
