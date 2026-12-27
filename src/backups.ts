// Snapshots and setups: what the user can go back or switch to. They live in the extension's storage, not in settings.
import * as vscode from 'vscode';
import * as crypto from 'crypto';
import { withNamed, withSnapshot, parseSnapshots } from './core/snapshots';
import { applyLook, captureLook, parseSetups, withSetup } from './core/setups';
import { activeTheme, followsSystemTheme, installedThemes } from './themes';
import type { Customizations, Snapshot } from './core/customizations';
import type { Edits } from './core/edits';
import type { Setup, SetupId } from './core/setups';
import type { SavedKeybindings, SnapshotId, SnapshotRecord } from './core/snapshots';
import type { KeybindingStore } from './keybindings';

const SNAPSHOTS_KEY = 'personify.snapshots';
const SETUPS_KEY = 'personify.setups';

interface BackupsArgs {
  storage: vscode.Memento;
  store: KeybindingStore;
  customizations: Customizations;
  edits: Edits;
}

interface SnapshotOptions {
  /** Whether restoring it brings back the VS Code theme too: only for steps that may have changed it. */
  withTheme: boolean;
  /** The user made it: it stays until they delete it. */
  named: boolean;
}

/** What Revert session goes back to. */
export interface SessionStart {
  readonly settings: Snapshot;
  readonly theme: string | null;
  readonly keybindings: Promise<SavedKeybindings | null>;
}

export class Backups implements vscode.Disposable {
  private readonly changed = new vscode.EventEmitter<void>();
  readonly onChange = this.changed.event;
  /** How many times Personify has switched the theme. */
  themeSwitches = 0;

  constructor(private readonly args: BackupsArgs) {}

  dispose(): void {
    this.changed.dispose();
  }

  get snapshots(): SnapshotRecord[] {
    return parseSnapshots(this.args.storage.get<unknown>(SNAPSHOTS_KEY));
  }

  get setups(): Setup[] {
    return parseSetups(this.args.storage.get<unknown>(SETUPS_KEY));
  }

  sessionStart(): SessionStart {
    const { customizations } = this.args;
    return { settings: customizations.snapshot(), theme: customizations.savedTheme(), keybindings: this.keybindings() };
  }

  /** keybindings.json now; null when it cannot be read. */
  private keybindings(): Promise<SavedKeybindings | null> {
    const { file, disk } = this.args.store;
    return disk.readText(file).then(
      (text) => ({ file, text }),
      () => null
    );
  }

  /** Saves both levels of settings and keybindings.json, so what comes next can be undone. */
  async takeSnapshot(reason: string, { withTheme, named }: SnapshotOptions = { withTheme: false, named: false }): Promise<void> {
    const { customizations } = this.args;
    const record: SnapshotRecord = {
      id: crypto.randomUUID() as SnapshotId,
      at: Date.now(),
      reason,
      named,
      settings: customizations.snapshot(),
      theme: withTheme ? { value: customizations.savedTheme() } : null,
      keybindings: await this.keybindings(),
    };
    await this.save(SNAPSHOTS_KEY, named ? withNamed(this.snapshots, record) : withSnapshot(this.snapshots, record));
  }

  async deleteSnapshot(id: SnapshotId): Promise<void> {
    await this.save(SNAPSHOTS_KEY, this.snapshots.filter((s) => s.id !== id));
  }

  /** Returns whether its workspace settings were left out, because they may be another project's. */
  async restore(id: SnapshotId): Promise<boolean> {
    const snap = this.snapshots.find((s) => s.id === id);
    if (!snap) throw new Error('That snapshot is gone.');
    const { workspace } = snap.settings;
    const leftOut = Object.values(workspace).some((v) => v !== undefined) && !this.args.customizations.ownsWorkspace(snap.settings);
    await this.args.edits.run({ label: 'Restore of a snapshot' }, async () => {
      await this.takeSnapshot('Before restoring a snapshot', { withTheme: snap.theme !== null, named: false });
      await this.putBack(snap);
    });
    return leftOut;
  }

  /** `switches`: `themeSwitches` when the session started; the theme is the user's own business unless Personify changed it. */
  async revertTo(start: SessionStart, switches: number): Promise<void> {
    const keybindings = await start.keybindings;
    const withTheme = this.themeSwitches !== switches;
    await this.args.edits.run({ label: 'Revert of the session' }, async () => {
      await this.takeSnapshot('Before reverting the session', { withTheme, named: false });
      await this.putBack({ settings: start.settings, theme: withTheme ? { value: start.theme } : null, keybindings });
    });
  }

  private async putBack({ settings, theme, keybindings }: Pick<SnapshotRecord, 'settings' | 'theme' | 'keybindings'>): Promise<void> {
    if (theme) await this.args.customizations.setTheme(theme.value);
    await this.args.customizations.restoreSnapshot(settings);
    if (keybindings) await this.args.store.disk.restore(keybindings.file, keybindings.text);
  }

  /** Saves the look of the user settings; a setup with the same name is replaced. */
  async saveSetup(name: string): Promise<void> {
    const look = captureLook(this.args.customizations, activeTheme() || null);
    await this.save(SETUPS_KEY, withSetup(this.setups, { id: crypto.randomUUID() as SetupId, name, at: Date.now(), ...look }));
  }

  async deleteSetup(id: SetupId): Promise<void> {
    await this.save(SETUPS_KEY, this.setups.filter((s) => s.id !== id));
  }

  /** Switches to a setup, after asking when its theme cannot be. Returns its name; null when the user changed their mind. */
  async applySetup(id: SetupId): Promise<string | null> {
    const setup = this.setups.find((s) => s.id === id);
    if (!setup) throw new Error('That setup is gone.');
    const withTheme = await this.canSwitchTheme(setup);
    if (withTheme === null) return null;
    await this.args.edits.run({ label: `Switch to ${setup.name}` }, async () => {
      await this.takeSnapshot(`Before switching to ${setup.name}`, { withTheme: true, named: false });
      if (withTheme) this.themeSwitches++;
      await applyLook(this.args.customizations, setup, { withTheme });
    });
    return setup.name;
  }

  /** null when the user cancels. */
  private async canSwitchTheme({ name, theme }: Setup): Promise<boolean | null> {
    if (!theme || theme === activeTheme()) return Boolean(theme);
    const without = 'Apply Without the Theme';
    if (!installedThemes().some((t) => t.name === theme)) {
      const ok = await vscode.window.showWarningMessage(`The theme “${theme}” of ${name} is not installed.`, { modal: true, detail: 'The rest of the setup can be applied to the theme you have now. Its colors for that theme wait until it is installed.' }, without);
      return ok ? false : null;
    }
    if (followsSystemTheme()) {
      const ok = await vscode.window.showWarningMessage(
        `VS Code follows the system's light or dark mode, so it will not switch to “${theme}”.`,
        { modal: true, detail: 'Turn off the setting window.autoDetectColorScheme to switch themes with a setup.' },
        without
      );
      return ok ? false : null;
    }
    return true;
  }

  private async save(key: string, list: readonly SnapshotRecord[] | readonly Setup[]): Promise<void> {
    await this.args.storage.update(key, list);
    this.changed.fire();
  }
}
