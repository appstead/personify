import type { Config } from '../src/core/customizations';
import type { FileSystem } from '../src/core/keybindingsFile';
import type { Scope } from '../src/core/types';

/** Settings in memory, with the same rules as VS Code's: undefined removes, workspace beats user beats default. */
export class FakeConfig implements Config {
  readonly values: Record<Scope, Map<string, unknown>> = { user: new Map(), workspace: new Map() };
  readonly defaults = new Map<string, unknown>();
  openProject: string | null = 'file:///project';
  writes = 0;

  read(key: string, scope: Scope): unknown {
    return this.values[scope].get(key);
  }
  effective(key: string): unknown {
    return this.values.workspace.get(key) ?? this.values.user.get(key) ?? this.defaults.get(key);
  }
  defaultValue(key: string): unknown {
    return this.defaults.get(key);
  }
  async write(key: string, value: unknown, scope: Scope): Promise<void> {
    this.writes++;
    if (value === undefined) this.values[scope].delete(key);
    else this.values[scope].set(key, JSON.parse(JSON.stringify(value)));
  }
  project(): string | null {
    return this.openProject;
  }
}

const fsError = (code: string): Error => Object.assign(new Error(code), { code });

/** Files in memory; `links` maps a symlink to its target, `failRead` makes reading a path fail with that code. */
export class FakeFs implements FileSystem {
  readonly files = new Map<string, string>();
  readonly links = new Map<string, string>();
  readonly failRead = new Map<string, string>();
  /** Permissions; a file that is not here has the default ones. */
  readonly modes = new Map<string, number>();
  failRename = false;
  readonly writes: string[] = [];
  /** Resolves each read only on the next tick, so two updates would interleave without the queue. */
  slow = false;

  async readFile(file: string): Promise<string> {
    if (this.slow) await new Promise((r) => setTimeout(r, 5));
    const code = this.failRead.get(file);
    if (code) throw fsError(code);
    const text = this.files.get(this.links.get(file) ?? file);
    if (text === undefined) throw fsError('ENOENT');
    return text;
  }
  async writeFile(file: string, text: string): Promise<void> {
    this.writes.push(file);
    this.files.set(file, text);
  }
  async remove(file: string): Promise<void> {
    this.files.delete(file);
    this.modes.delete(file);
  }
  async copyMode(from: string, to: string): Promise<void> {
    const mode = this.modes.get(from);
    if (mode !== undefined) this.modes.set(to, mode);
  }
  async rename(from: string, to: string): Promise<void> {
    if (this.failRename) throw fsError('EPERM');
    const mode = this.modes.get(from);
    if (mode === undefined) this.modes.delete(to);
    else this.modes.set(to, mode);
    this.modes.delete(from);
    const text = this.files.get(from);
    if (text === undefined) throw fsError('ENOENT');
    this.files.delete(from);
    this.files.set(to, text);
  }
  async copyFile(from: string, to: string): Promise<void> {
    const text = this.files.get(from);
    if (text === undefined) throw fsError('ENOENT');
    this.files.set(to, text);
  }
  async mkdir(): Promise<void> {}
  async realpath(file: string): Promise<string> {
    const target = this.links.get(file) ?? file;
    if (!this.files.has(target)) throw fsError('ENOENT');
    return target;
  }
}
