// keybindings.json on disk: read, changed one write at a time, and replaced atomically so a crash never leaves half a file.
import * as path from 'path';
import { isRecord } from './json';
import { parseKeybindings } from './keybindings';
import type { JournaledFile } from './edits';
import type { FileChange } from './undo';

/** The file operations the store needs; Node's `fs.promises` in the extension, a map in tests. */
export interface FileSystem {
  readFile(file: string): Promise<string>;
  writeFile(file: string, text: string): Promise<void>;
  rename(from: string, to: string): Promise<void>;
  /** No error when it is not there. */
  remove(file: string): Promise<void>;
  /** Gives `to` the permissions of `from`. */
  copyMode(from: string, to: string): Promise<void>;
  copyFile(from: string, to: string): Promise<void>;
  /** Creates the folder and its parents; no error when it exists. */
  mkdir(dir: string): Promise<void>;
  realpath(file: string): Promise<string>;
}

export interface KeybindingsText {
  readonly file: string;
  readonly text: string;
  /** `text` parsed. */
  readonly list: unknown[];
}

const isMissing = (e: unknown): boolean => isRecord(e) && e.code === 'ENOENT';

export const BACKUP_SUFFIX = '.personify-backup';

export class KeybindingsFile implements JournaledFile {
  // Every write is read-modify-write; running them one after another keeps two quick edits from losing one.
  private queue: Promise<void> = Promise.resolve();
  private readonly backedUp = new Set<string>();
  private journal: FileChange | null = null;

  constructor(
    private readonly fs: FileSystem,
    private readonly location: () => string
  ) {}

  get file(): string {
    return this.location();
  }

  /** `[]` for a file that does not exist yet or is empty. Any other error throws, so a write never replaces a file that could not be read. */
  async readText(file = this.file): Promise<string> {
    try {
      const text = await this.fs.readFile(file);
      return text.trim() ? text : '[]';
    } catch (e) {
      if (isMissing(e)) return '[]';
      throw e;
    }
  }

  async read(file = this.file): Promise<KeybindingsText> {
    const text = await this.readText(file);
    const list = parseKeybindings(text);
    if (!list) throw new Error('keybindings.json has syntax errors. Open it, fix them, then try again.');
    return { file, text, list };
  }

  /** Writes what `change` makes of the current file; nothing when it returns the same text. */
  update(change: (current: KeybindingsText) => string): Promise<void> {
    return this.enqueue(async () => {
      const current = await this.read();
      const next = change(current);
      if (next !== current.text) await this.write({ file: current.file, before: current.text, after: next });
    });
  }

  /** Puts `text` back into `file` unless it already holds it. */
  restore(file: string, text: string): Promise<void> {
    return this.enqueue(async () => {
      const before = await this.readText(file);
      if (before !== text) await this.write({ file, before, after: text });
    });
  }

  takeChange(): FileChange | null {
    const taken = this.journal;
    this.journal = null;
    return taken && taken.before !== taken.after ? taken : null;
  }

  revert({ file, before, after }: FileChange): Promise<void> {
    return this.enqueue(async () => {
      if ((await this.readText(file)) !== after) throw new Error('keybindings.json was changed outside Personify since then, so this step cannot be undone.');
      await this.write({ file, before: after, after: before });
    });
  }

  private enqueue(task: () => Promise<void>): Promise<void> {
    const run = this.queue.then(task);
    this.queue = run.catch(() => undefined);
    return run;
  }

  // The first write to a file in a session saves a copy next to it. A symlinked file (dotfiles) is written through the link.
  private async write({ file, before, after }: FileChange): Promise<void> {
    let target = file;
    let exists = false;
    try {
      target = await this.fs.realpath(file);
      exists = true;
    } catch (e) {
      if (!isMissing(e)) throw e;
    }
    await this.fs.mkdir(path.dirname(target));
    if (!this.backedUp.has(target)) {
      try {
        await this.fs.copyFile(target, `${target}${BACKUP_SUFFIX}`);
        this.backedUp.add(target);
      } catch (e) {
        if (!isMissing(e)) throw e;
      }
    }
    const tmp = `${target}.personify-tmp`;
    try {
      await this.fs.writeFile(tmp, after);
      // The rename would otherwise give a private file the default permissions.
      if (exists) await this.fs.copyMode(target, tmp);
      await this.fs.rename(tmp, target);
    } catch (e) {
      // The first error is the one to report, not that of the cleanup.
      await this.fs.remove(tmp).catch(() => undefined);
      throw e;
    }
    // Several writes of one edit are one change.
    this.journal = { file, before: this.journal?.file === file ? this.journal.before : before, after };
  }
}
